"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import type { Status } from "@/lib/order-form";
import { Composer, Thread, type ChatMessage } from "../ClientChat";
import { Icon } from "../Icon";
import { usePoll } from "../usePoll";
import { useAdmin, useDebounced, useLoad } from "./context";
import { ContactLinks, StatusTag } from "./Orders";

type Dialog = { id: string; number: string; name: string; status: Status; last: string; last_sender: "client" | "admin"; last_at: string; unread: number };

export function Chats({ id }: { id?: string }) {
  const { t, date } = useAdmin();
  const [q, setQ] = useState("");
  const { data, reload } = useLoad<Dialog[]>(`/api/admin/chats?${new URLSearchParams({ q: useDebounced(q) })}`);
  usePoll(reload, id, 8000);
  return (
    <div className="chats" data-chat={id || undefined}>
      <div className="box flush dialogs">
        <input type="search" aria-label={t.search} placeholder={t.searchChats} value={q} onChange={(e) => setQ(e.target.value)} />
        {data?.length === 0 && <p className="muted pad">{q ? t.nothing : t.empty}</p>}
        {data?.map((d) => (
          <Link key={d.id} href={`/admin/chats/${d.id}`} aria-current={d.id === id || undefined} scroll={false}>
            <b>{d.name}</b><small>{date(d.last_at, true)}</small><span>{d.last_sender === "admin" && `${t.you}: `}{d.last}</span>{d.unread > 0 && d.id !== id ? <i className="dot">{d.unread}</i> : <em>{d.number}</em>}
          </Link>
        ))}
      </div>
      {id ? <Conversation key={id} id={id} onChange={reload} /> : <p className="box muted pick">{t.pickChat}</p>}
    </div>
  );
}

function Conversation({ id, onChange }: { id: string; onChange: () => void }) {
  const { t, locale, fail } = useAdmin();
  const url = `/api/admin/chats/${id}`;
  const { data, setData, reload } = useLoad<{ order: { number: string; name: string; phone: string; email: string; status: Status }; messages: ChatMessage[] }>(url);
  usePoll(reload, data?.messages.length);
  if (!data) return <div className="box" />;
  return (
    <section className="box conversation">
      <div className="row"><Link className="icon-b only-s" href="/admin/chats" aria-label={t.prev}><Icon name="back" /></Link><h2>{data.order.name}</h2><StatusTag status={data.order.status} /><Link className="link" href={`/admin/orders/${id}`}>{data.order.number}</Link><span className="spring" /><span className="row hide-s"><ContactLinks o={data.order} /></span></div>
      <Thread messages={data.messages} me="admin" names={{ client: data.order.name, admin: t.you }} locale={locale} read={t.read} sent={t.sent} />
      <Composer placeholder={t.placeholder} send={t.send} onSend={async (body) => {
        try { const r = await api<{ messages: ChatMessage[] }>(url, { body }); setData({ ...data, messages: r.messages }); onChange(); } catch (e) { fail(e); throw e; }
      }} />
    </section>
  );
}
