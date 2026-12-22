"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import { api, ApiError } from "@/lib/client";
import { fill, type Locale } from "@/lib/locale";
import { accountChanged } from "@/components/Nav";

type T = Dict["account"];
type Props = { t: T; errors: Dict["errors"]; locale: Locale };
type Verified = { email: string; created: boolean; hasPassword: boolean };
const MIN = 8;
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const codeOf = (e: unknown) => (e instanceof ApiError ? e.code : "network");
const reason = (errors: Dict["errors"], e: unknown) => (errors as Record<string, string>)[codeOf(e)] ?? errors.server;

/** Google's "G" in its own colours, as Google asks for its sign-in button. */
function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function GoogleButton({ t, locale, mode, news }: { t: T; locale: Locale; mode: "login" | "register"; news?: boolean }) {
  const href = `/api/account/google?mode=${mode}&locale=${locale}${news ? "&news=1" : ""}`;
  return (
    <>
      {/* a plain link: the browser has to leave for Google */}
      <a className="btn-google" href={href} rel="nofollow"><GoogleMark /><span>{t.google}</span></a>
      <p className="or" aria-hidden="true"><span>{t.or}</span></p>
    </>
  );
}

function PasswordField({ t, label, value, onChange, autoComplete, autoFocus }: { t: T; label: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-box">
        <input id={id} type={shown ? "text" : "password"} autoComplete={autoComplete} maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} />
        <button type="button" className="eye" aria-label={shown ? t.hide : t.show} aria-pressed={shown} onClick={() => setShown(!shown)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
            {shown && <path d="M3 3l18 18" />}
          </svg>
        </button>
      </div>
    </div>
  );
}

/** Six boxes like Vercel's: typing moves on, backspace moves back, a pasted code fills all of them. */
function CodeBoxes({ label, value, onChange, onComplete, disabled }: { label: string; value: string; onChange: (v: string) => void; onComplete: (v: string) => void; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");
  const put = (next: string, focus: number) => {
    const v = next.replace(/\D/g, "").slice(0, 6);
    onChange(v);
    refs.current[Math.min(focus, 5)]?.focus();
    if (v.length === 6) onComplete(v);
  };
  useEffect(() => { refs.current[0]?.focus(); }, []);
  return (
    <div className="code-boxes" role="group" aria-label={label}>
      {digits.map((d, i) => (
        <input
          key={i} ref={(el) => { refs.current[i] = el; }} value={d} disabled={disabled}
          inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"} aria-label={`${label} ${i + 1}`} maxLength={i === 0 ? 6 : 1}
          onChange={(e) => {
            const typed = e.target.value.replace(/\D/g, "");
            if (!typed) return;
            // several digits at once: autofill or a paste into one box
            if (typed.length > 1) return put(value.slice(0, i) + typed, i + typed.length);
            put(value.slice(0, i) + typed + value.slice(i + 1), i + 1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && i > 0) { e.preventDefault(); put(value.slice(0, i - 1) + value.slice(i), i - 1); }
            else if (e.key === "Backspace") { e.preventDefault(); put(value.slice(0, i) + value.slice(i + 1), i); }
            else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
            else if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
          }}
          onPaste={(e) => { e.preventDefault(); put(value.slice(0, i) + e.clipboardData.getData("text"), 6); }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}

/** The code step: boxes, resend with a timer, a shortcut to Gmail, a hint about Spam. */
function CodeStep({ t, errors, email, resend, onVerified, onBack, self }: Props & { email: string; resend: () => Promise<unknown>; onVerified: (v: Verified) => void; onBack: () => void; self?: boolean }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(60);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function verify(v = code) {
    if (v.length !== 6 || busy) return;
    setBusy(true); setError(""); setNote("");
    try {
      const r = await api<Verified>("/api/account/verify", { code: v });
      accountChanged();
      onVerified(r);
    } catch (e) {
      setError(reason(errors, e));
      setCode("");
      if (codeOf(e) === "code_expired") setWait(0);
    }
    setBusy(false);
  }
  async function again() {
    setBusy(true); setError(""); setNote("");
    try { await resend(); setNote(t.resent); setWait(60); setCode(""); } catch (e) { setError(reason(errors, e)); }
    setBusy(false);
  }
  const gmail = /@(gmail|googlemail)\.com$/i.test(email);
  return (
    <form className="email-code code-step" onSubmit={(e) => { e.preventDefault(); verify(); }} noValidate>
      <p>{fill(t.codeSent, { email })}</p>
      {self && <p className="note-box warn">{t.selfSent}</p>}
      <CodeBoxes label={t.code} value={code} onChange={setCode} onComplete={verify} disabled={busy} />
      <p className="form-error" role="alert">{error}</p>
      {note && <p className="form-note" role="status">{note}</p>}
      <button className="btn wide" disabled={busy || code.length !== 6}>{t.confirm}</button>
      <div className="code-links">
        {gmail && <a href={self ? "https://mail.google.com/mail/u/0/#sent" : "https://mail.google.com/mail/u/0/#search/in%3Aanywhere+newer_than%3A1h"} target="_blank" rel="noopener noreferrer">{t.openGmail}</a>}
        <button type="button" className="text-btn" disabled={busy || wait > 0} onClick={again}>{wait > 0 ? fill(t.resendIn, { s: wait }) : t.resend}</button>
        <button type="button" className="text-btn" onClick={onBack}>{t.change}</button>
      </div>
      <p className="muted small">{t.spam}</p>
    </form>
  );
}

/** Create a password; with "Later" when the visitor came through Google and may skip it. */
export function SetPassword({ t, errors, onDone, onSkip, title = true }: Omit<Props, "locale"> & { onDone: () => void; onSkip?: () => void; title?: boolean }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < MIN) return setError(errors.password_short);
    setBusy(true); setError("");
    try { await api("/api/account/password", { password }); onDone(); } catch (err) { setError(reason(errors, err)); }
    setBusy(false);
  }
  return (
    <form className="email-code set-password" onSubmit={submit} noValidate>
      {title && <h2>{t.setTitle}</h2>}
      <p>{t.setLead}</p>
      <PasswordField t={t} label={t.password} value={password} onChange={setPassword} autoComplete="new-password" autoFocus />
      <p className="form-error" role="alert">{error}</p>
      <button className="btn wide" disabled={busy}>{t.save}</button>
      {onSkip && <button type="button" className="text-btn later" onClick={onSkip}>{t.skip}</button>}
    </form>
  );
}

function EmailField({ t, value, onChange }: { t: T; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return <div className="field"><label htmlFor={id}>{t.email}</label><input id={id} type="email" inputMode="email" autoComplete="email" maxLength={200} value={value} onChange={(e) => onChange(e.target.value)} /></div>;
}

/** Error with a link to the other page, for "account exists" and "no account". */
function ErrorLine({ t, locale, errors, error, email }: Props & { error: unknown; email: string }) {
  if (!error) return <p className="form-error" role="alert" />;
  const code = codeOf(error);
  const q = email ? `&email=${encodeURIComponent(email.trim())}` : "";
  return (
    <p className="form-error" role="alert">
      {reason(errors, error)}
      {code === "account_exists" && <Link className="error-link" href={`/${locale}/account?mode=login${q}`}>{t.existsLink}</Link>}
      {code === "account_missing" && <Link className="error-link" href={`/${locale}/account?mode=register${q}`}>{t.missingLink}</Link>}
    </p>
  );
}

export function AccountRegister(p: Props & { google: boolean; initialEmail?: string }) {
  const { t, locale } = p;
  const router = useRouter();
  const [email, setEmail] = useState(p.initialEmail ?? "");
  const [news, setNews] = useState(true);
  const [stage, setStage] = useState<"email" | "code" | "password">("email");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [self, setSelf] = useState(false);
  const start = async () => setSelf(Boolean((await api<{ self?: boolean }>("/api/account/register", { email: email.trim(), news, locale }))?.self));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isEmail(email)) return setError(new ApiError(400, "email"));
    setBusy(true);
    try { await start(); setStage("code"); } catch (err) { setError(err); }
    setBusy(false);
  }
  if (stage === "code") return <CodeStep {...p} self={self} email={email.trim()} resend={start} onBack={() => setStage("email")} onVerified={(r) => (r.hasPassword ? router.refresh() : setStage("password"))} />;
  if (stage === "password") return <SetPassword {...p} onDone={() => router.refresh()} />;
  return (
    <div className="auth-box">
      {p.google && <GoogleButton t={t} locale={locale} mode="register" news={news} />}
      <form className="email-code" onSubmit={submit} noValidate>
        <EmailField t={t} value={email} onChange={setEmail} />
        <label className="check"><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} /><span>{t.news}</span></label>
        <ErrorLine {...p} error={error} email={email} />
        <button className="btn wide" disabled={busy}>{t.getCode}</button>
      </form>
    </div>
  );
}

export function AccountLogin(p: Props & { google: boolean; initialEmail?: string }) {
  const { t, locale } = p;
  const router = useRouter();
  const [email, setEmail] = useState(p.initialEmail ?? "");
  const [password, setPassword] = useState("");
  const [stage, setStage] = useState<"password" | "code">("password");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [self, setSelf] = useState(false);
  const sendCode = async () => setSelf(Boolean((await api<{ self?: boolean }>("/api/account/login", { email: email.trim(), locale }))?.self));

  async function withPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isEmail(email)) return setError(new ApiError(400, "email"));
    if (!password) return setError(new ApiError(400, "login_wrong"));
    setBusy(true);
    try {
      await api("/api/account/password-login", { email: email.trim(), password });
      accountChanged();
      router.refresh();
      return;
    } catch (err) { setError(err); }
    setBusy(false);
  }
  async function withCode() {
    setError(null);
    if (!isEmail(email)) return setError(new ApiError(400, "email"));
    setBusy(true);
    try { await sendCode(); setStage("code"); } catch (err) { setError(err); }
    setBusy(false);
  }
  if (stage === "code") return <CodeStep {...p} self={self} email={email.trim()} resend={sendCode} onBack={() => setStage("password")} onVerified={() => router.refresh()} />;
  return (
    <div className="auth-box">
      {p.google && <GoogleButton t={t} locale={locale} mode="login" />}
      <form className="email-code" onSubmit={withPassword} noValidate>
        <EmailField t={t} value={email} onChange={setEmail} />
        <PasswordField t={t} label={t.password} value={password} onChange={setPassword} autoComplete="current-password" />
        <ErrorLine {...p} error={error} email={email} />
        <button className="btn wide" disabled={busy}>{t.signIn}</button>
        <button type="button" className="btn ghost wide" disabled={busy} onClick={withCode}>{t.byCode}</button>
        <p className="muted small">{t.forgot}</p>
      </form>
    </div>
  );
}

/** Shown after a request and in its chat: the Email becomes the client's account. */
export function ConnectEmail({ token, ...p }: Props & { token: string }) {
  const { t, locale } = p;
  const [email, setEmail] = useState("");
  const [news, setNews] = useState(true);
  const [stage, setStage] = useState<"email" | "code" | "password" | "done">("email");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [self, setSelf] = useState(false);
  const start = async () => setSelf(Boolean((await api<{ self?: boolean }>("/api/account/register", { token, email: email.trim(), news, locale }))?.self));
  if (stage === "done") return <div className="connect done" role="status"><p>{fill(t.done, { email: email.trim() })}</p></div>;
  return (
    <section className="connect">
      <h3>{t.offerTitle}</h3>
      {stage === "code" ? <CodeStep {...p} self={self} email={email.trim()} resend={start} onBack={() => setStage("email")} onVerified={(r) => setStage(r.hasPassword ? "done" : "password")} />
        : stage === "password" ? <SetPassword {...p} title={false} onDone={() => setStage("done")} onSkip={() => setStage("done")} />
        : (
          <form className="email-code" noValidate onSubmit={async (e) => {
            e.preventDefault(); setError(null);
            if (!isEmail(email)) return setError(new ApiError(400, "email"));
            setBusy(true);
            try { await start(); setStage("code"); } catch (err) { setError(err); }
            setBusy(false);
          }}>
            <p>{t.offerLead}</p>
            <EmailField t={t} value={email} onChange={setEmail} />
            <label className="check"><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} /><span>{t.news}</span></label>
            <ErrorLine {...p} error={error} email={email} />
            <button className="btn" disabled={busy}>{t.register}</button>
          </form>
        )}
    </section>
  );
}

/** After a Google sign-up: offer a password once, with "Later". */
export function GooglePasswordOffer(p: Omit<Props, "locale">) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const close = () => { setOpen(false); router.replace("?", { scroll: false }); router.refresh(); };
  if (!open) return null;
  return <div className="password-offer"><SetPassword {...p} onDone={close} onSkip={close} /></div>;
}

/** Password section of the account page: create one, or change it. */
function PasswordPanel({ t, errors, has }: Omit<Props, "locale"> & { has: boolean }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasNow, setHasNow] = useState(has);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < MIN) return setError(errors.password_short);
    setBusy(true); setError("");
    try {
      await api("/api/account/password", { password: next, current: current || undefined });
      setNote(t.saved); setOpen(false); setCurrent(""); setNext(""); setHasNow(true);
    } catch (err) { setError(reason(errors, err)); }
    setBusy(false);
  }
  return (
    <section className="password-panel">
      <h2>{t.section}</h2>
      <p className="muted">{hasNow ? t.hasPassword : t.noPassword}</p>
      {note && <p className="form-note" role="status">{note}</p>}
      {!open ? <button type="button" className="btn ghost small" onClick={() => { setOpen(true); setNote(""); }}>{hasNow ? t.changePassword : t.setTitle}</button> : (
        <form className="email-code" onSubmit={submit} noValidate>
          {hasNow && <PasswordField t={t} label={t.current} value={current} onChange={setCurrent} autoComplete="current-password" />}
          <PasswordField t={t} label={hasNow ? t.fresh : t.password} value={next} onChange={setNext} autoComplete="new-password" autoFocus={!hasNow} />
          {hasNow && <p className="muted small">{t.forgot}</p>}
          <p className="form-error" role="alert">{error}</p>
          <div className="row"><button className="btn" disabled={busy}>{t.save}</button></div>
        </form>
      )}
    </section>
  );
}

export function AccountControls({ t, errors, news, hasPassword }: Omit<Props, "locale"> & { news: boolean; hasPassword: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(news);
  return (
    <>
      <div className="account-controls">
        <label className="check"><input type="checkbox" checked={on} onChange={async (e) => { const v = e.target.checked; setOn(v); try { await api("/api/account/news", { news: v }); } catch { setOn(!v); } }} /><span>{t.newsToggle}</span></label>
        <button type="button" className="text-btn" onClick={async () => { await api("/api/account/logout", {}); accountChanged(); router.refresh(); }}>{t.logout}</button>
      </div>
      <PasswordPanel t={t} errors={errors} has={hasPassword} />
    </>
  );
}
