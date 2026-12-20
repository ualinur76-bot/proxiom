import "server-only";
import { cookies } from "next/headers";
import { after } from "next/server";
import { fill, rawDict } from "@/i18n";
import { getSettings } from "./content";
import { db, ensureDb } from "./db";
import { siteUrl } from "./demo";
import { adminUrl, renderMail, sendMail } from "./email";
import type { Locale } from "./locale";
import { logEvent, notify } from "./log";
import { chatPath, type Order } from "./orders";
import { hmac, HttpError, randomToken, safeEqual, sha256, sixDigits } from "./security";

// Client accounts: an Email confirmed with a one-time code. No passwords to forget or leak
const prod = process.env.NODE_ENV === "production";
const SESSION = prod ? "__Host-px_account" : "px_account";
const CHALLENGE = prod ? "__Host-px_acode" : "px_acode";
const DAYS = 30;
export const FLAG = "px_in";
// Lax, so a link from a letter opens the account already signed in
const cookie = (maxAge: number) => ({ httpOnly: true, secure: prod, sameSite: "lax" as const, path: "/", maxAge });

export type Account = { id: string; email: string; locale: Locale; news: boolean };

type Start = { email: string; purpose: "register" | "login"; orderId?: string; news?: boolean; locale: Locale };

/** Sends a 6-digit code. For login the letter goes out only if the account exists, the answer is the same either way. */
export async function startCode(s: Start) {
  const sql = db();
  const token = randomToken(), code = sixDigits(), id = sha256(token);
  await sql`delete from account_challenges where expires_at < now() or (email = ${s.email} and purpose = ${s.purpose})`;
  await sql`insert into account_challenges (id, email, purpose, order_id, news, locale, code_hash, expires_at)
            values (${id}, ${s.email}, ${s.purpose}, ${s.orderId ?? null}, ${s.news ?? false}, ${s.locale}, ${await hmac(`acode:${id}:${code}`)}, now() + interval '10 minutes')`;
  const [exists] = await sql`select 1 from accounts where email = ${s.email}`;
  if (s.purpose === "register" || exists) {
    const t = rawDict[s.locale].mail;
    const sent = await sendMail({ kind: "account_code", to: s.email, subject: t.accountCode, secret: true, ...(await renderMail({ title: t.accountCode, intro: t.accountCodeLead, code })) });
    if (!sent && s.purpose === "register") throw new HttpError(503, "email_unavailable");
  }
  (await cookies()).set(CHALLENGE, token, cookie(600));
}

export async function verifyCode(code: string): Promise<Account> {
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
    [account] = await sql<Account[]>`update accounts set last_login_at = now() where email = ${c.email} returning id, email, locale, news`;
    if (!account) throw new HttpError(401, "code_wrong");
  } else {
    const [row] = await sql<(Account & { created: boolean })[]>`
      insert into accounts (email, locale, news, last_login_at) values (${c.email}, ${c.locale}, ${c.news}, now())
      on conflict (email) do update set news = accounts.news or excluded.news, last_login_at = now()
      returning id, email, locale, news, (xmax = 0) as created`;
    account = row;
    created = row.created;
    if (c.order_id) await linkOrder(account, c.order_id, created);
    else if (created) await welcome(account);
  }

  const session = randomToken();
  await sql`delete from account_sessions where expires_at < now()`;
  await sql`insert into account_sessions (id, account_id, expires_at) values (${sha256(session)}, ${account.id}, now() + make_interval(days => ${DAYS}))`;
  jar.delete({ name: CHALLENGE, path: "/", secure: prod });
  jar.set(SESSION, session, cookie(DAYS * 86400));
  // not a secret, only tells the static header to show "Account" instead of "Sign up / Sign in"
  jar.set(FLAG, "1", { ...cookie(DAYS * 86400), httpOnly: false });
  return account;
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
  const [row] = await db()<Account[]>`select a.id, a.email, a.locale, a.news from account_sessions s join accounts a on a.id = s.account_id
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
