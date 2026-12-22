import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs } from "@/components/Sections";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Zoom } from "@/components/Interactive";
import { OrderButton } from "@/components/Order";
import { ld, pageMeta } from "@/lib/seo";
import { siteUrl } from "@/lib/demo";
import { siteView } from "@/lib/site-view";

type Props = { params: Promise<{ locale: string; slug: string }> };

async function load({ params }: Props) {
  const { locale, slug } = await params;
  const v = await siteView(locale);
  const i = v.projects.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  return { v, p: v.projects[i], next: v.projects[(i + 1) % v.projects.length] };
}
export async function generateStaticParams({ params }: { params: { locale: string } }) {
  return (await siteView(params.locale)).projects.map((p) => ({ slug: p.slug }));
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { v, p } = await load(props);
  return pageMeta({ locale: v.locale, path: `/work/${p.slug}`, title: `${p.title}: ${p.type}`, description: p.description, brand: v.settings.brand.teamName });
}

export default async function ProjectPage(props: Props) {
  const { v, p, next } = await load(props);
  const { t, locale } = v;
  return (
    <div className="wrap inner">
      <script type="application/ld+json" dangerouslySetInnerHTML={ld({
        "@context": "https://schema.org", "@type": "CreativeWork", name: p.title, description: p.description, genre: p.type, inLanguage: locale,
        url: `${siteUrl()}/${locale}/work/${p.slug}`, image: p.image.startsWith("http") ? p.image : siteUrl() + p.image, creator: { "@id": `${siteUrl()}/#organization` },
        ...(p.url && { sameAs: p.url }),
      })} />
      <Crumbs v={v} plain trail={[{ name: t.pages.work.nav, path: "/work" }, { name: p.title, path: `/work/${p.slug}` }]} />
      <Link className="back" href={`/${locale}/work`}><Icon name="back" />{t.work.back}</Link>
      <h1>{p.title}</h1>
      <Zoom src={p.image} w={p.w} h={p.h} alt={`${p.type}: ${p.title}`} label={t.work.zoom} close={t.nav.close} />
      <div className="project-info">
        <div>
          <p className="lead">{p.description}</p>
          <div className="row">
            {p.url ? <a className="btn" href={p.url} target="_blank" rel="noopener noreferrer">{t.work.open}<Icon name="external" size={18} /></a> : <span className="muted">{t.work.noDemo}</span>}
            <OrderButton className="btn ghost" slug={p.service}>{t.work.same}</OrderButton>
          </div>
        </div>
        <dl>
          <div><dt>{t.work.type}</dt><dd>{v.services.some((s) => s.slug === p.service) ? <Link href={`/${locale}/services/${p.service}`}>{p.type}</Link> : p.type}</dd></div>
          {p.tech.length > 0 && <div><dt>{t.work.tech}</dt><dd>{p.tech.join(", ")}</dd></div>}
        </dl>
      </div>
      {next.slug !== p.slug && <Link className="next-project" href={next.href}><span>{t.work.next}</span><b>{next.title}</b></Link>}
    </div>
  );
}
