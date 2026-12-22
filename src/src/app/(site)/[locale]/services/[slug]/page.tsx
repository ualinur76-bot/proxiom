import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Sections";
import { notFound } from "next/navigation";
import { OrderButton } from "@/components/Order";
import { PageShot } from "@/components/PageShot";
import { Schematic } from "@/components/Schematic";
import { ld, pageMeta } from "@/lib/seo";
import { siteUrl } from "@/lib/demo";
import { siteView } from "@/lib/site-view";

type Props = { params: Promise<{ locale: string; slug: string }> };

async function load({ params }: Props) {
  const { locale, slug } = await params;
  const v = await siteView(locale);
  const s = v.services.find((x) => x.slug === slug);
  if (!s) notFound();
  return { v, s };
}
export async function generateStaticParams({ params }: { params: { locale: string } }) {
  return (await siteView(params.locale)).services.map((s) => ({ slug: s.slug }));
}
export async function generateMetadata(p: Props): Promise<Metadata> {
  const { v, s } = await load(p);
  return pageMeta({ locale: v.locale, path: `/services/${s.slug}`, title: `${s.title}: ${s.kzt}`, description: `${s.short}. ${s.fits}`, brand: v.settings.brand.teamName });
}

export default async function ServicePage(p: Props) {
  const { v, s } = await load(p);
  const { t, locale } = v;
  const example = v.projects.find((x) => x.service === s.slug);
  return (
    <div className="wrap inner">
      <script type="application/ld+json" dangerouslySetInnerHTML={ld({
        "@context": "https://schema.org", "@type": "Service", name: s.title, description: s.description, serviceType: s.title, inLanguage: locale,
        url: `${siteUrl()}/${locale}/services/${s.slug}`, provider: { "@id": `${siteUrl()}/#organization` }, areaServed: ["KZ", "RU"],
        offers: { "@type": "Offer", url: `${siteUrl()}/${locale}/services/${s.slug}`, priceSpecification: { "@type": "PriceSpecification", minPrice: s.priceKzt, priceCurrency: "KZT" } },
      })} />
      <Crumbs v={v} plain trail={[{ name: t.pages.services.nav, path: "/services" }, { name: s.title, path: `/services/${s.slug}` }]} />
      <div className="service-page">
        <div>
          <h1>{s.title}</h1>
          <p className="lead">{s.description}</p>
          <p className="price big"><b>{s.kzt}</b><span>{s.rub}</span></p>
          <OrderButton slug={s.slug}>{t.services.order[s.slug] ?? t.services.orderAny}</OrderButton>
          <p className="muted note">{t.services.note}</p>
        </div>
        <Schematic slug={s.slug} />
      </div>
      <div className="service-facts">
        <section><h2>{t.services.includes}</h2><ul>{s.features.map((f) => <li key={f}>{f}</li>)}</ul></section>
        <section><h2>{t.services.fits}</h2><p>{s.fits}</p></section>
      </div>
      {example && (
        <section className="example">
          <h2>{t.services.example}</h2>
          <PageShot href={example.href} src={example.image} w={example.w} h={example.h} alt={`${example.type}: ${example.title}`} sizes="(min-width: 900px) 70vw, 94vw" />
          <h3>{example.title}</h3><p>{example.description}</p>
        </section>
      )}
      <section className="others"><h2>{t.services.others}</h2><ul>{v.services.filter((x) => x.slug !== s.slug).map((x) => <li key={x.slug}><Link href={`/${locale}/services/${x.slug}`}><b>{x.title}</b><span>{x.price}</span></Link></li>)}</ul></section>
    </div>
  );
}
