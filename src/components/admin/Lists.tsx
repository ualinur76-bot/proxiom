"use client";
import { useState } from "react";
import type { AdminKey } from "@/i18n/admin";
import { api } from "@/lib/client";
import { fill } from "@/lib/locale";
import { Icon } from "../Icon";
import { useAdmin, useLoad } from "./context";

type Review = { id: string; name: string; rating: number; body: string; status: "pending" | "approved" | "rejected"; created_at: string };

export function Reviews() {
  const { t, date, fail, ask, toast } = useAdmin();
  const { data, reload } = useLoad<Review[]>("/api/admin/reviews");
  const set = async (id: string, status: Review["status"]) => { try { await api(`/api/admin/reviews/${id}`, { status }, "PATCH"); toast(t.saved); reload(); } catch (e) { fail(e); } };
  if (data?.length === 0) return <p className="box muted">{t.empty}</p>;
  return (
    <>{data?.map((r) => (
      <article key={r.id} className="box review">
        <div className="row"><b>{r.name}</b><span className="stars" role="img" aria-label={`${r.rating}/5`}>{Array.from({ length: r.rating }, (_, i) => <Icon key={i} name="star" size={17} />)}</span><span className="tag" data-status={{ pending: "waiting", approved: "done", rejected: "cancelled" }[r.status]}>{t[r.status]}</span><small className="muted">{date(r.created_at)}</small></div>
        <p className="pre">{r.body}</p>
        <div className="row">
          {r.status !== "approved" && <button className="b main" onClick={() => set(r.id, "approved")}>{t.approve}</button>}
          {r.status === "approved" && <button className="b" onClick={() => set(r.id, "pending")}>{t.unpublish}</button>}
          {r.status !== "rejected" && <button className="b" onClick={() => set(r.id, "rejected")}>{t.reject}</button>}
          <button className="b danger" onClick={() => ask({ text: fill(t.deleteAsk, { name: r.name }), action: t.delete, danger: true, run: async () => { await api(`/api/admin/reviews/${r.id}`, undefined, "DELETE"); reload(); } })}>{t.delete}</button>
        </div>
      </article>
    ))}</>
  );
}

type Event = { id: number; actor: string; action: string; data: Record<string, unknown>; created_at: string };
type Letter = { id: number; recipient: string; subject: string; status: "sent" | "failed"; error: string | null; created_at: string; can_retry: boolean };

export function Logs() {
  const { t } = useAdmin();
  const [tab, setTab] = useState<"events" | "emails">("events");
  return (
    <>
      <div className="tabs" role="group">{(["events", "emails"] as const).map((k) => <button key={k} aria-pressed={k === tab} onClick={() => setTab(k)}>{t[k]}</button>)}</div>
      {tab === "events" ? <Events /> : <Letters />}
    </>
  );
}

function Events() {
  const { t, date, status } = useAdmin();
  const { data } = useLoad<Event[]>("/api/admin/events");
  const detail = (d: Event["data"]) => [d.number, d.to ? status[d.to as keyof typeof status] : null, d.name, d.email, d.resource && (t[d.resource as AdminKey] ?? d.resource), d.key && (t[d.key as AdminKey] ?? d.key), d.error].filter(Boolean).join(", ");
  if (data?.length === 0) return <p className="box muted">{t.empty}</p>;
  return data ? <div className="box flush"><table className="list"><thead><tr><th>{t.date}</th><th>{t.who}</th><th>{t.what}</th><th /></tr></thead><tbody>{data.map((e) => <tr key={e.id}><td data-l={t.date}>{date(e.created_at)}</td><td data-l={t.who}>{e.actor}</td><td data-l={t.what}>{t[`e_${e.action}` as AdminKey] ?? e.action}</td><td className="wrap-any">{detail(e.data)}</td></tr>)}</tbody></table></div> : null;
}

function Letters() {
  const { t, date, toast, fail } = useAdmin();
  const { data, reload } = useLoad<Letter[]>("/api/admin/emails");
  const [busy, setBusy] = useState(0);
  if (data?.length === 0) return <p className="box muted">{t.empty}</p>;
  return data ? (
    <div className="box flush"><table className="list"><thead><tr><th>{t.date}</th><th>{t.to}</th><th>{t.subject}</th><th>{t.result}</th><th /></tr></thead><tbody>{data.map((m) => (
      <tr key={m.id}><td data-l={t.date}>{date(m.created_at)}</td><td data-l={t.to}>{m.recipient || "-"}</td><td data-l={t.subject}>{m.subject}</td>
        <td data-l={t.result}><span className="tag" data-status={m.status === "sent" ? "done" : "bad"}>{m.status === "sent" ? t.sent : t.failed}</span>{m.error && <small className="wrap-any">{m.error}</small>}</td>
        <td className="acts">{m.status === "failed" && m.can_retry && <button className="b" disabled={busy === m.id} onClick={async () => { setBusy(m.id); try { await api("/api/admin/retry-email", { id: m.id }); toast(t.testSent); } catch (e) { fail(e); } setBusy(0); reload(); }}>{t.retry}</button>}</td></tr>
    ))}</tbody></table></div>
  ) : null;
}
