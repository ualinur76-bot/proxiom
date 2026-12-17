import "server-only";
import { notFound } from "next/navigation";
import { getDict } from "@/i18n";
import { getSite, type Project, type Service } from "./content";
import { isPublicDemo } from "./demo";
import { isLocale, kzt, pick, rub, tidyDeep, type Locale } from "./locale";

/** Rows from the database turned into ready-to-render text for one language. */
export async function siteView(raw: string) {
  if (!isLocale(raw)) notFound();
  const locale: Locale = raw;
  const site = await getSite();
  const { settings } = site;
  const t = getDict(locale);
  const rate = settings.currency.rubPerKzt;
  // "from 15 000 ₸" in Russian and English, "15 000 ₸ бастап" in Kazakh
  const from = (n: number) => (locale === "kk" ? `${kzt(n)} ${t.services.from}` : `${t.services.from} ${kzt(n)}`);

  const service = (s: Service) => ({
    slug: s.slug, ...tidyDeep(pick(s.i18n, locale)), messageName: pick(s.i18n, locale).messageName,
    kzt: from(s.price_kzt), rub: `≈ ${rub(s.price_kzt, rate)}`, priceKzt: s.price_kzt, price: `${from(s.price_kzt)}, ≈ ${rub(s.price_kzt, rate)}`,
  });
  const services = site.services.map(service);
  const typeName = (slug: string) => services.find((s) => s.slug === slug)?.title ?? "";
  const project = (p: Project) => ({
    slug: p.slug, ...tidyDeep(pick(p.i18n, locale)), service: p.service_slug, type: typeName(p.service_slug),
    image: p.image_url, cover: p.cover_url || p.image_url, w: p.image_w, h: p.image_h, tech: p.tech, url: isPublicDemo(p.url) ? p.url : null, href: `/${locale}/work/${p.slug}`,
  });
  const min = site.services.length ? Math.min(...site.services.map((s) => s.price_kzt)) : 0;
  return {
    locale, t, settings, services, minPrice: kzt(min), projects: site.projects.map(project), socials: site.socials,
    advantages: site.advantages.map((i) => ({ id: i.id, ...tidyDeep(pick(i.i18n, locale)) })),
    faq: site.faq.map((i) => ({ id: i.id, ...tidyDeep(pick(i.i18n, locale)) })),
    reviews: site.reviews,
    phone: settings.contacts.phonePublished ? settings.contacts.phone : "",
    email: settings.contacts.emailPublished ? settings.contacts.email : "",
  };
}
