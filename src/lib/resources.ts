// One description per editable list. The panel builds forms from it,
// the server validates with the same source
import { z } from "zod";
import { isPublicDemo } from "./demo";
import { locales } from "./locale";

export type Field = { name: string; type: "text" | "textarea" | "number" | "url" | "image" | "lines" | "service" | "icon"; i18n?: boolean; optional?: boolean };
type Resource = { table: string; kind?: string; fields: Field[]; sort: boolean; title: (row: any) => string };

export const resources = {
  services: {
    table: "services", sort: true, title: (r) => r.i18n?.ru?.title,
    fields: [
      { name: "title", type: "text", i18n: true }, { name: "price_kzt", type: "number" }, { name: "short", type: "text", i18n: true },
      { name: "description", type: "textarea", i18n: true }, { name: "features", type: "lines", i18n: true }, { name: "fits", type: "text", i18n: true },
      { name: "messageName", type: "text", i18n: true }, { name: "slug", type: "text" },
    ],
  },
  projects: {
    table: "projects", sort: true, title: (r) => r.i18n?.ru?.title,
    fields: [
      { name: "title", type: "text", i18n: true }, { name: "image_url", type: "image" }, { name: "url", type: "url", optional: true }, { name: "service_slug", type: "service" },
      { name: "description", type: "textarea", i18n: true }, { name: "tech", type: "lines", optional: true }, { name: "cover_url", type: "image", optional: true }, { name: "slug", type: "text" },
    ],
  },
  faq: { table: "content_items", kind: "faq", sort: true, title: (r) => r.i18n?.ru?.title, fields: [{ name: "title", type: "text", i18n: true }, { name: "body", type: "textarea", i18n: true }] },
  advantages: { table: "content_items", kind: "advantage", sort: true, title: (r) => r.i18n?.ru?.title, fields: [{ name: "title", type: "text", i18n: true }, { name: "body", type: "textarea", i18n: true }] },
  socials: { table: "socials", sort: true, title: (r) => r.label, fields: [{ name: "label", type: "text" }, { name: "url", type: "url", optional: true }, { name: "icon", type: "icon" }] },
  payments: { table: "payment_methods", sort: true, title: (r) => `${r.label}: ${r.value}`, fields: [{ name: "label", type: "text" }, { name: "value", type: "text" }, { name: "note", type: "text", optional: true }] },
} satisfies Record<string, Resource>;
export type ResourceName = keyof typeof resources;
export const isResource = (v: string): v is ResourceName => Object.hasOwn(resources, v);

const s = (min: number, max: number) => z.string().trim().min(min).max(max);
const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60);
const base = { sort: z.number().int().min(0).max(9999), published: z.boolean() };
const https = z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(500)]);
const image = z.string().max(500).regex(/^(\/portfolio\/[\w.-]+|https:\/\/[\w-]+\.public\.blob\.vercel-storage\.com\/[\w./%-]+)$/);
/** Russian is required, other languages may stay empty and fall back to it. */
const i18n = <T extends z.ZodRawShape>(full: T) => {
  const shape = z.object(full);
  const loose = z.object(Object.fromEntries(Object.entries(full).map(([k, v]) => [k, z.union([v as z.ZodType, z.literal(""), z.array(z.never())])])));
  return z.object(Object.fromEntries(locales.map((l) => [l, l === "ru" ? shape : loose])));
};

/** Luhn check: the panel refuses to store a bank card number. */
export function looksLikeCard(v: string) {
  const d = v.replace(/[\s-]/g, "");
  if (!/^\d{15,19}$/.test(d)) return false;
  return [...d].reverse().reduce((sum, c, i) => { const n = Number(c) * (i % 2 ? 2 : 1); return sum + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
}
const noCard = (max: number, min = 0) => s(min, max).refine((v) => !looksLikeCard(v));

export const resourceSchemas: Record<ResourceName, z.ZodType<Record<string, unknown>>> = {
  services: z.object({ ...base, slug, price_kzt: z.number().int().min(0).max(1_000_000_000), i18n: i18n({ title: s(1, 80), messageName: s(1, 80), short: s(1, 200), description: s(1, 2000), features: z.array(s(1, 200)).max(12), fits: s(1, 400) }) }),
  projects: z.object({
    ...base, slug, service_slug: slug, image_url: image, cover_url: z.union([z.literal(""), image]), image_w: z.number().int().min(1).max(10000), image_h: z.number().int().min(1).max(10000),
    tech: z.array(s(1, 40)).max(20), url: https.refine((u) => u === "" || isPublicDemo(u)), i18n: i18n({ title: s(1, 100), description: s(1, 2000) }),
  }),
  faq: z.object({ ...base, i18n: i18n({ title: s(1, 200), body: s(1, 2000) }) }),
  advantages: z.object({ ...base, i18n: i18n({ title: s(1, 100), body: s(1, 400) }) }),
  socials: z.object({ ...base, label: s(1, 60), icon: z.string().regex(/^[a-z]{2,20}$/), url: https }),
  payments: z.object({ ...base, label: s(1, 80), value: noCard(120, 1), note: noCard(300) }),
};

const perLocale = (max: number) => z.object(Object.fromEntries(locales.map((l) => [l, s(l === "ru" ? 1 : 0, max)])));
export const settingsSchemas = {
  brand: z.object({ teamName: s(1, 40), heroTitle: perLocale(120), heroLead: perLocale(300) }),
  contacts: z.object({ phone: s(0, 40).refine((v) => v === "" || /^\+?[\d\s()-]{7,}$/.test(v)), phonePublished: z.boolean(), email: z.union([z.literal(""), z.email()]), emailPublished: z.boolean() }),
  mail: z.object({ notifyTo: z.email().max(200), locale: z.enum(locales), clientConfirm: z.boolean() }),
  currency: z.object({ rubPerKzt: z.number().gt(0).max(100) }),
  payment: z.object({ note: perLocale(400) }),
};
export type SettingsKey = keyof typeof settingsSchemas;
