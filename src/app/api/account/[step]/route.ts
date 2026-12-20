import { z } from "zod";
import { db } from "@/lib/db";
import { getAccount, signOut, startCode, verifyCode } from "@/lib/account";
import { body, publicRoute } from "@/lib/http";
import { locales } from "@/lib/locale";
import { emailField } from "@/lib/order-form";
import { clientIp, HttpError, orderIdFromToken, rateLimit } from "@/lib/security";

const register = z.object({ token: z.string().max(100).optional(), email: emailField, news: z.boolean(), locale: z.enum(locales) });
const login = z.object({ email: emailField, locale: z.enum(locales) });

export const POST = publicRoute<{ step: string }>(async (req, { step }) => {
  const ip = clientIp(req);
  switch (step) {
    case "register": {
      const r = await body(req, register);
      const orderId = r.token ? await orderIdFromToken(r.token) : null;
      if (r.token && !orderId) throw new HttpError(404, "not_found");
      await rateLimit(`acode-ip:${ip}`, 8, 3600);
      await rateLimit(`acode:${r.email}`, 4, 3600);
      return void (await startCode({ email: r.email, purpose: "register", orderId: orderId ?? undefined, news: r.news, locale: r.locale }));
    }
    case "login": {
      const r = await body(req, login);
      await rateLimit(`acode-ip:${ip}`, 8, 3600);
      await rateLimit(`acode:${r.email}`, 4, 3600);
      return void (await startCode({ email: r.email, purpose: "login", locale: r.locale }));
    }
    case "verify": {
      await rateLimit(`acode-verify:${ip}`, 30, 900);
      const a = await verifyCode((await body(req, z.object({ code: z.string().trim().regex(/^\d{6}$/) }))).code);
      return { email: a.email };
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
