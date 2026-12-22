import { z } from "zod";
import { db } from "@/lib/db";
import { finishPassword, getAccount, PASSWORD_MIN, passwordLogin, setPassword, signOut, startCode, verifyCode } from "@/lib/account";
import { body, publicRoute } from "@/lib/http";
import { locales } from "@/lib/locale";
import { emailField } from "@/lib/order-form";
import { clientIp, HttpError, orderIdFromToken, rateLimit } from "@/lib/security";

const register = z.object({ token: z.string().max(100).optional(), email: emailField, news: z.boolean(), locale: z.enum(locales) });
const login = z.object({ email: emailField, locale: z.enum(locales) });
const password = z.string().min(PASSWORD_MIN).max(200);

export const POST = publicRoute<{ step: string }>(async (req, { step }) => {
  const ip = clientIp(req);
  switch (step) {
    case "register": {
      const r = await body(req, register);
      const orderId = r.token ? await orderIdFromToken(r.token) : null;
      if (r.token && !orderId) throw new HttpError(404, "not_found");
      await rateLimit(`acode-ip:${ip}`, 20, 3600);
      await rateLimit(`acode:${r.email}`, 6, 3600);
      return await startCode({ email: r.email, purpose: "register", orderId: orderId ?? undefined, news: r.news, locale: r.locale });
    }
    case "login":
    case "reset": {
      const r = await body(req, login);
      await rateLimit(`acode-ip:${ip}`, 20, 3600);
      await rateLimit(`acode:${r.email}`, 6, 3600);
      return await startCode({ email: r.email, purpose: step, locale: r.locale });
    }
    case "verify": {
      await rateLimit(`acode-verify:${ip}`, 30, 900);
      return verifyCode((await body(req, z.object({ code: z.string().trim().regex(/^\d{6}$/) }))).code);
    }
    // sign-up and a forgotten password end here
    case "finish": {
      await rateLimit(`afinish-ip:${ip}`, 20, 900);
      return finishPassword((await body(req, z.object({ password }))).password);
    }
    case "password-login": {
      const r = await body(req, z.object({ email: emailField, password: z.string().min(1).max(200), locale: z.enum(locales).default("ru") }));
      await rateLimit(`apass-ip:${ip}`, 20, 900);
      await rateLimit(`apass:${r.email}`, 8, 900);
      return void (await passwordLogin(r.email, r.password, r.locale));
    }
    case "password": {
      const a = await getAccount();
      if (!a) throw new HttpError(401, "unauthorized");
      await rateLimit(`apass-set:${a.id}`, 10, 900);
      const r = await body(req, z.object({ password, current: z.string().max(200).optional() }));
      await setPassword(a, r.password, r.current || undefined);
      return { saved: true };
    }
    case "news": {
      const a = await getAccount();
      if (!a) throw new HttpError(401, "unauthorized");
      const { news } = await body(req, z.object({ news: z.boolean() }));
      await db()`update accounts set news = ${news} where id = ${a.id}`;
      return { news };
    }
    case "logout":
      return void (await signOut());
  }
  throw new HttpError(404, "not_found");
});
