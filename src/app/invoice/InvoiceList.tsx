"use client";

import { useState } from "react";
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
import { input, btn2 } from "./ui";
import { Field } from "./Me";

const PAGE = 50;

export function InvoiceList({ data, open, copy }: { data: Data; open: (i: Invoice) => void; copy: (i: Invoice) => void }) {
  const { t, lang } = useT();
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState<{ by: "date" | "amount"; dir: "asc" | "desc" }>({ by: "date", dir: "desc" });
  const [status, setStatus] = useState<Status | "">("");
  // Render a page at a time: hundreds of rows at once are slow and hard to scan.
  const [limit, setLimit] = useState(PAGE);
  const filtering = !!(q || from || to || min || max || status);
  const clear = () => { setQ(""); setFrom(""); setTo(""); setMin(""); setMax(""); setStatus(""); setLimit(PAGE); };

  const needle = q.trim().toLowerCase();
  const minT = min ? priceToTetri(min) : null;
  const maxT = max ? priceToTetri(max) : null;
  const rows = data.invoices.filter((inv) =>
    (!needle ||
      [inv.number, inv.buyer.name, inv.buyer.code, ...inv.lines.map((l) => l.name)]
        .some((s) => s.toLowerCase().includes(needle))) &&
    (!from || inv.date >= from) &&
    (!to || inv.date <= to) &&
    (minT === null || inv.totalTetri >= minT) &&
    (maxT === null || inv.totalTetri <= maxT) &&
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
      ? <span><span className="mr-1.5 text-xs line-through opacity-50">{formatTetri(inv.totalTetri)}</span>{formatTetri(0)}</span>
      : <span>{formatTetri(inv.totalTetri)}</span>
  );
  // Click a column: newest / biggest first; click again to flip.
  const ariaSort = (by: "date" | "amount") => (sort.by === by ? (sort.dir === "asc" ? "ascending" : "descending") : "none");
  const sortButton = (by: "date" | "amount", label: string) => {
    const on = sort.by === by;
    return (
        <button
          type="button"
          className={`inline-flex items-center gap-1 hover:opacity-100 ${on ? "font-semibold opacity-100" : ""}`}
          title={t.app.list.sortHint}
          onClick={() => setSort({ by, dir: on && sort.dir === "desc" ? "asc" : "desc" })}
        >
          {label}
          <span aria-hidden="true" className={on ? "" : "opacity-40"}>{on && sort.dir === "asc" ? "↑" : "↓"}</span>
        </button>
    );
  };

  const shown = rows.slice(0, limit);
  const remove = (inv: Invoice) => {
    if (confirm(fmt(t.app.list.confirmDelete, { n: inv.number }))) update((d) => deleteDraft(d, inv.number));
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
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
        <span className="opacity-70">{fmt(t.app.list.found, { n: rows.length, sum: formatTetri(sum) })}</span>
        {filtering && <button className="text-blue-600 hover:underline" onClick={clear}>{t.app.list.clearFilters}</button>}
        {rows.length > 0 && <button className="text-blue-600 hover:underline" onClick={() => downloadCsv(`invoices-${todayIso()}.csv`, invoicesTable(rows))}>{t.app.list.exportCsv}</button>}
      </div>
      {/* Phones: one card per invoice and sort buttons; the table needs more width than a phone has. */}
      <div className="flex items-center gap-3 text-sm sm:hidden">
        <span className="opacity-70">{t.app.list.sortBy}</span>
        {sortButton("date", t.app.list.colDate)}
        {sortButton("amount", t.app.list.colAmount)}
      </div>
      <ul className="divide-y divide-gray-200 text-sm sm:hidden dark:divide-gray-800">
        {shown.map((inv) => (
          <li key={inv.number} className="flex flex-col gap-1 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span><button className="font-medium text-blue-600 hover:underline" onClick={() => open(inv)}>{inv.number}</button>{badge(inv)}</span>
              <span className="font-semibold tabular-nums">{amount(inv)} ₾</span>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-slate-600 dark:text-slate-300">
              <span className="min-w-0 truncate">{inv.buyer.name}</span>
              <span className="shrink-0 text-xs tabular-nums">{inv.date.split("-").reverse().join(".")}</span>
            </div>
            <div className="flex justify-end gap-4 pt-1">
              <button className="text-xs opacity-70 hover:opacity-100" onClick={() => copy(inv)}>{t.app.list.copyAsNew}</button>
              {isDraft(inv) && <button className="text-xs text-red-600 opacity-70 hover:opacity-100" onClick={() => remove(inv)}>{t.app.delete}</button>}
            </div>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-sm sm:table">
        <thead>
          <tr className="border-b text-left opacity-70">
            <th className="py-1">{t.app.list.colNumber}</th>
            <th aria-sort={ariaSort("date")}>{sortButton("date", t.app.list.colDate)}</th>
            <th>{t.app.list.colBuyer}</th>
            <th className="text-right" aria-sort={ariaSort("amount")}>{sortButton("amount", t.app.list.colAmount)}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {shown.map((inv) => (
            <tr key={inv.number} className="border-b border-gray-200 dark:border-gray-800">
              <td className="py-1.5"><button className="text-blue-600 hover:underline" onClick={() => open(inv)}>{inv.number}</button>{badge(inv)}</td>
              <td>{inv.date.split("-").reverse().join(".")}</td>
              <td>{inv.buyer.name} <span className="opacity-50">{inv.buyer.code}</span></td>
              <td className="text-right tabular-nums">{amount(inv)}</td>
              <td className="space-x-2 text-right">
                <button className="text-xs opacity-60 hover:opacity-100" onClick={() => copy(inv)}>{t.app.list.copyAsNew}</button>
                {isDraft(inv) && <button className="text-xs text-red-600 opacity-60 hover:opacity-100" onClick={() => remove(inv)}>{t.app.delete}</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > limit && (
        <button className={`${btn2} self-center`} onClick={() => setLimit(limit + PAGE)}>
          {fmt(t.app.list.showMore, { n: Math.min(PAGE, rows.length - limit) })}
        </button>
      )}
      {data.invoices.length === 0 && <p className="text-sm opacity-60">{t.app.list.empty}</p>}
    </section>
  );
}

/* ---------- saved customers & products ---------- */
