import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ConnectEmail } from "@/components/AccountForms";
import { ClientChat } from "@/components/ClientChat";
import { hasDatabase } from "@/lib/db";
import { fill, intl } from "@/lib/locale";
import { getOrder, paymentFor, readMessages } from "@/lib/orders";
import { orderIdFromToken } from "@/lib/security";
import { siteView } from "@/lib/site-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ChatPage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale: raw, token } = await params;
  const v = await siteView(raw);
  const id = hasDatabase() ? await orderIdFromToken(token) : null;
  if (!id) notFound();
  const order = await getOrder(id);
  const { t, locale } = v;
  const initial = JSON.parse(JSON.stringify({ status: order.status, messages: await readMessages(id, "client"), payment: await paymentFor(order) }));
  return (
    <div className="wrap inner chat-page">
      <h1>{fill(t.chat.title, { number: order.number })}</h1>
      <p className="muted">{t.chat.type}: {v.services.find((s) => s.slug === order.service_slug)?.title ?? order.service_title}. {t.chat.created} {new Intl.DateTimeFormat(intl[locale], { dateStyle: "long", timeZone: "Asia/Almaty" }).format(order.created_at)}</p>
      <ClientChat token={token} initial={initial} t={t.chat} statusNames={t.status} errors={t.errors} team={v.settings.brand.teamName} locale={locale} />
      {order.email_consent ? <p className="muted note">{t.account.connected}</p> : <ConnectEmail token={token} t={t.account} errors={t.errors} locale={locale} />}
      <p className="muted note">{t.chat.private}</p>
    </div>
  );
}
