import type { MetadataRoute } from "next";
import { getSite } from "@/lib/content";
import { siteUrl } from "@/lib/demo";
import { locales } from "@/lib/locale";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { services, projects } = await getSite();
  const paths = ["", ...services.map((s) => `/services/${s.slug}`), ...projects.map((p) => `/work/${p.slug}`), "/legal/privacy", "/legal/consent", "/legal/terms"];
  const base = siteUrl();
  return paths.flatMap((p) => locales.map((l) => ({ url: `${base}/${l}${p}`, priority: p === "" ? 1 : p.startsWith("/legal") ? 0.2 : 0.7, alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${base}/${x}${p}`])) } })));
}
