import "server-only";
import postgres from "postgres";
import { connection, databaseUrl } from "@db/connection.mjs";
import { migrate, VERSION } from "@db/migrate-core.mjs";

type Sql = postgres.Sql<{ bigint: number }>;
const store = globalThis as unknown as { __pxSql?: Sql; __pxReady?: Promise<void> };

export const hasDatabase = () => Boolean(databaseUrl());

/** One small pool per function instance. Use the pooled URL from Neon or Supabase. */
export function db(): Sql {
  if (!store.__pxSql) {
    const raw = databaseUrl();
    if (!raw) throw new Error("DATABASE_URL is not set");
    const { url, options } = connection(raw);
    store.__pxSql = postgres(url, {
      ...options,
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
      // counters and identity ids fit into a JS number
      types: { bigint: { to: 20, from: [20], parse: Number, serialize: String } },
    }) as unknown as Sql;
  }
  return store.__pxSql;
}

/**
 * Brings the database to the version this code expects. One cheap query per instance;
 * the full migration runs only when the build could not do it (no variables at build time).
 */
export function ensureDb(): Promise<void> {
  if (!hasDatabase()) return Promise.resolve();
  store.__pxReady ??= (async () => {
    const sql = db();
    const [{ t }] = await sql<{ t: string | null }[]>`select to_regclass('public.meta')::text as t`;
    const [row] = t ? await sql<{ value: string }[]>`select value from meta where key = 'version'` : [];
    if (Number(row?.value ?? 0) < VERSION) await migrate(sql as unknown as postgres.Sql, { log: (m: string) => console.log(m) });
  })().catch((e) => {
    store.__pxReady = undefined;
    throw e;
  });
  return store.__pxReady;
}

/** postgres.js wants its own JSON type, plain objects are fine at runtime. */
export const json = (value: unknown) => db().json(value as postgres.JSONValue);
