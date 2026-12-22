"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Dict } from "@/i18n";
import type { AdminDict, AdminKey } from "@/i18n/admin";
import { api, ApiError } from "@/lib/client";
import { fill, intl, type Locale } from "@/lib/locale";

type Base = { t: AdminDict; locale: Locale; status: Dict["status"]; methods: Dict["order"]["methods"]; team: string; email: string; owner?: boolean; perms?: string[] };
type Ask = { text: string; action: string; run: () => Promise<unknown>; danger?: boolean };
type Value = Base & {
  toast: (text: string, bad?: boolean) => void;
  fail: (e: unknown) => void;
  ask: (a: Ask) => void;
  date: (v: string | Date, short?: boolean) => string;
  errorText: (e: unknown) => string;
};
const Context = createContext<Value | null>(null);
export const useAdmin = () => useContext(Context)!;

export function AdminProvider({ children, ...base }: Base & { children: ReactNode }) {
  const { t, locale } = base;
  const [note, setNote] = useState<{ text: string; bad?: boolean }>();
  const [question, setQuestion] = useState<Ask>();
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const toast = useCallback((text: string, bad?: boolean) => {
    setNote({ text, bad });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(undefined), bad ? 7000 : 2600);
  }, []);
  const errorText = useCallback((e: unknown) => {
    const code = e instanceof ApiError ? e.code : "network";
    if (code === "unauthorized") location.reload();
    const names = (e instanceof ApiError ? e.fields ?? [] : []).map((f) => {
      const last = f.split(".").filter((x) => !/^\d+$/.test(x)).at(-1) ?? "";
      const label = t[`f_${last}` as AdminKey] ?? t[last as AdminKey] ?? last;
      const lang = /i18n\.(\w\w)/.exec(f)?.[1];
      return lang ? `${label} (${lang})` : label;
    });
    return fill(t[`x_${code}` as AdminKey] ?? t[code as AdminKey] ?? t.x_server, { fields: [...new Set(names)].join(", ") });
  }, [t]);
  const fail = useCallback((e: unknown) => toast(errorText(e), true), [toast, errorText]);
  const ask = useCallback((a: Ask) => { setQuestion(a); dialog.current?.showModal(); }, []);
  const date = useCallback((v: string | Date, short?: boolean) => new Intl.DateTimeFormat(intl[locale], short ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(v)), [locale]);

  return (
    <Context.Provider value={{ ...base, toast, fail, ask, date, errorText }}>
      {children}
      <div className="toast" role="status" data-show={note ? true : undefined} data-bad={note?.bad || undefined}>{note?.text}</div>
      <dialog ref={dialog} className="ask" aria-label={question?.action}>
        <p>{question?.text}</p>
        <div className="row end">
          <button className="b" onClick={() => dialog.current?.close()}>{t.cancel}</button>
          <button className={question?.danger ? "b danger" : "b main"} disabled={busy} onClick={async () => {
            setBusy(true);
            try { await question?.run(); } catch (e) { fail(e); }
            setBusy(false);
            dialog.current?.close();
          }}>{question?.action}</button>
        </div>
      </dialog>
    </Context.Provider>
  );
}

/** Loads a list, keeps the previous rows while refreshing. */
export function useLoad<T>(url: string) {
  const { fail } = useAdmin();
  const [data, setData] = useState<T>();
  const current = useRef(url);
  current.current = url;
  const reload = useCallback(async () => {
    try {
      const next = await api<T>(url);
      if (current.current === url) setData(next);
    } catch (e) { fail(e); }
  }, [url, fail]);
  useEffect(() => { reload(); }, [reload]);
  return { data, setData, reload };
}

export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const id = setTimeout(() => setV(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return v;
}
