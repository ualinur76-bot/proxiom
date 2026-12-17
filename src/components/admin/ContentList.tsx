"use client";
import { useRef, useState } from "react";
import type { AdminKey } from "@/i18n/admin";
import { api, ApiError } from "@/lib/client";
import type { Service } from "@/lib/content";
import { fill, kzt, localeNames, locales, pick, type Locale } from "@/lib/locale";
import { resources, type Field, type ResourceName } from "@/lib/resources";
import { Icon, socialIcons } from "../Icon";
import { useAdmin, useLoad } from "./context";

type Row = Record<string, any> & { id?: string; sort: number; published: boolean };

/** Lists and forms for every kind of content, built from lib/resources.ts. */
export function ContentList({ resource, heading, hint }: { resource: ResourceName; heading?: string; hint?: string }) {
  const { t, ask } = useAdmin();
  const { data, reload } = useLoad<Row[]>(`/api/admin/content/${resource}`);
  const [editing, setEditing] = useState<Row | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const spec = resources[resource];
  const open = (row: Row) => { setEditing(row); dialog.current?.showModal(); };
  const create = () => {
    const blank: Row = { sort: (data?.length ?? 0) + 1, published: true };
    for (const f of spec.fields as Field[]) if (!f.i18n) blank[f.name] = f.type === "number" ? 0 : f.type === "lines" ? [] : f.type === "icon" ? "link" : "";
    if (spec.fields.some((f: Field) => f.i18n)) blank.i18n = {};
    if (resource === "projects") Object.assign(blank, { image_w: 1600, image_h: 900 });
    open(blank);
  };
  return (
    <section>
      <div className="row between">{heading ? <h2>{heading}</h2> : <span />}<button className="b main" onClick={create}><Icon name="plus" size={18} />{t.add}</button></div>
      {hint && <p className="muted hint">{hint}</p>}
      {data?.length === 0 && <p className="box muted">{t.empty}</p>}
      {data && data.length > 0 && (
        <div className="box flush">
          {data.map((r) => (
            <div key={r.id} className="item">
              {r.image_url && <img src={r.image_url} alt="" loading="lazy" />}
              {resource === "socials" && <Icon name={r.icon} />}
              <div><b>{spec.title(r)}</b><small>{r.price_kzt !== undefined ? kzt(r.price_kzt) : r.url ?? r.note ?? ""}</small></div>
              <span className="tag" data-status={r.published ? "done" : "cancelled"}>{r.published ? t.visible : t.hidden}</span>
              <button className="b" onClick={() => open(r)}>{t.edit}</button>
              <button className="icon-b" aria-label={`${t.delete}: ${spec.title(r)}`} onClick={() => ask({ text: fill(t.deleteAsk, { name: spec.title(r) ?? "" }), action: t.delete, danger: true, run: async () => { await api(`/api/admin/content/${resource}/${r.id}`, undefined, "DELETE"); reload(); } })}><Icon name="trash" /></button>
            </div>
          ))}
        </div>
      )}
      <dialog ref={dialog} className="editor" aria-label={t.edit} onClose={() => setEditing(null)}>
        {editing && <Editor resource={resource} row={editing} close={() => dialog.current?.close()} done={() => { dialog.current?.close(); reload(); }} />}
      </dialog>
    </section>
  );
}

function Editor({ resource, row, close, done }: { resource: ResourceName; row: Row; close: () => void; done: () => void }) {
  const { t, toast, errorText } = useAdmin();
  const fields = resources[resource].fields as Field[];
  const translated = fields.some((f) => f.i18n);
  const [v, setV] = useState<Row>(row);
  const [lang, setLang] = useState<Locale>("ru");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const trim = (f: Field, x: any) => (f.type === "lines" ? (x ?? []).map((s: string) => s.trim()).filter(Boolean) : x ?? "");
    const out: Row = { sort: Number(v.sort) || 0, published: v.published };
    for (const f of fields) if (!f.i18n) out[f.name] = f.type === "number" ? Math.round(Number(v[f.name]) || 0) : trim(f, v[f.name]);
    if (translated) out.i18n = Object.fromEntries(locales.map((l) => [l, Object.fromEntries(fields.filter((f) => f.i18n).map((f) => [f.name, trim(f, v.i18n[l]?.[f.name])]))]));
    if (resource === "projects") Object.assign(out, { image_w: v.image_w, image_h: v.image_h });
    try {
      await api(`/api/admin/content/${resource}${row.id ? `/${row.id}` : ""}`, out, row.id ? "PUT" : "POST");
      toast(t.saved);
      done();
    } catch (err) { setError(errorText(err)); setBusy(false); }
  }
  return (
    <form onSubmit={save}>
      {translated && <div className="tabs" role="group" aria-label={t.language}>{locales.map((l) => <button type="button" key={l} aria-pressed={l === lang} onClick={() => setLang(l)}>{localeNames[l]}</button>)}</div>}
      {translated && lang !== "ru" && <p className="muted">{t.emptyLang}</p>}
      {fields.map((f) => {
        const value = f.i18n ? v.i18n[lang]?.[f.name] : v[f.name];
        const set = (x: unknown, more: object = {}) => setV((s) => (f.i18n ? { ...s, i18n: { ...s.i18n, [lang]: { ...s.i18n[lang], [f.name]: x } } } : { ...s, [f.name]: x, ...more }));
        return <Control key={f.i18n ? `${lang}-${f.name}` : f.name} f={f} value={value} set={set} placeholder={f.i18n && lang !== "ru" && f.type !== "lines" ? v.i18n.ru?.[f.name] : undefined} />;
      })}
      <div className="row">
        <label className="switch"><input type="checkbox" checked={v.published} onChange={(e) => setV({ ...v, published: e.target.checked })} /><span>{t.published}</span></label>
        <label className="f inline" title={t.sortHint}><span>{t.sort}</span><input type="number" min={0} max={9999} value={v.sort} onChange={(e) => setV({ ...v, sort: Number(e.target.value) })} /></label>
      </div>
      <p className="error" role="alert">{error}</p>
      <div className="row end sticky"><button type="button" className="b" onClick={close}>{t.cancel}</button><button className="b main" disabled={busy}>{t.save}</button></div>
    </form>
  );
}

function Control({ f, value, set, placeholder }: { f: Field; value: any; set: (v: unknown, more?: object) => void; placeholder?: string }) {
  const { t } = useAdmin();
  const label = t[`f_${f.name}` as AdminKey];
  if (f.type === "image") return <ImageControl label={label} value={value} optional={f.optional} set={(url, w, h) => set(url, f.name === "image_url" ? { image_w: w, image_h: h } : {})} />;
  return (
    <label className="f"><span>{label}</span>
      {f.type === "textarea" ? <textarea rows={4} placeholder={placeholder} value={value ?? ""} onChange={(e) => set(e.target.value)} />
        : f.type === "lines" ? <textarea rows={3} value={(value ?? []).join("\n")} onChange={(e) => set(e.target.value.split("\n"))} />
        : f.type === "service" ? <ServiceSelect value={value} set={set} />
        : f.type === "icon" ? <select value={value} onChange={(e) => set(e.target.value)}>{socialIcons.map((i) => <option key={i}>{i}</option>)}</select>
        : <input type={f.type === "number" ? "number" : f.type === "url" ? "url" : "text"} min={f.type === "number" ? 0 : undefined} placeholder={f.type === "url" ? "https://" : placeholder} value={value ?? ""} onChange={(e) => set(e.target.value)} />}
    </label>
  );
}

function ServiceSelect({ value, set }: { value: string; set: (v: string) => void }) {
  const { locale } = useAdmin();
  const { data } = useLoad<Service[]>("/api/admin/content/services");
  return <select required value={value} onChange={(e) => set(e.target.value)}><option value="" />{data?.map((s) => <option key={s.slug} value={s.slug}>{pick(s.i18n, locale).title}</option>)}</select>;
}

function ImageControl({ label, value, set, optional }: { label: string; value: string; optional?: boolean; set: (url: string, w: number, h: number) => void }) {
  const { t, fail } = useAdmin();
  const [busy, setBusy] = useState(false);
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return fail(new ApiError(413, "too_large"));
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    try { const r = await api<{ url: string; w: number; h: number }>("/api/admin/upload", form); set(r.url, r.w, r.h); } catch (e) { fail(e); }
    setBusy(false);
  }
  return (
    <div className="f image-f"><span>{label}</span>
      {value && <img src={value} alt="" />}
      <div className="row">
        <label className="b">{busy ? t.uploading : t.upload}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {optional && value && <button type="button" className="link" onClick={() => set("", 0, 0)}>{t.delete}</button>}
      </div>
    </div>
  );
}
