"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { firebaseConfig } from "@/lib/firebaseConfig";
import { isEmpty } from "@/lib/storedData";
import { downloadBackup } from "../Backup";
import { getGuest, useIsDemo } from "../store";
import { loadAuth, resumeAccount, signOut, useAccount } from "./auth";
import { deleteCloudData, useSync } from "./sync";

type Problem = "blocked" | "failed";
const CLOSED_BY_USER = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];
const action =
  "inline-flex items-center gap-2 rounded border border-gray-400 px-3 py-1.5 text-sm font-medium hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-gray-800";

/** Header button on every app page: optional Google sign-in. Hidden until the Firebase project is configured. */
export function AccountMenu() {
  return firebaseConfig ? <Menu /> : null;
}

/** Work made without signing in waits in this browser (it would look lost otherwise). */
const guestWork = () => {
  const g = getGuest();
  return !!g && !isEmpty(g.data);
};

function Menu() {
  const { t, lang } = useT();
  const a = t.account;
  const account = useAccount();
  const state = useSync();
  const demo = useIsDemo();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [confirming, setConfirming] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(resumeAccount, []);

  // Firebase loads when the panel opens, not on the Google button: a download between click and popup gets the popup blocked.
  const prepare = () => {
    setProblem(null);
    setConfirming(false);
    loadAuth().then(() => setReady(true), () => setProblem("failed"));
  };
  const run = async (what: "signIn" | "signOut" | "delete") => {
    setBusy(true);
    setProblem(null);
    try {
      if (what === "delete") await deleteCloudData(downloadBackup);
      if (what !== "signIn") await signOut();
      else await (await loadAuth()).signIn(lang);
      panel.current?.hidePopover();
      button.current?.focus(); // the pressed button is gone: keep keyboard focus on the page
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (!CLOSED_BY_USER.includes(code)) setProblem(code === "auth/popup-blocked" ? "blocked" : "failed");
    } finally {
      setBusy(false);
    }
  };

  const who = account && (account.name || account.email);
  return (
    <>
      <button
        ref={button}
        type="button"
        popoverTarget="account-menu"
        title={who ?? a.signIn}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-sm font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:hover:bg-slate-800 print:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className={`h-4 w-4 ${who ? "text-blue-600 dark:text-blue-400" : ""}`} fill={who ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0z" />
        </svg>
        <span className="sr-only max-w-32 truncate lg:not-sr-only">{who ?? a.signIn}</span>
      </button>
      <div
        ref={panel}
        id="account-menu"
        popover="auto"
        role="dialog"
        aria-label={a.title}
        onToggle={(e) => e.newState === "open" && prepare()}
        className="inset-auto right-2 top-16 m-0 w-[min(24rem,calc(100vw-1rem))] rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <div className="flex flex-col items-start gap-3">
          <h2 className="font-semibold">{a.title}</h2>
          {account && (
            <p className="w-full break-words text-sm">
              {account.name && <span className="block font-medium">{account.name}</span>}
              {account.email}
            </p>
          )}
          <p className="text-sm text-slate-600 dark:text-slate-300" role="status">{account ? (demo ? t.dataNotice.demo : a.sync[state === "off" ? "loading" : state === "offer" || state === "conflict" || state === "deleted" ? "decide" : state]) : a.note}</p>
          {account && !demo && state !== "offer" && guestWork() && <p className="text-sm text-slate-600 dark:text-slate-300">{a.guestWork}</p>}
          {account ? (
            <button key="out" type="button" className={action} disabled={busy} onClick={() => run("signOut")}>{a.signOut}</button>
          ) : (
            <button key="in" type="button" className={action} disabled={busy || !ready} onClick={() => run("signIn")}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
              </svg>
              {a.google}
            </button>
          )}
          {account && !demo && (state === "saved" || state === "tooBig") && (confirming ? (
            <div role="group" aria-labelledby="delete-ask" className="flex w-full flex-col gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">
              <p id="delete-ask">{a.deleteAsk}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="rounded bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-800 disabled:opacity-40" disabled={busy} onClick={() => run("delete")}>{a.deleteYes}</button>
                <button type="button" className="rounded border border-current px-3 py-1.5 font-medium" autoFocus disabled={busy} onClick={() => setConfirming(false)}>{t.app.backup.cancel}</button>
              </div>
            </div>
          ) : (
            <button type="button" className="min-h-6 text-sm text-red-700 hover:underline disabled:opacity-40 dark:text-red-400" disabled={busy} onClick={() => setConfirming(true)}>{a.delete}</button>
          ))}
          <Link href="/privacy" onClick={() => panel.current?.hidePopover()} className="inline-flex min-h-6 items-center text-sm text-blue-700 hover:underline dark:text-blue-300">{t.privacy.title}</Link>
          {problem && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{a[problem]}</p>}
        </div>
      </div>
    </>
  );
}
