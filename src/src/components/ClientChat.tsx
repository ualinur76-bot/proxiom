"use client";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import { api, ApiError, copy } from "@/lib/client";
import { intl, type Locale } from "@/lib/locale";
import { usePoll } from "./usePoll";

export type ChatMessage = { id: number; sender: "client" | "admin"; body: string; created_at: string; read_at: string | null };
type State = { status: string; messages: ChatMessage[]; payment: { note: string; methods: { id: string; label: string; value: string; note: string }[] } | null };

export function Thread({ messages, me, names, locale, read, sent }: { messages: ChatMessage[]; me: "client" | "admin"; names: Record<"client" | "admin", string>; locale: Locale; read: string; sent: string }) {
  const end = useRef<HTMLDivElement>(null);
  const last = messages.at(-1)?.id;
  useEffect(() => { const box = end.current; if (box) box.scrollTop = box.scrollHeight; }, [last]);
  const time = new Intl.DateTimeFormat(intl[locale], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="thread" ref={end} role="log" tabIndex={0}>
      {messages.map((m) => (
        <div key={m.id} className="bubble" data-me={m.sender === me || undefined}>
          <b>{names[m.sender]}</b><p>{m.body}</p>
          <small suppressHydrationWarning>{time.format(new Date(m.created_at))}{m.sender === me && `, ${(m.read_at ? read : sent).toLowerCase()}`}</small>
        </div>
      ))}
    </div>
  );
}

export function Composer({ placeholder, send, onSend }: { placeholder: string; send: string; onSend: (body: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try { await onSend(body); setText(""); } catch { /* the parent shows the reason, the text stays */ }
    setBusy(false);
  }
  return (
    <form className="composer" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <textarea rows={2} maxLength={3000} aria-label={placeholder} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); submit(); } }} />
      <button className="btn" disabled={busy || !text.trim()}>{send}</button>
    </form>
  );
}

export function ClientChat({ token, initial, t, statusNames, errors, team, locale }: { token: string; initial: State; t: Dict["chat"]; statusNames: Dict["status"]; errors: Dict["errors"]; team: string; locale: Locale }) {
  const [state, setState] = useState(initial);
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState("");
  const url = `/api/chat/${token}`;
  usePoll(async () => {
    try { setState(await api<State>(url)); setNote((n) => (n === t.offline ? "" : n)); } catch { setNote(t.offline); }
  }, state.messages.length);

  async function onSend(body: string) {
    try {
      const { messages } = await api<Pick<State, "messages">>(url, { body });
      setState((s) => ({ ...s, messages }));
      setNote("");
    } catch (e) {
      setNote((errors as Record<string, string>)[e instanceof ApiError ? e.code : "network"] ?? errors.server);
      throw e;
    }
  }
  return (
    <>
      <p className="chat-status"><span>{t.status}</span><b data-status={state.status}>{statusNames[state.status as keyof typeof statusNames]}</b></p>
      {state.payment && state.payment.methods.length > 0 && (
        <section className="pay">
          <h2>{t.payment}</h2>
          <p>{state.payment.note}</p>
          {state.payment.methods.map((m) => (
            <div key={m.id} className="pay-row">
              <div><span>{m.label}</span><b>{m.value}</b>{m.note && <small>{m.note}</small>}</div>
              <button type="button" className="btn ghost small" onClick={async () => { await copy(m.value); setCopied(m.id); setTimeout(() => setCopied(""), 2000); }}>{copied === m.id ? t.copied : t.copy}</button>
            </div>
          ))}
          <small>{t.paymentHint}</small>
        </section>
      )}
      <section className="chat">
        <h2>{t.messages}</h2>
        <Thread messages={state.messages} me="client" names={{ client: t.you, admin: team }} locale={locale} read={t.read} sent={t.sent} />
        <p className="form-error" role="alert">{note}</p>
        <Composer placeholder={t.placeholder} send={t.send} onSend={onSend} />
      </section>
    </>
  );
}
