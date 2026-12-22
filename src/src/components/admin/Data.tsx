"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { fill } from "@/lib/locale";
import { useAdmin, useDebounced, useLoad } from "./context";

type Letter = { id: number; subject: string; recipients: number; sent: number; failed: number; created_at: string };

export function Newsletter() {
  const { t, date, ask, toast } = useAdmin();
  const { data, reload } = useLoad<{ subscribers: number; history: Letter[] }>("/api/admin/newsletter");
  const [v, setV] = useState({ subject: "", body: "" });
  if (!data) return null;
  const ready = v.subject.trim().length >= 2 && v.body.trim().length >= 5 && data.subscribers > 0;
  return (
    <>
      <form className="box settings" onSubmit={(e) => {
        e.preventDefault();
        ask({ text: fill(t.sendLetterAsk, { n: data.subscribers }), action: t.sendLetter, run: async () => {
          const r = await api<{ recipients: number; sent: number }>("/api/admin/newsletter", v);
          toast(fill(t.letterSent, r));
          setV({ subject: "", body: "" });
          reload();
        } });
      }}>
        <h2>{t.newsletter}</h2>
        <p className="muted">{data.subscribers ? fill(t.subscribers, { n: data.subscribers }) : t.noSubscribers}</p>
        <label className="f"><span>{t.letterSubject}</span><input maxLength={150} value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} /></label>
        <label className="f"><span>{t.letterBody}</span><textarea rows={8} maxLength={5000} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} /></label>
        <div className="row"><button className="b main" disabled={!ready}>{t.sendLetter}</button></div>
      </form>
      {data.history.length > 0 && (
        <div className="box flush">
          <table className="list">
            <thead><tr><th>{t.date}</th><th>{t.subject}</th><th>{t.recipients}</th><th>{t.result}</th></tr></thead>
            <tbody>{data.history.map((l) => <tr key={l.id}><td data-l={t.date}>{date(l.created_at)}</td><td data-l={t.subject}>{l.subject}</td><td data-l={t.recipients}>{l.recipients}</td><td data-l={t.result}>{fill(t.letterSent, l)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

type Col = { name: string; type: string };
type Rows = { table: string; columns: Col[]; rows: Record<string, unknown>[]; total: number; page: number; pages: number; sort: string; dir: "asc" | "desc" };

const cell = (v: unknown, type: string, date: (d: string) => string) => {
  if (v === null || v === undefined) return "";
  if (type.startsWith("timestamp") && typeof v === "string") return date(v);
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
};

export function Database() {
  const { t } = useAdmin();
  const [table, setTable] = useState("");
  const { data } = useLoad<{ tables: { table: string; rows: number }[] }>("/api/admin/db");
  return (
    <>
      <p className="muted hint">{t.dbHint}</p>
      {table ? <TableView key={table} table={table} back={() => setTable("")} /> : (
        <div className="db-tables">
          {data?.tables.map((x) => <button key={x.table} className="box" onClick={() => setTable(x.table)}><b>{x.table}</b><span>{t.rows}: {x.rows}</span></button>)}
        </div>
      )}
    </>
  );
}

function TableView({ table, back }: { table: string; back: () => void }) {
  const { t, date, fail } = useAdmin();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ page: 1, sort: "", dir: "desc" });
  const search = useDebounced(q);
  const params = (extra: Record<string, string> = {}) => new URLSearchParams({ table, q: search, page: String(f.page), sort: f.sort, dir: f.dir, ...extra });
  const { data } = useLoad<Rows>(`/api/admin/db?${params()}`);
  const fmt = (d: string) => date(d);

  async function csv() {
    try {
      const all = await api<Rows>(`/api/admin/db?${params({ all: "1", page: "1" })}`);
      const esc = (s: string) => (/[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
      const lines = [all.columns.map((c) => c.name).join(","), ...all.rows.map((r) => all.columns.map((c) => esc(cell(r[c.name], "text", fmt))).join(","))];
      const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
      Object.assign(document.createElement("a"), { href: url, download: `${table}.csv` }).click();
      URL.revokeObjectURL(url);
    } catch (e) { fail(e); }
  }
  return (
    <>
      <div className="filters">
        <button className="b" onClick={back}>{t.allTables}</button>
        <h2 className="db-name">{table}{data && <small>{t.rows}: {data.total}</small>}</h2>
        <input type="search" aria-label={t.search} placeholder={t.search} value={q} onChange={(e) => { setQ(e.target.value); setF({ ...f, page: 1 }); }} />
        <button className="b" onClick={csv}>{t.csv}</button>
      </div>
      {data && (data.rows.length === 0 ? <p className="box muted">{q ? t.nothing : t.empty}</p> : (
        <div className="box flush db-scroll">
          <table className="db-table">
            <thead><tr>{data.columns.map((c) => (
              <th key={c.name}><button onClick={() => setF({ page: 1, sort: c.name, dir: data.sort === c.name && data.dir === "desc" ? "asc" : "desc" })}>
                {c.name}{data.sort === c.name ? (data.dir === "desc" ? " ↓" : " ↑") : ""}</button></th>
            ))}</tr></thead>
            <tbody>{data.rows.map((r, i) => <tr key={i}>{data.columns.map((c) => { const s = cell(r[c.name], c.type, fmt); return <td key={c.name} title={s.length > 60 ? s : undefined}>{s.length > 120 ? `${s.slice(0, 120)}…` : s}</td>; })}</tr>)}</tbody>
          </table>
        </div>
      ))}
      {data && data.pages > 1 && <div className="row"><button className="b" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}>{t.prev}</button><span>{fill(t.page, { page: data.page, pages: data.pages })}</span><button className="b" disabled={f.page >= data.pages} onClick={() => setF({ ...f, page: f.page + 1 })}>{t.forward}</button></div>}
    </>
  );
}
