import "server-only";
import { db, json } from "./db";

export type NotificationKind = "new_order" | "new_message" | "new_review" | "status_changed" | "email_failed" | "new_account";

export const logEvent = (actor: string, action: string, data: object = {}) =>
  db()`insert into events (actor, action, data) values (${actor}, ${action}, ${json(data)})`;

export const notify = (kind: NotificationKind, data: object, orderId: string | null = null) =>
  db()`insert into notifications (kind, data, order_id) values (${kind}, ${json(data)}, ${orderId})`;
