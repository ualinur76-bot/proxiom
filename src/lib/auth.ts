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

export type Admin = { id: string; email: string };

// Same cost for unknown emails, so the response time does not reveal which accounts exist
const dummy = hashPassword(randomToken());

export async function checkPassword(email: string, password: string): Promise<Admin | null> {
  const [row] = await db()<(Admin & { password_hash: string })[]>`select id, email, password_hash from admins where email = ${email}`;
  const ok = await verifyPassword(password, row?.password_hash ?? (await dummy));
  return row && ok ? { id: row.id, email: row.email } : null;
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
  const [row] = await db()<Admin[]>`select a.id, a.email from login_challenges c join admins a on a.id = c.admin_id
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
  const [row] = await sql<{ admin_id: string; code_hash: string; email: string }[]>`
    update login_challenges c set attempts = attempts + 1 from admins a
    where c.id = ${id} and a.id = c.admin_id and c.expires_at > now() and c.attempts < 5
    returning c.admin_id, c.code_hash, a.email`;
  if (!row) throw new HttpError(401, "code_expired");
  if (!safeEqual(row.code_hash, await hmac(`code:${id}:${code}`))) throw new HttpError(401, "code_wrong");

  const used = await sql`delete from login_challenges where id = ${id}`;
  if (!used.count) throw new HttpError(401, "code_expired");
  const session = randomToken();
  await sql`delete from sessions where expires_at < now()`;
  await sql`insert into sessions (id, admin_id, expires_at) values (${sha256(session)}, ${row.admin_id}, now() + make_interval(hours => ${SESSION_HOURS}))`;
  jar.delete({ name: CHALLENGE, path: "/", secure: prod });
  jar.set(SESSION, session, cookie(SESSION_HOURS * 3600));
  return { id: row.admin_id, email: row.email };
}

export const getAdmin = cache(async (): Promise<Admin | null> => {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return null;
  await ensureDb();
  const [row] = await db()<Admin[]>`
    update sessions s set last_seen_at = now() from admins a
    where s.id = ${sha256(token)} and a.id = s.admin_id and s.expires_at > now()
      and s.last_seen_at > now() - make_interval(hours => ${IDLE_HOURS})
    returning a.id, a.email`;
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
  await db()`update admins set password_hash = ${await hashPassword(next)} where id = ${admin.id}`;
  await db()`delete from sessions where admin_id = ${admin.id} and id <> ${sha256(token)}`;
}
