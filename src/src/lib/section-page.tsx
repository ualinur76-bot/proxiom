import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Crumbs, ContactsSection, FaqSection, OrderSection, ProcessSection, ReviewsSection, ServicesSection, TeamSection, WorkSection } from "@/components/Sections";
import { fill, tidy } from "@/lib/locale";
import { pageMeta, type SectionKey } from "@/lib/seo";
import { siteView } from "@/lib/site-view";

type Props = { params: Promise<{ locale: string }> };

/** One real section of the site at its own address: own title, description, canonical and hreflang. */
export function sectionPage(key: SectionKey) {
  const path = `/${key}`;
  async function generateMetadata({ params }: Props): Promise<Metadata> {
    const v = await siteView((await params).locale);
    const p = v.t.pages[key];
    return pageMeta({ locale: v.locale, path, title: p.title, description: tidy(fill(p.description, { price: v.minPrice })).replace(/\u00a0/g, " "), brand: v.settings.brand.teamName });
  }
  async function Page({ params }: Props) {
    const v = await siteView((await params).locale);
    if ((key === "faq" && !v.faq.length) || (key === "work" && !v.projects.length)) notFound();
    const name = v.t.pages[key].nav;
    const body = {
      services: <ServicesSection v={v} page />,
      work: <WorkSection v={v} page />,
      about: <><TeamSection v={v} page /><ProcessSection v={v} /></>,
      reviews: <ReviewsSection v={v} page />,
      faq: <FaqSection v={v} page />,
      contacts: <><ContactsSection v={v} /><OrderSection v={v} /></>,
    }[key];
    return <div className="section-page-wrap"><Crumbs v={v} trail={[{ name, path }]} />{body}</div>;
  }
  return { generateMetadata, Page };
}
