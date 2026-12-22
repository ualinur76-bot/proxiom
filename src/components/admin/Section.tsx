"use client";
import { useAdmin } from "./context";
import { Chats } from "./Chats";
import { ContentList } from "./ContentList";
import { Clients, OrderCard, Orders } from "./Orders";
import { Logs, Reviews } from "./Lists";
import { Overview } from "./Overview";
import { PaymentNote, Settings } from "./Settings";
import { Database, Newsletter } from "./Data";
import { allowedTo } from "./Shell";
import { Profile, Team } from "./Team";

export function Section({ section, id }: { section: string; id?: string }) {
  const { t, owner, perms } = useAdmin();
  if (!allowedTo(owner, perms, section)) return <p className="box muted">{t.noAccess}</p>;
  switch (section) {
    case "team": return <Team />;
    case "profile": return <Profile />;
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
