import { needArea } from "@/lib/auth";
import { del } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { db, json } from "@/lib/db";
import { adminRoute, body, uuid } from "@/lib/http";
import { logEvent } from "@/lib/log";
import { isResource, resources, resourceSchemas } from "@/lib/resources";
import { HttpError } from "@/lib/security";

type P = { resource: string; id?: string[] };

function open(p: P) {
  if (!isResource(p.resource)) throw new HttpError(404, "not_found");
  const r = resources[p.resource] as { table: string; kind?: string };
  return { name: p.resource, table: r.table, kind: r.kind, id: p.id ? uuid(p.id[0] ?? "") : null };
}
const columns = (row: Record<string, unknown>) => ("i18n" in row ? { ...row, i18n: json(row.i18n) } : row) as Record<string, any>;

/** Uploaded pictures that nothing refers to any more are removed from Blob. */
async function cleanBlob(urls: string[]) {
  for (const url of urls.filter((u) => u.startsWith("https://"))) {
    const [used] = await db()`select 1 from projects where image_url = ${url} or cover_url = ${url} limit 1`;
    if (!used) await del(url).catch((e) => console.error("[blob] delete failed", e));
  }
}

export const GET = adminRoute<P>(async (_req, p, admin) => {
  needArea(admin, p.resource);
  const { table, kind } = open(p);
  const sql = db();
  return sql`select * from ${sql(table)} ${kind ? sql`where kind = ${kind}` : sql``} order by sort, id`.then((r) => [...r]);
});

export const POST = adminRoute<P>(async (req, p, admin) => {
  needArea(admin, p.resource);
  const { name, table, kind } = open(p);
  const row = columns(await body(req, resourceSchemas[name]));
  const sql = db();
  const [saved] = await sql`insert into ${sql(table)} ${sql(kind ? { ...row, kind } : row)} returning *`;
  await logEvent(admin.email, "content_created", { resource: name, id: saved.id });
  revalidatePath("/", "layout");
  return saved;
});

export const PUT = adminRoute<P>(async (req, p, admin) => {
  needArea(admin, p.resource);
  const { name, table, id } = open(p);
  if (!id) throw new HttpError(404, "not_found");
  const row = columns(await body(req, resourceSchemas[name]));
  const sql = db();
  const [before] = await sql`select * from ${sql(table)} where id = ${id}`;
  const [saved] = await sql`update ${sql(table)} set ${sql(row)} where id = ${id} returning *`;
  if (!saved) throw new HttpError(404, "not_found");
  // Projects point to a service by its address, so renaming has to follow
  if (name === "services" && before.slug !== saved.slug) await sql`update projects set service_slug = ${saved.slug} where service_slug = ${before.slug}`;
  if (name === "projects") await cleanBlob([before.image_url, before.cover_url].filter((u) => u !== saved.image_url && u !== saved.cover_url));
  await logEvent(admin.email, "content_updated", { resource: name, id });
  revalidatePath("/", "layout");
  return saved;
});

export const DELETE = adminRoute<P>(async (_req, p, admin) => {
  needArea(admin, p.resource);
  const { name, table, id } = open(p);
  if (!id) throw new HttpError(404, "not_found");
  const sql = db();
  const [gone] = await sql`delete from ${sql(table)} where id = ${id} returning *`;
  if (!gone) throw new HttpError(404, "not_found");
  if (name === "projects") await cleanBlob([gone.image_url, gone.cover_url]);
  await logEvent(admin.email, "content_deleted", { resource: name, id });
  revalidatePath("/", "layout");
});
