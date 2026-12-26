"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { isEmpty } from "@/lib/storedData";
import { focusAccountLink, PersonIcon } from "../../account/AccountLink";
import { signOut, useAccount } from "../../account/auth";
import { deleteCloudData, useSync } from "../../account/sync";
import { BackupCard, downloadBackup } from "../../Backup";
import { btn2, focusHeading } from "../../invoice/ui";
import { accountId, getGuest, useAccountId, useData, useIsDemo } from "../../store";
import { ChangePassword } from "./ChangePassword";

const section = "flex flex-col items-start gap-3 border-t border-gray-200 pt-6 dark:border-gray-800";
const small = "text-sm text-slate-600 dark:text-slate-300";

/** Work made without signing in waits in this browser (it would look lost otherwise). */
const guestWork = () => {
  const g = getGuest();
  return !!g && !isEmpty(g.data);
};

/** The signed-in person's page: account, sync status, Excel save / open, deleting. Signed out = the sign-in page. */
export function Profile() {
  const { t } = useT();
  const a = t.account;
  const id = useAccountId();
  const account = useAccount();
  const data = useData();
  const state = useSync();
  const demo = useIsDemo();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!accountId()) router.replace("/signin"); // not `id`: it is null for a moment while the page hydrates
  }, [id, router]);

  const run = async (what: "signOut" | "delete") => {
    setBusy(true);
    setFailed(false);
    try {
      if (what === "signOut" || (await deleteCloudData(downloadBackup))) {
        await signOut();
        focusAccountLink();
      } else {
        setConfirming(false); // another tab changed something: SyncNotices asks what to do with it
        focusHeading();
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const problem = failed && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{a.failed}</p>;
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <h1 tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">{a.title}</h1>
      {id && data && (
        <>
          <section aria-label={a.title} className="flex flex-col items-start gap-3">
            {account && (
              <div className="flex w-full items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-950">
                  <PersonIcon filled className="h-8 w-8" />
                </span>
                <p className="min-w-0 break-words">
                  <span className="block"><span className="text-slate-600 dark:text-slate-300">{a.username}:</span> <span className="font-medium">{account.name}</span></span>
                  <span className="block"><span className="text-slate-600 dark:text-slate-300">{a.email}:</span> <span className="font-medium">{account.email}</span></span>
                </p>
              </div>
            )}
            <p className={small} role="status">{demo ? t.dataNotice.demo : a.sync[state === "off" ? "loading" : state === "offer" || state === "conflict" || state === "deleted" ? "decide" : state]}</p>
            {!demo && state !== "offer" && guestWork() && <p className={small}>{a.guestWork}</p>}
            <button type="button" className={`${btn2} disabled:opacity-40`} disabled={busy} onClick={() => run("signOut")}>{a.signOut}</button>
            {!confirming && problem}
          </section>
          {!demo && account?.hasPassword && <ChangePassword email={account.email} />}
          <BackupCard data={data} />
          {!demo && (
            <section className={section} aria-labelledby="delete-title">
              <h2 id="delete-title" className="text-lg font-semibold">{a.deleteTitle}</h2>
              {confirming ? (
                <div role="group" aria-labelledby="delete-ask" className="flex w-full flex-col gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">
                  <p id="delete-ask">{a.deleteAsk}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="rounded bg-red-700 px-3 py-1.5 font-medium text-white hover:bg-red-800 disabled:opacity-40" disabled={busy} onClick={() => run("delete")}>{a.deleteYes}</button>
                    <button type="button" className="rounded border border-current px-3 py-1.5 font-medium" autoFocus disabled={busy} onClick={() => { setConfirming(false); setFailed(false); focusHeading(); }}>{t.app.backup.cancel}</button>
                  </div>
                </div>
              ) : (
                <>
                  <p className={small}>{a.deleteNote}</p>
                  {/* Only when the account and this browser agree: otherwise it isn't known what would be deleted. */}
                  <button type="button" className="rounded border border-red-700 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40 dark:border-red-400 dark:text-red-400 dark:hover:bg-red-950" disabled={busy || (state !== "saved" && state !== "tooBig")} onClick={() => setConfirming(true)}>{a.delete}</button>
                </>
              )}
              {confirming && problem}
            </section>
          )}
          <Link href="/privacy" className="inline-flex min-h-6 items-center self-start text-sm text-blue-700 hover:underline dark:text-blue-300">{t.privacy.title}</Link>
        </>
      )}
    </main>
  );
}
