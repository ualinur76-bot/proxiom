import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMeta } from "@/lib/seo";
import { siteView } from "@/lib/site-view";

type Props = { params: Promise<{ locale: string; doc: string }> };
export const generateStaticParams = () => [{ doc: "privacy" }, { doc: "consent" }, { doc: "terms" }];

async function load({ params }: Props) {
  const { locale, doc } = await params;
  if (doc !== "privacy" && doc !== "consent" && doc !== "terms") notFound();
  const { t } = await siteView(locale);
  return { locale, doc, t, title: t.legal[doc][0], parts: t.legal[doc][1] };
}
export async function generateMetadata(p: Props): Promise<Metadata> {
  const { title, doc, parts } = await load(p);
  const v = await siteView((await p.params).locale);
  // the first section says what the document covers, so it doubles as the search snippet
  const first = parts[0]?.[1] ?? title;
  const description = first.length > 160 ? `${first.slice(0, 157).replace(/\s+\S*$/, "")}...` : first;
  return pageMeta({ locale: v.locale, path: `/legal/${doc}`, title, description: description.replace(/\u00a0/g, " "), brand: v.settings.brand.teamName });
}
export default async function Legal(p: Props) {
  const { t, title, parts } = await load(p);
  return <article className="wrap inner legal"><h1>{title}</h1><p className="muted">{t.legal.updated}</p>{parts.map(([h, b]) => <section key={h}><h2>{h}</h2><p>{b}</p></section>)}</article>;
}
