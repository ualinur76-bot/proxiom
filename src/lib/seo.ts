import { locales } from "./locale";

/** Canonical address plus the same page in the other languages. */
export const alternates = (locale: string, path = "") => ({
  canonical: `/${locale}${path}`,
  languages: { ...Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])), "x-default": `/ru${path}` },
});

/** Safe inside <script type="application/ld+json">. */
export const ld = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
