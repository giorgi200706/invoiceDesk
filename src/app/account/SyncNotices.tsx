"use client";

import { useState } from "react";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { downloadBackup } from "../Backup";
import { focusHeading } from "../invoice/ui";
import { getGuest } from "../store";
import { signOut } from "./auth";
import { conflictCopies, dropDeleted, keepGuestWorkApart, moveGuestWork, resolveConflict, restoreDeleted, useSync } from "./sync";

const bar =
  "flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-amber-300 bg-amber-100 px-4 py-2 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100 print:hidden";
const btn =
  "rounded-md border border-current px-2.5 py-1 text-sm font-medium hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-40 dark:hover:bg-white/10";

/** Sync questions only the user can answer, above every app page. */
export function SyncNotices() {
  const { t } = useT();
  const s = t.account.sync;
  const state = useSync();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setFailed(false);
    try {
      await action();
      focusHeading(); // the pressed button is gone
    } catch {
      setFailed(true); // the question stays, so it can be tried again
    } finally {
      setBusy(false);
    }
  };
  // The copy that is dropped is saved to Excel first; if that fails, nothing is dropped.
  const keep = (which: "local" | "cloud") =>
    run(async () => {
      const both = conflictCopies();
      if (both) await downloadBackup(both[which === "local" ? "cloud" : "local"]);
      await resolveConflict(which);
    });

  const problem = failed && <p role="alert" className="w-full font-medium">{t.account.failed}</p>;

  if (state === "tooBig") return <div role="alert" className={bar}>{s.tooBig}</div>;
  if (state === "conflict") {
    return (
      <div role="alert" className={bar}>
        <span className="min-w-[12rem] flex-1">{s.conflict}</span>
        <button type="button" className={btn} disabled={busy} onClick={() => keep("local")}>{s.keepLocal}</button>
        <button type="button" className={btn} disabled={busy} onClick={() => keep("cloud")}>{s.keepCloud}</button>
        {problem}
      </div>
    );
  }
  if (state === "deleted") {
    return (
      <div role="alert" className={bar}>
        <span className="min-w-[12rem] flex-1">{s.deleted}</span>
        <button type="button" className={btn} disabled={busy} onClick={() => run(restoreDeleted)}>{s.restoreDeleted}</button>
        <button type="button" className={btn} disabled={busy} onClick={() => run(() => dropDeleted(downloadBackup).then(signOut))}>{s.dropDeleted}</button>
        {problem}
      </div>
    );
  }
  if (state === "offer") {
    return (
      <div role="status" className={bar}>
        <span className="min-w-[12rem] flex-1">{fmt(s.offer, { n: getGuest()?.data.invoices.length ?? 0 })}</span>
        <button type="button" className={btn} disabled={busy} onClick={() => run(moveGuestWork)}>{s.move}</button>
        <button type="button" className={btn} disabled={busy} onClick={() => run(keepGuestWorkApart)}>{s.startEmpty}</button>
        {problem}
      </div>
    );
  }
  return null;
}
