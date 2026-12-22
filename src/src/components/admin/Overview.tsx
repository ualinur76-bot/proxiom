"use client";
import Link from "next/link";
import { useState } from "react";
import { pick, type I18n } from "@/lib/locale";
import { useAdmin, useLoad } from "./context";

type Data = {
  totals: Record<"orders" | "clients" | "active" | "done" | "unread" | "reviews", number>;
  days: { day: string; n: number }[]; types: { i18n: I18n<{ title: string }>; n: number }[]; mailReady: boolean; blobReady: boolean;
};

export function Overview() {
  const { t } = useAdmin();
  const { data } = useLoad<Data>("/api/admin/overview");
  if (!data) return <p className="muted" aria-busy="true">…</p>;
  const tiles: [string, number, string][] = [
    [t.totalOrders, data.totals.orders, "orders"], [t.activeOrders, data.totals.active, "orders"], [t.doneOrders, data.totals.done, "orders?status=done"],
    [t.newClients, data.totals.clients, "clients"], [t.unread, data.totals.unread, "chats"], [t.publishedReviews, data.totals.reviews, "reviews"],
  ];
  return (
    <>
      {!data.mailReady && <p className="warn">{t.mailOff}</p>}
      {!data.blobReady && <p className="warn">{t.blobOff}</p>}
      <div className="tiles">{tiles.map(([label, n, href]) => <Link key={label} href={`/admin/${href}`}><span>{label}</span><b>{n}</b></Link>)}</div>
      {data.totals.orders === 0 ? <p className="box muted">{t.noOrdersYet}</p> : <div className="charts"><Days days={data.days} /><Types types={data.types} /></div>}
    </>
  );
}

function Days({ days }: { days: Data["days"] }) {
  const { t, date } = useAdmin();
  const [at, setAt] = useState<number | null>(null);
  const W = 720, H = 240, L = 34, B = 26, T = 34;
  const top = Math.max(...days.map((d) => d.n));
  const step = Math.max(1, Math.ceil(top / 4)), max = Math.max(step, Math.ceil(top / step) * step);
  const slot = (W - L) / days.length, bar = Math.min(16, slot - 4);
  const y = (n: number) => T + (H - T - B) * (1 - n / max);
  const label = (d: string) => date(`${d}T12:00:00`, true);
  const tip = at === null ? null : days[at];
  return (
    <section className="box">
      <h2>{t.byDay}</h2>
      <div className="plot" onPointerLeave={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t.byDay}: ${days.reduce((s, d) => s + d.n, 0)}`}>
          {Array.from({ length: max / step + 1 }, (_, i) => i * step).map((v) => <g key={v}><line x1={L} x2={W} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
          {days.map((d, i) => {
            const x = L + i * slot + (slot - bar) / 2, h = H - B - y(d.n), r = Math.min(4, h);
            return (
              <g key={d.day} onPointerEnter={() => setAt(i)}>
                <rect x={L + i * slot} y={T} width={slot} height={H - T - B} fill="transparent" />
                {d.n > 0 && <path className="bar" data-on={at === i || undefined} d={`M${x} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bar - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`} />}
                {i % 7 === 1 && <text x={i > days.length - 3 ? W : x + bar / 2} y={H - 6} textAnchor={i > days.length - 3 ? "end" : "middle"}>{label(d.day)}</text>}
              </g>
            );
          })}
        </svg>
        {tip && <div className="tip" style={{ left: `${((L + (at! + 0.5) * slot) / W) * 100}%`, top: `${(y(tip.n) / H) * 100}%` }}><b>{tip.n}</b> {label(tip.day)}</div>}
      </div>
      <details className="as-table"><summary>{t.table}</summary><table><thead><tr><th>{t.day}</th><th>{t.count}</th></tr></thead><tbody>{days.filter((d) => d.n).map((d) => <tr key={d.day}><td>{label(d.day)}</td><td>{d.n}</td></tr>)}</tbody></table></details>
    </section>
  );
}

function Types({ types }: { types: Data["types"] }) {
  const { t, locale } = useAdmin();
  const max = Math.max(...types.map((x) => x.n)), total = types.reduce((s, x) => s + x.n, 0);
  return (
    <section className="box">
      <h2>{t.byType}</h2>
      <dl className="hbars">
        {types.map((x, i) => { const name = pick(x.i18n, locale).title; return <div key={i} title={`${name}: ${x.n} / ${total}, ${Math.round((x.n / total) * 100)}%`}><dt>{name}</dt><dd><i style={{ width: `${(x.n / max) * 100}%` }} /><b>{x.n}</b></dd></div>; })}
      </dl>
    </section>
  );
}
