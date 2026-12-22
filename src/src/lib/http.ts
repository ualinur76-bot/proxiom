import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { getAdmin, type Admin } from "./auth";
import { ensureDb } from "./db";
import { HttpError } from "./security";

type Ctx<P> = { params: Promise<P> };

/** CSRF: browsers always send Origin with a mutation, and it has to be our own host. */
function assertSameOrigin(req: Request) {
  if (req.method === "GET") return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let ok = false;
  try {
    ok = Boolean(origin) && new URL(origin!).host === host;
  } catch {}
  if (!ok) throw new HttpError(403, "bad_origin");
}

async function run(req: Request, work: () => Promise<unknown>) {
  try {
    assertSameOrigin(req);
    await ensureDb();
    const data = await work();
    return NextResponse.json(data ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.code, fields: e.fields }, { status: e.status });
    if (e instanceof ZodError) return NextResponse.json({ error: "validation", fields: [...new Set(e.issues.map((i) => i.path.join(".")))] }, { status: 400 });
    if ((e as { code?: string })?.code === "23505") return NextResponse.json({ error: "duplicate" }, { status: 409 });
    console.error(`[api] ${req.method} ${new URL(req.url).pathname.replace(/[\w-]{43}/, "***")}`, e);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}

export const publicRoute = <P = object>(fn: (req: Request, params: P) => Promise<unknown>) =>
  (req: Request, ctx: Ctx<P>) => run(req, async () => fn(req, await ctx.params));

/** Every admin endpoint goes through here, the session is checked on the server each time. */
export const adminRoute = <P = object>(fn: (req: Request, params: P, admin: Admin) => Promise<unknown>) =>
  (req: Request, ctx: Ctx<P>) =>
    run(req, async () => {
      const admin = await getAdmin();
      if (!admin) throw new HttpError(401, "unauthorized");
      return fn(req, await ctx.params, admin);
    });

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T> {
  if (!req.headers.get("content-type")?.startsWith("application/json")) throw new HttpError(415, "json_only");
  const text = await req.text();
  if (text.length > 100_000) throw new HttpError(413, "too_large");
  try {
    return schema.parse(JSON.parse(text));
  } catch (e) {
    if (e instanceof SyntaxError) throw new HttpError(400, "bad_json");
    throw e;
  }
}

export function uuid(v: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v)) throw new HttpError(404, "not_found");
  return v;
}
