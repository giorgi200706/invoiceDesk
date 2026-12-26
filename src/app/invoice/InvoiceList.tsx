"use client";

import { useEffect, useState } from "react";
import { latinToGeorgian } from "@/lib/georgianLayout";
import { sanitizeAmountInput } from "@/lib/amountToGeorgianWords";
import { formatTetri, priceToTetri } from "@/lib/invoice";
import { fmt } from "@/i18n";
import { useT } from "@/i18n/LanguageProvider";
import { TextInput } from "../GeorgianMode";
import { amountNow, counterOf, deleteDraft, isDraft, statusOf, type Status } from "@/lib/invoiceStatus";
import { downloadCsv } from "../Backup";
import { invoicesTable } from "@/lib/backup";
import { DatePicker } from "../DatePicker";
import { NumberInput } from "../NumberInput";
import { type Data, type Invoice, todayIso, update } from "../store";
import { go } from "../shell/nav";
import { keep, loadKept } from "./kept";
import { input, btn, btn2, tap } from "./ui";
import { Field } from "./Me";

const PAGE = 50;

type View = {
  q: string; from: string; to: string; min: string; max: string; status: Status | ""; limit: number;
  sort: { by: "date" | "amount"; dir: "asc" | "desc" };
};

export function InvoiceList({ data, open, copy }: { data: Data; open: (i: Invoice) => void; copy: (i: Invoice) => void }) {
  const { t, lang } = useT();
  // Kept while an invoice is open, so Back returns to the same list (InvoiceApp drops it on other screens).
  const [init] = useState(() => loadKept<View>("list"));
  const [q, setQ] = useState(init?.q ?? "");
  const [from, setFrom] = useState(init?.from ?? "");
  const [to, setTo] = useState(init?.to ?? "");
  const [min, setMin] = useState(init?.min ?? "");
  const [max, setMax] = useState(init?.max ?? "");
  const [sort, setSort] = useState<View["sort"]>(init?.sort ?? { by: "date", dir: "desc" });
  const [status, setStatus] = useState<Status | "">(init?.status ?? "");
  // Render a page at a time: hundreds of rows at once are slow and hard to scan.
  const [limit, setLimit] = useState(init?.limit ?? PAGE);
  const filtering = !!(q || from || to || min || max || status);
  const clear = () => { setQ(""); setFrom(""); setTo(""); setMin(""); setMax(""); setStatus(""); setLimit(PAGE); };

  useEffect(() => keep("list", { q, from, to, min, max, status, limit, sort }), [q, from, to, min, max, status, limit, sort]);

  // Latin typing finds Georgian names, as in every other search.
  const needles = [q.trim(), latinToGeorgian(q.trim())].map((s) => s.toLowerCase());
  const minT = min ? priceToTetri(min) : null;
  const maxT = max ? priceToTetri(max) : null;
  const rows = data.invoices.filter((inv) =>
    (!q.trim() ||
      [inv.number, inv.buyer.name, inv.buyer.code, ...inv.lines.map((l) => l.name)]
        .some((s) => needles.some((n) => s.toLowerCase().includes(n)))) &&
    (!from || inv.date >= from) &&
    (!to || inv.date <= to) &&
    (minT === null || amountNow(inv) >= minT) && // the amount that counts (cancelled = 0), as sorting and the total do
    (maxT === null || amountNow(inv) <= maxT) &&
    (!status || statusOf(inv) === status),
  );
  // Same date → by running counter (the N in YYYYMMDD-N), so the order is the order of issue.
  const byCounter = (a: Invoice, b: Invoice) => counterOf(a.number) - counterOf(b.number);
  const sign = sort.dir === "asc" ? 1 : -1;
  rows.sort((a, b) =>
    sign * (sort.by === "amount"
      ? amountNow(a) - amountNow(b) || a.date.localeCompare(b.date) || byCounter(a, b)
      : a.date.localeCompare(b.date) || byCounter(a, b)),
  );
  // Drafts are not money yet; a cancelled invoice counts as 0.
  const sum = rows.reduce((s, r) => s + (isDraft(r) ? 0 : amountNow(r)), 0);
  const statusLabel: Record<Status, string> = {
    draft: t.app.status.draft, unpaid: t.app.status.unpaid, paid: t.app.status.paid, cancelled: t.app.status.cancelled,
  };
  const badge = (inv: Invoice) => {
    const st = statusOf(inv);
    const cls = {
      draft: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
      cancelled: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
      paid: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
      unpaid: "",
    }[st];
    const label = st === "unpaid" ? null : statusLabel[st]; // unpaid is the normal state: no badge
    return label && <span className={`ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{label}</span>;
  };
  const amount = (inv: Invoice) => (
    // Cancelled: the old amount crossed out, then what it is worth now
    inv.cancelledOn
      ? <span><span className="mr-1.5 text-xs line-through text-slate-600 dark:text-slate-300">{formatTetri(inv.totalTetri)}</span>{formatTetri(0)}</span>
      : <span>{formatTetri(inv.totalTetri)}</span>
  );
  // Click a column: newest / biggest first; click again to flip.
  const ariaSort = (by: "date" | "amount") => (sort.by === by ? (sort.dir === "asc" ? "ascending" : "descending") : "none");
  const sortButton = (by: "date" | "amount", label: string) => {
    const on = sort.by === by;
    return (
        <button
          type="button"
          className={`inline-flex min-h-6 items-center gap-1 px-1 hover:underline ${on ? "font-semibold" : ""}`}
          title={t.app.list.sortHint}
          onClick={() => setSort({ by, dir: on && sort.dir === "desc" ? "asc" : "desc" })}
        >
          {label}
          <span aria-hidden="true" className={on ? "" : "text-slate-500 dark:text-slate-400"}>{on && sort.dir === "asc" ? "↑" : "↓"}</span>
        </button>
    );
  };

  const shown = rows.slice(0, limit);
  const remove = (inv: Invoice) => {
    if (confirm(fmt(t.app.list.confirmDelete, { n: inv.number }))) update((d) => deleteDraft(d, inv.number));
  };

  if (data.invoices.length === 0)
    return (
      <section className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
        <p className="text-slate-600 dark:text-slate-300">{t.app.list.empty}</p>
        <button className={btn} onClick={() => go("new")}>{t.dashboard.emptyCta}</button>
      </section>
    );

  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-6">
        <div className="col-span-2 sm:col-span-1">
        <Field label={t.app.list.search}>
          <TextInput className={input} value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        </div>
        <Field label={t.app.list.dateFrom}><DatePicker className={input} clearable placeholder={t.app.list.any} max={to || undefined} value={from} onChange={setFrom} aria-label={t.app.list.dateFrom} locale={lang} labels={t.datePicker} /></Field>
        <Field label={t.app.list.dateTo}><DatePicker className={input} clearable placeholder={t.app.list.any} min={from || undefined} value={to} onChange={setTo} aria-label={t.app.list.dateTo} locale={lang} labels={t.datePicker} /></Field>
        <Field label={t.app.list.amountMin}><NumberInput className={input} value={min} onChange={(e) => setMin(sanitizeAmountInput(e.target.value))} /></Field>
        <Field label={t.app.list.amountMax}><NumberInput className={input} value={max} onChange={(e) => setMax(sanitizeAmountInput(e.target.value))} /></Field>
        <div className="col-span-2 sm:col-span-1">
        <Field label={t.app.list.status}>
          <select className={input} value={status} onChange={(e) => setStatus(e.target.value as Status | "")}>
            <option value="">{t.app.list.statusAll}</option>
            {(["draft", "unpaid", "paid", "cancelled"] as const).map((k) => <option key={k} value={k}>{statusLabel[k]}</option>)}
          </select>
        </Field>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline gap-3 text-sm">
        <span className="text-slate-600 dark:text-slate-300">{fmt(t.app.list.found, { n: rows.length, sum: formatTetri(sum) })}</span>
        {filtering && <button className={`${tap} text-blue-700 dark:text-blue-400`} onClick={clear}>{t.app.list.clearFilters}</button>}
        {rows.length > 0 && <button className={`${tap} text-blue-700 dark:text-blue-400`} onClick={() => downloadCsv(`invoices-${todayIso()}.csv`, invoicesTable(rows))}>{t.app.list.exportCsv}</button>}
      </div>
      {/* Phones: one card per invoice and sort buttons; the table needs more width than a phone has. */}
      <div className="flex items-center gap-3 text-sm sm:hidden">
        <span className="text-slate-600 dark:text-slate-300">{t.app.list.sortBy}</span>
        {sortButton("date", t.app.list.colDate)}
        {sortButton("amount", t.app.list.colAmount)}
      </div>
      <ul className="divide-y divide-gray-200 text-sm sm:hidden dark:divide-gray-800">
        {shown.map((inv) => (
          <li key={inv.number} className="flex flex-col gap-1 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span><button className={`${tap} font-medium text-blue-700 dark:text-blue-400`} onClick={() => open(inv)}>{inv.number}</button>{badge(inv)}</span>
              <span className="font-semibold tabular-nums">{amount(inv)} ₾</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-slate-600 dark:text-slate-300">
              <span className="min-w-0 truncate">{inv.buyer.name}</span>
              <span className="shrink-0 text-xs tabular-nums">{inv.date.split("-").reverse().join(".")}</span>
            </div>
            <div className="flex justify-end gap-4 pt-1">
              <button className={`${tap} text-xs text-slate-700 dark:text-slate-200`} aria-label={`${t.app.list.copyAsNew}: ${inv.number}`} onClick={() => copy(inv)}>{t.app.list.copyAsNew}</button>
              {isDraft(inv) && <button className={`${tap} text-xs text-red-700 dark:text-red-400`} aria-label={`${t.app.delete}: ${inv.number}`} onClick={() => remove(inv)}>{t.app.delete}</button>}
            </div>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-sm sm:table">
        <thead>
          <tr className="border-b text-left text-slate-600 dark:text-slate-300">
            <th className="py-1">{t.app.list.colNumber}</th>
            <th aria-sort={ariaSort("date")}>{sortButton("date", t.app.list.colDate)}</th>
            <th>{t.app.list.colBuyer}</th>
            <th className="text-right" aria-sort={ariaSort("amount")}>{sortButton("amount", t.app.list.colAmount)}</th>
            <th><span className="sr-only">{t.app.list.colActions}</span></th>
          </tr>
        </thead>
        <tbody>
          {shown.map((inv) => (
            <tr key={inv.number} className="border-b border-gray-200 dark:border-gray-800">
              <td className="py-1.5"><button className={`${tap} text-blue-700 dark:text-blue-400`} onClick={() => open(inv)}>{inv.number}</button>{badge(inv)}</td>
              <td>{inv.date.split("-").reverse().join(".")}</td>
              <td>{inv.buyer.name} <span className="text-slate-600 dark:text-slate-300">{inv.buyer.code}</span></td>
              <td className="text-right tabular-nums">{amount(inv)}</td>
              <td className="space-x-2 text-right">
                <button className={`${tap} text-xs text-slate-700 dark:text-slate-200`} aria-label={`${t.app.list.copyAsNew}: ${inv.number}`} onClick={() => copy(inv)}>{t.app.list.copyAsNew}</button>
                {isDraft(inv) && <button className={`${tap} text-xs text-red-700 dark:text-red-400`} aria-label={`${t.app.delete}: ${inv.number}`} onClick={() => remove(inv)}>{t.app.delete}</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{t.combobox.empty}</p>}
      {rows.length > limit && (
        <button className={`${btn2} self-center`} onClick={() => setLimit(limit + PAGE)}>
          {fmt(t.app.list.showMore, { n: Math.min(PAGE, rows.length - limit) })}
        </button>
      )}
    </section>
  );
}

/* ---------- saved customers & products ---------- */
