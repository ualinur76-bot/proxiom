import "server-only";
import { gmailClient } from "./gmail";

// "Continue with Google" for client accounts. The same OAuth client as the Gmail connection,
// with its own redirect address: https://<site>/api/account/google
export const googleReady = () => Boolean(gmailClient());
export const accountRedirect = (origin: string) => `${origin}/api/account/google`;

export function googleAuthUrl(origin: string, state: string, hint?: string) {
  const client = gmailClient()!;
  const q = new URLSearchParams({
    client_id: client.id, redirect_uri: accountRedirect(origin), response_type: "code",
    scope: "openid email profile", state, prompt: "select_account", access_type: "online",
    ...(hint && { login_hint: hint }),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/** Trades the code for the verified Email. The ID token comes straight from Google over TLS, so its claims are checked, not its signature. */
export async function googleIdentity(origin: string, code: string) {
  const client = gmailClient()!;
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, code, redirect_uri: accountRedirect(origin), grant_type: "authorization_code" }),
  });
  const t = (await r.json()) as { id_token?: string; error?: string; error_description?: string };
  if (!t.id_token) throw new Error(`${t.error ?? "no_id_token"} ${t.error_description ?? ""}`.trim());
  const c = JSON.parse(Buffer.from(t.id_token.split(".")[1], "base64url").toString()) as { sub?: string; email?: string; email_verified?: boolean | string; aud?: string; iss?: string; exp?: number };
  if (c.aud !== client.id || !["accounts.google.com", "https://accounts.google.com"].includes(c.iss ?? "") || !c.exp || c.exp * 1000 < Date.now()) throw new Error("bad_token");
  if (!c.sub || !c.email || !(c.email_verified === true || c.email_verified === "true")) throw new Error("no_email");
  return { sub: c.sub, email: c.email.trim().toLowerCase() };
}
