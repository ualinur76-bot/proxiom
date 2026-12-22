import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { fill, rawDict } from "@/i18n";
import { getSettings } from "./content";
import { db, ensureDb } from "./db";
import { siteUrl } from "./demo";
import { adminUrl, codeSubject, renderMail, sendMail, sentToSelf } from "./email";
import type { Locale } from "./locale";
import { logEvent, notify } from "./log";
import { chatPath, type Order } from "./orders";
import { hmac, HttpError, randomToken, safeEqual, sha256, sixDigits } from "./security";
import { hashPassword, verifyPassword } from "@db/password.mjs";

// Client accounts: sign in with Google, a code from the letter, or Email and password
const prod = process.env.NODE_ENV === "production";
const SESSION = prod ? "__Host-px_account" : "px_account";
const CHALLENGE = prod ? "__Host-px_acode" : "px_acode";
const GRANT = prod ? "__Host-px_agrant" : "px_agrant";
const DAYS = 30;
export const FLAG = "px_in";
// Lax, so a link from a letter opens the account already signed in
const cookie = (maxAge: number) => ({ httpOnly: true, secure: prod, sameSite: "lax" as const, path: "/", maxAge });

export type Account = { id: string; email: string; locale: Locale; news: boolean; has_password?: boolean };
const dummy = hashPassword(randomToken()); // same time to answer for unknown emails

/**
 * People of the panel (the owner and the team) already have an account: the panel one. On the site they sign in
 * with the same password, never register again, and their password cannot be changed from the site.
 */
export async function isPanelEmail(email: string) {
  const [row] = await db()`select 1 from admins a where a.email = ${email} and (a.is_owner or exists (select 1 from accounts c where c.email = a.email and c.password_hash is not null))`;
  return Boolean(row);
}
/** The site-side record of the owner (orders, news), created quietly at the first sign-in. */
async function panelAccount(email: string, locale: Locale) {
  const [row] = await db()<Account[]>`insert into accounts (email, locale, last_login_at) values (${email}, ${locale}, now())
    on conflict (email) do update set last_login_at = now() returning id, email, locale, news`;
  return { ...row, has_password: true };
}

type Start = { email: string; purpose: "register" | "login" | "reset"; orderId?: string; locale: Locale };

/**
 * Sends a 6-digit code. Registration refuses an Email that already has an account (except when a request is
 * being connected to it), login refuses an Email without one: the visitor is told which page to use.
 */
export async function startCode(s: Start) {
  const sql = db();
  const panel = await isPanelEmail(s.email);
  const exists = panel || (await sql`select 1 from accounts where email = ${s.email}`).length > 0;
  if (s.purpose === "register" && exists && !s.orderId) throw new HttpError(409, "account_exists");
  if (s.purpose !== "register" && !exists) throw new HttpError(404, "account_missing");
  if (s.purpose === "reset" && panel) throw new HttpError(403, "password_locked");
  const token = randomToken(), code = sixDigits(), id = sha256(token);
  await sql`delete from account_challenges where expires_at < now() or (email = ${s.email} and purpose = ${s.purpose})`;
  await sql`insert into account_challenges (id, email, purpose, order_id, news, locale, code_hash, expires_at)
            values (${id}, ${s.email}, ${s.purpose}, ${s.orderId ?? null}, true, ${s.locale}, ${await hmac(`acode:${id}:${code}`)}, now() + interval '10 minutes')`;
  const t = rawDict[s.locale].mail;
  const sent = await sendMail({ kind: "account_code", to: s.email, subject: codeSubject(t.accountCodeSubject, code, (await getSettings()).brand.teamName), secret: true, ...(await renderMail({ title: t.accountCode, intro: t.accountCodeLead, code })) });
  if (!sent) throw new HttpError(503, "email_unavailable");
  (await cookies()).set(CHALLENGE, token, cookie(600));
  return { self: await sentToSelf(s.email) };
}

export type Verified = { email: string; next: "done" | "password"; hasPassword: boolean };
export async function verifyCode(code: string): Promise<Verified> {
  const jar = await cookies();
  const token = jar.get(CHALLENGE)?.value;
  if (!token) throw new HttpError(401, "code_expired");
  const id = sha256(token), sql = db();
  // counted before the comparison, so parallel guesses cannot pass the limit
  const [c] = await sql<{ email: string; purpose: "register" | "login" | "reset"; order_id: string | null; news: boolean; locale: Locale; code_hash: string }[]>`
    update account_challenges set attempts = attempts + 1
    where id = ${id} and expires_at > now() and attempts < 5 returning email, purpose, order_id, news, locale, code_hash`;
  if (!c) throw new HttpError(401, "code_expired");
  if (!safeEqual(c.code_hash, await hmac(`acode:${id}:${code}`))) throw new HttpError(401, "code_wrong");
  const used = await sql`delete from account_challenges where id = ${id}`;
  if (!used.count) throw new HttpError(401, "code_expired");

  jar.delete({ name: CHALLENGE, path: "/", secure: prod });

  // a new account and a forgotten password: the next step is choosing the password
  if (c.purpose === "reset" || (c.purpose === "register" && !c.order_id)) {
    await openGrant({ kind: c.purpose === "reset" ? "reset" : "signup", email: c.email, news: c.news, locale: c.locale });
    return { email: c.email, next: "password", hasPassword: false };
  }

  const panel = await isPanelEmail(c.email);
  let account: Account | undefined;
  if (c.purpose === "login") {
    [account] = await sql<Account[]>`update accounts set last_login_at = now() where email = ${c.email} returning id, email, locale, news, password_hash is not null as has_password`;
    if (!account && panel) account = await panelAccount(c.email, c.locale);
    if (!account) throw new HttpError(401, "code_wrong");
  } else {
    // connecting a request: the account appears at once, so the request is never left without it
    const [row] = await sql<(Account & { created: boolean })[]>`
      insert into accounts (email, locale, news, last_login_at) values (${c.email}, ${c.locale}, ${c.news}, now())
      on conflict (email) do update set last_login_at = now()
      returning id, email, locale, news, password_hash is not null as has_password, (xmax = 0) as created`;
    account = row;
    await linkOrder(account, c.order_id!, row.created);
  }
  await openSession(account.id);
  return { email: account.email, next: "done", hasPassword: panel || Boolean(account.has_password) };
}

type Grant = { kind: "signup" | "reset"; email: string; google_sub?: string | null; news: boolean; locale: Locale };
async function openGrant(g: Grant) {
  const sql = db(), token = randomToken();
  await sql`delete from account_grants where expires_at < now() or (email = ${g.email} and kind = ${g.kind})`;
  await sql`insert into account_grants (id, kind, email, google_sub, news, locale, expires_at)
            values (${sha256(token)}, ${g.kind}, ${g.email}, ${g.google_sub ?? null}, ${g.news}, ${g.locale}, now() + interval '30 minutes')`;
  (await cookies()).set(GRANT, token, cookie(1800));
}

/** Whose password is being chosen, for the page after Google. */
export async function pendingSignup(): Promise<string | null> {
  const token = (await cookies()).get(GRANT)?.value;
  if (!token) return null;
  await ensureDb();
  const [g] = await db()<{ email: string }[]>`select email from account_grants where id = ${sha256(token)} and kind = 'signup' and expires_at > now()`;
  return g?.email ?? null;
}

/** The last step of sign-up (the account is created here, with its password) and of a forgotten password. */
export async function finishPassword(password: string) {
  const jar = await cookies(), sql = db();
  const token = jar.get(GRANT)?.value;
  const hash = await hashPassword(password);
  const [g] = token ? await sql<Grant[]>`delete from account_grants where id = ${sha256(token)} and expires_at > now() returning kind, email, google_sub, news, locale` : [];
  jar.delete({ name: GRANT, path: "/", secure: prod });
  if (!g) throw new HttpError(401, "step_expired");
  // the address may have joined the panel while this page was open
  if (await isPanelEmail(g.email)) throw new HttpError(403, g.kind === "reset" ? "password_locked" : "account_exists");

  if (g.kind === "reset") {
    const [a] = await sql<Account[]>`update accounts set password_hash = ${hash}, last_login_at = now() where email = ${g.email} returning id, email, locale, news`;
    if (!a) throw new HttpError(404, "account_missing");
    await sql`delete from account_sessions where account_id = ${a.id}`; // every device signs in again
    await openSession(a.id);
    await logEvent("client", "account_password", { email: a.email });
    return { result: "reset" as const };
  }
  const [a] = await sql<Account[]>`
    insert into accounts (email, locale, news, google_sub, password_hash, last_login_at) values (${g.email}, ${g.locale}, ${g.news}, ${g.google_sub ?? null}, ${hash}, now())
    on conflict do nothing returning id, email, locale, news`;
  if (!a) throw new HttpError(409, "account_exists");
  await openSession(a.id);
  await welcome(a);
  return { result: "created" as const };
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
export async function passwordLogin(email: string, password: string, locale: Locale) {
  const sql = db();
  const [a] = await sql<{ id: string; password_hash: string | null }[]>`select id, password_hash from accounts where email = ${email}`;
  const [panel] = await sql<{ password_hash: string }[]>`select password_hash from admins where email = ${email} and is_owner and password_hash is not null`;
  if (panel) {
    if (!(await verifyPassword(password, panel.password_hash))) throw new HttpError(401, "login_wrong");
    return openSession((await panelAccount(email, locale)).id);
  }
  if (!a) { await verifyPassword(password, await dummy); throw new HttpError(401, "login_wrong"); }
  if (!a.password_hash) throw new HttpError(401, "no_password");
  if (!(await verifyPassword(password, a.password_hash))) throw new HttpError(401, "login_wrong");
  await sql`update accounts set last_login_at = now() where id = ${a.id}`;
  await openSession(a.id);
}

/** Creates or changes the password from the account page. A forgotten one is replaced through startCode("reset"). */
export async function setPassword(account: Account, next: string, current?: string) {
  if (await isPanelEmail(account.email)) throw new HttpError(403, "password_locked");
  const sql = db();
  const token = (await cookies()).get(SESSION)?.value ?? "";
  const [row] = await sql<{ password_hash: string | null }[]>`select password_hash from accounts where id = ${account.id}`;
  if (!row) throw new HttpError(401, "unauthorized");
  if (row.password_hash && (!current || !(await verifyPassword(current, row.password_hash)))) throw new HttpError(401, "password_current");
  await sql`update accounts set password_hash = ${await hashPassword(next)} where id = ${account.id}`;
  // other devices signed in with the old password are signed out
  await sql`delete from account_sessions where account_id = ${account.id} and id <> ${sha256(token)}`;
  await logEvent("client", "account_password", { email: account.email });
}

/**
 * After Google confirmed the Email. Sign-in works only with an existing account, sign-up only without one:
 * a new visitor chooses a password first, and the account is created with it.
 */
export async function googleSignIn(g: { sub: string; email: string; locale: Locale; mode: "login" | "register" }): Promise<"in" | "password" | "exists" | "missing"> {
  const sql = db();
  const [found] = await sql<{ id: string }[]>`select id from accounts where google_sub = ${g.sub} or email = ${g.email} order by (google_sub = ${g.sub}) desc nulls last limit 1`;
  const owner = !found && (await isPanelEmail(g.email));
  if (g.mode === "register") {
    if (found || owner) return "exists";
    await openGrant({ kind: "signup", email: g.email, google_sub: g.sub, news: true, locale: g.locale });
    return "password";
  }
  if (!found && !owner) return "missing";
  const id = found?.id ?? (await panelAccount(g.email, g.locale)).id;
  await sql`update accounts set google_sub = coalesce(google_sub, ${g.sub}), last_login_at = now() where id = ${id}`;
  await openSession(id);
  return "in";
}

/** Registration from the header, without a request yet. */
async function welcome(account: Account) {
  await notify("new_account", { email: account.email, number: "-" });
  await logEvent("client", "account_created", { email: account.email });
  after(async () => {
    const t = rawDict[account.locale].mail;
    await sendMail({ kind: "account_welcome", to: account.email, subject: t.welcome, ...(await renderMail({ title: t.welcome, intro: t.welcomeLead, button: { label: t.openAccount, url: `${siteUrl()}/${account.locale}/account` }, unsubscribe: { label: t.unsubscribe, url: `${siteUrl()}/api/unsubscribe?t=${await unsubscribeToken(account.id)}` } })) });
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
      ...(await renderMail({ title, intro: t.welcomeLead, rows: [[t.number, order.number]], button: { label: t.openChat, url: link }, footer: `${t.openAccount}: ${siteUrl()}/${account.locale}/account`, unsubscribe: { label: t.unsubscribe, url: `${siteUrl()}/api/unsubscribe?t=${await unsubscribeToken(account.id)}` } })),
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
