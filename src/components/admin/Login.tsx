"use client";
import { useEffect, useState } from "react";
import type { AdminKey } from "@/i18n/admin";
import { api, ApiError } from "@/lib/client";
import { fill } from "@/lib/locale";
import { Logo } from "../Logo";
import { useAdmin } from "./context";
import { PanelLanguage } from "./Shell";

export function Login() {
  const { t, team, errorText } = useAdmin();
  const [stage, setStage] = useState<"password" | "gmail" | "code" | "invite">("password");
  const [invite, setInvite] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  // a link from the team invitation: set the first password
  useEffect(() => {
    const token = new URLSearchParams(location.search).get("invite");
    if (!token) return;
    history.replaceState(null, "", "/admin");
    api<{ email: string }>("/api/auth/invite-info", { token })
      .then((r) => { setInvite(token); setEmail(r.email); setStage("invite"); })
      .catch((err) => setError(errorText(err)));
  }, [errorText]);

  // back from Google: either the code is on its way or there is a reason to show
  useEffect(() => {
    const g = new URLSearchParams(location.search).get("gmail");
    if (!g) return;
    history.replaceState(null, "", "/admin");
    if (g === "code") { setStage("code"); setInfo(t.gmailCodeSent); }
    else setError(t[`gmail_${g}` as AdminKey] ?? t.x_server);
  }, [t]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (stage === "invite") {
        await api("/api/auth/invite", { token: invite, password });
        setPassword(""); setInvite(""); setStage("password"); setInfo(t.inviteDone);
      } else if (stage === "password") {
        const r = await api<{ needGmail?: boolean; self?: boolean } | undefined>("/api/auth/login", { email, password });
        setPassword("");
        if (r && "needGmail" in r && r.needGmail) setStage("gmail");
        else { setStage("code"); setInfo(fill(t.codeSent, { email }) + (r?.self ? `. ${t.codeSelf}` : "")); }
      } else {
        await api("/api/auth/verify", { code });
        return location.reload();
      }
    } catch (err) {
      setError(errorText(err));
      setCode("");
      if (err instanceof ApiError && err.code === "code_expired") setStage("password");
    }
    setBusy(false);
  }
  return (
    <main className="login">
      <form onSubmit={submit}>
        <Logo name={team} />
        <h1>{stage === "invite" ? t.inviteTitle : t.signIn}</h1>
        {stage === "password" && info && <p className="ok-note" role="status">{info}</p>}
        {stage === "invite" && (
          <>
            <p>{fill(t.inviteFor, { email })}</p>
            <label className="f"><span>{t.password}</span><input type="password" required minLength={12} autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          </>
        )}
        {stage === "password" && (
          <>
            <label className="f"><span>{t.email}</span><input type="email" required autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="f"><span>{t.password}</span><input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          </>
        )}
        {stage === "gmail" && <p>{fill(t.gmailFirst, { email })}</p>}
        {stage === "code" && (
          <>
            <p>{info}</p>
            <label className="f"><span>{t.code}</span><input className="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>
          </>
        )}
        <p className="error" role="alert">{error}</p>
        {stage === "gmail"
          ? <a className="b main" href="/api/gmail/start">{t.gmailConnect}</a>
          : <button className="b main" disabled={busy}>{stage === "invite" ? t.savePassword : stage === "password" ? t.next : t.enter}</button>}
        {stage !== "password" && stage !== "invite" && <button type="button" className="b" onClick={() => { setStage("password"); setError(""); }}>{t.backToLogin}</button>}
        <PanelLanguage />
      </form>
    </main>
  );
}
