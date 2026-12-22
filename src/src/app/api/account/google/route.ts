import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { googleSignIn } from "@/lib/account";
import { ensureDb } from "@/lib/db";
import { googleAuthUrl, googleIdentity, googleReady } from "@/lib/google-account";
import { locales, type Locale } from "@/lib/locale";
import { logEvent } from "@/lib/log";
import { clientIp, hmac, HttpError, randomToken, rateLimit, safeEqual } from "@/lib/security";

const prod = process.env.NODE_ENV === "production";
const NAME = prod ? "__Host-px_goauth" : "px_goauth";
const pickLocale = (v: string | null | undefined): Locale => ((locales as readonly string[]).includes(v ?? "") ? (v as Locale) : "ru");

/**
 * GET ?mode=login|register&locale=ru starts "Continue with Google";
 * Google sends the visitor back here with ?code&state.
 */
export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url), origin = url.origin, jar = await cookies();
  const back = (locale: Locale, q: string) => NextResponse.redirect(new URL(`/${locale}/account?google=${q}`, origin), 303);

  if (!url.searchParams.has("state")) {
    const locale = pickLocale(url.searchParams.get("locale"));
    if (!googleReady()) return back(locale, "off");
    try {
      await rateLimit(`google-ip:${clientIp(req)}`, 20, 3600);
    } catch (e) {
      if (e instanceof HttpError) return back(locale, "limit");
      throw e;
    }
    const mode = url.searchParams.get("mode") === "register" ? "register" : "login";
    const news = url.searchParams.get("news") === "1" ? "1" : "0";
    const state = randomToken();
    const value = `${state}.${mode}.${locale}.${news}`;
    // Lax: Google returns the visitor with a cross-site redirect
    jar.set(NAME, `${value}.${await hmac(`goauth:${value}`)}`, { httpOnly: true, secure: prod, sameSite: "lax", path: "/", maxAge: 600 });
    return NextResponse.redirect(googleAuthUrl(origin, state), 303);
  }

  const raw = jar.get(NAME)?.value ?? "";
  jar.delete({ name: NAME, path: "/", secure: prod });
  const [state = "", mode = "", loc = "", news = "", sig = ""] = raw.split(".");
  const locale = pickLocale(loc);
  const signed = Boolean(sig) && safeEqual(sig, await hmac(`goauth:${state}.${mode}.${loc}.${news}`));
  if (!signed || !state || !safeEqual(state, url.searchParams.get("state") ?? "")) return back(locale, "expired");
  if (url.searchParams.get("error") || !url.searchParams.get("code")) return back(locale, "denied");

  let who;
  try {
    who = await googleIdentity(origin, url.searchParams.get("code")!);
  } catch (e) {
    console.error("[google] sign-in failed", e);
    return back(locale, "failed");
  }
  const next = await googleSignIn({ ...who, locale, news: news === "1" });
  // no account yet: it is created together with its password
  if (next === "password") return NextResponse.redirect(new URL(`/${locale}/account?mode=password`, origin), 303);
  await logEvent("client", "account_google_login", { email: who.email });
  // "exists": registration was asked, but this Google account already had one
  return back(locale, mode === "register" ? "exists" : "in");
}
