import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Facets } from "@/components/Facets";
import { Icon } from "@/components/Icon";
import { Quiz, ReviewForm } from "@/components/Interactive";
import { OrderButton, OrderForm } from "@/components/Order";
import { Schematic } from "@/components/Schematic";
import { siteUrl } from "@/lib/demo";
import { fill, intl, tidy } from "@/lib/locale";
import { alternates, ld } from "@/lib/seo";
import { siteView } from "@/lib/site-view";

type Props = { params: Promise<{ locale: string }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({ alternates: alternates((await params).locale) });

const sides = [["promo", "top"], ["catalog", "right"], ["business-card", "bottom"], ["landing", "left"]] as const;

export default async function Home({ params }: Props) {
  const v = await siteView((await params).locale);
  const { t, locale, services, projects, reviews, faq, advantages, settings } = v;
  const team = settings.brand.teamName;
  const title = tidy(fill(settings.brand.heroTitle[locale] || settings.brand.heroTitle.ru, { price: v.minPrice }));
  const lead = tidy(settings.brand.heroLead[locale] || settings.brand.heroLead.ru);
  const facets = sides.map(([slug, side]) => {
    const p = projects.find((x) => x.service === slug), s = services.find((x) => x.slug === slug);
    return { side, type: s?.title ?? p?.title ?? "", href: p?.href ?? `/${locale}/services/${slug}`, image: p?.cover, alt: p && `${p.type}: ${p.title}` };
  });
  const org = {
    "@context": "https://schema.org", "@type": "ProfessionalService", name: team, url: `${siteUrl()}/${locale}`, image: `${siteUrl()}/og-${locale}.png`,
    ...(v.phone && { telephone: v.phone }), ...(v.email && { email: v.email }), ...(v.socials.length && { sameAs: v.socials.map((s) => s.url) }),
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
            <OrderButton badge={t.hero.badge}>{t.hero.order}</OrderButton>
            <Link className="btn ghost" href="#work">{t.hero.work}</Link>
          </div>
        </div>
        <Facets items={facets} label={t.hero.facets} />
      </section>

      {projects.length > 0 && (
        <section className="section work" id="work">
          <div className="wrap">
            <div className="head"><h2>{t.work.title}</h2><p>{t.work.lead}</p></div>
            <div className="work-grid">
              {projects.map((p) => (
                <article key={p.slug} className="work-item reveal">
                  <Link href={p.href} className="work-shot" aria-label={`${p.title}. ${t.work.details}`}>
                    <Image src={p.image} width={p.w} height={p.h} alt={`${p.type}: ${p.title}`} sizes="(min-width: 900px) 55vw, 94vw" />
                  </Link>
                  <div className="work-info">
                    <h3><Link href={p.href}>{p.title}</Link></h3>
                    <p className="work-type">{p.type}</p>
                    <p>{p.description}</p>
                    {p.url ? <a className="btn ghost small" href={p.url} target="_blank" rel="noopener noreferrer">{t.work.open}<Icon name="external" size={18} /></a> : <span className="muted">{t.work.noDemo}</span>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section services" id="services">
        <div className="wrap">
          <div className="head"><h2>{t.services.title}</h2><p>{t.services.note}</p></div>
          <div className="service-grid">
            {services.map((s) => (
              <article key={s.slug} className="service">
                <Schematic slug={s.slug} />
                <div className="service-body">
                  <h3><Link href={`/${locale}/services/${s.slug}`}>{s.title}</Link></h3>
                  <p>{s.short}</p>
                  <p className="price"><b>{s.kzt}</b><span>{s.rub}</span></p>
                  <details><summary>{t.services.more}<Icon name="plus" size={18} /></summary><p>{s.description}</p><ul>{s.features.map((f) => <li key={f}>{f}</li>)}</ul><p className="muted">{t.services.fits}: {s.fits}</p></details>
                  <OrderButton slug={s.slug}>{t.services.order[s.slug] ?? t.services.orderAny}</OrderButton>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="quiz" id="quiz">
        <div className="wrap"><h2>{t.quiz.title}</h2><Quiz t={t.quiz} services={services.map((s) => ({ slug: s.slug, title: s.title, price: s.price, short: s.short }))} /></div>
      </section>

      <section className="section process" id="process">
        <div className="wrap">
          <div className="head"><h2>{t.process.title}</h2></div>
          <ol className="steps">
            {t.process.steps.map(([name, body], i) => <li key={name} style={{ "--i": i } as React.CSSProperties}><span className="step-n">{i + 1}</span><h3>{name}</h3><p>{body}</p></li>)}
          </ol>
          <OrderButton className="btn ghost">{t.process.cta}</OrderButton>
        </div>
      </section>

      <section className="section team">
        <div className="wrap team-in">
          <div className="team-text"><h2>{t.team.title.replace("PROXIOM", team)}</h2><p>{t.team.lead}</p></div>
          <dl>{advantages.map((a) => <div key={a.id}><dt>{a.title}</dt><dd>{a.body}</dd></div>)}</dl>
        </div>
      </section>

      <section className="section reviews" id="reviews">
        <div className="wrap">
          <div className="head"><h2>{t.reviews.title}</h2>{!reviews.length && <p>{t.reviews.empty}</p>}</div>
          {reviews.length > 0 && (
            <div className="review-list">
              {reviews.map((r) => (
                <figure key={r.id}>
                  <div className="review-stars" role="img" aria-label={fill(t.reviews.stars, { n: r.rating })}>{Array.from({ length: 5 }, (_, i) => <span key={i} data-on={i < r.rating || undefined}><Icon name="star" size={20} /></span>)}</div>
                  <blockquote>{r.body}</blockquote>
                  <figcaption><b>{r.name}</b> <time dateTime={new Date(r.created_at).toISOString()}>{new Intl.DateTimeFormat(intl[locale], { month: "long", year: "numeric", timeZone: "Asia/Almaty" }).format(new Date(r.created_at))}</time></figcaption>
                </figure>
              ))}
            </div>
          )}
          <ReviewForm t={t.reviews} errors={t.errors} locale={locale} />
        </div>
      </section>

      {faq.length > 0 && (
        <section className="section faq" id="faq">
          <div className="wrap faq-in"><h2>{t.faq.title}</h2><div>{faq.map((f) => <details key={f.id} name="faq"><summary>{f.title}<Icon name="plus" /></summary><p>{f.body}</p></details>)}</div></div>
        </section>
      )}

      <section className="section order" id="order">
        <div className="wrap order-in"><h2>{t.order.title}</h2><div className="order-card"><OrderForm /></div></div>
      </section>
    </>
  );
}
