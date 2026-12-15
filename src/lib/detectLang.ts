/**
 * Pick the UI language for a first visit, without any network call:
 * the browser already knows its languages and time zone (a location hint).
 *
 * Order: saved choice → browser's first ka/ru language → Georgian time zone → Russian time zone
 *        → English browser → English (main language).
 * Only the FIRST ka/ru/en entry of the browser list counts, so "en-US, ru" stays English.
 */
export type DetectLang = "ka" | "en" | "ru";

/** IANA time zones in Russia (2026). */
export const RUSSIAN_TIME_ZONES: ReadonlySet<string> = new Set([
  "Europe/Moscow", "Europe/Kaliningrad", "Europe/Samara", "Europe/Volgograd", "Europe/Saratov",
  "Europe/Ulyanovsk", "Europe/Astrakhan", "Europe/Kirov", "Asia/Yekaterinburg", "Asia/Omsk",
  "Asia/Novosibirsk", "Asia/Barnaul", "Asia/Tomsk", "Asia/Novokuznetsk", "Asia/Krasnoyarsk",
  "Asia/Irkutsk", "Asia/Chita", "Asia/Yakutsk", "Asia/Khandyga", "Asia/Vladivostok", "Asia/Ust-Nera",
  "Asia/Magadan", "Asia/Sakhalin", "Asia/Srednekolymsk", "Asia/Kamchatka", "Asia/Anadyr",
]);
export const GEORGIAN_TIME_ZONE = "Asia/Tbilisi";

export interface LangHints {
  /** The visitor's own earlier choice (localStorage), if any. */
  saved?: string | null;
  /** navigator.languages, e.g. ["ru-RU", "en"]. */
  languages?: readonly string[];
  /** Intl.DateTimeFormat().resolvedOptions().timeZone */
  timeZone?: string;
}

const isLang = (x: unknown): x is DetectLang => x === "ka" || x === "en" || x === "ru";

export function detectLang({ saved, languages = [], timeZone = "" }: LangHints): DetectLang {
  if (isLang(saved)) return saved;
  const first = languages.map((l) => l.toLowerCase().split(/[-_]/)[0]).find(isLang);
  if (first === "ka" || first === "ru") return first;
  if (timeZone === GEORGIAN_TIME_ZONE) return "ka";
  if (RUSSIAN_TIME_ZONES.has(timeZone)) return "ru";
  if (first === "en") return "en";
  return "en";
}

/** Read the hints from the current browser (call only on the client). */
export function browserLangHints(saved: string | null): LangHints {
  let timeZone = "";
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {}
  return { saved, languages: navigator.languages ?? [navigator.language], timeZone };
}
