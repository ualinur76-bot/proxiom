import type { Metadata } from "next";
import { siteUrl } from "./demo";
import { locales, type Locale } from "./locale";

/** Canonical address plus the same page in the other languages. x-default is the root, which picks the visitor's language. */
export const alternates = (locale: string, path = "") => ({
  canonical: `/${locale}${path}`,
  languages: { ...Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])), "x-default": path ? `/ru${path}` : "/" },
});

/** Safe inside <script type="application/ld+json">. */
export const ld = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });

export const ogLocale: Record<Locale, string> = { ru: "ru_RU", kk: "kk_KZ", en: "en_US" };

/** Section pages. On the main page the same menu links scroll to the matching section. */
export const sections = [
  { key: "services", anchor: "services" },
  { key: "work", anchor: "work" },
  { key: "about", anchor: "process" },
  { key: "reviews", anchor: "reviews" },
  { key: "faq", anchor: "faq" },
  { key: "contacts", anchor: "contacts" },
] as const;
export type SectionKey = (typeof sections)[number]["key"];

/** The brand as people may type it in different scripts. One official name, the rest only help recognition. */
export const brandNames = (name: string) => [...new Set([name, "PROXIOM", "Proxiom", "Проксиом", "ПРОКСИОМ"])];

export function pageMeta(o: { locale: Locale; path: string; title: string; description: string; absolute?: boolean; brand: string }): Metadata {
  const url = `/${o.locale}${o.path}`;
  return {
    title: o.absolute ? { absolute: o.title } : o.title,
    description: o.description,
    alternates: alternates(o.locale, o.path),
    openGraph: {
      type: "website", url, siteName: o.brand, title: o.absolute ? o.title : `${o.title} | ${o.brand}`, description: o.description,
      locale: ogLocale[o.locale], alternateLocale: locales.filter((l) => l !== o.locale).map((l) => ogLocale[l]),
      images: [{ url: `/og-${o.locale}.png`, width: 1200, height: 630, alt: o.brand }],
    },
    twitter: { card: "summary_large_image", title: o.absolute ? o.title : `${o.title} | ${o.brand}`, description: o.description, images: [`/og-${o.locale}.png`] },
  };
}

/** Visible path plus BreadcrumbList for Google. */
export function breadcrumbLd(items: { name: string; path: string }[]) {
  const base = siteUrl();
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: base + it.path })) };
}
