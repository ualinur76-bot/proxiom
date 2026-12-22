import "server-only";
import { db } from "./db";

// Gmail through OAuth 2.0. Vercel holds only the client id and secret; the panel's
// "Connect Gmail" button stores the mailbox's refresh token in the database
const env = process.env;
export const SCOPE = "openid email https://www.googleapis.com/auth/gmail.send";
// GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET work too: the same OAuth client under another name
const clientId = () => (env.GMAIL_CLIENT_ID || env.GOOGLE_CLIENT_ID || "").trim();
const clientSecret = () => (env.GMAIL_CLIENT_SECRET || env.GOOGLE_CLIENT_SECRET || "").trim();
export const gmailClient = () => (clientId() && clientSecret() ? { id: clientId(), secret: clientSecret() } : null);
export const redirectUri = (origin: string) => `${origin}/api/gmail/callback`;

export type GmailCreds = { id: string; secret: string; refresh: string; sender: string };

export async function gmailCreds(): Promise<GmailCreds | null> {
  const client = gmailClient();
  if (!client) return null;
  if (env.GMAIL_REFRESH_TOKEN && env.GMAIL_SENDER) return { ...client, refresh: env.GMAIL_REFRESH_TOKEN, sender: env.GMAIL_SENDER };
  const rows = await db()<{ key: string; value: string }[]>`select key, value from meta where key in ('gmail_refresh', 'gmail_sender')`;
  const get = (k: string) => rows.find((r) => r.key === k)?.value;
  const refresh = get("gmail_refresh"), sender = get("gmail_sender");
  return refresh && sender ? { ...client, refresh, sender } : null;
}

export function authUrl(origin: string, state: string, hint?: string) {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: gmailClient()!.id, redirect_uri: redirectUri(origin), response_type: "code", scope: SCOPE, state,
    access_type: "offline", prompt: "consent", include_granted_scopes: "true", ...(hint ? { login_hint: hint } : {}),
  }).toString();
  return u.toString();
}

/** Exchanges the code from Google for a long-lived refresh token and the mailbox address. */
export async function exchange(origin: string, code: string) {
  const client = gmailClient()!;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, code, redirect_uri: redirectUri(origin), grant_type: "authorization_code" }),
  });
  const t = (await r.json()) as { refresh_token?: string; id_token?: string; scope?: string; error?: string };
  if (!t.refresh_token || !t.id_token) throw new Error(t.error ?? "no_refresh_token");
  if (!t.scope?.includes("gmail.send")) throw new Error("scope_denied");
  // the token comes straight from Google over TLS, its payload can be read as is
  const claims = JSON.parse(Buffer.from(t.id_token.split(".")[1], "base64url").toString()) as { email?: string; email_verified?: boolean };
  if (!claims.email || !claims.email_verified) throw new Error("no_email");
  return { refresh: t.refresh_token, sender: claims.email.toLowerCase() };
}

export async function saveGmail(c: { refresh: string; sender: string }) {
  const sql = db();
  for (const [k, v] of [["gmail_refresh", c.refresh], ["gmail_sender", c.sender]]) {
    await sql`insert into meta (key, value) values (${k}, ${v}) on conflict (key) do update set value = excluded.value`;
  }
}

export async function gmailStatus() {
  const creds = await gmailCreds().catch(() => null);
  const smtp = env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS ? (env.MAIL_FROM || env.SMTP_USER).replace(/^.*<([^>]+)>.*$/, "$1").trim() : "";
  return { client: Boolean(gmailClient()), sender: creds?.sender ?? "", fromEnv: Boolean(env.GMAIL_REFRESH_TOKEN && env.GMAIL_SENDER), smtp };
}
