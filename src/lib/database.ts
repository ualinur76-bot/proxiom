import "server-only";
import { db } from "./db";
import { HttpError } from "./security";

// Read-only view of the database for the panel. Secrets never leave the server:
// sign-in codes, sessions and the generated key are not listed, password hashes are cut out
const tables: Record<string, string[]> = {
  orders: [], clients: [], accounts: ["password_hash", "google_sub"], messages: [], order_notes: [], reviews: [], newsletters: [],
  services: [], projects: [], content_items: [], socials: [], payment_methods: [], settings: [],
  notifications: [], events: [], email_log: ["html"], admins: ["password_hash"], rate_limits: ["key"],
};
const PAGE = 50;

export async function database(q: URLSearchParams) {
  const sql = db();
  const table = q.get("table");
  if (!table) {
    const counts = await Promise.all(Object.keys(tables).map(async (t) => {
      const [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from ${sql(t)}`;
      return { table: t, rows: n };
    }));
    return { tables: counts };
  }
  if (!Object.hasOwn(tables, table)) throw new HttpError(404, "not_found");
  const hidden = tables[table];
  const columns = (await sql<{ name: string; type: string }[]>`
    select column_name as name, data_type as type from information_schema.columns
    where table_schema = 'public' and table_name = ${table} order by ordinal_position`).filter((c) => !hidden.includes(c.name));
  const names = columns.map((c) => c.name);
  const sort = names.includes(q.get("sort") ?? "") ? q.get("sort")! : names.includes("created_at") ? "created_at" : names[0];
  const dir = q.get("dir") === "asc" ? sql`asc` : sql`desc`;
  const limit = q.get("all") === "1" ? 5000 : PAGE;
  const page = Math.max(1, Math.min(100_000, Number(q.get("page")) || 1));
  const search = (q.get("q") ?? "").trim().slice(0, 100);
  // the whole row as text: one search box for any column
  const where = search ? sql`where t::text ilike ${`%${search.replace(/[\\%_]/g, "\\$&")}%`}` : sql``;
  const [rows, [{ total }]] = await Promise.all([
    sql`select ${sql(names)} from ${sql(table)} t ${where} order by ${sql(sort)} ${dir} nulls last limit ${limit} offset ${(page - 1) * limit}`,
    sql<{ total: number }[]>`select count(*)::int total from ${sql(table)} t ${where}`,
  ]);
  return { table, columns, rows: [...rows], total, page, pages: Math.max(1, Math.ceil(total / limit)), sort, dir: q.get("dir") === "asc" ? "asc" : "desc" };
}
