import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { can, getAdmin, pendingAdmin } from "@/lib/auth";
import { ensureDb, db } from "@/lib/db";
import { authUrl, gmailClient } from "@/lib/gmail";
import { randomToken, sha256 } from "@/lib/security";

const prod = process.env.NODE_ENV === "production";

/** Sends the administrator to Google. Allowed from a panel session, or right after the password on first start. */
export async function GET(req: Request) {
  await ensureDb();
  const origin = new URL(req.url).origin;
  const back = (q: string) => NextResponse.redirect(new URL(`/admin?gmail=${q}`, origin), 303);
  if (!gmailClient()) return back("no_client");
  const signed = await getAdmin();
  // changing the mailbox from the panel is a settings right
  const admin = signed && can(signed, "settings") ? signed : null;
  if (signed && !admin) return back("forbidden");
  const pending = admin ? null : await pendingAdmin();
  const who = admin ?? pending;
  if (!who) return back("expired");
  const state = randomToken();
  const sql = db();
  await sql`delete from meta where key like 'gstate:%' and (value::jsonb->>'exp')::bigint < ${Date.now()}`;
  await sql`insert into meta (key, value) values (${`gstate:${sha256(state)}`}, ${JSON.stringify({ mode: admin ? "settings" : "login", adminId: who.id, exp: Date.now() + 600_000 })})`;
  // Lax: Google sends the visitor back with a cross-site redirect
  (await cookies()).set(prod ? "__Host-px_gstate" : "px_gstate", state, { httpOnly: true, secure: prod, sameSite: "lax", path: "/", maxAge: 600 });
  return NextResponse.redirect(authUrl(origin, state, admin ? undefined : who.email), 303);
}
