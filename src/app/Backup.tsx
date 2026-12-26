"use client";

import { useRef, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { fmt } from "@/i18n";
import { formatDisplayDate } from "@/lib/calendar";
import { daysSince, keepLogo, needsBackup, parseBackup, toWorkbook, fromWorkbook, type Skipped, type WorkbookError } from "@/lib/backup";
import { toCsv } from "@/lib/csv";
import { isEmpty } from "@/lib/storedData";
import { go } from "./shell/nav";
import { focusHeading } from "./invoice/ui";
import { type Data, markBackedUp, newId, openDemo, replaceAll, todayIso, useAccountId, useData, useLastBackup } from "./store";

const btn = "rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40";
const btn2 = "rounded border border-gray-400 px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Saves text or bytes as a file through a temporary link. */
export function download(fileName: string, content: string | Uint8Array<ArrayBuffer>, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // revoking at once can cancel the download (Safari, Firefox)
}

export const downloadCsv = (fileName: string, rows: string[][]) => download(fileName, toCsv(rows), "text/csv;charset=utf-8");

/** The one backup: an Excel file with everything. */
export async function downloadBackup(data: Data) {
  const today = todayIso();
  const { writeXlsx } = await import("@/lib/xlsx");
  const bytes = (await writeXlsx(toWorkbook(data, today))) as Uint8Array<ArrayBuffer>;
  download(`invoice-desk-${today}.xlsx`, bytes, XLSX_MIME);
  markBackedUp();
}

/** "never" / "today" / "N days ago" for the last backup date. */
function useWhen() {
  const { t } = useT();
  return (last: string | null) => {
    const n = daysSince(last, todayIso());
    return n === null ? t.app.backup.never : n <= 0 ? t.app.backup.today : fmt(t.app.backup.daysAgo, { n });
  };
}

/** Amber reminder at the top of the app; "Later" hides it for this session. */
export function BackupBanner({ data }: { data: Data }) {
  const { t } = useT();
  const when = useWhen();
  const last = useLastBackup();
  const [later, setLater] = useState(() => sessionStorage.getItem("kvitari-backup-later") === "1");
  const signedIn = !!useAccountId(); // the account has it
  if (signedIn || later || !needsBackup(data.invoices.length, last, todayIso())) return null;
  return (
    // Phones: one short line and two small buttons, so the page does not start 160 px lower on every screen.
    <div role="note" className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 sm:px-4 sm:py-3 sm:text-sm print:hidden">
      <span className="min-w-0 flex-1 basis-32 sm:basis-64">
        <span className="sm:hidden">{fmt(t.app.backup.reminderShort, { when: when(last) })}</span>
        <span className="hidden sm:inline">{fmt(t.app.backup.reminder, { when: when(last) })}</span>
      </span>
      <button className={`${btn} !px-2.5 !py-1 sm:!px-3 sm:!py-1.5`} onClick={() => downloadBackup(data)}>
        <span className="sm:hidden">{t.app.save}</span>
        <span className="hidden sm:inline">{t.app.backup.save}</span>
      </button>
      <button className={`${btn2} !px-2.5 !py-1 sm:!px-3 sm:!py-1.5`} onClick={() => { sessionStorage.setItem("kvitari-backup-later", "1"); setLater(true); }}>{t.app.backup.later}</button>
    </div>
  );
}

type Pending = { data: Data; exportedAt: string; skipped: Skipped[] };
type Note = { ok: boolean; text: string };

/** "Open saved file" button + hidden input + result note + confirm step. Shared by the My data card and the welcome card. */
/** onRestored: the caller may unmount this (welcome card), so it shows the success itself. */
export function OpenSaved({ data, onRestored }: { data: Data; onRestored?: () => void }) {
  const { t, lang } = useT();
  const b = t.app.backup;
  const [pending, setPending] = useState<Pending | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be picked again
    setPending(null);
    setNote(null);
    if (!file) return;
    let r: Pending | { error: WorkbookError };
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (file.name.toLowerCase().endsWith(".json") || bytes[0] === 0x7b) {
        const p = parseBackup(new TextDecoder().decode(bytes));
        r = "error" in p ? p : { ...p, skipped: [] };
      } else {
        const sheets = await (await import("@/lib/xlsx")).readXlsx(bytes);
        r = sheets ? fromWorkbook(sheets, newId) : { error: "notBackup" };
        if (!("error" in r)) r = { ...r, data: keepLogo(r.data, data) };
      }
    } catch {
      r = { error: "broken" }; // never a silent nothing: any failure ends in "damaged file"
    }
    if ("error" in r) setNote({ ok: false, text: b.errors[r.error] });
    else setPending(r);
  };

  const restore = async (p: Pending) => {
    if (!isEmpty(data)) await downloadBackup(data);
    replaceAll(p.data);
    setPending(null);
    setNote({ ok: true, text: b.restored });
    onRestored?.();
  };

  const sheetName = { customers: t.app.titles.customers, products: t.app.titles.products };
  return (
    <>
      <button className={btn2} onClick={() => ref.current?.click()}>{b.open}</button>
      <input ref={ref} type="file" accept=".xlsx,.json" aria-label={b.open} className="hidden" onChange={pick} />
      {note && <p role={note.ok ? "status" : "alert"} className={`w-full text-sm ${note.ok ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}>{note.text}</p>}
      {pending && (
        <div role="group" className="flex w-full flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <span>
            {fmt(b.restoreAsk, {
              inv: pending.data.invoices.length, cus: pending.data.customers.length, prod: pending.data.products.length,
              date: pending.exportedAt ? formatDisplayDate(pending.exportedAt, lang) : "?",
            })}
          </span>
          {pending.skipped.length > 0 && (
            <>
              <span className="font-medium">{fmt(b.skippedHead, { n: pending.skipped.length })}</span>
              <ul className="list-disc pl-5">
                {pending.skipped.map((s) => (
                  <li key={s.sheet + s.row}>{fmt(b.skippedRow, { sheet: sheetName[s.sheet], row: s.row, msg: s.error === "priceInvalid" ? b.priceInvalid : s.error === "duplicate" ? b.duplicate : t.err[s.error] })}</li>
                ))}
              </ul>
            </>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button className={btn} autoFocus onClick={() => restore(pending)}>{b.restoreButton}</button>
            <button className={btn2} onClick={() => setPending(null)}>{b.cancel}</button>
          </div>
        </div>
      )}
    </>
  );
}

export function BackupCard({ data, bare }: { data: Data; bare?: boolean }) {
  const { t } = useT();
  const b = t.app.backup;
  const when = useWhen();
  const last = useLastBackup();
  return (
    <section className={`flex flex-col gap-3 ${bare ? "" : "border-t border-gray-200 pt-6 dark:border-gray-800"}`}>
      <h2 className="text-lg font-semibold">{b.heading}</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300">{useAccountId() ? b.noteAccount : b.note}</p>
      <p className="text-sm">{fmt(b.last, { when: when(last) })}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn} onClick={() => downloadBackup(data)}>{b.save}</button>
        <OpenSaved data={data} />
      </div>
    </section>
  );
}

/**
 * Shown on an empty browser, for a first-time visitor and for someone who comes back with a saved file:
 * start (my details), open a saved file, or try the demo. The X hides it for this tab session.
 */
export function Welcome({ data }: { data: Data }) {
  const { t } = useT();
  const b = t.app.backup;
  const KEY = "kvitari-welcome-dismissed";
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem(KEY) === "1");
  const [restored, setRestored] = useState(false);
  const signedIn = !!useAccountId(); // their work may still be on its way
  if (restored) return <p role="status" className="text-sm text-green-700 dark:text-green-400 print:hidden">{b.restored}</p>;
  if (dismissed || !isEmpty(data) || signedIn) return null;
  const dismiss = () => { sessionStorage.setItem(KEY, "1"); setDismissed(true); };
  return (
    <section aria-labelledby="welcome-title" className="relative flex flex-wrap items-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-4 py-4 text-blue-900 dark:border-blue-700 dark:bg-blue-950/40 dark:text-blue-100 print:hidden">
      <h2 id="welcome-title" className="w-full pr-8 text-lg font-semibold">{b.welcomeTitle}</h2>
      <p className="w-full text-sm">{b.welcomeText}</p>
      <button className={btn} onClick={() => { dismiss(); go("me"); setTimeout(focusHeading, 100); }}>{b.start}</button>
      <OpenSaved data={data} onRestored={() => setRestored(true)} />
      <button className="inline-flex min-h-6 items-center px-1 text-sm text-blue-700 hover:underline dark:text-blue-300" onClick={openDemo}>{b.tryDemo}</button>
      <button type="button" aria-label={t.dataNotice.dismiss} title={t.dataNotice.dismiss} onClick={dismiss} className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded text-lg leading-none hover:bg-blue-100 dark:hover:bg-blue-900/50">
        <span aria-hidden="true">✕</span>
      </button>
    </section>
  );
}

/** Header button on every app page: opens a panel with Save / Open (the backup card). Amber dot when a save is due. */
export function SaveMenu() {
  const { t } = useT();
  const data = useData();
  const last = useLastBackup();
  const signedIn = !!useAccountId();
  if (!data) return null;
  const due = !signedIn && new URLSearchParams(location.search).get("demo") !== "1" && needsBackup(data.invoices.length, last, todayIso());
  return (
    <>
      <button
        type="button"
        popoverTarget="save-menu"
        className="relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-sm font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:hover:bg-slate-800 print:hidden"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 4h12l4 4v12H4z" /><path d="M8 4v5h7V4M8 20v-6h8v6" />
        </svg>
        <span className="sr-only sm:not-sr-only">{t.app.backup.menu}</span>
        {due && <span aria-hidden="true" className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-950" />}
      </button>
      <div
        id="save-menu"
        popover="auto"
        className="inset-auto right-2 top-16 m-0 w-[min(24rem,calc(100vw-1rem))] rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <BackupCard data={data} bare />
      </div>
    </>
  );
}
