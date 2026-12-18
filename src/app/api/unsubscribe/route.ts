import { NextResponse } from "next/server";
import { unsubscribe } from "@/lib/account";
import { ensureDb } from "@/lib/db";

/** One click from a letter. The link is signed, so nobody can unsubscribe someone else. */
export async function GET(req: Request) {
  await ensureDb();
  const url = new URL(req.url);
  const done = await unsubscribe(url.searchParams.get("t") ?? "");
  return NextResponse.redirect(new URL(done ? `/${done.locale}/account?unsubscribed=1` : "/", url), 303);
}
