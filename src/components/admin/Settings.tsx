"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/client";
import type { Settings as All } from "@/lib/content";
import { fill, kzt, localeNames, locales, rub, type Locale } from "@/lib/locale";
import type { SettingsKey } from "@/lib/resources";
import { useAdmin, useLoad } from "./context";

/** One settings group: loads, edits and saves independently of the others. */
function Group<K extends SettingsKey>({ k, title, hint, children, extra }: { k: K; title: string; hint?: string; children: (v: All[K], set: (p: Partial<All[K]>) => void) => ReactNode; extra?: ReactNode }) {
  const { t, toast, errorText } = useAdmin();
  const { data } = useLoad<All>("/api/admin/settings");
  const [v, setV] = useState<All[K]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setV(data[k]); }, [data, k]);
  if (!v) return null;
  return (
    <form className="box settings" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      setError("");
      try { setV(await api("/api/admin/settings", { key: k, value: v }, "PUT")); toast(t.saved); } catch (err) { setError(errorText(err)); }
      setBusy(false);
    }}>
      <h2>{title}</h2>{hint && <p className="muted">{hint}</p>}
      {children(v, (p) => setV({ ...v, ...p }))}
      <p className="error" role="alert">{error}</p>
      <div className="row"><button className="b main" disabled={busy}>{t.save}</button>{extra}</div>
    </form>
  );
}

function PerLanguage({ label, value, set, area }: { label: string; value: Record<Locale, string>; set: (v: Record<Locale, string>) => void; area?: boolean }) {
  return <fieldset><legend>{label}</legend>{locales.map((l) => <label key={l} className="f lang-f"><span>{localeNames[l]}</span>{area ? <textarea rows={2} value={value[l]} onChange={(e) => set({ ...value, [l]: e.target.value })} /> : <input value={value[l]} onChange={(e) => set({ ...value, [l]: e.target.value })} />}</label>)}</fieldset>;
}

export function PaymentNote() {
  const { t } = useAdmin();
  return <Group k="payment" title={t.payNote}>{(v, set) => <PerLanguage label="" area value={v.note} set={(note) => set({ note })} />}</Group>;
}

function GmailBox() {
  const { t, toast, fail } = useAdmin();
  const { data } = useLoad<All & { gmail: { client: boolean; sender: string; fromEnv: boolean; smtp: string } }>("/api/admin/settings");
  useEffect(() => {
    const g = new URLSearchParams(location.search).get("gmail");
    if (!g) return;
    history.replaceState(null, "", "/admin/settings");
    if (g === "connected") toast(t.gmail_connected); else fail(new ApiError(400, `gmail_${g}`));
  }, [t, toast, fail]);
  if (!data) return null;
  const g = data.gmail;
  return (
    <section className="box settings">
      <h2>{t.gmailTitle}</h2>
      <p className={g.sender ? "" : "muted"}>{g.sender ? fill(t.gmailOn, { email: g.sender }) : g.client ? t.gmailOff : g.smtp ? "" : t.gmailNoClient}</p>
      {g.fromEnv && <p className="muted">{t.gmailEnv}</p>}
      {g.smtp && <p className={g.sender ? "muted" : ""}>{fill(g.sender ? t.smtpSpare : t.smtpOn, { email: g.smtp })}</p>}
      {g.client && !g.fromEnv && <div className="row"><a className="b main" href="/api/gmail/start">{g.sender ? t.gmailReconnect : t.gmailConnect}</a></div>}
    </section>
  );
}

export function Settings() {
  const { t, toast, fail } = useAdmin();
  const [p, setP] = useState({ current: "", next: "" });
  const [rate, setRate] = useState<string>();
  return (
    <>
      <Group k="brand" title={t.brand}>{(v, set) => (
        <><label className="f"><span>{t.teamName}</span><input required maxLength={40} value={v.teamName} onChange={(e) => set({ teamName: e.target.value })} /></label>
          <PerLanguage label={t.heroTitle} value={v.heroTitle} set={(heroTitle) => set({ heroTitle })} /><PerLanguage label={t.heroLead} area value={v.heroLead} set={(heroLead) => set({ heroLead })} /></>
      )}</Group>
      <Group k="currency" title={t.currency}>{(v, set) => (
        <><label className="f"><span>{t.rate}</span><input inputMode="decimal" required value={rate ?? String(v.rubPerKzt)} onChange={(e) => { setRate(e.target.value); set({ rubPerKzt: Number(e.target.value.replace(",", ".")) || 0 }); }} /></label>
          <p className="muted">{fill(t.rateHint, { kzt: kzt(15000), rub: rub(15000, v.rubPerKzt) })}</p></>
      )}</Group>
      <GmailBox />
      <Group k="mail" title={t.mail} hint={t.notifyHint} extra={<button type="button" className="b" onClick={async () => { try { await api("/api/admin/test-email", {}); toast(t.testSent); } catch (e) { fail(e); } }}>{t.testMail}</button>}>{(v, set) => (
        <><label className="f"><span>{t.notifyTo}</span><input type="email" required value={v.notifyTo} onChange={(e) => set({ notifyTo: e.target.value })} /></label>
          <label className="f"><span>{t.mailLocale}</span><select value={v.locale} onChange={(e) => set({ locale: e.target.value as Locale })}>{locales.map((l) => <option key={l} value={l}>{localeNames[l]}</option>)}</select></label>
          <label className="switch"><input type="checkbox" checked={v.clientConfirm} onChange={(e) => set({ clientConfirm: e.target.checked })} /><span>{t.clientConfirm}</span></label></>
      )}</Group>
      <form className="box settings" onSubmit={async (e) => { e.preventDefault(); try { await api("/api/admin/password", p); setP({ current: "", next: "" }); toast(t.passwordDone); } catch (err) { fail(err); } }}>
        <h2>{t.security}</h2>
        <label className="f"><span>{t.currentPassword}</span><input type="password" required autoComplete="current-password" value={p.current} onChange={(e) => setP({ ...p, current: e.target.value })} /></label>
        <label className="f"><span>{t.newPassword}</span><input type="password" required minLength={12} autoComplete="new-password" value={p.next} onChange={(e) => setP({ ...p, next: e.target.value })} /></label>
        <div className="row"><button className="b main">{t.save}</button></div>
      </form>
    </>
  );
}
