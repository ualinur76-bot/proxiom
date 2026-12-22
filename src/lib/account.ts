import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { fill, rawDict } from "@/i18n";
import { getSettings } from "./content";
import { db, ensureDb } from "./db";
import { siteUrl } from "./demo";
import { adminUrl, renderMail, sendMail, sentToSelf } from "./email";
import type { Locale } from "./locale";
import { logEvent, notify } from "./log";
import { chatPath, type Order } from "./orders";
import { hmac, HttpError, randomToken, safeEqual, sha256, sixDigits } from "./security";
import { hashPassword, verifyPassword } from "@db/password.mjs";

// Client accounts: sign in with Google, a code from the letter, or Email and password
const prod = process.env.NODE_ENV === "production";
const SESSION = prod ? "__Host-px_account" : "px_account";
const CHALLENGE = prod ? "__Host-px_acode" : "px_acode";
const DAYS = 30;
export const FLAG = "px_in";
// Lax, so a link from a letter opens the account already signed in
const cookie = (maxAge: number) => ({ httpOnly: true, secure: prod, sameSite: "lax" as const, path: "/", maxAge });

export type Account = { id: string; email: string; locale: Locale; news: boolean; has_password?: boolean };
const dummy = hashPassword(randomToken()); // same time to answer for unknown emails

type Start = { email: string; purpose: "register" | "login"; orderId?: string; news?: boolean; locale: Locale };

/**
 * Sends a 6-digit code. Registration refuses an Email that already has an account (except when a request is
 * being connected to it), login refuses an Email without one: the visitor is told which page to use.
 */
export async function startCode(s: Start) {
  const sql = db();
  const [exists] = await sql`select 1 from accounts where email = ${s.email}`;
  if (s.purpose === "register" && exists && !s.orderId) throw new HttpError(409, "account_exists");
  if (s.purpose === "login" && !exists) throw new HttpError(404, "account_missing");
  const token = randomToken(), code = sixDigits(), id = sha256(token);
  await sql`delete from account_challenges where expires_at < now() or (email = ${s.email} and purpose = ${s.purpose})`;
  await sql`insert into account_challenges (id, email, purpose, order_id, news, locale, code_hash, expires_at)
            values (${id}, ${s.email}, ${s.purpose}, ${s.orderId ?? null}, ${s.news ?? false}, ${s.locale}, ${await hmac(`acode:${id}:${code}`)}, now() + interval '10 minutes')`;
  const t = rawDict[s.locale].mail;
  const sent = await sendMail({ kind: "account_code", to: s.email, subject: `${t.accountCode} ${(await getSettings()).brand.teamName}: ${code}`, secret: true, ...(await renderMail({ title: t.accountCode, intro: t.accountCodeLead, code })) });
  if (!sent) throw new HttpError(503, "email_unavailable");
  (await cookies()).set(CHALLENGE, token, cookie(600));
  return { self: await sentToSelf(s.email) };
}

export async function verifyCode(code: string): Promise<Account & { created: boolean }> {
  const jar = await cookies();
  const token = jar.get(CHALLENGE)?.value;
  if (!token) throw new HttpError(401, "code_expired");
  const id = sha256(token), sql = db();
  // counted before the comparison, so parallel guesses cannot pass the limit
  const [c] = await sql<{ email: string; purpose: "register" | "login"; order_id: string | null; news: boolean; locale: Locale; code_hash: string }[]>`
    update account_challenges set attempts = attempts + 1
    where id = ${id} and expires_at > now() and attempts < 5 returning email, purpose, order_id, news, locale, code_hash`;
  if (!c) throw new HttpError(401, "code_expired");
  if (!safeEqual(c.code_hash, await hmac(`acode:${id}:${code}`))) throw new HttpError(401, "code_wrong");
  const used = await sql`delete from account_challenges where id = ${id}`;
  if (!used.count) throw new HttpError(401, "code_expired");

  let account: Account | undefined, created = false;
  if (c.purpose === "login") {
    [account] = await sql<Account[]>`update accounts set last_login_at = now() where email = ${c.email} returning id, email, locale, news, password_hash is not null as has_password`;
    if (!account) throw new HttpError(401, "code_wrong");
  } else {
    const [row] = await sql<(Account & { created: boolean })[]>`
      insert into accounts (email, locale, news, last_login_at) values (${c.email}, ${c.locale}, ${c.news}, now())
      on conflict (email) do update set news = accounts.news or excluded.news, last_login_at = now()
      returning id, email, locale, news, password_hash is not null as has_password, (xmax = 0) as created`;
    account = row;
    created = row.created;
    if (c.order_id) await linkOrder(account, c.order_id, created);
    else if (created) await welcome(account);
  }

  jar.delete({ name: CHALLENGE, path: "/", secure: prod });
  await openSession(account.id);
  return { ...account, created };
}

async function openSession(accountId: string) {
  const sql = db(), jar = await cookies();
  const session = randomToken();
  await sql`delete from account_sessions where expires_at < now()`;
  await sql`insert into account_sessions (id, account_id, expires_at) values (${sha256(session)}, ${accountId}, now() + make_interval(days => ${DAYS}))`;
  jar.set(SESSION, session, cookie(DAYS * 86400));
  // not a secret, only tells the static header to show "Account" instead of "Sign up / Sign in"
  jar.set(FLAG, "1", { ...cookie(DAYS * 86400), httpOnly: false });
}

export const PASSWORD_MIN = 8;

/** Email and password. One answer for a wrong Email and a wrong password. */
export async function passwordLogin(email: string, password: string) {
  const sql = db();
  const [a] = await sql<{ id: string; password_hash: string | null }[]>`select id, password_hash from accounts where email = ${email}`;
  if (!a) { await verifyPassword(password, await dummy); throw new HttpError(401, "login_wrong"); }
  if (!a.password_hash) throw new HttpError(401, "no_password");
  if (!(await verifyPassword(password, a.password_hash))) throw new HttpError(401, "login_wrong");
  await sql`update accounts set last_login_at = now() where id = ${a.id}`;
  await openSession(a.id);
}

/**
 * Creates or changes the password. The current one is needed, unless there is none yet or the visitor
 * proved the Email in the last 15 minutes (code or Google), which is how a forgotten password is replaced.
 */
export async function setPassword(account: Account, next: string, current?: string) {
  const sql = db();
  const token = (await cookies()).get(SESSION)?.value ?? "";
  const [row] = await sql<{ password_hash: string | null; fresh: boolean }[]>`
    select a.password_hash, s.created_at > now() - interval '15 minutes' as fresh
    from accounts a join account_sessions s on s.account_id = a.id where a.id = ${account.id} and s.id = ${sha256(token)}`;
  if (!row) throw new HttpError(401, "unauthorized");
  if (row.password_hash && !row.fresh) {
    if (!current || !(await verifyPassword(current, row.password_hash))) throw new HttpError(401, "password_current");
  }
  await sql`update accounts set password_hash = ${await hashPassword(next)} where id = ${account.id}`;
  // other devices signed in with the old password are signed out
  await sql`delete from account_sessions where account_id = ${account.id} and id <> ${sha256(token)}`;
  await logEvent("client", "account_password", { email: account.email });
}

/**
 * After Google confirmed the Email. Finds the account by Google id or Email, or creates one.
 * Returns what happened, so the page can say "you already had an account".
 */
export async function googleSignIn(g: { sub: string; email: string; locale: Locale; news?: boolean }) {
  const sql = db();
  const [found] = await sql<Account[]>`
    update accounts set google_sub = ${g.sub}, last_login_at = now()
    where google_sub = ${g.sub} or (email = ${g.email} and google_sub is null)
    returning id, email, locale, news, password_hash is not null as has_password`;
  if (found) { await openSession(found.id); return { account: found, created: false }; }
  const [account] = await sql<Account[]>`
    insert into accounts (email, locale, news, google_sub, last_login_at) values (${g.email}, ${g.locale}, ${g.news ?? false}, ${g.sub}, now())
    on conflict (email) do update set last_login_at = now()
    returning id, email, locale, news, password_hash is not null as has_password, (xmax = 0) as created`;
  const { created, ...rest } = account as Account & { created: boolean };
  await openSession(rest.id);
  if (created) await welcome(rest);
  return { account: rest, created };
}

/** Registration from the header, without a request yet. */
async function welcome(account: Account) {
  await notify("new_account", { email: account.email, number: "-" });
  await logEvent("client", "account_created", { email: account.email });
  after(async () => {
    const t = rawDict[account.locale].mail;
    await sendMail({ kind: "account_welcome", to: account.email, subject: t.welcome, ...(await renderMail({ title: t.welcome, intro: t.welcomeLead, button: { label: t.openAccount, url: `${siteUrl()}/${account.locale}/account` } })) });
    const { mail } = await getSettings();
    const team = rawDict[mail.locale].mail, heading = fill(team.accountTeam, { email: account.email });
    await sendMail({ kind: "account_team", to: mail.notifyTo, subject: heading, ...(await renderMail({ title: heading, button: { label: team.openPanel, url: adminUrl("clients") } })) });
  });
}

/** All requests from the same phone now send letters to this Email. */
async function linkOrder(account: Account, orderId: string, created: boolean) {
  const sql = db();
  const [order] = await sql<Order[]>`select * from orders where id = ${orderId}`;
  if (!order) return;
  await sql`update clients set account_id = ${account.id}, email = ${account.email} where id = ${order.client_id}`;
  await sql`update orders set email = ${account.email}, email_consent = true where client_id = ${order.client_id}`;
  await notify("new_account", { email: account.email, number: order.number }, order.id);
  await logEvent("client", "account_linked", { email: account.email, number: order.number });
  const link = siteUrl() + (await chatPath(order));
  after(async () => {
    const t = rawDict[account.locale].mail;
    const title = created ? t.welcome : fill(t.linked, { number: order.number });
    await sendMail({
      kind: "account_welcome", to: account.email, subject: title, orderId: order.id,
      ...(await renderMail({ title, intro: t.welcomeLead, rows: [[t.number, order.number]], button: { label: t.openChat, url: link }, footer: `${t.openAccount}: ${siteUrl()}/${account.locale}/account` })),
    });
    const { mail } = await getSettings();
    const team = rawDict[mail.locale].mail, heading = fill(team.accountTeam, { email: account.email });
    await sendMail({ kind: "account_team", to: mail.notifyTo, subject: heading, orderId: order.id, ...(await renderMail({ title: heading, rows: [[team.number, order.number]], button: { label: team.openPanel, url: adminUrl(`orders/${order.id}`) } })) });
  });
}

export async function getAccount(): Promise<Account | null> {
  const token = (await cookies()).get(SESSION)?.value;
  if (!token) return null;
  await ensureDb();
  const [row] = await db()<Account[]>`select a.id, a.email, a.locale, a.news, a.password_hash is not null as has_password from account_sessions s join accounts a on a.id = s.account_id
                                       where s.id = ${sha256(token)} and s.expires_at > now()`;
  return row ?? null;
}

export async function accountOrders(account: Account) {
  const rows = await db()<Order[]>`select o.* from orders o join clients c on c.id = o.client_id where c.account_id = ${account.id} order by o.created_at desc limit 100`;
  return Promise.all(rows.map(async (o) => ({ id: o.id, number: o.number, status: o.status, service_slug: o.service_slug, service_title: o.service_title, created_at: o.created_at, chat: await chatPath(o) })));
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(SESSION)?.value;
  if (token) await db()`delete from account_sessions where id = ${sha256(token)}`;
  jar.delete({ name: SESSION, path: "/", secure: prod });
  jar.delete({ name: FLAG, path: "/", secure: prod });
}

export const unsubscribeToken = async (accountId: string) => `${accountId}.${await hmac(`unsub:${accountId}`)}`;

export async function unsubscribe(token: string) {
  const m = /^([0-9a-f-]{36})\.([\w-]{43})$/.exec(token);
  if (!m || !safeEqual(token, await unsubscribeToken(m[1]))) return null;
  const [row] = await db()<{ locale: Locale }[]>`update accounts set news = false where id = ${m[1]} returning locale`;
  return row ?? null;
}
