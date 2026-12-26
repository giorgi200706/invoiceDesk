"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useT } from "../../i18n/LanguageProvider";
import { useDemoQuery } from "../store";
import { DEFAULT_TAB, go } from "../shell/nav";
import { Logo } from "./Logo";

type HeaderProps = {
  actions?: ReactNode;
  tagline?: string;
  /** aria-label of the home link */
  homeLabel?: string;
};

export function Header({ actions, tagline, homeLabel = "Invoice Desk" }: HeaderProps) {
  const { t } = useT();
  const line = tagline ?? t.tagline;
  const demo = useDemoQuery();
  const inApp = usePathname().startsWith("/app");
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/75 backdrop-blur-md supports-[backdrop-filter]:bg-white/60 dark:border-slate-800/80 dark:bg-slate-950/70 print:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1 px-4 sm:gap-3">
        <Link
          href={"/app" + demo}
          onClick={(e) => {
            if (!inApp || e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault(); // already there: only the screen (URL hash) changes, and the demo stays open
            go(DEFAULT_TAB);
          }}
          aria-label={`${homeLabel} ${line}`} // contains the visible text (WCAG 2.5.3)
          className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <span className="sm:hidden"><Logo markOnly size={30} /></span>
          <span className="hidden sm:inline-flex"><Logo size={30} tagline={line} /></span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">{actions}</div>
      </div>
    </header>
  );
}
