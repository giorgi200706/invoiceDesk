"use client";

import { useSyncExternalStore } from "react";
import { useT } from "../../i18n/LanguageProvider";

const subscribe = (cb: () => void) => {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
};
const getDark = () => document.documentElement.classList.contains("dark");

/** Flip dark mode and persist it. The toggle icon follows via its MutationObserver. */
export function toggleTheme() {
  const next = !getDark();
  document.documentElement.classList.toggle("dark", next);
  try {
    localStorage.setItem("theme", next ? "dark" : "light");
  } catch {}
}

type Props = { label?: string; className?: string };

export function ThemeToggle({ label: labelProp, className = "" }: Props) {
  const { t } = useT();
  const label = labelProp ?? t.theme.label;
  // Server snapshot is false; the real value is read on the client without a hydration mismatch.
  const dark = useSyncExternalStore(subscribe, getDark, () => false);

  function toggle() {
    toggleTheme();
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      title={label}
      onClick={toggle}
      suppressHydrationWarning
      className={`relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="absolute transition-all duration-300 motion-reduce:transition-none rotate-0 scale-100 opacity-100 dark:-rotate-90 dark:scale-50 dark:opacity-0"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="absolute transition-all duration-300 motion-reduce:transition-none rotate-90 scale-50 opacity-0 dark:rotate-0 dark:scale-100 dark:opacity-100"
      >
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
    </button>
  );
}
