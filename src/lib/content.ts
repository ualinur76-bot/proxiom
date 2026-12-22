import "server-only";
import { cache } from "react";
import * as seed from "@db/seed-data.mjs";
import { db, ensureDb, hasDatabase } from "./db";
import type { I18n, Locale } from "./locale";

export type ServiceText = { title: string; messageName: string; short: string; description: string; features: string[]; fits: string };
export type Service = { id: string; slug: string; i18n: I18n<ServiceText>; price_kzt: number; sort: number; published: boolean };
export type ProjectText = { title: string; description: string };
export type Project = {
  id: string; slug: string; service_slug: string; i18n: I18n<ProjectText>;
  image_url: string; cover_url: string; thumb_url: string; image_w: number; image_h: number; tech: string[]; url: string; sort: number; published: boolean;
};
export type Item = { id: string; kind: "faq" | "advantage"; i18n: I18n<{ title: string; body: string }>; sort: number; published: boolean };
export type Social = { id: string; label: string; icon: string; url: string; sort: number; published: boolean };
export type PaymentMethod = { id: string; label: string; value: string; note: string; sort: number; published: boolean };
export type Review = { id: string; name: string; rating: number; body: string; created_at: Date };

export type Settings = {
  brand: { teamName: string; heroTitle: Record<Locale, string>; heroLead: Record<Locale, string> };
  contacts: { phone: string; phonePublished: boolean; email: string; emailPublished: boolean };
  mail: { notifyTo: string; locale: Locale; clientConfirm: boolean };
  currency: { rubPerKzt: number };
  payment: { note: Record<Locale, string> };
};

/** The single source of contacts, names and rates. Nothing is duplicated in templates. */
export const getSettings = cache(async (): Promise<Settings> => {
  if (!hasDatabase()) return seed.settings as Settings;
  await ensureDb();
  const rows = await db()<{ key: string; value: object }[]>`select key, value from settings`;
  const out = structuredClone(seed.settings) as Record<string, object>;
  for (const r of rows) out[r.key] = { ...out[r.key], ...r.value };
  return out as unknown as Settings;
});

const withId = <T,>(rows: unknown[], extra: object = {}) => rows.map((r, i) => ({ id: String(i), published: true, ...extra, ...(r as object) })) as T[];

export type SiteContent = {
  settings: Settings; services: Service[]; projects: Project[];
  advantages: Item[]; faq: Item[]; socials: Social[]; reviews: Review[];
};

/** Everything the public pages need. Only published rows ever leave this function. */
export const getSite = cache(async (): Promise<SiteContent> => {
  const settings = await getSettings();
  if (!hasDatabase()) {
    // Building without a database: show the starting content instead of an error
    return {
      settings, services: withId(seed.services), projects: withId(seed.projects, { image_w: 1900, image_h: 910 }),
      advantages: withId(seed.advantages), faq: withId(seed.faq), socials: [], reviews: [],
    };
  }
  const sql = db();
  const [services, projects, items, socials, reviews] = await Promise.all([
    sql<Service[]>`select * from services where published order by sort, slug`,
    sql<Project[]>`select * from projects where published order by sort, slug`,
    sql<Item[]>`select * from content_items where published order by sort, id`,
    sql<Social[]>`select * from socials where published and url <> '' order by sort, label`,
    sql<Review[]>`select id, name, rating, body, created_at from reviews where status = 'approved' order by created_at desc limit 24`,
  ]);
  return {
    settings, services: [...services], projects: [...projects], socials: [...socials], reviews: [...reviews],
    advantages: items.filter((i) => i.kind === "advantage"), faq: items.filter((i) => i.kind === "faq"),
  };
});

export { isPublicDemo } from "./demo";
