import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { hashPassword, verifyPassword } from "@db/password.mjs";
import { db, ensureDb } from "./db";
import { hmac, HttpError, randomToken, safeEqual, sha256, sixDigits } from "./security";

const prod = process.env.NODE_ENV === "production";
const SESSION = prod ? "__Host-px_session" : "px_session";
const CHALLENGE = prod ? "__Host-px_login" : "px_login";
const SESSION_HOURS = 12;
const IDLE_HOURS = 2;
const cookie = (maxAge: number) => ({ httpOnly: true, secure: prod, sameSite: "strict" as const, path: "/", maxAge });

export type Admin = { id: string; email: string; owner: boolean; perms: string[] };

/** Sections a team member can be given. The owner (ADMIN_EMAIL in Vercel) has all of them. */
export const PERMS = ["orders", "clients", "chats", "newsletter", "services", "projects", "reviews", "advantages", "faq", "contacts", "payments", "settings", "database", "logs", "team"] as const;
export type Perm = (typeof PERMS)[number];
export const can = (a: Admin, p: Perm) => a.owner || a.perms.includes(p);
export function need(a: Admin, ...any: Perm[]) {
  if (!any.some((p) => can(a, p))) throw new HttpError(403, "forbidden");
}

// Which permission each part of the panel API needs. Missing means any signed-in member.
const area: Record<string, Perm[]> = {
  orders: ["orders"], clients: ["clients"], chats: ["chats"], reviews: ["reviews"], newsletter: ["newsletter"],
  settings: ["settings"], "test-email": ["settings"], db: ["database"], events: ["logs"], emails: ["logs"], "retry-email": ["logs"],
  upload: ["services", "projects", "settings"], team: ["team"],
  services: ["services"], projects: ["projects"], faq: ["faq"], advantages: ["advantages"], socials: ["contacts"], payments: ["payments"],
};
export function needArea(a: Admin, name: string) {
  const perms = area[name];
  if (perms) need(a, ...perms);
}

// Same cost for unknown emails, so the response time does not reveal which accounts exist
const dummy = hashPassword(randomToken());

export async function checkPassword(email: string, password: string): Promise<Admin | null> {
  // the owner's password comes from Vercel, a member signs in with the password of their own site account
  const [row] = await db()<(Admin & { password_hash: string | null })[]>`
    select a.id, a.email, case when a.is_owner then a.password_hash else c.password_hash end as password_hash, a.is_owner as owner, a.perms
    from admins a left join accounts c on c.email = a.email where a.email = ${email}`;
  // an invited member without a password yet cannot sign in
  const ok = await verifyPassword(password, row?.password_hash ?? (await dummy));
  return row?.password_hash && ok ? { id: row.id, email: row.email, owner: row.owner, perms: row.perms } : null;
}

export async function startChallenge(adminId: string) {
  const token = randomToken(), code = sixDigits(), id = sha256(token);
  const sql = db();
  await sql`delete from login_challenges where admin_id = ${adminId} or expires_at < now()`;
  await sql`insert into login_challenges (id, admin_id, code_hash, expires_at)
            values (${id}, ${adminId}, ${await hmac(`code:${id}:${code}`)}, now() + interval '10 minutes')`;
  return { code, remember: async () => void (await cookies()).set(CHALLENGE, token, cookie(600)) };
}

/** The administrator who passed the password step and waits for a code (used to connect Gmail the first time). */
export async function pendingAdmin(): Promise<Admin | null> {
  const token = (await cookies()).get(CHALLENGE)?.value;
  if (!token) return null;
  const [row] = await db()<Admin[]>`select a.id, a.email, a.is_owner as owner, a.perms from login_challenges c join admins a on a.id = c.admin_id
                                     where c.id = ${sha256(token)} and c.expires_at > now() and c.attempts < 5`;
  return row ?? null;
}

export async function finishChallenge(code: string): Promise<Admin> {
  const jar = await cookies();
  const token = jar.get(CHALLENGE)?.value;
  if (!token) throw new HttpError(401, "code_expired");
  const id = sha256(token);
  const sql = db();
  // The attempt is counted before the comparison, so parallel guesses cannot slip past the limit
  const [row] = await sql<{ admin_id: string; code_hash: string; email: string; owner: boolean; perms: string[] }[]>`
    update login_challenges c set attempts = attempts + 1 from admins a
    where c.id = ${id} and a.id = c.admin_id and c.expires_at > now() and c.attempts < 5
    returning c.admin_id, c.code_hash, a.email, a.is_owner as owner, a.perms`;
  if (!row) throw new HttpError(401, "code_expired");
  if (!safeEqual(row.code_hash, await hmac(`code:${id}:${code}`))) throw new HttpError(401, "code_wrong");

  const used = await sql`delete from login_challenges where id = ${id}`;
  if (!used.count) throw new HttpError(401, "code_expired");
  const session = randomToken();
  await sql`delete from sessions where expires_at < now()`;
  await sql`insert into sessions (id, admin_id, expires_at) values (${sha256(session)}, ${row.admin_id}, now() + make_interval(hours => ${SESSION_HOURS}))`;
  jar.delete({ name: CHALLENGE, path: "/", secure: prod });
  jar.set(SESSION, session, cookie(SESSION_HOURS * 3600));
  return { id: row.admin_id, email: row.email, owner: row.owner, perms: row.perms };
}

export const getAdmin = cache(async (): Promise<Admin | null> => {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return null;
  await ensureDb();
  const [row] = await db()<Admin[]>`
    update sessions s set last_seen_at = now() from admins a
    where s.id = ${sha256(token)} and a.id = s.admin_id and s.expires_at > now()
      and s.last_seen_at > now() - make_interval(hours => ${IDLE_HOURS})
    returning a.id, a.email, a.is_owner as owner, a.perms`;
  return row ?? null;
});

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION)?.value;
  if (token) await db()`delete from sessions where id = ${sha256(token)}`;
  jar.delete({ name: SESSION, path: "/", secure: prod });
}

export async function changePassword(admin: Admin, current: string, next: string) {
  if (!(await checkPassword(admin.email, current))) throw new HttpError(400, "password_wrong");
  const token = (await cookies()).get(SESSION)?.value ?? "";
  const hash = await hashPassword(next);
  if (admin.owner) await db()`update admins set password_hash = ${hash} where id = ${admin.id}`;
  else await db()`update accounts set password_hash = ${hash} where email = ${admin.email}`;
  await db()`delete from sessions where admin_id = ${admin.id} and id <> ${sha256(token)}`;
}
