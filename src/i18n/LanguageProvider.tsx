"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { browserLangHints, detectLang } from "@/lib/detectLang";
import { DEFAULT_LANG, DICTS, LANGS, type Dict, type Lang } from "./index";

const STORAGE_KEY = "kvitari-lang";

type Ctx = { lang: Lang; t: Dict; setLang: (l: Lang) => void };

const LanguageContext = createContext<Ctx>({ lang: DEFAULT_LANG, t: DICTS[DEFAULT_LANG], setLang: () => {} });

/**
 * Georgian on the server and on the first client render; the saved language is applied
 * right after mount, so there is no hydration mismatch.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    // Order: ?lang= (explicit handoff from a landing page, saved) -> saved choice -> detected from the browser
    // (not saved: only an explicit choice is remembered).
    let next: Lang | null = null;
    try {
      const q = new URLSearchParams(window.location.search).get("lang");
      if (q && (LANGS as readonly string[]).includes(q)) {
        next = q as Lang;
        localStorage.setItem(STORAGE_KEY, q);
      } else {
        const saved = localStorage.getItem(STORAGE_KEY);
        next = detectLang(browserLangHints(saved && (LANGS as readonly string[]).includes(saved) ? saved : null));
      }
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (next && next !== DEFAULT_LANG) setLangState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
      // Keep ?lang= true, so a reload or a shared link opens the same language.
      const url = new URL(window.location.href);
      if (url.searchParams.has("lang")) {
        url.searchParams.set("lang", l);
        history.replaceState(history.state, "", url);
      }
    } catch {}
  }, []);

  const value = useMemo(() => ({ lang, t: DICTS[lang], setLang }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useT(): Ctx {
  return useContext(LanguageContext);
}
