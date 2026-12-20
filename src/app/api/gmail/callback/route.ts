import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { startChallenge } from "@/lib/auth";
import { db, ensureDb } from "@/lib/db";
import { sendLoginCode } from "@/lib/email";
import { exchange, saveGmail } from "@/lib/gmail";
import { logEvent } from "@/lib/log";
import { safeEqual, sha256 } from "@/lib/security";

const prod = process.env.NODE_ENV === "production";
const NAME = prod ? "__Host-px_gstate" : "px_gstate";

export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url), origin = url.origin;
  const done = (q: string, path = "/admin") => NextResponse.redirect(new URL(`${path}?gmail=${q}`, origin), 303);
  const jar = await cookies();
  const state = url.searchParams.get("state") ?? "", cookie = jar.get(NAME)?.value ?? "";
  jar.delete({ name: NAME, path: "/", secure: prod });
  if (!state || !safeEqual(state, cookie)) return done("expired");
  const sql = db();
  const [row] = await sql<{ value: string }[]>`delete from meta where key = ${`gstate:${sha256(state)}`} returning value`;
  const s = row && (JSON.parse(row.value) as { mode: "login" | "settings"; adminId: string; exp: number });
  if (!s || s.exp < Date.now()) return done("expired");
  if (url.searchParams.get("error") || !url.searchParams.get("code")) return done("denied", s.mode === "settings" ? "/admin/settings" : "/admin");

  let creds;
  try {
    creds = await exchange(origin, url.searchParams.get("code")!);
  } catch (e) {
    console.error("[gmail] exchange failed", e);
    return done(e instanceof Error && e.message === "scope_denied" ? "scope" : "failed", s.mode === "settings" ? "/admin/settings" : "/admin");
  }
  const [admin] = await sql<{ id: string; email: string }[]>`select id, email from admins where id = ${s.adminId}`;
  if (!admin) return done("expired");
  // Before the first sign-in only the administrator's own mailbox may be connected
  if (s.mode === "login" && creds.sender !== admin.email.toLowerCase()) return done("wrong_account");
  await saveGmail(creds);
  await logEvent(admin.email, "gmail_connected", { email: creds.sender });
  if (s.mode === "settings") return done("connected", "/admin/settings");

  const { code, remember } = await startChallenge(admin.id);
  await remember();
  try {
    await sendLoginCode(admin.email, code);
  } catch {
    return done("failed");
  }
  return done("code");
}
