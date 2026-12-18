"use client";
import { useAdmin } from "./context";
import { Chats } from "./Chats";
import { ContentList } from "./ContentList";
import { Clients, OrderCard, Orders } from "./Orders";
import { Logs, Reviews } from "./Lists";
import { Overview } from "./Overview";
import { PaymentNote, Settings } from "./Settings";
import { Database, Newsletter } from "./Data";

export function Section({ section, id }: { section: string; id?: string }) {
  const { t } = useAdmin();
  switch (section) {
    case "overview": return <Overview />;
    case "orders": return id ? <OrderCard key={id} id={id} /> : <Orders />;
    case "clients": return <Clients />;
    case "chats": return <Chats id={id} />;
    case "services": case "projects": case "advantages": case "faq": return <ContentList resource={section} hint={section === "projects" ? t.demoHint : undefined} />;
    case "reviews": return <Reviews />;
    case "contacts": return <ContentList resource="socials" heading={t.socials} hint={t.socialHint} />;
    case "newsletter": return <Newsletter />;
    case "database": return <Database />;
    case "payments": return <><ContentList resource="payments" hint={t.cardHint} /><PaymentNote /></>;
    case "settings": return <Settings />;
    case "logs": return <Logs />;
  }
  return <p className="muted">{t.x_not_found}</p>;
}
