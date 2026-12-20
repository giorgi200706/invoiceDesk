"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LANGS, type Lang } from "./index";
import { useT } from "./LanguageProvider";

/** Compact dropdown: globe icon + "KA / EN / RU"; opens a small listbox with the language names. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const { lang, t, setLang } = useT();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  // Focus the selected option when the list opens.
  useEffect(() => {
    if (open) wrapRef.current?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')?.focus();
  }, [open]);

  const choose = (l: Lang) => {
    setLang(l);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onListKey = (e: React.KeyboardEvent) => {
    const opts = Array.from(wrapRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
    const i = opts.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      btnRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      opts[(i + 1) % opts.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      opts[(i - 1 + opts.length) % opts.length]?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        ref={btnRef}
        type="button"
        aria-label={`${t.language.label}: ${lang.toUpperCase()}`} // contains the visible text (WCAG 2.5.3)
        title={t.language.label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <ellipse cx="12" cy="12" rx="4" ry="9" />
        </svg>
        <span suppressHydrationWarning>{lang.toUpperCase()}</span>
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t.language.label}
          onKeyDown={onListKey}
          className="absolute right-0 top-full z-50 mt-1 min-w-36 rounded-lg border border-slate-300 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          {LANGS.map((l) => (
            <li
              key={l}
              role="option"
              aria-selected={l === lang}
              tabIndex={-1}
              onClick={() => choose(l)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  choose(l);
                }
              }}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-sm outline-none focus-visible:bg-slate-100 hover:bg-slate-100 dark:focus-visible:bg-slate-800 dark:hover:bg-slate-800 ${
                l === lang ? "font-semibold text-blue-700 dark:text-blue-400" : "text-slate-800 dark:text-slate-100"
              }`}
            >
              <span>{t.language.names[l]}</span>
              <span className="text-xs text-slate-600 dark:text-slate-400">{l.toUpperCase()}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
