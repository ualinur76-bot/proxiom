import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Quiz, ReviewForm } from "@/components/Interactive";
import { OrderButton, OrderForm } from "@/components/Order";
import { PageShot } from "@/components/PageShot";
import { Schematic } from "@/components/Schematic";
import { fill, intl } from "@/lib/locale";
import { breadcrumbLd, ld } from "@/lib/seo";
import type { siteView } from "@/lib/site-view";

// Each block of the main page, reused on its own section page. On a section page
// the block's title becomes the page's h1; on the main page a link leads to that page
type View = Awaited<ReturnType<typeof siteView>>;
type P = { v: View; page?: boolean };
const Title = ({ page, children }: { page?: boolean; children: React.ReactNode }) => (page ? <h1>{children}</h1> : <h2>{children}</h2>);
const More = ({ href, children }: { href: string; children: React.ReactNode }) => <Link className="more" href={href}>{children}<Icon name="back" size={18} /></Link>;

export function Crumbs({ v, trail, plain }: { v: View; trail: { name: string; path: string }[]; plain?: boolean }) {
  const items = [{ name: v.t.pages.home.crumb, path: `/${v.locale}` }, ...trail.map((x) => ({ ...x, path: `/${v.locale}${x.path}` }))];
  const nav = (
    <nav className="crumbs" aria-label="breadcrumb">
      <script type="application/ld+json" dangerouslySetInnerHTML={ld(breadcrumbLd(items))} />
      {items.map((it, i) => i < items.length - 1
        ? <span key={it.path}><Link href={it.path}>{it.name}</Link><span aria-hidden="true">/</span></span>
        : <span key={it.path} aria-current="page">{it.name}</span>)}
    </nav>
  );
  return plain ? nav : <div className="wrap">{nav}</div>;
}

export function WorkSection({ v, page }: P) {
  const { t, projects, locale } = v;
  if (!projects.length) return null;
  return (
    <section className="section work" id="work">
      <div className="wrap">
        <div className="head"><Title page={page}>{t.work.title}</Title><p>{t.work.lead}</p></div>
        <div className="work-grid">
          {projects.map((p, i) => (
            <article key={p.slug} className="work-item">
              <PageShot href={p.href} label={`${p.title}. ${t.work.details}`} src={p.thumb} w={p.tw} h={p.th} alt={`${p.type}: ${p.title}`} sizes="(min-width: 900px) 55vw, 94vw" preload={i < 1} />
              <div className="work-info">
                <h3><Link href={p.href}>{p.title}</Link></h3>
                <p className="work-type">{p.type}</p>
                <p>{p.description}</p>
                {p.url ? <a className="btn ghost small" href={p.url} target="_blank" rel="noopener noreferrer">{t.work.open}<Icon name="external" size={18} /></a> : <span className="muted">{t.work.noDemo}</span>}
              </div>
            </article>
          ))}
        </div>
        {!page && <More href={`/${locale}/work`}>{t.pages.allWork}</More>}
      </div>
    </section>
  );
}

export function ServicesSection({ v, page }: P) {
  const { t, services, locale } = v;
  return (
    <section className="section services" id="services">
      <div className="wrap">
        <div className="head"><Title page={page}>{t.services.title}</Title><p>{t.services.note}</p></div>
        <div className="service-grid">
          {services.map((s) => (
            <article key={s.slug} className="service">
              <Schematic slug={s.slug} />
              <div className="service-body">
                <h3><Link href={`/${locale}/services/${s.slug}`}>{s.title}</Link></h3>
                <p>{s.short}</p>
                <p className="price"><b>{s.kzt}</b><span>{s.rub}</span></p>
                <details open={page}><summary>{t.services.more}<Icon name="plus" size={18} /></summary><p>{s.description}</p><ul>{s.features.map((f) => <li key={f}>{f}</li>)}</ul><p className="muted">{t.services.fits}: {s.fits}</p></details>
                <OrderButton slug={s.slug}>{t.services.order[s.slug] ?? t.services.orderAny}</OrderButton>
              </div>
            </article>
          ))}
        </div>
        {!page && <More href={`/${locale}/services`}>{t.pages.allServices}</More>}
      </div>
    </section>
  );
}

export function QuizSection({ v }: P) {
  const { t, services } = v;
  return (
    <section className="quiz" id="quiz">
      <div className="wrap"><h2>{t.quiz.title}</h2><Quiz t={t.quiz} services={services.map((s) => ({ slug: s.slug, title: s.title, price: s.price, short: s.short }))} /></div>
    </section>
  );
}

export function ProcessSection({ v }: P) {
  const { t } = v;
  return (
    <section className="section process" id="process">
      <div className="wrap">
        <div className="head"><h2>{t.process.title}</h2></div>
        <ol className="steps">
          {t.process.steps.map(([name, body], i) => <li key={name} style={{ "--i": i } as React.CSSProperties}><span className="step-n">{i + 1}</span><h3>{name}</h3><p>{body}</p></li>)}
        </ol>
        <OrderButton className="btn ghost">{t.process.cta}</OrderButton>
      </div>
    </section>
  );
}

export function TeamSection({ v, page }: P) {
  const { t, advantages, settings, locale } = v;
  return (
    <section className="section team">
      <div className="wrap team-in">
        <div className="team-text">
          <Title page={page}>{t.team.title.replace("PROXIOM", settings.brand.teamName)}</Title><p>{t.team.lead}</p>
          {!page && <More href={`/${locale}/about`}>{t.pages.aboutMore}</More>}
        </div>
        <dl>{advantages.map((a) => <div key={a.id}><dt>{a.title}</dt><dd>{a.body}</dd></div>)}</dl>
      </div>
    </section>
  );
}

export function ReviewsSection({ v, page }: P) {
  const { t, reviews, locale } = v;
  const shown = page ? reviews : reviews.slice(0, 6);
  return (
    <section className="section reviews" id="reviews">
      <div className="wrap">
        <div className="head"><Title page={page}>{t.reviews.title}</Title>{!reviews.length && <p>{t.reviews.empty}</p>}</div>
        {shown.length > 0 && (
          <div className="review-list">
            {shown.map((r) => (
              <figure key={r.id}>
                <div className="review-stars" role="img" aria-label={fill(t.reviews.stars, { n: r.rating })}>{Array.from({ length: 5 }, (_, i) => <span key={i} data-on={i < r.rating || undefined}><Icon name="star" size={20} /></span>)}</div>
                <blockquote>{r.body}</blockquote>
                <figcaption><b>{r.name}</b> <time dateTime={new Date(r.created_at).toISOString()}>{new Intl.DateTimeFormat(intl[locale], { month: "long", year: "numeric", timeZone: "Asia/Almaty" }).format(new Date(r.created_at))}</time></figcaption>
              </figure>
            ))}
          </div>
        )}
        <div className="row">
          <ReviewForm t={t.reviews} errors={t.errors} locale={locale} />
          {!page && reviews.length > shown.length && <More href={`/${locale}/reviews`}>{t.pages.reviewsMore}</More>}
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ v, page }: P) {
  const { t, faq, locale } = v;
  if (!faq.length) return null;
  return (
    <section className="section faq" id="faq">
      {/* Google wants one marked-up copy of the questions: the page of its own */}
      {page && <script type="application/ld+json" dangerouslySetInnerHTML={ld({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.title, acceptedAnswer: { "@type": "Answer", text: f.body } })) })} />}
      <div className="wrap faq-in">
        <div><Title page={page}>{t.faq.title}</Title>{!page && <More href={`/${locale}/faq`}>{t.pages.faqMore}</More>}</div>
        <div>{faq.map((f) => <details key={f.id} name="faq"><summary>{f.title}<Icon name="plus" /></summary><p>{f.body}</p></details>)}</div>
      </div>
    </section>
  );
}

export function OrderSection({ v, page }: P) {
  const { t } = v;
  return (
    <section className="section order" id="order">
      <div className="wrap order-in"><Title page={page}>{t.order.title}</Title><div className="order-card"><OrderForm /></div></div>
    </section>
  );
}

/** The team's channels, the same list as in the footer. */
export function ContactsSection({ v }: P) {
  const { t, socials } = v;
  return (
    <section className="section contacts-page">
      <div className="wrap">
        <div className="head"><h1>{t.pages.contacts.title}</h1><p>{t.pages.contacts.description}</p></div>
        {socials.length > 0 ? (
          <ul className="channel-list">
            {socials.map((s) => <li key={s.id}><a href={s.url} target="_blank" rel="noopener noreferrer"><Icon name={s.icon} size={28} /><span>{s.label}</span></a></li>)}
          </ul>
        ) : <p className="muted">{t.contacts.none}</p>}
      </div>
    </section>
  );
}
