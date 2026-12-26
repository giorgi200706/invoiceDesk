"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { firebaseConfig } from "@/lib/firebaseConfig";
import { useAccountId, useIsDemo } from "../store";
import { resumeAccount, useAccount } from "./auth";

const ID = "account-link";
/** After signing in or out the pressed button is gone: keep keyboard focus on the page. */
export const focusAccountLink = () => document.getElementById(ID)?.focus();

export function PersonIcon({ filled, className }: { filled: boolean; className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`${className} ${filled ? "text-blue-600 dark:text-blue-400" : ""}`} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0z" />
    </svg>
  );
}

/** Header link on every app page: to the sign-in page, or to the profile when signed in. Hidden until the Firebase project is configured. */
export function AccountLink() {
  const { t } = useT();
  const id = useAccountId(); // known at once; the name comes when Firebase has loaded
  const account = useAccount();
  const demo = useIsDemo();
  useEffect(resumeAccount, []);
  if (!firebaseConfig) return null;
  const label = id ? account?.name || account?.email || t.account.title : t.account.signIn;
  return (
    <Link
      id={ID}
      href={id ? "/profile" : "/signin"}
      title={label}
      onClick={(e) => {
        if (!demo || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault(); // leaving the demo needs a full load, or the header would keep the demo's data
        location.assign(e.currentTarget.href);
      }}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-sm font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:hover:bg-slate-800 print:hidden"
    >
      <PersonIcon filled={!!id} className="h-4 w-4" />
      <span className="sr-only max-w-32 truncate lg:not-sr-only">{label}</span>
    </Link>
  );
}
