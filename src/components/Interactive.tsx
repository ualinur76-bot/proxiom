"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import { api, ApiError } from "@/lib/client";
import { fill, localeNames, locales, type Locale } from "@/lib/locale";
import { Icon } from "./Icon";
import { AccountNav, HashLink } from "./Nav";
import { shotVars } from "./PageShot";
import { OrderButton } from "./Order";

export function LanguageSwitch({ locale, label }: { locale: Locale; label: string }) {
  const path = usePathname();
  return (
    <div className="lang" role="group" aria-label={label}>
      {locales.map((l) => (
        <Link key={l} href={path.replace(/^\/[a-z]{2}(?=\/|$)/, `/${l}`)} hrefLang={l} lang={l} scroll={false} prefetch={false}
          aria-current={l === locale ? "true" : undefined}
          onClick={() => { document.cookie = `lang=${l}; path=/; max-age=31536000; samesite=lax`; }}>{localeNames[l]}</Link>
      ))}
    </div>
  );
}

export function MobileMenu({ links, t, locale, children }: { links: [string, string][]; t: Dict["nav"]; locale: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="icon-btn burger" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? t.close : t.menu} onClick={() => setOpen(!open)}><Icon name={open ? "close" : "menu"} size={26} /></button>
      <div id="mobile-menu" className="mobile-menu" data-open={open || undefined} inert={!open}>
        <div><nav>{links.map(([href, label]) => <HashLink key={href} href={href} onNavigate={() => setOpen(false)}>{label}</HashLink>)}<AccountNav variant="menu" locale={locale} labels={t} onNavigate={() => setOpen(false)} /></nav>{children}</div>
      </div>
    </>
  );
}

export function Quiz({ t, services }: { t: Dict["quiz"]; services: { slug: string; title: string; price: string; short: string }[] }) {
  const [answers, setAnswers] = useState<number[]>([]); // option number for each question
  const box = useRef<HTMLDivElement>(null);
  const step = answers.length;
  const go = (next: number[]) => { setAnswers(next); box.current?.focus({ preventScroll: true }); };
  // The first question weighs more: what is shown decides the type of site
  const score = (slug: string) => answers.reduce((n, a, i) => n + (t.q[i].a[a]?.[0] === slug ? (i === 0 ? 1.5 : 1) : 0), 0);
  const best = [...services].sort((a, b) => score(b.slug) - score(a.slug))[0];
  if (!services.length) return null;
  return (
    <div className="quiz-box" ref={box} tabIndex={-1} aria-live="polite">
      <div className="quiz-dots" aria-hidden="true">{t.q.map((_, i) => <i key={i} data-on={i < step || undefined} data-now={i === step || undefined} />)}</div>
      {step < t.q.length ? (
        <>
          <p className="quiz-step">{fill(t.step, { n: step + 1 })}</p>
          <h3>{t.q[step].title}</h3>
          <div className="quiz-options">{t.q[step].a.map(([, label], n) => <button type="button" key={label} onClick={() => go([...answers, n])}>{label}</button>)}</div>
          {step > 0 && <button type="button" className="text-btn" onClick={() => go(answers.slice(0, -1))}>{t.back}</button>}
        </>
      ) : (
        <div className="quiz-result">
          <h3>{fill(t.result, { type: best.title })}</h3>
          <p>{best.short}</p>
          <p className="quiz-price">{best.price}</p>
          <div className="row center"><OrderButton slug={best.slug} quiz={{ picks: answers, q: t.q }}>{t.cta}</OrderButton><button type="button" className="text-btn" onClick={() => go([])}>{t.again}</button></div>
        </div>
      )}
    </div>
  );
}

export function ReviewForm({ t, errors, locale }: { t: Dict["reviews"]; errors: Dict["errors"]; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: "", rating: 0, body: "", website: "" });
  const [bad, setBad] = useState<string[]>([]);
  const [failure, setFailure] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const wrong = [v.name.trim().length < 2 && "name", !v.rating && "rating", v.body.trim().length < 10 && "body"].filter(Boolean) as string[];
    setBad(wrong);
    setFailure("");
    if (wrong.length) return;
    setState("busy");
    try {
      await api("/api/reviews", { ...v, locale });
      setState("done");
    } catch (err) {
      setState("idle");
      setFailure((errors as Record<string, string>)[err instanceof ApiError ? err.code : "network"] ?? errors.server);
    }
  }
  if (state === "done") return <p className="review-done" role="status">{t.done}</p>;
  if (!open) return <button type="button" className="btn ghost" onClick={() => setOpen(true)}>{t.write}</button>;
  return (
    <form className="review-form" onSubmit={send} noValidate>
      <fieldset className="stars"><legend>{t.rating}</legend>
        <div>{[1, 2, 3, 4, 5].map((n) => (
          <label key={n} data-on={n <= v.rating || undefined}><input type="radio" name="rating" checked={v.rating === n} onChange={() => setV({ ...v, rating: n })} aria-label={fill(t.stars, { n })} /><Icon name="star" size={34} /></label>
        ))}</div>
        <p className="field-error">{bad.includes("rating") && errors.rating}</p>
      </fieldset>
      <div className="field" data-bad={bad.includes("name") || undefined}><label htmlFor="rv-name">{t.name}</label><input id="rv-name" maxLength={60} autoComplete="given-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /><p className="field-error">{bad.includes("name") && errors.name}</p></div>
      <div className="field" data-bad={bad.includes("body") || undefined}><label htmlFor="rv-body">{t.text}</label><textarea id="rv-body" rows={4} maxLength={1500} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} /><p className="field-error">{bad.includes("body") && errors.body}</p></div>
      <input className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} />
      <p className="form-error" role="alert">{failure}</p>
      <button className="btn" disabled={state === "busy"}>{t.send}</button>
    </form>
  );
}

/** The project page: the frame scrolls through the site, the button opens the whole page to read. */
export function Zoom({ src, w, h, alt, label, close }: { src: string; w: number; h: number; alt: string; label: string; close: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="zoom work-shot" style={shotVars(w, h)} onClick={() => ref.current?.showModal()} aria-label={label}>
        <Image src={src} width={w} height={h} alt={alt} sizes="(min-width: 1400px) 1330px, 94vw" unoptimized draggable={false} preload loading="eager" />
        <span className="zoom-hint"><Icon name="zoom" /></span>
      </button>
      <dialog ref={ref} className="dialog lightbox" aria-label={alt} onClick={(e) => e.target === e.currentTarget && ref.current?.close()}>
        <button type="button" className="icon-btn dialog-x" aria-label={close} onClick={() => ref.current?.close()}><Icon name="close" /></button>
        <Image src={src} width={w} height={h} alt={alt} sizes="(min-width: 1300px) 1265px, 100vw" unoptimized draggable={false} />
      </dialog>
    </>
  );
}

export function QuickContact({ links, label, write, close }: { links: { href: string; icon: string; label: string }[]; label: string; write: string; close: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [open]);
  return (
    <div className="fab">
      {open && (
        <div className="fab-list" id="fab-list">
          {links.map((l) => <a key={l.href} href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer"><Icon name={l.icon} />{l.label}</a>)}
          <OrderButton className="fab-order"><Icon name="chat" />{write}</OrderButton>
        </div>
      )}
      <button type="button" className="fab-btn" aria-expanded={open} aria-controls="fab-list" aria-label={open ? close : label} onClick={() => setOpen(!open)}><Icon name={open ? "close" : "chat"} size={26} /></button>
    </div>
  );
}
