"use client";

import { useRef, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { fmt } from "@/i18n";
import { formatDisplayDate } from "@/lib/calendar";
import { customersTable, daysSince, needsBackup, importCustomers, importProducts, makeBackup, parseBackup, productsTable, type ImportResult } from "@/lib/backup";
import { parseCsv, toCsv } from "@/lib/csv";
import { type Data, markBackedUp, newId, replaceAll, todayIso, update, useLastBackup } from "./store";

const btn = "rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40";
const btn2 = "rounded border border-gray-400 px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800";

/** Saves text as a file through a temporary link. */
export function download(fileName: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // revoking at once can cancel the download (Safari, Firefox)
}

export const downloadCsv = (fileName: string, rows: string[][]) => download(fileName, toCsv(rows), "text/csv;charset=utf-8");

export function downloadBackup(data: Data) {
  const today = todayIso();
  download(`invoice-desk-backup-${today}.json`, JSON.stringify(makeBackup(data, today), null, 2), "application/json");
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
  if (later || !needsBackup(data.invoices.length, last, todayIso())) return null;
  return (
    <div role="note" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200 print:hidden">
      <span className="min-w-0 flex-1 basis-64">{fmt(t.app.backup.reminder, { when: when(last) })}</span>
      <button className={btn} onClick={() => downloadBackup(data)}>{t.app.backup.download}</button>
      <button className={btn2} onClick={() => { sessionStorage.setItem("kvitari-backup-later", "1"); setLater(true); }}>{t.app.backup.later}</button>
    </div>
  );
}

type Pending =
  | { kind: "restore"; data: Data; exportedAt: string }
  | { kind: "csv"; result: ImportResult };
type Note = { ok: boolean; text: string };

export function BackupCard({ data }: { data: Data }) {
  const { t, lang } = useT();
  const b = t.app.backup;
  const when = useWhen();
  const last = useLastBackup();
  const [pending, setPending] = useState<Pending | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const restoreRef = useRef<HTMLInputElement>(null);
  const csvRef = useRef<HTMLInputElement>(null);
  const csvKind = useRef<"customers" | "products">("customers");

  const read = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be picked again
    setPending(null);
    setNote(null);
    return file ? file.text() : null;
  };

  const pickRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = await read(e);
    if (text === null) return;
    const r = parseBackup(text);
    if ("error" in r) setNote({ ok: false, text: b.errors[r.error] });
    else setPending({ kind: "restore", ...r });
  };

  const pickCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = await read(e);
    if (text === null) return;
    const kind = csvKind.current;
    const r = (kind === "customers" ? importCustomers : importProducts)(data, parseCsv(text), newId);
    if ("error" in r) setNote({ ok: false, text: kind === "customers" ? b.noHeaderCustomers : b.noHeaderProducts });
    else setPending({ kind: "csv", result: r });
  };

  const importCsv = (kind: "customers" | "products") => {
    csvKind.current = kind;
    csvRef.current?.click();
  };

  const restore = (p: Extract<Pending, { kind: "restore" }>) => {
    const has = data.seller || data.customers.length || data.products.length || data.invoices.length;
    if (has) downloadBackup(data);
    replaceAll(p.data);
    setPending(null);
    setNote({ ok: true, text: b.restored });
  };

  const apply = (r: ImportResult) => {
    update(() => r.data);
    setPending(null);
    setNote({ ok: true, text: b.imported });
  };

  const row = "flex flex-wrap items-center gap-2";
  const hidden = "hidden";
  return (
    <section className="flex flex-col gap-3 border-t border-gray-200 pt-6 dark:border-gray-800">
      <h2 className="text-lg font-semibold">{b.heading}</h2>
      <p className="text-sm opacity-80">{b.note}</p>
      <p className="text-sm">{fmt(b.last, { when: when(last) })}</p>
      <div className={row}>
        <button className={btn} onClick={() => downloadBackup(data)}>{b.download}</button>
        <button className={btn2} onClick={() => restoreRef.current?.click()}>{b.restore}</button>
        <input ref={restoreRef} type="file" accept=".json,application/json" aria-label={b.restore} className={hidden} onChange={pickRestore} />
        <input ref={csvRef} type="file" accept=".csv,text/csv" aria-label={b.importCsv} className={hidden} onChange={pickCsv} />
      </div>
      <div className={row}>
        <span className="text-sm font-medium">{b.customers}</span>
        <button className={btn2} onClick={() => downloadCsv("customers.csv", customersTable(data.customers))}>{b.exportCsv}</button>
        <button className={btn2} onClick={() => importCsv("customers")}>{b.importCsv}</button>
      </div>
      <div className={row}>
        <span className="text-sm font-medium">{b.products}</span>
        <button className={btn2} onClick={() => downloadCsv("products.csv", productsTable(data.products))}>{b.exportCsv}</button>
        <button className={btn2} onClick={() => importCsv("products")}>{b.importCsv}</button>
      </div>
      {note && <p role={note.ok ? "status" : "alert"} className={`text-sm ${note.ok ? "text-green-600" : "text-red-600"}`}>{note.text}</p>}
      {pending?.kind === "restore" && (
        <div role="group" className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <span className="min-w-0 flex-1 basis-64">
            {fmt(b.restoreAsk, {
              inv: pending.data.invoices.length, cus: pending.data.customers.length, prod: pending.data.products.length,
              date: pending.exportedAt ? formatDisplayDate(pending.exportedAt, lang) : "?",
            })}
          </span>
          <button className={btn} autoFocus onClick={() => restore(pending)}>{b.restoreButton}</button>
          <button className={btn2} onClick={() => setPending(null)}>{b.cancel}</button>
        </div>
      )}
      {pending?.kind === "csv" && (
        <div role="group" className="flex flex-col gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm dark:border-gray-700">
          <span>{fmt(b.importReport, { added: pending.result.added, updated: pending.result.updated, skipped: pending.result.skipped.length })}</span>
          {pending.result.skipped.length > 0 && (
            <ul className="list-disc pl-5 text-red-600">
              {pending.result.skipped.map((s) => (
                <li key={s.row}>{fmt(b.skippedRow, { row: s.row, msg: s.error === "priceInvalid" ? b.priceInvalid : t.err[s.error] })}</li>
              ))}
            </ul>
          )}
          <div className={row}>
            {pending.result.added + pending.result.updated > 0 && <button className={btn} autoFocus onClick={() => apply(pending.result)}>{b.apply}</button>}
            <button className={btn2} onClick={() => setPending(null)}>{pending.result.added + pending.result.updated > 0 ? b.cancel : b.close}</button>
          </div>
        </div>
      )}
    </section>
  );
}
