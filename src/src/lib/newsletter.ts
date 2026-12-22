import "server-only";
import { z } from "zod";
import { rawDict } from "@/i18n";
import { unsubscribeToken } from "./account";
import { db } from "./db";
import { siteUrl } from "./demo";
import { renderMail, sendMail } from "./email";
import type { Locale } from "./locale";
import { logEvent } from "./log";
import { text } from "./order-form";

export const letter = z.object({ subject: text(2, 150), body: text(5, 5000) });

export async function newsletterInfo() {
  const sql = db();
  const [[{ n }], history] = await Promise.all([
    sql<{ n: number }[]>`select count(*)::int n from accounts where news`,
    sql`select * from newsletters order by id desc limit 50`,
  ]);
  return { subscribers: n, history: [...history] };
}

/** Goes only to clients who confirmed their Email and agreed to news. Every letter has a one-click unsubscribe. */
export async function sendNewsletter(l: z.infer<typeof letter>, actor: string) {
  const sql = db();
  const people = await sql<{ id: string; email: string; locale: Locale }[]>`select id, email, locale from accounts where news order by created_at`;
  let sent = 0;
  for (const p of people) {
    const ok = await sendMail({
      kind: "newsletter", to: p.email, subject: l.subject,
      ...(await renderMail({ title: l.subject, intro: l.body, unsubscribe: { label: rawDict[p.locale].mail.unsubscribe, url: `${siteUrl()}/api/unsubscribe?t=${await unsubscribeToken(p.id)}` } })),
    });
    if (ok) sent++;
  }
  await sql`insert into newsletters (subject, body, recipients, sent, failed) values (${l.subject}, ${l.body}, ${people.length}, ${sent}, ${people.length - sent})`;
  await logEvent(actor, "newsletter_sent", { subject: l.subject, sent, recipients: people.length });
  return { recipients: people.length, sent };
}
