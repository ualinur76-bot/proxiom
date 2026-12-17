export const locales = ["ru", "kk", "en"] as const;
export type Locale = (typeof locales)[number];
export const isLocale = (v: unknown): v is Locale => locales.includes(v as Locale);
export const localeNames: Record<Locale, string> = { ru: "Рус", kk: "Қаз", en: "Eng" };
export const intl: Record<Locale, string> = { ru: "ru-RU", kk: "kk-KZ", en: "en-GB" };

export type I18n<T> = Partial<Record<Locale, T>>;

/** Falls back to Russian field by field, so a half-filled translation still renders. */
export function pick<T extends object>(i18n: I18n<T>, locale: Locale): T {
  const base = { ...(i18n.ru ?? {}) } as Record<string, unknown>;
  for (const [k, v] of Object.entries(i18n[locale] ?? {})) {
    if (Array.isArray(v) ? v.length : v) base[k] = v;
  }
  return base as T;
}

const group = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
export const kzt = (n: number) => `${group(n)}\u00a0₸`;
export const rub = (n: number, rate: number) => `${group(n * rate)}\u00a0₽`;

/** Glues short words to the next one so a line never ends with a preposition. */
export const tidy = (s: string) =>
  s.replace(/(^|[\s(«"])([A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]{1,2}) (?=\S)/g, "$1$2\u00a0").replace(/(\d) (?=\S)/g, "$1\u00a0");

export function tidyDeep<T>(v: T): T {
  if (typeof v === "string") return tidy(v) as T;
  if (Array.isArray(v)) return v.map(tidyDeep) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidyDeep(x)])) as T;
  return v;
}

export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k) => String(vars[k] ?? m));
