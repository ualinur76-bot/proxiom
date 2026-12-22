"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { fill, localeNames, locales } from "@/lib/locale";
import type { AdminKey } from "@/i18n/admin";
import { Icon } from "../Icon";
import { Logo } from "../Logo";
import { usePoll } from "../usePoll";
import { useAdmin, useLoad } from "./context";

const groups: AdminKey[][] = [["overview", "orders", "clients", "chats", "newsletter"], ["services", "projects", "reviews", "advantages", "faq"], ["contacts", "payments", "settings", "database", "logs"], ["team", "profile"]];
/** Sections everyone in the team sees; the rest need a ticked permission. */
export const openSections = new Set(["overview", "profile"]);
export const allowedTo = (owner: boolean | undefined, perms: string[] | undefined, k: string) => openSections.has(k) || Boolean(owner) || Boolean(perms?.includes(k));
type Badges = { orders: number; chats: number; reviews: number; notifications: number };
type Note = { id: number; kind: string; data: Record<string, string>; order_id: string | null; created_at: string; read_at: string | null };

export function PanelLanguage() {
  const { t, locale } = useAdmin();
  const router = useRouter();
  return (
    <div className="lang" role="group" aria-label={t.language}>
      {locales.map((l) => <button type="button" key={l} aria-pressed={l === locale} onClick={() => { document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`; router.refresh(); }}>{localeNames[l]}</button>)}
    </div>
  );
}

function Notifications({ count, onRead }: { count: number; onRead: () => void }) {
  const { t } = useAdmin();
  const [open, setOpen] = useState(false);
  return (
    <div className="bell">
      <button className="icon-b" aria-expanded={open} aria-label={`${t.notifications}: ${count}`} onClick={() => setOpen(!open)}><Icon name="bell" />{count > 0 && <i>{count > 99 ? "99+" : count}</i>}</button>
      {open && <NotificationList count={count} onRead={onRead} close={() => setOpen(false)} />}
    </div>
  );
}

function NotificationList({ count, onRead, close }: { count: number; onRead: () => void; close: () => void }) {
  const { t, status, date, fail } = useAdmin();
  const { data, reload } = useLoad<Note[]>("/api/admin/notifications");
  const text = (n: Note) => fill(t[`n_${n.kind}` as AdminKey] ?? n.kind, { ...n.data, to: status[n.data.to as keyof typeof status] ?? n.data.to ?? "" });
  const href = (n: Note) => (n.kind === "new_review" ? "/admin/reviews" : n.kind === "email_failed" ? "/admin/logs" : n.kind === "new_account" ? `/admin/orders/${n.order_id}` : n.kind === "new_message" ? `/admin/chats/${n.order_id}` : `/admin/orders/${n.order_id}`);
  return (
    <div className="bell-list">
      <div className="bell-head"><b>{t.notifications}</b>{count > 0 && <button className="link" onClick={async () => { try { await api("/api/admin/notifications", {}); reload(); onRead(); } catch (e) { fail(e); } }}>{t.markRead}</button>}</div>
      {data?.length === 0 && <p className="muted">{t.empty}</p>}
      {data?.map((n) => <Link key={n.id} href={href(n)} data-new={!n.read_at || undefined} onClick={close}><span>{text(n)}</span><small>{date(n.created_at)}</small></Link>)}
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { t, team, email, locale, fail, owner, perms } = useAdmin();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [badges, setBadges] = useState<Badges>();
  const refresh = useCallback(async () => { try { setBadges(await api("/api/admin/badges")); } catch { /* shown by the section itself */ } }, []);
  useEffect(() => { refresh(); setOpen(false); }, [path, refresh]);
  usePoll(refresh, path, 15_000);
  const unseen = badges?.notifications ?? 0;
  useEffect(() => { document.title = `${unseen ? `(${unseen}) ` : ""}${team}`; }, [unseen, team, path]);
  const section = path.split("/")[2] ?? "overview";

  return (
    <div className="shell" data-open={open || undefined}>
      <aside id="side">
        <Link href="/admin" className="side-logo"><Logo name={team} /></Link>
        <nav>
          {groups.map((g, i) => (
            <ul key={i}>
              {g.filter((k) => allowedTo(owner, perms, k)).map((k) => {
                const n = badges?.[k as keyof Badges] ?? 0;
                return <li key={k}><Link href={k === "overview" ? "/admin" : `/admin/${k}`} aria-current={section === k ? "page" : undefined}>{t[k]}{n > 0 && <i>{n}</i>}</Link></li>;
              })}
            </ul>
          ))}
        </nav>
        <PanelLanguage />
      </aside>
      <button className="veil" aria-label={t.close} tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} />
      <div className="stage">
        <header>
          <button className="icon-b burger" aria-label={t.menu} aria-expanded={open} aria-controls="side" onClick={() => setOpen(!open)}><Icon name="menu" /></button>
          <h1>{t[section as AdminKey] ?? ""}</h1>
          <a className="link hide-s" href={`/${locale}`} target="_blank">{t.toSite}</a>
          <Notifications count={unseen} onRead={refresh} />
          <button className="link" title={email} onClick={async () => { try { await api("/api/auth/logout", {}); location.href = "/admin"; } catch (e) { fail(e); } }}>{t.logout}</button>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
