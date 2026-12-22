import { revalidatePath } from "next/cache";
import { z } from "zod";
import { rawDict } from "@/i18n";
import { changePassword, needArea, PERMS } from "@/lib/auth";
import { inviteMember, listTeam } from "@/lib/team";
import { emailField } from "@/lib/order-form";
import { getSettings } from "@/lib/content";
import { db, json } from "@/lib/db";
import { emailProvider, renderMail, sendMail } from "@/lib/email";
import { adminRoute, body } from "@/lib/http";
import { logEvent } from "@/lib/log";
import { statuses } from "@/lib/order-form";
import { settingsSchemas, type SettingsKey } from "@/lib/resources";
import { HttpError } from "@/lib/security";
import { uploadImage } from "@/lib/upload";
import { gmailStatus } from "@/lib/gmail";
import { database } from "@/lib/database";
import { letter, newsletterInfo, sendNewsletter } from "@/lib/newsletter";

type P = { section: string };
const PAGE = 25;

async function overview() {
  const sql = db();
  const [[totals], days, types] = await Promise.all([
    sql`select
      (select count(*) from orders) as orders,
      (select count(*) from clients where created_at > now() - interval '30 days') as clients,
      (select count(*) from orders where status in ('in_progress', 'waiting', 'agreement')) as active,
      (select count(*) from orders where status = 'done') as done,
      (select count(*) from messages where sender = 'client' and read_at is null) as unread,
      (select count(*) from reviews where status = 'approved') as reviews`,
    sql`select to_char(d, 'YYYY-MM-DD') as day, count(o.id) as n
        from generate_series((now() at time zone 'Asia/Almaty')::date - 29, (now() at time zone 'Asia/Almaty')::date, '1 day') d
        left join orders o on (o.created_at at time zone 'Asia/Almaty')::date = d::date group by d order by d`,
    sql`select coalesce(s.i18n, jsonb_build_object('ru', jsonb_build_object('title', max(o.service_title)))) as i18n, count(*) as n
        from orders o left join services s on s.slug = o.service_slug group by o.service_slug, s.i18n order by n desc`,
  ]);
  return { totals, days: [...days], types: [...types], mailReady: Boolean(await emailProvider()), blobReady: Boolean(process.env.BLOB_READ_WRITE_TOKEN) };
}

async function badges() {
  const [row] = await db()`select
    (select count(*) from orders where status = 'new') as orders,
    (select count(*) from messages where sender = 'client' and read_at is null) as chats,
    (select count(*) from reviews where status = 'pending') as reviews,
    (select count(*) from notifications where read_at is null) as notifications`;
  return row;
}

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

async function orders(q: URLSearchParams) {
  const sql = db();
  const search = (q.get("q") ?? "").trim().slice(0, 100), digits = search.replace(/\D/g, "");
  const status = z.enum(statuses).safeParse(q.get("status")).data, type = q.get("type") ?? "";
  const page = Math.max(1, Math.min(10_000, Number(q.get("page")) || 1));
  const sort = { created: sql`o.created_at`, updated: sql`o.updated_at`, name: sql`lower(o.name)`, status: sql`o.status` }[q.get("sort") ?? "created"] ?? sql`o.created_at`;
  const where = sql`where true
    ${status ? sql`and o.status = ${status}` : sql``} ${type ? sql`and o.service_slug = ${type}` : sql``}
    ${search ? sql`and (o.number ilike ${like(search)} or o.name ilike ${like(search)} or o.email ilike ${like(search)} or o.description ilike ${like(search)} ${digits.length >= 3 ? sql`or o.phone like ${like(digits)}` : sql``})` : sql``}`;
  const [rows, [{ total }]] = await Promise.all([
    sql`select o.id, o.number, o.name, o.phone, o.service_slug, o.service_title, o.budget, o.status, o.created_at,
        (select count(*) from messages m where m.order_id = o.id and m.sender = 'client' and m.read_at is null) as unread
        from orders o ${where} order by ${sort} ${q.get("dir") === "asc" ? sql`asc` : sql`desc`}, o.id limit ${PAGE} offset ${(page - 1) * PAGE}`,
    sql`select count(*) as total from orders o ${where}`,
  ]);
  return { rows: [...rows], total, page, pages: Math.max(1, Math.ceil(total / PAGE)) };
}

async function clients(q: URLSearchParams) {
  const sql = db();
  const search = (q.get("q") ?? "").trim().slice(0, 100), digits = search.replace(/\D/g, "");
  return sql`select c.*, a.email as account_email, a.news, count(o.id) as orders, max(o.created_at) as last_order
    from clients c left join orders o on o.client_id = c.id left join accounts a on a.id = c.account_id
    ${search ? sql`where c.name ilike ${like(search)} or c.email ilike ${like(search)} ${digits.length >= 3 ? sql`or c.phone like ${like(digits)}` : sql``}` : sql``}
    group by c.id, a.email, a.news order by c.created_at desc limit 300`.then((r) => [...r]);
}

async function chats(q: URLSearchParams) {
  const sql = db();
  const search = (q.get("q") ?? "").trim().slice(0, 100);
  return sql`select o.id, o.number, o.name, o.status, l.body as last, l.sender as last_sender, l.created_at as last_at,
      (select count(*) from messages m where m.order_id = o.id and m.sender = 'client' and m.read_at is null) as unread
    from orders o join lateral (select body, sender, created_at from messages where order_id = o.id order by id desc limit 1) l on true
    ${search ? sql`where o.name ilike ${like(search)} or o.number ilike ${like(search)} or exists (select 1 from messages m where m.order_id = o.id and m.body ilike ${like(search)})` : sql``}
    order by l.created_at desc limit 200`.then((r) => [...r]);
}

export const GET = adminRoute<P>(async (req, { section }, admin) => {
  needArea(admin, section);
  const q = new URL(req.url).searchParams, sql = db();
  switch (section) {
    case "overview": return overview();
    case "badges": return badges();
    case "team": return { members: await listTeam(), me: { id: admin.id, owner: admin.owner, perms: admin.owner ? PERMS : admin.perms } };
    case "orders": return orders(q);
    case "clients": return clients(q);
    case "chats": return chats(q);
    case "reviews": return sql`select * from reviews order by (status = 'pending') desc, created_at desc limit 300`.then((r) => [...r]);
    case "notifications": return sql`select * from notifications order by id desc limit 100`.then((r) => [...r]);
    case "settings": return { ...(await getSettings()), gmail: await gmailStatus() };
    case "events": return sql`select * from events order by id desc limit 200`.then((r) => [...r]);
    case "newsletter": return newsletterInfo();
    case "db": return database(q);
    case "emails": return sql`select id, kind, recipient, subject, status, error, created_at, (html is not null) as can_retry from email_log order by id desc limit 200`.then((r) => [...r]);
  }
  throw new HttpError(404, "not_found");
});

const member = z.object({ name: z.string().trim().max(80).default(""), perms: z.array(z.enum(PERMS)).max(PERMS.length) });
const password = z.object({ current: z.string().min(1).max(200), next: z.string().min(12).max(200) });

export const POST = adminRoute<P>(async (req, { section }, admin) => {
  needArea(admin, section);
  const sql = db();
  switch (section) {
    case "upload": return uploadImage(req, admin.email);
    case "team": return inviteMember(admin, await body(req, member.extend({ email: emailField })));
    case "newsletter": return sendNewsletter(await body(req, letter), admin.email);
    case "notifications": return void (await sql`update notifications set read_at = now() where read_at is null`);
    case "password": {
      const p = await body(req, password);
      await changePassword(admin, p.current, p.next);
      await logEvent(admin.email, "password_changed");
      return;
    }
    case "test-email": {
      const { mail } = await getSettings();
      const t = rawDict[mail.locale].mail;
      const sent = await sendMail({ kind: "test", to: mail.notifyTo, subject: t.test, ...(await renderMail({ title: t.test, intro: t.testLead })) });
      if (!sent) throw new HttpError(502, "email_unavailable");
      return;
    }
    case "retry-email": {
      const { id } = await body(req, z.object({ id: z.number().int().positive() }));
      const [m] = await sql`select * from email_log where id = ${id} and status = 'failed' and html is not null`;
      if (!m) throw new HttpError(404, "not_found");
      // Team letters follow the current address from Settings, not the old one
      const to = m.kind.endsWith("_team") || m.kind === "test" ? (await getSettings()).mail.notifyTo : m.recipient;
      const sent = await sendMail({ kind: m.kind, to, subject: m.subject, html: m.html, text: m.body ?? "", orderId: m.order_id });
      if (!sent) throw new HttpError(502, "email_unavailable");
      return;
    }
  }
  throw new HttpError(404, "not_found");
});

export const PUT = adminRoute<P>(async (req, { section }, admin) => {
  needArea(admin, section);
  if (section !== "settings") throw new HttpError(404, "not_found");
  const { key, value } = await body(req, z.object({ key: z.enum(Object.keys(settingsSchemas) as [SettingsKey, ...SettingsKey[]]), value: z.unknown() }));
  const clean = settingsSchemas[key].parse(value);
  await db()`insert into settings (key, value) values (${key}, ${json(clean)}) on conflict (key) do update set value = excluded.value, updated_at = now()`;
  await logEvent(admin.email, "settings_updated", { key });
  revalidatePath("/", "layout");
  return clean;
});
