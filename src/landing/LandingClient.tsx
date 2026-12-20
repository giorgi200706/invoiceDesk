"use client";

import { useEffect, useState } from "react";
import { browserLangHints, detectLang, type DetectLang } from "@/lib/detectLang";

const LANG_KEY = "kvitari-lang";
const DISMISS_KEY = "kvitari-lang-banner-dismissed";

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

/** Dark / light switch. Icons swap by CSS (.dark class), so it needs no state. */
export function ThemeButton({ label }: { label: string }) {
  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    save("theme", next ? "dark" : "light");
  }
  const icon = "absolute transition-opacity";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`${icon} opacity-100 dark:opacity-0`}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`${icon} opacity-0 dark:opacity-100`}>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
    </button>
  );
}

type LangLink = { lang: string; label: string; href: string };

/** Plain links to the three landing pages; clicking one remembers the choice (an explicit choice wins later). */
export function LangLinks({ links, current, label }: { links: LangLink[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className="flex items-center">
      <ul className="flex items-center gap-0.5 text-sm">
        {links.map((l) => (
          <li key={l.lang}>
            <a
              href={l.href}
              lang={l.lang}
              hrefLang={l.lang}
              aria-current={l.lang === current ? "page" : undefined}
              aria-label={l.label}
              title={l.label}
              onClick={() => save(LANG_KEY, l.lang)}
              className={`inline-flex min-h-8 items-center rounded-md px-2 font-medium tracking-wide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                l.lang === current
                  ? "bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-200"
                  : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {/* Short code keeps the header uncrowded; the full name is the accessible name and tooltip. */}
              {l.lang.toUpperCase()}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const BANNER: Record<DetectLang, { text: string; go: string; close: string; region: string }> = {
  ka: { text: "გვერდი ხელმისაწვდომია ქართულად", go: "გადასვლა", close: "დახურვა", region: "ენის არჩევა" },
  en: { text: "This page is available in English", go: "Open", close: "Close", region: "Language suggestion" },
  ru: { text: "Эта страница есть на русском", go: "Перейти", close: "Закрыть", region: "Выбор языка" },
};

/**
 * Suggests the visitor's language (browser language / time zone). Never redirects (crawlers must see each
 * page as is). A strip at the very top of the page (rendered after mount, only when the languages differ), so it
 * never covers content; it scrolls away with the page and the header stays sticky below it.
 */
export function LangBanner({ pageLang, hrefs }: { pageLang: DetectLang; hrefs: Record<DetectLang, string> }) {
  const [target, setTarget] = useState<DetectLang | null>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem(LANG_KEY) || localStorage.getItem(DISMISS_KEY)) return;
    } catch {}
    const d = detectLang(browserLangHints(null));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (d !== pageLang) setTarget(d);
  }, [pageLang]);

  if (!target) return null;
  const c = BANNER[target];
  return (
    <div
      role="region"
      aria-label={c.region}
      lang={target}
      className="flex items-center justify-center gap-3 border-b border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
    >
      <span className="min-w-0" lang={target}>{c.text}</span>
      <a
        href={hrefs[target]}
        hrefLang={target}
        onClick={() => save(LANG_KEY, target)}
        className="inline-flex min-h-8 shrink-0 items-center rounded-lg bg-blue-700 px-3 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        {c.go}
      </a>
      <button
        type="button"
        aria-label={c.close}
        onClick={() => {
          save(DISMISS_KEY, "1");
          setTarget(null);
        }}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
