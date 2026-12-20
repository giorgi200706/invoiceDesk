"use client";

import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { latinToGeorgian } from "@/lib/georgianLayout";
import { useT } from "@/i18n/LanguageProvider";

const STORAGE_KEY = "georgianMode";

type Ctx = { georgian: boolean; setGeorgian: (v: boolean) => void };

const GeorgianModeContext = createContext<Ctx>({ georgian: true, setGeorgian: () => {} });

export function GeorgianModeProvider({ children }: { children: ReactNode }) {
  // Not chosen yet → on only when the UI is Georgian, so English/Russian typing is never converted by surprise.
  const { lang } = useT();
  const [saved, setGeorgianState] = useState<boolean | null>(null);
  const georgian = saved ?? lang === "ka";

  // Read after mount to avoid a hydration mismatch.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved !== null) setGeorgianState(saved === "true");
    } catch {}
  }, []);

  const setGeorgian = useCallback((v: boolean) => {
    setGeorgianState(v);
    try {
      localStorage.setItem(STORAGE_KEY, String(v));
    } catch {}
  }, []);

  const value = useMemo(() => ({ georgian, setGeorgian }), [georgian, setGeorgian]);
  return <GeorgianModeContext.Provider value={value}>{children}</GeorgianModeContext.Provider>;
}

export function useGeorgianMode(): Ctx {
  return useContext(GeorgianModeContext);
}

export function GeorgianToggle({ className = "" }: { className?: string }) {
  const { georgian, setGeorgian } = useGeorgianMode();
  const { t } = useT();
  const text = georgian ? t.keyboard.on : t.keyboard.off; // "ქა" = typing Georgian, "Abc" = typing as is
  return (
    <button
      type="button"
      role="switch"
      aria-checked={georgian}
      // the accessible name contains the visible text (WCAG 2.5.3)
      aria-label={`${t.keyboard.label}: ${text}`}
      title={t.keyboard.label}
      onClick={() => setGeorgian(!georgian)}
      className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg border px-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
        georgian
          ? "border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-600"
          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <rect x="2.5" y="6" width="19" height="12" rx="2" />
        <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
      </svg>
      {text}
    </button>
  );
}

function convertInPlace(el: HTMLInputElement | HTMLTextAreaElement) {
  const converted = latinToGeorgian(el.value);
  if (converted === el.value) return;
  const { selectionStart, selectionEnd } = el;
  el.value = converted;
  try {
    if (selectionStart !== null && selectionEnd !== null) el.setSelectionRange(selectionStart, selectionEnd);
  } catch {}
}

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function TextInput({ onChange, ...rest }, ref) {
    const { georgian } = useGeorgianMode();
    const handle = (e: ChangeEvent<HTMLInputElement>) => {
      if (georgian) convertInPlace(e.target);
      onChange?.(e);
    };
    return <input {...rest} ref={ref} onChange={handle} />;
  },
);

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextArea({ onChange, ...rest }, ref) {
    const { georgian } = useGeorgianMode();
    const handle = (e: ChangeEvent<HTMLTextAreaElement>) => {
      if (georgian) convertInPlace(e.target);
      onChange?.(e);
    };
    return <textarea {...rest} ref={ref} onChange={handle} />;
  },
);
