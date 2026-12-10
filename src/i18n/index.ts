import { ka } from "./dict.ka";
import { en } from "./dict.en";
import { ru } from "./dict.ru";

export type Lang = "ka" | "en" | "ru";
export type Dict = typeof ka;
export const LANGS: readonly Lang[] = ["ka", "en", "ru"];
export const DEFAULT_LANG: Lang = "ka";
export const DICTS: Record<Lang, Dict> = { ka, en, ru };
export { fmt, pluralIndex } from "./format";
