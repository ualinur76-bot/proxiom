import "server-only";
import { randomBytes } from "node:crypto";
import { getSettings } from "./content";
import { db } from "./db";
import { gmailCreds } from "./gmail";
import { siteUrl } from "./demo";
import { logEvent, notify } from "./log";
import { HttpError } from "./security";

export type Mail = { kind: string; to: string; subject: string; html: string; text: string; orderId?: string | null; secret?: boolean };

const env = process.env;
/** SMTP, for example Gmail with an app password: smtp.gmail.com, port 465. */
export const smtpReady = () => Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
const smtpFrom = () => (env.MAIL_FROM || env.SMTP_USER || "").replace(/^.*<([^>]+)>.*$/, "$1").trim();

export async function emailProvider() {
  if (await gmailCreds().catch(() => null)) return "gmail" as const;
  if (smtpReady()) return "smtp" as const;
  return env.RESEND_API_KEY && env.RESEND_FROM ? ("resend" as const) : null;
}

/** The mailbox letters leave from. Gmail files a letter to that same mailbox under "Sent", not "Inbox". */
export async function senderAddress() {
  const provider = await emailProvider();
  if (provider === "gmail") return (await gmailCreds().catch(() => null))?.sender ?? "";
  if (provider === "smtp") return smtpFrom().toLowerCase();
  return (env.RESEND_FROM ?? "").replace(/^.*<([^>]+)>.*$/, "$1").trim().toLowerCase();
}
export const sentToSelf = async (to: string) => to.trim().toLowerCase() === (await senderAddress());

async function viaSmtp(mail: Mail, fromName: string) {
  const { createTransport } = await import("nodemailer");
  const port = Number(env.SMTP_PORT) || 465;
  const transport = createTransport({
    host: env.SMTP_HOST!.trim(), port, secure: port === 465, requireTLS: port === 587,
    auth: { user: env.SMTP_USER!.trim(), pass: env.SMTP_PASS!.replace(/\s+/g, "") }, // Google shows app passwords in groups of 4
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  await transport.sendMail({ from: { name: clean(fromName).replace(/[<>"]/g, ""), address: smtpFrom() }, to: clean(mail.to), subject: clean(mail.subject), text: mail.text, html: mail.html });
}

const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim(); // no header injection
const word = (s: string) => `=?UTF-8?B?${Buffer.from(clean(s)).toString("base64")}?=`;
const b64 = (s: string) => (Buffer.from(s).toString("base64").match(/.{1,76}/g) ?? []).join("\r\n");

async function viaGmail(mail: Mail, fromName: string) {
  const g = (await gmailCreds())!;
  const auth = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ client_id: g.id, client_secret: g.secret, refresh_token: g.refresh, grant_type: "refresh_token" }),
  });
  const token = (await auth.json()) as { access_token?: string; error?: string };
  if (!token.access_token) throw new Error(`Gmail OAuth: ${token.error ?? auth.status}`);

  const edge = `px${randomBytes(12).toString("hex")}`;
  const raw = [
    `From: ${word(fromName)} <${clean(g.sender)}>`, `To: ${clean(mail.to)}`, `Subject: ${word(mail.subject)}`,
    "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${edge}"`, "",
    `--${edge}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(mail.text),
    `--${edge}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(mail.html),
    `--${edge}--`,
  ].join("\r\n");
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST", signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${token.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: Buffer.from(raw).toString("base64url") }),
  });
  if (!res.ok) throw new Error(`Gmail ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

async function viaResend(mail: Mail, fromName: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST", signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: `${clean(fromName).replace(/[<>"]/g, "")} <${env.RESEND_FROM}>`, to: [clean(mail.to)], subject: clean(mail.subject), html: mail.html, text: mail.text }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

/** Sends and records the result. Never throws: a mail failure must not lose an order. */
export async function sendMail(mail: Mail): Promise<boolean> {
  return !(await trySend(mail));
}

/** The same, returning the error text or null. */
async function trySend(mail: Mail): Promise<string | null> {
  let error: string | null = null;
  try {
    const provider = await emailProvider();
    if (!mail.to) throw new Error("Recipient is not set in Settings");
    if (!provider) throw new Error("Email is not connected: press Connect Gmail in Settings");
    const { brand } = await getSettings();
    await ({ gmail: viaGmail, smtp: viaSmtp, resend: viaResend }[provider])(mail, brand.teamName);
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  await db()`insert into email_log (kind, recipient, subject, html, body, order_id, status, error)
    values (${mail.kind}, ${mail.to}, ${mail.subject}, ${mail.secret ? null : mail.html}, ${mail.secret ? null : mail.text},
            ${mail.orderId ?? null}, ${error ? "failed" : "sent"}, ${error})`;
  if (error) {
    await notify("email_failed", { kind: mail.kind, to: mail.to, error }, mail.orderId ?? null);
    await logEvent("system", "email_failed", { kind: mail.kind, error });
  }
  return error;
}

/** Why a letter failed, as an error code the panel can explain. */
const reason = (e: string) =>
  /535|534|Invalid login|Username and Password not accepted|EAUTH|invalid_grant|unauthorized/i.test(e) ? "mail_auth"
  : /ETIMEDOUT|ECONNREFUSED|ENOTFOUND|ESOCKET|ECONNECTION|timeout/i.test(e) ? "mail_connect"
  : "email_unavailable";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Branded template. Names and contacts come from the database at the moment of sending. */
export async function renderMail(o: { title: string; intro?: string; rows?: [string, string][]; code?: string; button?: { label: string; url: string }; footer?: string; unsubscribe?: { label: string; url: string } }) {
  const { brand } = await getSettings();
  // contacts come from the same list as on the site: Settings, Contacts and social media
  const contact = (await db()<{ label: string }[]>`select label from socials where published and url <> '' order by sort, label`).map((r) => r.label);
  const font = "font-family:Geologica,'Segoe UI',Arial,sans-serif";
  const rows = (o.rows ?? []).filter(([, v]) => v);
  // Gmail shows "Copy code" in the inbox when it recognises a code, so the code stays one unbroken piece of text
  const codeLine = o.code ? `${o.title}: ${o.code}` : "";
  const preview = o.code ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(codeLine)}${"&nbsp;&zwnj;".repeat(60)}</div>` : "";
  const html = `<!doctype html><html><body style="margin:0;background:#e4eaf1;${font};color:#0e1a33">${preview}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e4eaf1"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff">
<tr><td style="background:#0e1a33;padding:22px 32px;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:.5px">${esc(brand.teamName).replace("X", '<span style="color:#ffce1f">X</span>')}</td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 14px;font-size:24px;line-height:1.25">${esc(o.title)}</h1>
${o.code ? `<p style="margin:6px 0 22px;padding:16px 20px;background:#eef2f6;font-size:36px;line-height:1.2;font-weight:800;letter-spacing:8px;text-align:center">${esc(o.code)}</p>` : ""}
${o.intro ? `<p style="margin:0 0 20px;font-size:16px;line-height:1.55;white-space:pre-line">${esc(o.intro)}</p>` : ""}
${rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">${rows
    .map(([k, v]) => `<tr><td style="padding:11px 16px 11px 0;border-top:1px solid #d5dde7;color:#526380;font-size:14px;vertical-align:top;width:150px">${esc(k)}</td><td style="padding:11px 0;border-top:1px solid #d5dde7;font-size:15px;line-height:1.5;white-space:pre-line;word-break:break-word">${esc(v)}</td></tr>`)
    .join("")}</table>` : ""}
${o.button ? `<a href="${esc(o.button.url)}" style="display:inline-block;background:#ffce1f;color:#0e1a33;font-size:16px;font-weight:700;text-decoration:none;padding:14px 24px">${esc(o.button.label)}</a>` : ""}
</td></tr><tr><td style="padding:18px 32px;background:#f4f7fa;color:#526380;font-size:13px;line-height:1.6">${o.footer ? `${esc(o.footer)}<br>` : ""}${[brand.teamName, ...contact].map(esc).join("<br>")}${o.unsubscribe ? `<br><br><a href="${esc(o.unsubscribe.url)}" style="color:#526380">${esc(o.unsubscribe.label)}</a>` : ""}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [codeLine || o.title, o.intro, ...rows.map(([k, v]) => `${k}: ${v}`), o.button && `${o.button.label}: ${o.button.url}`, o.footer, [brand.teamName, ...contact].join(", "), o.unsubscribe && `${o.unsubscribe.label}: ${o.unsubscribe.url}`].filter(Boolean).join("\n\n");
  return { html, text };
}

export const adminUrl = (path: string) => `${siteUrl()}/admin/${path}`;

/** The code goes first, so a phone never cuts it off in the list of letters. */
export const codeSubject = (template: string, code: string, team: string) => template.replace("{code}", code).replace("{team}", team);

export async function sendLoginCode(to: string, code: string) {
  const t = (await import("@/i18n")).rawDict[(await getSettings()).mail.locale].mail;
  const error = await trySend({ kind: "login_code", to, subject: codeSubject(t.codeSubject, code, (await getSettings()).brand.teamName), secret: true, ...(await renderMail({ title: t.codeTitle, intro: t.codeLead, code })) });
  if (error) throw new HttpError(503, reason(error));
}
