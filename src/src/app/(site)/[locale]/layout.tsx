import "../../fonts.css";
import "../../site.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { LanguageSwitch, MobileMenu, QuickContact } from "@/components/Interactive";
import { Logo } from "@/components/Logo";
import { AccountNav, HashLink, HomeLink, PageBehaviour } from "@/components/Nav";
import { OrderButton, OrderProvider } from "@/components/Order";
import { siteUrl } from "@/lib/demo";
import { fill, locales } from "@/lib/locale";
import { siteView } from "@/lib/site-view";
import { brandNames, ld, ogLocale, sections } from "@/lib/seo";

// Pages are static and refreshed when an administrator saves something.
// The interval is only a safety net
export const revalidate = 3600;
export const generateStaticParams = () => locales.map((locale) => ({ locale }));
// Zoom is locked on phones and tablets by request of the team. Desktop browsers ignore these two values
export const viewport: Viewport = { themeColor: "#e4eaf1", width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false };

type Props = { params: Promise<{ locale: string }>; children: React.ReactNode };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, settings, minPrice, locale } = await siteView((await params).locale);
  const team = settings.brand.teamName;
  const description = fill(t.meta.description, { price: minPrice }).replace(/\u00a0/g, " ");
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t.pages.home.title.replace("PROXIOM", team), template: `%s | ${team}` },
    description,
    applicationName: team,
    openGraph: { type: "website", siteName: team, locale: ogLocale[locale], images: [{ url: `/og-${locale}.png`, width: 1200, height: 630, alt: team }] },
    twitter: { card: "summary_large_image" },
    // Search Console ownership by meta tag, only when the team set the code in Vercel
    ...(process.env.GOOGLE_SITE_VERIFICATION && { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }),
  };
}

export default async function Layout({ params, children }: Props) {
  const { t, locale, settings, services, socials } = await siteView((await params).locale);
  const team = settings.brand.teamName;
  const at = (hash: string) => `/${locale}#${hash}`;
  const links: [string, string][] = [
    [at("work"), t.nav.work], [at("services"), t.nav.services], [at("process"), t.nav.process], [at("reviews"), t.nav.reviews], [at("faq"), t.nav.faq], [at("contacts"), t.nav.contacts],
  ];
  const quick = socials.map((s) => ({ href: s.url, icon: s.icon, label: s.label }));
  // Real pages of the site, also listed for Google as the site's main navigation
  const pages = sections.map(({ key }) => ({ href: `/${locale}/${key}`, label: t.pages[key].nav }));
  const base = siteUrl();
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${base}/#organization`, name: team, alternateName: brandNames(team).filter((n) => n !== team), url: `${base}/`, logo: { "@type": "ImageObject", url: `${base}/logo-512.png`, width: 512, height: 512 }, ...(socials.length && { sameAs: socials.map((x) => x.url) }) },
      { "@type": "WebSite", "@id": `${base}/#website`, name: team, alternateName: brandNames(team).filter((n) => n !== team), url: `${base}/`, inLanguage: locales, publisher: { "@id": `${base}/#organization` } },
      ...pages.map((p) => ({ "@type": "SiteNavigationElement", name: p.label, url: base + p.href, isPartOf: { "@id": `${base}/#website` } })),
    ],
  };
  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body>
        <a className="skip" href="#main">{t.nav.skip}</a>
        <script type="application/ld+json" dangerouslySetInnerHTML={ld(graph)} />
        <PageBehaviour />
        <OrderProvider t={t.order} account={t.account} errors={t.errors} close={t.nav.close} locale={locale} team={team} services={services.map((s) => ({ slug: s.slug, title: s.title, messageName: s.messageName, price: s.kzt }))}>
          <header className="header">
            <div className="wrap header-in">
              <HomeLink href={`/${locale}`} className="logo-link"><Logo name={team} /></HomeLink>
              <nav className="nav">{links.map(([href, label]) => <HashLink key={href} href={href}>{label}</HashLink>)}</nav>
              <LanguageSwitch locale={locale} label={t.nav.language} />
              <AccountNav locale={locale} labels={t.nav} />
              <MobileMenu links={links} t={t.nav} locale={locale}><LanguageSwitch locale={locale} label={t.nav.language} /><OrderButton className="btn wide">{t.hero.order}</OrderButton></MobileMenu>
            </div>
          </header>
          <main id="main">{children}</main>
          <footer className="footer" id="contacts">
            <div className="wrap footer-in">
              <div className="footer-brand"><Logo name={team} /><p>{t.team.lead}</p></div>
              <div>
                <h2>{t.contacts.title}</h2>
                {socials.map((s) => <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer"><Icon name={s.icon} />{s.label}</a>)}
                {!socials.length && <p>{t.contacts.none}</p>}
                <OrderButton className="footer-order">{t.contacts.write}</OrderButton>
              </div>
              <nav aria-label={t.pages.sections}>
                <h2>{t.pages.sections}</h2>
                <Link href={`/${locale}`}>{t.pages.home.crumb}</Link>
                {pages.map((p) => <Link key={p.href} href={p.href}>{p.label}</Link>)}
              </nav>
            </div>
            <div className="wrap footer-legal">
              <span>{new Date().getFullYear()} {team}. {t.footer.rights}</span>
              <Link href={`/${locale}/legal/privacy`}>{t.footer.privacy}</Link>
              <Link href={`/${locale}/legal/consent`}>{t.footer.consent}</Link>
              <Link href={`/${locale}/legal/terms`}>{t.legal.terms[0]}</Link>
            </div>
          </footer>
          <QuickContact links={quick} label={t.contacts.fab} write={t.contacts.write} close={t.nav.close} />
        </OrderProvider>
      </body>
    </html>
  );
}
