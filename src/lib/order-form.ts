// Shared by the browser and the server, so both validate and compose the same way
import { z } from "zod";
import type { Dict } from "@/i18n";
import { fill, locales } from "./locale";

export const contactMethods = ["phone", "whatsapp", "telegram", "email"] as const;
export const statuses = ["new", "in_progress", "waiting", "agreement", "done", "cancelled"] as const;
export type Status = (typeof statuses)[number];

const line = (min: number, max: number) => z.string().transform((s) => s.replace(/\s+/g, " ").trim()).pipe(z.string().min(min).max(max));
export const text = (min: number, max: number) => z.string().transform((s) => s.replace(/\r\n/g, "\n").trim()).pipe(z.string().min(min).max(max));

/** Digits only. Local 8 700... is the same number as +7 700... */
export const phone = z.string().transform((s) => {
  const d = s.replace(/\D/g, "");
  return d.length === 11 && d.startsWith("8") ? `7${d.slice(1)}` : d;
}).pipe(z.string().regex(/^\d{10,15}$/));

const email = z.union([z.literal(""), z.email().max(200)]);

export const orderSchema = z.object({
  serviceSlug: z.string().regex(/^[a-z0-9-]{1,60}$/),
  name: line(2, 80),
  phone,
  email: z.string().trim().toLowerCase().pipe(email),
  description: text(10, 3000),
  budget: line(0, 80),
  contactMethod: z.enum(contactMethods),
  consent: z.literal(true),
  emailConsent: z.boolean(),
  locale: z.enum(locales),
  website: z.string().max(200), // honeypot, people never see it
}).refine((o) => o.contactMethod !== "email" || o.email, { path: ["email"] });
export type OrderInput = z.infer<typeof orderSchema>;

export const reviewSchema = z.object({
  name: line(2, 60),
  rating: z.number().int().min(1).max(5),
  body: text(10, 1500),
  locale: z.enum(locales),
  website: z.string().max(200),
});

export const messageSchema = z.object({ body: text(1, 3000) });

export const showPhone = (d: string) => (/^7\d{10}$/.test(d) ? `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : d && `+${d}`);

export function buildMessage(t: Dict["order"], team: string, type: string, o: Pick<OrderInput, "name" | "phone" | "email" | "description" | "budget" | "contactMethod">) {
  const lines = [
    `${t.name}: ${o.name}`, `${t.phone}: ${showPhone(o.phone)}`, o.email && `${t.email}: ${o.email}`,
    `${t.msg.about}: ${o.description}`, o.budget && `${t.msg.budget}: ${o.budget}`, `${t.msg.contact}: ${t.methods[o.contactMethod]}`,
  ].filter(Boolean);
  return `${fill(t.msg.hello, { type, team })}\n\n${lines.join("\n")}`.replace(/\u00a0/g, " ");
}
