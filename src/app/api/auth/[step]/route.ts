import { z } from "zod";
import { rawDict } from "@/i18n";
import { checkPassword, finishChallenge, logout, startChallenge } from "@/lib/auth";
import { getSettings } from "@/lib/content";
import { emailProvider, renderMail, sendMail } from "@/lib/email";
import { body, publicRoute } from "@/lib/http";
import { logEvent } from "@/lib/log";
import { clientIp, HttpError, rateLimit } from "@/lib/security";

const login = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().min(1).max(200) });
const verify = z.object({ code: z.string().trim().regex(/^\d{6}$/) });

export const POST = publicRoute<{ step: string }>(async (req, { step }) => {
  const ip = clientIp(req);
  if (step === "logout") return void (await logout());

  if (step === "login") {
    const { email, password } = await body(req, login);
    await rateLimit(`login-ip:${ip}`, 20, 900);
    await rateLimit(`login:${ip}:${email}`, 5, 900);
    await rateLimit(`login-account:${email}`, 30, 3600);
    const admin = await checkPassword(email, password);
    if (!admin) {
      await logEvent("system", "login_failed", { email });
      throw new HttpError(401, "login_wrong");
    }
    const dev = process.env.NODE_ENV !== "production";
    const { code, remember } = await startChallenge(admin.id);
    if (dev && !emailProvider()) {
      console.log(`[dev] sign-in code: ${code}`); // only in `next dev`, never on Vercel
    } else {
      const t = rawDict[(await getSettings()).mail.locale].mail;
      const sent = await sendMail({ kind: "login_code", to: admin.email, subject: t.codeTitle, secret: true, ...(await renderMail({ title: t.codeTitle, intro: t.codeLead, code })) });
      if (!sent) throw new HttpError(503, "email_unavailable");
    }
    await remember();
    return;
  }

  if (step === "verify") {
    await rateLimit(`code-ip:${ip}`, 30, 900);
    const admin = await finishChallenge((await body(req, verify)).code);
    await logEvent(admin.email, "login");
    return;
  }
  throw new HttpError(404, "not_found");
});
