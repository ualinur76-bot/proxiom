import type { Metadata } from "next";
import { Facets } from "@/components/Facets";
import { HashLink } from "@/components/Nav";
import { OrderButton } from "@/components/Order";
import { FaqSection, OrderSection, ProcessSection, QuizSection, ReviewsSection, ServicesSection, TeamSection, WorkSection } from "@/components/Sections";
import { siteUrl } from "@/lib/demo";
import { fill, tidy } from "@/lib/locale";
import { ld, pageMeta } from "@/lib/seo";
import { siteView } from "@/lib/site-view";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await siteView((await params).locale);
  const description = tidy(fill(v.t.meta.description, { price: v.minPrice })).replace(/\u00a0/g, " ");
  return pageMeta({ locale: v.locale, path: "", title: v.t.pages.home.title.replace("PROXIOM", v.settings.brand.teamName), description, absolute: true, brand: v.settings.brand.teamName });
}

const sides = [["promo", "top"], ["catalog", "right"], ["business-card", "bottom"], ["landing", "left"]] as const;

export default async function Home({ params }: Props) {
  const v = await siteView((await params).locale);
  const { t, locale, services, projects, faq, settings } = v;
  const team = settings.brand.teamName;
  const title = tidy(fill(settings.brand.heroTitle[locale] || settings.brand.heroTitle.ru, { price: v.minPrice }));
  const lead = tidy(settings.brand.heroLead[locale] || settings.brand.heroLead.ru);
  const facets = sides.map(([slug, side]) => {
    const p = projects.find((x) => x.service === slug), s = services.find((x) => x.slug === slug);
    return { side, type: s?.title ?? p?.title ?? "", href: p?.href ?? `/${locale}/services/${slug}`, image: p?.cover, alt: p && `${p.type}: ${p.title}` };
  });
  const org = {
    "@context": "https://schema.org", "@type": "ProfessionalService", "@id": `${siteUrl()}/#business`, name: team, parentOrganization: { "@id": `${siteUrl()}/#organization` }, inLanguage: locale, url: `${siteUrl()}/${locale}`, image: `${siteUrl()}/og-${locale}.png`,
    ...(v.socials.length && { sameAs: v.socials.map((s) => s.url) }),
    makesOffer: services.map((s) => ({ "@type": "Offer", priceSpecification: { "@type": "PriceSpecification", minPrice: s.priceKzt, priceCurrency: "KZT" }, itemOffered: { "@type": "Service", name: s.title, description: s.short } })),
  };
  const faqLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.title, acceptedAnswer: { "@type": "Answer", text: f.body } })) };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ld(org)} />
      {faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={ld(faqLd)} />}

      <section className="hero">
        <div className="hero-text">
          <h1>{title}</h1>
          <p>{lead}</p>
          <div className="row">
            <OrderButton>{t.hero.order}</OrderButton>
            <HashLink className="btn ghost" href={`/${locale}#work`}>{t.hero.work}</HashLink>
          </div>
        </div>
        <Facets items={facets} label={t.hero.facets} />
      </section>

      <WorkSection v={v} />
      <ServicesSection v={v} />
      <QuizSection v={v} />
      <ProcessSection v={v} />
      <TeamSection v={v} />
      <ReviewsSection v={v} />
      <FaqSection v={v} />
      <OrderSection v={v} />
    </>
  );
}
