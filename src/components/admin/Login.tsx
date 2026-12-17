"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { fill } from "@/lib/locale";
import { Logo } from "../Logo";
import { useAdmin } from "./context";
import { PanelLanguage } from "./Shell";

export function Login() {
  const { t, team, errorText } = useAdmin();
  const [stage, setStage] = useState<"password" | "code">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (stage === "password") {
        await api("/api/auth/login", { email, password });
        setPassword("");
        setStage("code");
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
        <h1>{t.signIn}</h1>
        {stage === "password" ? (
          <>
            <label className="f"><span>{t.email}</span><input type="email" required autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="f"><span>{t.password}</span><input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
          </>
        ) : (
          <>
            <p>{fill(t.codeSent, { email })}</p>
            <label className="f"><span>{t.code}</span><input className="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></label>
          </>
        )}
        <p className="error" role="alert">{error}</p>
        <button className="b main" disabled={busy}>{stage === "password" ? t.next : t.enter}</button>
        {stage === "code" && <button type="button" className="b" onClick={() => { setStage("password"); setError(""); }}>{t.backToLogin}</button>}
        <PanelLanguage />
      </form>
    </main>
  );
}
