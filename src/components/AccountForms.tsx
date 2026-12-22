"use client";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { Dict } from "@/i18n";
import { api, ApiError } from "@/lib/client";
import { fill, type Locale } from "@/lib/locale";
import { accountChanged } from "@/components/Nav";

type Props = { t: Dict["account"]; errors: Dict["errors"]; locale: Locale };
const reason = (errors: Dict["errors"], e: unknown) => (errors as Record<string, string>)[e instanceof ApiError ? e.code : "network"] ?? errors.server;

/** Email, then the code from the letter. Shared by "connect email" and "sign in". */
function EmailCode({ t, errors, start, button, lead, onDone, news }: Props & { start: (email: string, news: boolean) => Promise<void>; button: string; lead?: string; onDone: (email: string) => void; news?: boolean }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [wantNews, setWantNews] = useState(true);
  const [code, setCode] = useState("");
  const [stage, setStage] = useState<"email" | "code">("email");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (stage === "email") {
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) throw new ApiError(400, "email");
        await start(email.trim(), wantNews);
        setStage("code");
      } else {
        await api("/api/account/verify", { code });
        accountChanged();
        onDone(email.trim());
      }
    } catch (err) {
      setError(reason(errors, err));
      if (err instanceof ApiError && err.code === "code_expired") { setStage("email"); setCode(""); }
    }
    setBusy(false);
  }
  return (
    <form className="email-code" onSubmit={submit} noValidate>
      {stage === "email" ? (
        <>
          {lead && <p>{lead}</p>}
          <div className="field"><label htmlFor={`${id}-e`}>{t.email}</label><input id={`${id}-e`} type="email" inputMode="email" autoComplete="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {news && <label className="check"><input type="checkbox" checked={wantNews} onChange={(e) => setWantNews(e.target.checked)} /><span>{t.news}</span></label>}
        </>
      ) : (
        <>
          <p>{fill(t.codeSent, { email: email.trim() })}</p>
          <div className="field"><label htmlFor={`${id}-c`}>{t.code}</label><input id={`${id}-c`} className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus /></div>
        </>
      )}
      <p className="form-error" role="alert">{error}</p>
      <div className="row">
        <button className="btn" disabled={busy}>{stage === "email" ? button : t.confirm}</button>
        {stage === "code" && <button type="button" className="text-btn" onClick={() => { setStage("email"); setError(""); setCode(""); }}>{t.change}</button>}
      </div>
    </form>
  );
}

/** Shown after a request and in its chat: the Email becomes the client's account. */
export function ConnectEmail({ token, ...p }: Props & { token: string }) {
  const [done, setDone] = useState("");
  if (done) return <div className="connect done" role="status"><p>{fill(p.t.done, { email: done })}</p></div>;
  return (
    <section className="connect">
      <h3>{p.t.offerTitle}</h3>
      <EmailCode {...p} news lead={p.t.offerLead} button={p.t.register} onDone={setDone}
        start={(email, news) => api("/api/account/register", { token, email, news, locale: p.locale })} />
    </section>
  );
}

export function AccountRegister(p: Props) {
  const router = useRouter();
  return <EmailCode {...p} news lead={p.t.registerLead} button={p.t.signUp} onDone={() => router.refresh()} start={(email, news) => api("/api/account/register", { email, news, locale: p.locale })} />;
}

export function AccountLogin(p: Props) {
  const router = useRouter();
  return <EmailCode {...p} lead={p.t.loginLead} button={p.t.login} onDone={() => router.refresh()} start={(email) => api("/api/account/login", { email, locale: p.locale })} />;
}

export function AccountControls({ t, news }: { t: Dict["account"]; news: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(news);
  return (
    <div className="account-controls">
      <label className="check"><input type="checkbox" checked={on} onChange={async (e) => { const v = e.target.checked; setOn(v); try { await api("/api/account/news", { news: v }); } catch { setOn(!v); } }} /><span>{t.newsToggle}</span></label>
      <button type="button" className="text-btn" onClick={async () => { await api("/api/account/logout", {}); accountChanged(); router.refresh(); }}>{t.logout}</button>
    </div>
  );
}
