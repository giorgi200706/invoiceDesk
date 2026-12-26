"use client";

import { useT } from "../../i18n/LanguageProvider";
import { SyncNotices } from "../account/SyncNotices";
import { closeDemo, dismissDamaged, useIsDemo, useStorageProblem } from "../store";

const bar = "flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-1.5 text-xs sm:text-sm print:hidden";
const btn =
  "rounded-md border border-current px-2 py-0.5 text-xs font-medium hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-white/10";
const warn = `${bar} border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100`;

/** Storage and demo notices, shown above every app page (data problems stay until fixed; the demo badge while in demo). */
export function DataNotices() {
  const { t } = useT();
  const demo = useIsDemo();
  const { failed, unreadable } = useStorageProblem();
  const n = t.dataNotice;
  return (
    <>
      <SyncNotices />
      {demo && (
        <div role="status" className={`${bar} border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100`}>
          <span className="min-w-[12rem] flex-1 font-medium">{n.demo}</span>
          <button type="button" onClick={closeDemo} className={btn}>{n.exitDemo}</button>
        </div>
      )}
      {failed && (
        <div role="alert" className={warn}>
          <span className="min-w-[12rem] flex-1 font-medium">{n.saveFailed}</span>
        </div>
      )}
      {unreadable && (
        <div role="alert" className={warn}>
          <span className="min-w-[12rem] flex-1 font-medium">{n.damaged}</span>
          <button type="button" onClick={dismissDamaged} className={btn}>{n.dismiss}</button>
        </div>
      )}
    </>
  );
}
