import { tidyDeep, type Locale } from "@/lib/locale";
import { en } from "./en";
import { kk } from "./kk";
import { ru, type Dict } from "./ru";

export type { Dict };
/** Plain strings: for emails, messages and anything a person may copy. */
export const rawDict: Record<Locale, Dict> = { ru, kk, en };
/** The same strings with typographic non-breaking spaces, for rendering. */
const tidy = tidyDeep(rawDict);
export const getDict = (locale: Locale) => tidy[locale];

export { fill } from "@/lib/locale";
