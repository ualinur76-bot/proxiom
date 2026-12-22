import { needArea } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { adminRoute, body, uuid } from "@/lib/http";
import { logEvent } from "@/lib/log";
import { rawDict } from "@/i18n";
import { locales } from "@/lib/locale";
import { messageSchema, quizAnswers, statuses, text } from "@/lib/order-form";
import { addMessage, chatPath, getOrder, readMessages, setStatus } from "@/lib/orders";
import { HttpError } from "@/lib/security";
import { siteUrl } from "@/lib/demo";
import { removeMember, resendInvite, updateMember } from "@/lib/team";
import { PERMS } from "@/lib/auth";

type P = { section: string; id: string };

async function orderDetails(id: string) {
  const order = await getOrder(id);
  const notes = await db()`select id, body, created_at from order_notes where order_id = ${id} order by created_at desc`;
  // the picked quiz options in every panel language
  const quizText = Object.fromEntries(locales.map((l) => [l, quizAnswers(rawDict[l].quiz.q, order.quiz)]));
  return { ...order, notes: [...notes], quizText, chatUrl: siteUrl() + (await chatPath(order)) };
}

export const GET = adminRoute<P>(async (_req, { section, id }, admin) => {
  needArea(admin, section);
  if (section === "orders") return orderDetails(uuid(id));
  if (section === "chats") return { order: await orderDetails(uuid(id)), messages: await readMessages(id, "admin") };
  throw new HttpError(404, "not_found");
});

export const POST = adminRoute<P>(async (req, { section, id }, admin) => {
  needArea(admin, section);
  if (section === "team") return resendInvite(admin, uuid(id));
  const order = await getOrder(uuid(id));
  if (section === "chats") {
    await addMessage(order, "admin", (await body(req, messageSchema)).body);
    return { messages: await readMessages(id, "admin") };
  }
  if (section === "orders") {
    await db()`insert into order_notes (order_id, body) values (${id}, ${(await body(req, z.object({ note: text(1, 2000) }))).note})`;
    await logEvent(admin.email, "note_added", { number: order.number });
    return orderDetails(id);
  }
  throw new HttpError(404, "not_found");
});

const orderPatch = z.object({ status: z.enum(statuses).optional(), payment_visible: z.boolean().optional(), resetLink: z.literal(true).optional() });

export const PATCH = adminRoute<P>(async (req, { section, id }, admin) => {
  needArea(admin, section);
  if (section === "team") {
    const m = await body(req, z.object({ name: z.string().trim().max(80).default(""), perms: z.array(z.enum(PERMS)).max(PERMS.length) }));
    return updateMember(admin, uuid(id), m);
  }
  const sql = db();
  uuid(id);
  if (section === "orders") {
    const order = await getOrder(id), patch = await body(req, orderPatch);
    if (patch.status) await setStatus(order, patch.status, admin.email);
    if (patch.payment_visible !== undefined) {
      await sql`update orders set payment_visible = ${patch.payment_visible}, updated_at = now() where id = ${id}`;
      await logEvent(admin.email, patch.payment_visible ? "payment_shown" : "payment_hidden", { number: order.number });
    }
    if (patch.resetLink) {
      await sql`update orders set chat_rev = chat_rev + 1 where id = ${id}`;
      await logEvent(admin.email, "chat_link_reset", { number: order.number });
    }
    return orderDetails(id);
  }
  if (section === "reviews") {
    const { status } = await body(req, z.object({ status: z.enum(["pending", "approved", "rejected"]) }));
    const [r] = await sql`update reviews set status = ${status} where id = ${id} returning *`;
    if (!r) throw new HttpError(404, "not_found");
    await logEvent(admin.email, "review_status", { name: r.name, status });
    revalidatePath("/", "layout");
    return r;
  }
  throw new HttpError(404, "not_found");
});

export const DELETE = adminRoute<P>(async (_req, { section, id }, admin) => {
  needArea(admin, section);
  if (section === "team") return removeMember(admin, uuid(id));
  const sql = db();
  uuid(id);
  if (section === "orders") {
    const order = await getOrder(id);
    await sql`delete from orders where id = ${id}`;
    await logEvent(admin.email, "order_deleted", { number: order.number });
  } else if (section === "clients") {
    const r = await sql`delete from clients where id = ${id}`;
    if (!r.count) throw new HttpError(404, "not_found");
    await logEvent(admin.email, "client_deleted", { id });
  } else if (section === "reviews") {
    const r = await sql`delete from reviews where id = ${id}`;
    if (!r.count) throw new HttpError(404, "not_found");
    await logEvent(admin.email, "review_deleted", { id });
    revalidatePath("/", "layout");
  } else throw new HttpError(404, "not_found");
});
