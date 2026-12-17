import "../../fonts.css";
import "../../site.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { LanguageSwitch, MobileMenu, QuickContact } from "@/components/Interactive";
import { Logo } from "@/components/Logo";
import { OrderButton, OrderProvider } from "@/components/Order";
import { siteUrl } from "@/lib/demo";
import { fill, locales } from "@/lib/locale";
import { siteView } from "@/lib/site-view";

// Pages are static and refreshed when an administrator saves something.
// The interval is only a safety net
export const revalidate = 3600;
export const generateStaticParams = () => locales.map((locale) => ({ locale }));
export const viewport: Viewport = { themeColor: "#e4eaf1", width: "device-width", initialScale: 1 };

type Props = { params: Promise<{ locale: string }>; children: React.ReactNode };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, settings, minPrice, locale } = await siteView((await params).locale);
  const team = settings.brand.teamName;
  const description = fill(t.meta.description, { price: minPrice }).replace(/\u00a0/g, " ");
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${t.meta.title} | ${team}`, template: `%s | ${team}` },
    description,
    openGraph: { type: "website", siteName: team, locale: { ru: "ru_RU", kk: "kk_KZ", en: "en_US" }[locale], images: [{ url: `/og-${locale}.png`, width: 1200, height: 630, alt: `${t.meta.title} | ${team}` }] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Layout({ params, children }: Props) {
  const { t, locale, settings, services, socials, phone, email } = await siteView((await params).locale);
  const team = settings.brand.teamName;
  const at = (hash: string) => `/${locale}#${hash}`;
  const links: [string, string][] = [
    [at("work"), t.nav.work], [at("services"), t.nav.services], [at("process"), t.nav.process], [at("reviews"), t.nav.reviews], [at("faq"), t.nav.faq], [at("contacts"), t.nav.contacts],
  ];
  const quick = [
    ...(phone ? [{ href: `tel:${phone.replace(/[^\d+]/g, "")}`, icon: "phone", label: phone }] : []),
    ...socials.filter((s) => ["telegram", "whatsapp"].includes(s.icon)).map((s) => ({ href: s.url, icon: s.icon, label: s.label })),
    ...(email ? [{ href: `mailto:${email}`, icon: "mail", label: email }] : []),
  ];
  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body>
        <a className="skip" href="#main">{t.nav.skip}</a>
        <OrderProvider t={t.order} errors={t.errors} close={t.nav.close} locale={locale} team={team} services={services.map((s) => ({ slug: s.slug, title: s.title, messageName: s.messageName, price: s.kzt }))}>
          <header className="header">
            <div className="wrap header-in">
              <Link href={`/${locale}`} className="logo-link"><Logo name={team} /></Link>
              <nav className="nav">{links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
              <LanguageSwitch locale={locale} label={t.nav.language} />
              <MobileMenu links={links} t={t.nav}><LanguageSwitch locale={locale} label={t.nav.language} /><OrderButton className="btn wide">{t.hero.order}</OrderButton></MobileMenu>
            </div>
          </header>
          <main id="main">{children}</main>
          <footer className="footer" id="contacts">
            <div className="wrap footer-in">
              <div className="footer-brand"><Logo name={team} /><p>{t.team.lead}</p></div>
              <div>
                <h2>{t.contacts.title}</h2>
                {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" />{phone}</a>}
                {email && <a href={`mailto:${email}`}><Icon name="mail" />{email}</a>}
                {socials.map((s) => <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer"><Icon name={s.icon} />{s.label}</a>)}
                {!phone && !email && !socials.length && <p>{t.contacts.none}</p>}
                <OrderButton className="footer-order">{t.contacts.write}</OrderButton>
              </div>
              <nav aria-label={t.nav.menu}>{links.slice(0, 5).map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
            </div>
            <div className="wrap footer-legal">
              <span>{new Date().getFullYear()} {team}. {t.footer.rights}</span>
              <Link href={`/${locale}/legal/privacy`}>{t.footer.privacy}</Link>
              <Link href={`/${locale}/legal/consent`}>{t.footer.consent}</Link>
            </div>
          </footer>
          <QuickContact links={quick} label={t.contacts.fab} write={t.contacts.write} close={t.nav.close} />
        </OrderProvider>
      </body>
    </html>
  );
}
