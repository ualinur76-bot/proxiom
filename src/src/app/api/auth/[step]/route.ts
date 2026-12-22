import { z } from "zod";
import { checkPassword, finishChallenge, logout, pendingAdmin, startChallenge } from "@/lib/auth";
import { emailProvider, sendLoginCode, sentToSelf } from "@/lib/email";
import { gmailClient } from "@/lib/gmail";
import { body, publicRoute } from "@/lib/http";
import { logEvent } from "@/lib/log";
import { clientIp, HttpError, rateLimit } from "@/lib/security";
import { acceptInvite, inviteInfo } from "@/lib/team";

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
    const provider = await emailProvider();
    const { code, remember } = await startChallenge(admin.id);
    await remember();
    if (provider) {
      try {
        await sendLoginCode(admin.email, code);
        return { self: await sentToSelf(admin.email) };
      } catch (e) {
        // the mailbox in Vercel refused: the password is already confirmed, so offer the Gmail button if it is set up
        if (provider !== "gmail" && gmailClient()) return { needGmail: true };
        throw e;
      }
    }
    if (dev) return void console.log(`[dev] sign-in code: ${code}`); // only in `next dev`, never on Vercel
    // First start: the code has nowhere to go yet. The password is confirmed, so the admin may connect
    // their own Gmail (the callback accepts only the administrator's address) and get the code there
    if (gmailClient()) return { needGmail: true };
    throw new HttpError(503, "email_unavailable");
  }

  // a new code for the person who has already passed the password step
  if (step === "resend") {
    const admin = await pendingAdmin();
    if (!admin) throw new HttpError(401, "code_expired");
    await rateLimit(`resend-gap:${admin.id}`, 1, 30);
    await rateLimit(`resend:${admin.id}`, 6, 3600);
    const { code, remember } = await startChallenge(admin.id);
    await remember();
    await sendLoginCode(admin.email, code);
    return { self: await sentToSelf(admin.email) };
  }

  // a team member opens the invitation link and sets the first password
  if (step === "invite-info" || step === "invite") {
    await rateLimit(`invite-ip:${ip}`, 20, 900);
    const r = await body(req, z.object({ token: z.string().min(20).max(100), password: z.string().min(12).max(200).optional() }));
    if (step === "invite-info") return inviteInfo(r.token);
    if (!r.password) throw new HttpError(400, "validation", ["next"]);
    return acceptInvite(r.token, r.password);
  }

  if (step === "verify") {
    await rateLimit(`code-ip:${ip}`, 30, 900);
    const admin = await finishChallenge((await body(req, verify)).code);
    await logEvent(admin.email, "login");
    return;
  }
  throw new HttpError(404, "not_found");
});
