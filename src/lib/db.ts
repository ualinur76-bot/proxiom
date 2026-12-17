import "server-only";
import postgres from "postgres";
import { connection, databaseUrl } from "@db/connection.mjs";

type Sql = postgres.Sql<{ bigint: number }>;
const store = globalThis as unknown as { __pxSql?: Sql };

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

/** postgres.js wants its own JSON type, plain objects are fine at runtime. */
export const json = (value: unknown) => db().json(value as postgres.JSONValue);
