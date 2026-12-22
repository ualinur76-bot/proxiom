"use client";
import { useState } from "react";
import type { AdminKey } from "@/i18n/admin";
import { api } from "@/lib/client";
import { fill } from "@/lib/locale";
import { Icon } from "../Icon";
import { useAdmin, useLoad } from "./context";

// The same list as PERMS in lib/auth.ts, in menu order
const PERMS = ["orders", "clients", "chats", "newsletter", "services", "projects", "reviews", "advantages", "faq", "contacts", "payments", "settings", "database", "logs", "team"] as const;
type Perm = (typeof PERMS)[number];
type Member = { id: string; email: string; name: string; owner: boolean; perms: Perm[]; active: boolean; invited_until: string | null; last_seen: string | null };
type Data = { members: Member[]; me: { id: string; owner: boolean; perms: Perm[] } };

/** Ticks for the sections. Only rights the current member has can be handed out. */
function PermBoxes({ value, set, mine }: { value: Perm[]; set: (v: Perm[]) => void; mine: Perm[] }) {
  const { t } = useAdmin();
  const toggle = (p: Perm) => set(value.includes(p) ? value.filter((x) => x !== p) : [...value, p]);
  return (
    <fieldset className="perm-grid">
      <legend>{t.access}</legend>
      <div className="perm-actions">
        <button type="button" className="link" onClick={() => set([...mine])}>{t.allAccess}</button>
        <button type="button" className="link" onClick={() => set([])}>{t.noneAccess}</button>
      </div>
      <div className="perm-list">
        {PERMS.map((p) => (
          <label key={p} className="tick" data-off={!mine.includes(p) || undefined}>
            <input type="checkbox" checked={value.includes(p)} disabled={!mine.includes(p)} onChange={() => toggle(p)} />
            <span>{t[p as AdminKey]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Invite({ mine, done }: { mine: Perm[]; done: () => void }) {
  const { t, toast, fail } = useAdmin();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [perms, setPerms] = useState<Perm[]>(["orders", "chats"].filter((p) => mine.includes(p as Perm)) as Perm[]);
  const [busy, setBusy] = useState(false);
  return (
    <form className="box settings" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true);
      try {
        await api("/api/admin/team", { email, name, perms });
        toast(fill(t.inviteSent, { email }));
        setEmail(""); setName(""); done();
      } catch (err) { fail(err); }
      setBusy(false);
    }}>
      <h2>{t.addMember}</h2>
      <p className="muted">{t.teamLead}</p>
      <label className="f"><span>Gmail</span><input type="email" required maxLength={200} autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com" /></label>
      <label className="f"><span>{t.memberName}</span><input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <PermBoxes value={perms} set={setPerms} mine={mine} />
      <div className="row"><button className="b main" disabled={busy}><Icon name="plus" size={18} />{t.sendInvite}</button></div>
    </form>
  );
}

function MemberRow({ m, me, mine, reload }: { m: Member; me: Data["me"]; mine: Perm[]; reload: () => void }) {
  const { t, toast, fail, ask, date } = useAdmin();
  const [edit, setEdit] = useState(false);
  const [perms, setPerms] = useState<Perm[]>(m.perms);
  const [name, setName] = useState(m.name);
  const locked = m.owner || m.id === me.id;
  const expired = !m.active && (!m.invited_until || new Date(m.invited_until) < new Date());
  const state = m.owner ? t.ownerTag : m.active ? t.activeTag : expired ? t.expiredTag : t.pendingTag;
  return (
    <div className="member">
      <div className="item">
        <div>
          <b>{m.name || m.email}</b>
          <small>{[m.name && m.email, m.id === me.id && t.itsYou, m.last_seen && `${t.lastSeen}: ${date(m.last_seen, true)}`].filter(Boolean).join(" · ")}</small>
          <small className="perm-line">{m.owner ? t.everything : m.perms.length ? m.perms.map((p) => t[p as AdminKey]).join(", ") : "—"}</small>
        </div>
        <span className="tag" data-status={m.owner || m.active ? "done" : expired ? "cancelled" : "waiting"}>{state}</span>
        {!locked && !m.active && <button className="b" onClick={async () => { try { await api(`/api/admin/team/${m.id}`, {}); toast(fill(t.inviteSent, { email: m.email })); reload(); } catch (e) { fail(e); } }}>{t.resend}</button>}
        {!locked && <button className="b" aria-expanded={edit} onClick={() => setEdit(!edit)}>{t.edit}</button>}
        {!locked && <button className="icon-b" aria-label={`${t.delete}: ${m.email}`} onClick={() => ask({ text: fill(t.removeMember, { email: m.email }), action: t.delete, danger: true, run: async () => { await api(`/api/admin/team/${m.id}`, undefined, "DELETE"); toast(t.memberRemoved); reload(); } })}><Icon name="trash" /></button>}
      </div>
      {edit && (
        <form className="member-edit" onSubmit={async (e) => {
          e.preventDefault();
          try { await api(`/api/admin/team/${m.id}`, { perms, name }, "PATCH"); toast(t.saved); setEdit(false); reload(); } catch (err) { fail(err); }
        }}>
          <label className="f"><span>{t.memberName}</span><input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <PermBoxes value={perms} set={setPerms} mine={mine} />
          <div className="row"><button className="b main">{t.save}</button><button type="button" className="b" onClick={() => setEdit(false)}>{t.cancel}</button></div>
        </form>
      )}
    </div>
  );
}

export function Team() {
  const { t } = useAdmin();
  const { data, reload } = useLoad<Data>("/api/admin/team");
  if (!data) return null;
  const mine = (data.me.owner ? PERMS : data.me.perms) as Perm[];
  return (
    <>
      <Invite mine={[...mine]} done={reload} />
      <div className="box flush">
        {data.members.map((m) => <MemberRow key={m.id + m.perms.join()} m={m} me={data.me} mine={[...mine]} reload={reload} />)}
      </div>
      <p className="muted hint">{t.ownerHint}</p>
    </>
  );
}

/** Every member's own page: who am I, what may I open, my password. */
export function Profile() {
  const { t, email, owner, perms, toast, fail } = useAdmin();
  const [p, setP] = useState({ current: "", next: "" });
  return (
    <>
      <section className="box">
        <h2>{email}</h2>
        <p><b>{t.yourAccess}:</b> {owner ? t.everything : (perms ?? []).map((x) => t[x as AdminKey] ?? x).join(", ") || "—"}</p>
      </section>
      <form className="box settings" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/admin/password", p); setP({ current: "", next: "" }); toast(t.passwordDone); } catch (err) { fail(err); } }}>
        <h2>{t.security}</h2>
        <label className="f"><span>{t.currentPassword}</span><input type="password" required autoComplete="current-password" value={p.current} onChange={(e) => setP({ ...p, current: e.target.value })} /></label>
        <label className="f"><span>{t.newPassword}</span><input type="password" required minLength={12} autoComplete="new-password" value={p.next} onChange={(e) => setP({ ...p, next: e.target.value })} /></label>
        <div className="row"><button className="b main">{t.save}</button></div>
      </form>
    </>
  );
}
