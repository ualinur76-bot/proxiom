import { NextResponse, type NextRequest } from "next/server";
import { isLocale, type Locale } from "@/lib/locale";

const dev = process.env.NODE_ENV !== "production";

function csp(script: string) {
  return [
    "default-src 'self'", `script-src 'self' ${script}${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com", "font-src 'self'", "connect-src 'self'",
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
}

function preferred(req: NextRequest): Locale {
  const saved = req.cookies.get("lang")?.value;
  if (isLocale(saved)) return saved;
  for (const part of (req.headers.get("accept-language") ?? "").split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLocale(code)) return code;
  }
  return "ru";
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // The panel is rendered per request, so it gets a strict nonce policy
    const nonce = btoa(crypto.randomUUID());
    const policy = csp(`'nonce-${nonce}' 'strict-dynamic'`);
    const headers = new Headers(req.headers);
    headers.set("Content-Security-Policy", policy);
    headers.set("x-nonce", nonce);
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("Content-Security-Policy", policy);
    return res;
  }

  if (!isLocale(pathname.split("/")[1])) {
    const url = req.nextUrl.clone();
    url.pathname = `/${preferred(req)}${pathname === "/" ? "" : pathname}`;
    const res = NextResponse.redirect(url, 307);
    res.headers.set("Vary", "Accept-Language, Cookie");
    return res;
  }

  // Public pages are cached as static HTML, where a per-request nonce is impossible
  const res = NextResponse.next();
  res.headers.set("Content-Security-Policy", csp("'unsafe-inline'"));
  return res;
}

export const config = { matcher: ["/((?!api/|_next/|fonts/|portfolio/|.*\\.[a-z0-9]{2,12}$).*)"] };
