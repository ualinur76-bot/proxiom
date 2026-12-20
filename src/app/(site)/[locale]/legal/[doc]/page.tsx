import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { alternates } from "@/lib/seo";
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
  const { title, locale, doc } = await load(p);
  return { title, alternates: alternates(locale, `/legal/${doc}`) };
}
export default async function Legal(p: Props) {
  const { t, title, parts } = await load(p);
  return <article className="wrap inner legal"><h1>{title}</h1><p className="muted">{t.legal.updated}</p>{parts.map(([h, b]) => <section key={h}><h2>{h}</h2><p>{b}</p></section>)}</article>;
}
