import "server-only";
import { after } from "next/server";
import { fill, rawDict } from "@/i18n";
import { getSettings, type PaymentMethod, type Service } from "./content";
import { db } from "./db";
import { siteUrl } from "./demo";
import { adminUrl, renderMail, sendMail } from "./email";
import { intl, pick, type Locale } from "./locale";
import { logEvent, notify } from "./log";
import { buildMessage, quizAnswers, showPhone, type ContactMethod, type OrderInput, type Status } from "./order-form";
import { chatToken, HttpError } from "./security";

export type Order = {
  id: string; number: string; client_id: string; service_slug: string; service_title: string; name: string; phone: string; email: string;
  description: string; budget: string; contact_method: ContactMethod; locale: Locale; email_consent: boolean;
  status: Status; payment_visible: boolean; quiz: number[]; chat_rev: number; created_at: Date; updated_at: Date;
};
export type Message = { id: number; sender: "client" | "admin"; body: string; created_at: Date; read_at: Date | null };

export const chatPath = async (o: Pick<Order, "id" | "chat_rev" | "locale">) => `/${o.locale}/order/${await chatToken(o.id, o.chat_rev)}`;
const when = (d: Date, l: Locale) => new Intl.DateTimeFormat(intl[l], { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Almaty" }).format(d);

export async function createOrder(input: OrderInput, accountId: string | null = null) {
  const sql = db();
  const [service] = await sql<Service[]>`select * from services where slug = ${input.serviceSlug} and published`;
  if (!service) throw new HttpError(400, "validation", ["serviceSlug"]);
  const settings = await getSettings();
  const ruText = pick(service.i18n, "ru");
  const quiz = input.quiz.length === rawDict.ru.quiz.q.length ? input.quiz : []; // only a finished quiz
  const message = buildMessage(rawDict[input.locale].order, settings.brand.teamName, pick(service.i18n, input.locale).messageName, input, quizAnswers(rawDict[input.locale].quiz.q, quiz));

  const order = await sql.begin(async (tx) => {
    // Same phone means the same client. A client who registered an Email gets letters for new requests too
    const [client] = await tx<{ id: string; email: string | null }[]>`
      with c as (insert into clients (name, phone, account_id) values (${input.name}, ${input.phone}, ${accountId})
                 on conflict (phone) do update set account_id = coalesce(clients.account_id, excluded.account_id) returning id, account_id)
      select c.id, a.email from c left join accounts a on a.id = c.account_id`;
    const email = client.email ?? "";
    const [o] = await tx<Order[]>`
      insert into orders (client_id, service_slug, service_title, name, phone, email, description, budget, contact_method, locale, email_consent, quiz)
      values (${client.id}, ${service.slug}, ${ruText.title}, ${input.name}, ${input.phone}, ${email}, ${input.description}, ${input.budget},
              ${input.contactMethod}, ${input.locale}, ${Boolean(email)}, ${tx.json(quiz)}) returning *`;
    await tx`insert into messages (order_id, sender, body) values (${o.id}, 'client', ${message})`;
    return o;
  });
  await notify("new_order", { number: order.number, name: order.name }, order.id);
  await logEvent("client", "order_created", { number: order.number });

  after(async () => {
    const lang = settings.mail.locale, t = rawDict[lang], url = siteUrl();
    const title = fill(t.mail.orderTeam, { number: order.number });
    await sendMail({
      kind: "order_team", to: settings.mail.notifyTo, subject: `${title}: ${pick(service.i18n, lang).title}`, orderId: order.id,
      ...(await renderMail({
        title,
        rows: [
          [t.mail.number, order.number], [t.mail.date, when(order.created_at, lang)], [t.chat.type, pick(service.i18n, lang).title], [t.order.name, order.name],
          [t.order.phone, showPhone(order.phone)], [t.mail.email, order.email], [t.order.description, order.description], [t.order.budget, order.budget],
          [t.order.method, t.order.methods[order.contact_method]],
          ...quizAnswers(t.quiz.q, order.quiz),
        ],
        button: { label: t.mail.openPanel, url: adminUrl(`orders/${order.id}`) },
      })),
    });
    if (order.email_consent && settings.mail.clientConfirm) {
      const c = rawDict[order.locale], heading = fill(c.mail.orderClient, { number: order.number });
      await sendMail({
        kind: "order_client", to: order.email, subject: heading, orderId: order.id,
        ...(await renderMail({ title: heading, intro: c.mail.orderClientLead, rows: [[c.chat.type, pick(service.i18n, order.locale).title], [c.mail.date, when(order.created_at, order.locale)]], button: { label: c.mail.openChat, url: url + (await chatPath(order)) }, footer: c.mail.auto })),
      });
    }
  });
  return { number: order.number, chat: await chatPath(order), registered: order.email_consent };
}

export async function getOrder(id: string) {
  const [o] = await db()<Order[]>`select * from orders where id = ${id}`;
  if (!o) throw new HttpError(404, "not_found");
  return o;
}

/** Reading the conversation marks the other side's messages as read. */
export async function readMessages(orderId: string, reader: Message["sender"]) {
  const sql = db();
  await sql`update messages set read_at = now() where order_id = ${orderId} and sender <> ${reader} and read_at is null`;
  if (reader === "admin") await sql`update notifications set read_at = now() where order_id = ${orderId} and kind = 'new_message' and read_at is null`;
  return sql<Message[]>`select id, sender, body, created_at, read_at from messages where order_id = ${orderId} order by id desc limit 300`.then((r) => [...r].reverse());
}

/** The team gets at most one letter per conversation in 5 minutes, otherwise a live chat floods the inbox. */
async function recentlyMailed(orderId: string, kind: string) {
  const [r] = await db()`select 1 from email_log where order_id = ${orderId} and kind = ${kind} and status = 'sent' and created_at > now() - interval '5 minutes' limit 1`;
  return Boolean(r);
}

export async function addMessage(order: Order, sender: Message["sender"], text: string) {
  const sql = db();
  await sql`insert into messages (order_id, sender, body) values (${order.id}, ${sender}, ${text})`;
  await sql`update orders set updated_at = now() where id = ${order.id}`;
  if (sender === "client") {
    const [open] = await sql`select 1 from notifications where order_id = ${order.id} and kind = 'new_message' and read_at is null limit 1`;
    if (!open) await notify("new_message", { number: order.number, name: order.name }, order.id);
  }
  after(async () => {
    const settings = await getSettings();
    if (sender === "client") {
      if (await recentlyMailed(order.id, "message_team")) return;
      const t = rawDict[settings.mail.locale], title = fill(t.mail.messageTeam, { number: order.number });
      await sendMail({ kind: "message_team", to: settings.mail.notifyTo, subject: title, orderId: order.id, ...(await renderMail({ title, intro: text, rows: [[t.order.name, order.name], [t.order.phone, showPhone(order.phone)]], button: { label: t.mail.openPanel, url: adminUrl(`chats/${order.id}`) } })) });
    } else if (order.email_consent) {
      // every reply of the team reaches the client's mailbox
      const t = rawDict[order.locale], title = fill(t.mail.messageClient, { number: order.number });
      await sendMail({ kind: "message_client", to: order.email, subject: title, orderId: order.id, ...(await renderMail({ title, intro: text, button: { label: t.mail.openChat, url: siteUrl() + (await chatPath(order)) }, footer: t.mail.auto })) });
    }
  });
}

export async function setStatus(order: Order, status: Status, actor: string) {
  if (order.status === status) return;
  await db()`update orders set status = ${status}, updated_at = now() where id = ${order.id}`;
  await notify("status_changed", { number: order.number, from: order.status, to: status }, order.id);
  await logEvent(actor, "order_status", { number: order.number, from: order.status, to: status });
  if (order.email_consent) after(async () => {
    const t = rawDict[order.locale], title = fill(t.mail.statusClient, { number: order.number, status: t.status[status] });
    await sendMail({ kind: "status_client", to: order.email, subject: title, orderId: order.id, ...(await renderMail({ title, button: { label: t.mail.openChat, url: siteUrl() + (await chatPath(order)) }, footer: t.mail.auto })) });
  });
}

/** Payment details leave the server only after an administrator opened them for this order. */
export async function paymentFor(order: Order) {
  if (!order.payment_visible) return null;
  const methods = await db()<PaymentMethod[]>`select id, label, value, note from payment_methods where published order by sort, label`;
  const { payment } = await getSettings();
  return { note: payment.note[order.locale] || payment.note.ru, methods: [...methods] };
}
