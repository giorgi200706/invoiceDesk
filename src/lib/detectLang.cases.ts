import type { DetectLang, LangHints } from "./detectLang";

/** [label, hints, expected language]: used by the Vitest suite and the /tests page. */
export const DETECT_LANG_CASES: ReadonlyArray<readonly [string, LangHints, DetectLang]> = [
  ["saved choice wins over everything", { saved: "en", languages: ["ru-RU"], timeZone: "Europe/Moscow" }, "en"],
  ["Russian browser anywhere", { languages: ["ru-RU", "en"], timeZone: "Europe/Berlin" }, "ru"],
  ["Georgian browser in Moscow", { languages: ["ka-GE"], timeZone: "Europe/Moscow" }, "ka"],
  ["English browser in Moscow", { languages: ["en-US"], timeZone: "Europe/Moscow" }, "ru"],
  ["English browser in Novosibirsk", { languages: ["en-GB"], timeZone: "Asia/Novosibirsk" }, "ru"],
  ["English browser in Tbilisi", { languages: ["en-US"], timeZone: "Asia/Tbilisi" }, "ka"],
  ["English browser in London", { languages: ["en-GB"], timeZone: "Europe/London" }, "en"],
  ["German browser in Berlin", { languages: ["de-DE"], timeZone: "Europe/Berlin" }, "ka"],
  ["first known language counts", { languages: ["de", "en-US", "ru"], timeZone: "Europe/Berlin" }, "en"],
  ["nothing known", {}, "ka"],
  ["bad saved value is ignored", { saved: "fr", languages: ["ru"] }, "ru"],
];
