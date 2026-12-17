import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "./db";

function secret() {
  const s = process.env.AUTH_SECRET || "";
  if (s.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  return s;
}

export const hmac = (value: string) => createHmac("sha256", secret()).update(value).digest("base64url");
export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = () => randomBytes(32).toString("base64url");
export const sixDigits = () => randomInt(0, 1_000_000).toString().padStart(6, "0");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Client chat key: "<order id>.<signature>". Nothing secret is stored in the database,
 * and raising orders.chat_rev makes every previously issued link invalid.
 */
export const chatToken = (orderId: string, rev: number) => `${orderId}.${hmac(`chat:${orderId}:${rev}`)}`;

export async function orderIdFromToken(token: string): Promise<string | null> {
  const m = /^([0-9a-f-]{36})\.([\w-]{43})$/.exec(token);
  if (!m) return null;
  const [row] = await db()<{ chat_rev: number }[]>`select chat_rev from orders where id = ${m[1]}`;
  return row && safeEqual(token, chatToken(m[1], row.chat_rev)) ? m[1] : null;
}

export class HttpError extends Error {
  constructor(public status: number, public code: string, public fields?: string[]) {
    super(code);
  }
}

/** Fixed-window counter in PostgreSQL: shared by every serverless instance. */
export async function rateLimit(key: string, limit: number, seconds: number) {
  const sql = db();
  const [row] = await sql<{ count: number }[]>`
    insert into rate_limits (key, count, reset_at) values (${sha256(key)}, 1, now() + make_interval(secs => ${seconds}))
    on conflict (key) do update set
      count = case when rate_limits.reset_at < now() then 1 else rate_limits.count + 1 end,
      reset_at = case when rate_limits.reset_at < now() then excluded.reset_at else rate_limits.reset_at end
    returning count`;
  if (randomInt(0, 100) === 0) await sql`delete from rate_limits where reset_at < now()`;
  if (row.count > limit) throw new HttpError(429, "rate_limited");
}

/** Vercel overwrites this header at the edge, so a visitor cannot forge it there. */
export const clientIp = (req: Request) =>
  req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
