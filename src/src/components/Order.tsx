"use client";
import Link from "next/link";
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Dict } from "@/i18n";
import { api, ApiError, copy } from "@/lib/client";
import { fill, type Locale } from "@/lib/locale";
import { buildMessage, contactMethods, orderSchema, quizAnswers, showPhone, type OrderInput } from "@/lib/order-form";
import { ConnectEmail } from "./AccountForms";
import { Icon } from "./Icon";

export type OrderService = { slug: string; title: string; messageName: string; price: string };
type Shared = { t: Dict["order"]; account: Dict["account"]; errors: Dict["errors"]; close: string; services: OrderService[]; locale: Locale; team: string };
const Context = createContext<(Shared & { open: (slug?: string, quiz?: Quiz) => void }) | null>(null);
/** The quiz questions and the option numbers the visitor picked. */
export type Quiz = { picks: number[]; q: Dict["quiz"]["q"] };
const useOrder = () => useContext(Context)!;

/** One dialog per page. Any button opens it with the right type already chosen. */
export function OrderProvider({ children, ...shared }: Shared & { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [slug, setSlug] = useState<string>();
  const [quiz, setQuiz] = useState<Quiz>();
  const [round, setRound] = useState(0);
  const open = (next?: string, answers?: Quiz) => {
    setSlug(next);
    setQuiz(answers);
    setRound((n) => n + 1);
    ref.current?.showModal();
  };
  return (
    <Context.Provider value={{ ...shared, open }}>
      {children}
      <dialog ref={ref} className="dialog" aria-label={shared.t.dialog} onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div className="dialog-in">
          <button className="icon-btn dialog-x" onClick={() => ref.current?.close()} aria-label={shared.close}><Icon name="close" /></button>
          {round > 0 && <OrderForm key={round} slug={slug} quiz={quiz} heading={shared.t.dialog} />}
        </div>
      </dialog>
    </Context.Provider>
  );
}

export function OrderButton({ slug, quiz, className = "btn", children, badge }: { slug?: string; quiz?: Quiz; className?: string; children: ReactNode; badge?: string }) {
  const { open } = useOrder();
  const button = <button type="button" className={className} onClick={() => open(slug, quiz)}>{children}</button>;
  return badge ? <span className="with-badge">{button}<span className="badge">{badge}</span></span> : button;
}

/** +7 is always there; the visitor types the remaining 10 digits, pasted 8 700... or +7 700... works too. */
export function maskPhone(next: string, prev: string) {
  let d = next.replace(/\D/g, "");
  if (next.length < prev.length && d === prev.replace(/\D/g, "")) d = d.slice(0, -1); // backspace over a bracket or dash
  if (/^\s*\+\s*7/.test(next)) d = d.slice(1); // the +7 already in the field
  const had = prev.replace(/\D/g, "").slice(1).length; // digits after +7 before this change
  if (d.length > 10 && had < 10 && /^[78]/.test(d)) d = d.slice(1); // 8 700... or 7 700... pasted after it
  d = d.slice(0, 10);
  const p = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 8), d.slice(8, 10)];
  return "+7 " + (d ? `(${p[0]}${d.length > 3 ? `) ${p[1]}` : ""}${d.length > 6 ? `-${p[2]}` : ""}${d.length > 8 ? `-${p[3]}` : ""}` : "");
}

const empty = { name: "", phone: "", description: "", budget: "", contactMethod: "whatsapp" as OrderInput["contactMethod"], consent: false, website: "" };

export function OrderForm({ slug, heading, quiz }: { slug?: string; heading?: string; quiz?: Quiz }) {
  const { t, account, errors, services, locale, team } = useOrder();
  const id = useId();
  const top = useRef<HTMLDivElement>(null);
  const [v, setV] = useState({ ...empty, serviceSlug: slug ?? services[0]?.slug ?? "" });
  const [stage, setStage] = useState<"form" | "message" | "done">("form");
  const [bad, setBad] = useState<string[]>([]);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [picks, setPicks] = useState(quiz?.picks ?? []);
  const answers = quiz ? quizAnswers(quiz.q, picks) : [];
  const [result, setResult] = useState<{ number: string; chat: string; registered: boolean }>();
  const set = (patch: Partial<typeof v>) => {
    setV({ ...v, ...patch });
    setBad(bad.filter((f) => !(f in patch)));
  };
  const service = services.find((s) => s.slug === v.serviceSlug);
  useEffect(() => { if (stage !== "form") top.current?.focus(); }, [stage]);

  const parsed = orderSchema.safeParse({ ...v, locale, quiz: picks });
  const message = parsed.success && service ? buildMessage(t, team, service.messageName, parsed.data, answers) : "";

  function preview(e: React.FormEvent) {
    e.preventDefault();
    if (parsed.success) return setFailure(""), setStage("message");
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    setBad(fields);
    document.getElementById(`${id}-${fields[0]}`)?.focus();
  }

  async function send() {
    setBusy(true);
    setFailure("");
    try {
      setResult(await api("/api/orders", { ...v, locale, quiz: picks }));
      setStage("done");
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "network";
      setFailure((errors as Record<string, string>)[code] ?? errors.server);
      if (e instanceof ApiError && e.fields?.length) setBad(e.fields), setStage("form");
    }
    setBusy(false);
  }
  async function copyText(s: string) {
    await copy(s);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const field = (name: keyof typeof empty, label: string, control: (p: { id: string; "aria-invalid": boolean; "aria-describedby": string }) => ReactNode, optional = false) => {
    const wrong = bad.includes(name);
    return (
      <div className="field" data-bad={wrong || undefined}>
        <label htmlFor={`${id}-${name}`}>{label}{optional && <span className="opt"> {t.optional}</span>}</label>
        {control({ id: `${id}-${name}`, "aria-invalid": wrong, "aria-describedby": `${id}-${name}-e` })}
        <p className="field-error" id={`${id}-${name}-e`}>{wrong && (errors as Record<string, string>)[name]}</p>
      </div>
    );
  };

  if (stage === "done" && result) {
    const link = typeof location === "undefined" ? result.chat : location.origin + result.chat;
    return (
      <div className="order-done" ref={top} tabIndex={-1} role="status">
        <h2>{fill(t.done, { number: result.number })}</h2>
        <p>{t.doneLead}</p>
        <div className="row">
          <Link className="btn" href={result.chat} prefetch={false}>{t.openChat}</Link>
          <button type="button" className="btn ghost" onClick={() => copyText(link)}>{copied ? t.copied : t.copyLink}</button>
        </div>
        {result.registered ? <p className="muted">{account.connected}</p> : <ConnectEmail token={result.chat.split("/").pop()!} t={account} errors={errors} locale={locale} />}
      </div>
    );
  }

  if (stage === "message") return (
    <div className="order-message" ref={top} tabIndex={-1}>
      <h2>{t.ready}</h2>
      <p>{t.readyLead}</p>
      <div className="message-text">{message}</div>
      <p className="form-error" role="alert">{failure}</p>
      <div className="row">
        <button type="button" className="btn" onClick={send} disabled={busy}>{busy ? t.sending : t.send}</button>
        <button type="button" className="btn ghost" onClick={() => copyText(message)}>{copied ? t.copied : t.copy}</button>
        <button type="button" className="text-btn" onClick={() => setStage("form")}>{t.edit}</button>
      </div>
    </div>
  );

  return (
    <form className="order-form" onSubmit={preview} noValidate>
      {heading && <h2>{heading}</h2>}
      {answers.length > 0 && (
        <div className="quiz-picked">
          <p><b>{t.quizTitle}</b></p>
          <dl>{answers.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
          <button type="button" className="text-btn" onClick={() => setPicks([])}>{t.quizDrop}</button>
        </div>
      )}
      <fieldset>
        <legend>{t.type}</legend>
        <div className="choices">
          {services.map((s) => (
            <label key={s.slug} className="choice">
              <input type="radio" name={`${id}-type`} checked={v.serviceSlug === s.slug} onChange={() => set({ serviceSlug: s.slug })} />
              <span><b>{s.title}</b><small>{s.price}</small></span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="two">
        {field("name", t.name, (p) => <input {...p} autoComplete="name" maxLength={80} value={v.name} onChange={(e) => set({ name: e.target.value })} />)}
        {field("phone", t.phone, (p) => (
          <input {...p} type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 (___) ___-__-__" maxLength={18} value={v.phone}
            onFocus={() => { if (!v.phone) set({ phone: "+7 " }); }}
            onBlur={() => { if (v.phone.replace(/\D/g, "") === "7") set({ phone: "" }); }}
            onChange={(e) => set({ phone: maskPhone(e.target.value, v.phone) })} />
        ))}
        {field("budget", t.budget, (p) => <input {...p} maxLength={80} placeholder={t.budgetHint} value={v.budget} onChange={(e) => set({ budget: e.target.value })} />, true)}
      </div>
      {field("description", t.description, (p) => <textarea {...p} rows={3} maxLength={3000} placeholder={t.descriptionHint} value={v.description} onChange={(e) => set({ description: e.target.value })} />)}
      <fieldset>
        <legend>{t.method}</legend>
        <div className="pills">
          {contactMethods.map((m) => (
            <label key={m}><input type="radio" name={`${id}-method`} checked={v.contactMethod === m} onChange={() => set({ contactMethod: m })} /><span>{t.methods[m]}</span></label>
          ))}
        </div>
      </fieldset>
      <input className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" name="website" value={v.website} onChange={(e) => set({ website: e.target.value })} />
      <div className="checks">
        <label className="check" data-bad={bad.includes("consent") || undefined}>
          <input id={`${id}-consent`} type="checkbox" checked={v.consent} onChange={(e) => set({ consent: e.target.checked })} />
          <span>{t.consent}. <Link href={`/${locale}/legal/consent`} target="_blank">{t.consentLink}</Link></span>
        </label>
        {bad.includes("consent") && <p className="field-error">{errors.consent}</p>}
      </div>
      <p className="form-error" role="alert">{failure || (bad.length > 0 && errors.validation)}</p>
      <button className="btn wide">{t.preview}</button>
    </form>
  );
}
