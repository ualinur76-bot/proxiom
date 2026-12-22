"use client";
import { Fragment } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, copy } from "@/lib/client";
import { fill, pick } from "@/lib/locale";
import { showPhone, statuses, type Status } from "@/lib/order-form";
import type { Service } from "@/lib/content";
import { useAdmin, useDebounced, useLoad } from "./context";

type Row = { id: string; number: string; name: string; phone: string; service_slug: string; service_title: string; budget: string; status: Status; created_at: string; unread: number };
type Details = Row & { email: string; description: string; contact_method: "phone" | "whatsapp" | "telegram" | "email"; email_consent: boolean; payment_visible: boolean; chatUrl: string; quizText?: Record<string, [string, string][]>; notes: { id: string; body: string; created_at: string }[] };

export const StatusTag = ({ status }: { status: Status }) => { const { status: names } = useAdmin(); return <span className="tag" data-status={status}>{names[status]}</span>; };

export function Orders() {
  const { t, status: names, locale, date } = useAdmin();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [f, setF] = useState({ status: params.get("status") ?? "", type: "", sort: "created:desc", page: 1 });
  const search = useDebounced(q);
  const [sort, dir] = f.sort.split(":");
  const { data } = useLoad<{ rows: Row[]; total: number; page: number; pages: number }>(`/api/admin/orders?${new URLSearchParams({ q: search, status: f.status, type: f.type, sort, dir, page: String(f.page) })}`);
  const { data: services } = useLoad<Service[]>("/api/admin/content/services");
  const typeName = (r: Row) => { const s = services?.find((x) => x.slug === r.service_slug); return s ? pick(s.i18n, locale).title : r.service_title; };
  return (
    <>
      <div className="filters">
        <input type="search" aria-label={t.search} placeholder={t.searchOrders} value={q} onChange={(e) => { setQ(e.target.value); setF({ ...f, page: 1 }); }} />
        <select aria-label={t.status} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value, page: 1 })}><option value="">{t.allStatuses}</option>{statuses.map((s) => <option key={s} value={s}>{names[s]}</option>)}</select>
        <select aria-label={t.type} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, page: 1 })}><option value="">{t.allTypes}</option>{services?.map((s) => <option key={s.slug} value={s.slug}>{pick(s.i18n, locale).title}</option>)}</select>
        <select aria-label={t.sortBy} value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value, page: 1 })}><option value="created:desc">{t.sortNew}</option><option value="created:asc">{t.sortOld}</option><option value="updated:desc">{t.sortUpdated}</option><option value="name:asc">{t.sortName}</option></select>
      </div>
      {data && (data.rows.length === 0 ? <p className="box muted">{search || f.status || f.type ? t.nothing : t.empty}</p> : (
        <div className="box flush">
          <table className="list">
            <thead><tr><th>{t.number}</th><th>{t.client}</th><th>{t.type}</th><th>{t.budget}</th><th>{t.status}</th><th>{t.date}</th></tr></thead>
            <tbody>{data.rows.map((r) => (
              <tr key={r.id}>
                <td data-l={t.number}><Link className="cover" href={`/admin/orders/${r.id}`}>{r.number}</Link>{r.unread > 0 && <i className="dot" title={t.unread}>{r.unread}</i>}</td>
                <td data-l={t.client}><b>{r.name}</b><small>{showPhone(r.phone)}</small></td><td data-l={t.type}>{typeName(r)}</td><td data-l={t.budget}>{r.budget || "-"}</td>
                <td data-l={t.status}><StatusTag status={r.status} /></td><td data-l={t.date}>{date(r.created_at)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ))}
      {data && data.pages > 1 && <div className="row"><button className="b" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>{t.prev}</button><span>{fill(t.page, { page: data.page, pages: data.pages })}</span><button className="b" disabled={f.page >= data.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>{t.forward}</button></div>}
    </>
  );
}

export function ContactLinks({ o }: { o: Pick<Details, "phone" | "email"> }) {
  const { t } = useAdmin();
  return <><a className="b" href={`tel:+${o.phone}`}>{t.call}</a><a className="b" href={`https://wa.me/${o.phone}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>{o.email && <a className="b" href={`mailto:${o.email}`}>{t.write}</a>}</>;
}

export function OrderCard({ id }: { id: string }) {
  const { t, status: names, methods, date, toast, fail, ask, locale } = useAdmin();
  const router = useRouter();
  const url = `/api/admin/orders/${id}`;
  const { data: o, setData } = useLoad<Details>(url);
  const [note, setNote] = useState("");
  if (!o) return null;
  // The control reacts at once and returns to the old value if the server refuses
  const patch = async (p: Partial<Pick<Details, "status" | "payment_visible">> & { resetLink?: true }) => {
    setData({ ...o, ...p });
    try { setData(await api(url, p, "PATCH")); toast(t.saved); } catch (e) { setData(o); fail(e); }
  };
  return (
    <>
      <div className="row"><h2 className="big">{o.number}</h2><StatusTag status={o.status} /><span className="muted">{date(o.created_at)}</span></div>
      <div className="split">
        <div>
          <section className="box">
            <dl className="facts">
              <dt>{t.client}</dt><dd>{o.name}</dd><dt>{t.phone}</dt><dd>{showPhone(o.phone)}</dd>{o.email && <><dt>{t.email}</dt><dd>{o.email}</dd></>}
              <dt>{t.type}</dt><dd>{o.service_title}</dd><dt>{t.budget}</dt><dd>{o.budget || "-"}</dd><dt>{t.method}</dt><dd>{methods[o.contact_method]}</dd>
              <dt>{t.mailAgree}</dt><dd>{o.email_consent ? t.yes : t.no}</dd><dt>{t.description}</dt><dd className="pre">{o.description}</dd>
            </dl>
            {(o.quizText?.[locale] ?? []).length > 0 && (
              <div className="quiz-answers"><h3>{t.quizAnswers}</h3><dl className="facts">{o.quizText![locale].map(([q, a]) => <Fragment key={q}><dt>{q}</dt><dd>{a}</dd></Fragment>)}</dl></div>
            )}
            <div className="row"><Link className="b main" href={`/admin/chats/${id}`}>{t.openChat}</Link><ContactLinks o={o} /></div>
          </section>
          <section className="box">
            <h2>{t.notes}</h2><p className="muted">{t.notesHint}</p>
            <form onSubmit={async (e) => { e.preventDefault(); if (!note.trim()) return; try { setData(await api(url, { note })); setNote(""); } catch (err) { fail(err); } }}>
              <textarea rows={2} aria-label={t.addNote} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /><button className="b" disabled={!note.trim()}>{t.addNote}</button>
            </form>
            {o.notes.map((n) => <div key={n.id} className="note"><p className="pre">{n.body}</p><small>{date(n.created_at)}</small></div>)}
          </section>
        </div>
        <div>
          <section className="box"><label className="f"><span>{t.status}</span><select value={o.status} onChange={(e) => patch({ status: e.target.value as Status })}>{statuses.map((s) => <option key={s} value={s}>{names[s]}</option>)}</select></label></section>
          <section className="box"><label className="switch"><input type="checkbox" checked={o.payment_visible} onChange={(e) => patch({ payment_visible: e.target.checked })} /><span>{t.payToggle}</span></label><p className="muted">{t.payHint}</p></section>
          <section className="box"><h2>{t.chatLink}</h2><div className="row"><button className="b" onClick={async () => { await copy(o.chatUrl); toast(t.copied); }}>{t.copyLink}</button><button className="b" onClick={() => ask({ text: t.resetAsk, action: t.resetLink, run: () => patch({ resetLink: true }) })}>{t.resetLink}</button></div></section>
          <button className="b danger" onClick={() => ask({ text: fill(t.deleteOrderAsk, { name: o.number }), action: t.delete, danger: true, run: async () => { await api(url, undefined, "DELETE"); router.push("/admin/orders"); } })}>{t.deleteOrder}</button>
        </div>
      </div>
    </>
  );
}

type Client = { id: string; name: string; phone: string; email: string; account_email: string | null; news: boolean | null; created_at: string; orders: number; last_order: string | null };
export function Clients() {
  const { t, date, ask } = useAdmin();
  const [q, setQ] = useState("");
  const { data, reload } = useLoad<Client[]>(`/api/admin/clients?${new URLSearchParams({ q: useDebounced(q) })}`);
  return (
    <>
      <div className="filters"><input type="search" aria-label={t.search} placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {data && (data.length === 0 ? <p className="box muted">{q ? t.nothing : t.empty}</p> : (
        <div className="box flush"><table className="list">
          <thead><tr><th>{t.client}</th><th>{t.phone}</th><th>{t.accountEmail}</th><th>{t.ordersCount}</th><th>{t.lastOrder}</th><th /></tr></thead>
          <tbody>{data.map((c) => (
            <tr key={c.id}><td data-l={t.client}><b>{c.name}</b></td><td data-l={t.phone}>{showPhone(c.phone)}</td><td data-l={t.accountEmail}>{c.account_email ?? (c.email || "-")}{c.news && <small>{t.newsYes}</small>}</td><td data-l={t.ordersCount}>{c.orders}</td><td data-l={t.lastOrder}>{c.last_order ? date(c.last_order) : "-"}</td>
              <td className="acts"><Link className="b" href={`/admin/orders?q=${c.phone}`}>{t.showOrders}</Link><button className="b danger" onClick={() => ask({ text: fill(t.deleteClientAsk, { name: c.name }), action: t.delete, danger: true, run: async () => { await api(`/api/admin/clients/${c.id}`, undefined, "DELETE"); reload(); } })}>{t.delete}</button></td></tr>
          ))}</tbody></table></div>
      ))}
    </>
  );
}
