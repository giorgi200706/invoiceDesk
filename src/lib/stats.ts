/**
 * Business statistics for the dashboard. Pure functions: "today" is always passed in.
 * Money is integer tetri. Dates are ISO "YYYY-MM-DD". Invoices with an invalid date are ignored.
 *
 * Rules:
 * - Weeks are ISO weeks (Monday start). Week-year can differ from the calendar year
 *   (2026-12-28..2027-01-03 is ISO week 53 of 2026).
 * - Everything goes by the invoice's own date. In revenueTree a week that straddles two months is
 *   split: each month shows only its own days of it, so tree months equal monthlySeries and the KPIs,
 *   every invoice is counted once and parent totals equal the sum of children.
 * - Customers are matched to invoices by buyer.code, products by (trimmed) line name.
 */

import type { Data, Invoice } from "../app/store";
import { addDays, parseIso, toIso } from "./calendar";
import { lineTotalTetri } from "./invoice";
import { isSale } from "./invoiceStatus";

const dayNumber = (iso: string): number => {
  const p = parseIso(iso)!;
  return Math.floor(Date.UTC(p.year, p.month0, p.day) / 86400000);
};

/** 0 = Monday ... 6 = Sunday. */
const weekdayIndex = (iso: string): number => (((dayNumber(iso) + 3) % 7) + 7) % 7; // 1970-01-01 was a Thursday

export function mondayOf(iso: string): string {
  return addDays(iso, -weekdayIndex(iso));
}

export type IsoWeek = { year: number; week: number; start: string; end: string };

/** ISO 8601 week of a date: the week-year is the year of that week's Thursday. */
export function isoWeek(iso: string): IsoWeek {
  const start = mondayOf(iso);
  const thursday = parseIso(addDays(start, 3))!;
  const jan1 = dayNumber(toIso(thursday.year, 0, 1));
  const week = Math.floor((dayNumber(addDays(start, 3)) - jan1) / 7) + 1;
  return { year: thursday.year, week, start, end: addDays(start, 6) };
}

/** 1..4 */
export function quarterOf(month0: number): number {
  return Math.floor(month0 / 3) + 1;
}

const validInvoices = (invoices: readonly Invoice[]) => invoices.filter((i) => parseIso(i.date));

/* ------------------------------ revenue tree ------------------------------ */

export type TreeLevel = "year" | "quarter" | "month" | "week";

export type TreeNode = {
  level: TreeLevel;
  key: string; // unique within the whole tree
  year: number; // calendar year
  quarter?: number;
  month0?: number;
  isoYear?: number; // week only
  isoWeek?: number; // week only
  start?: string; // week only: Monday, or the 1st of the month if later
  end?: string; // week only: Sunday, or the last of the month if earlier
  totalTetri: number;
  count: number;
  children: TreeNode[]; // newest first
};

export function revenueTree(invoices: readonly Invoice[]): TreeNode[] {
  const years = new Map<number, TreeNode>();
  const idx = new Map<string, TreeNode>();

  const get = (key: string, make: () => TreeNode, parent: TreeNode[] | null, roots: Map<number, TreeNode>): TreeNode => {
    let n = idx.get(key);
    if (!n) {
      n = make();
      idx.set(key, n);
      if (parent) parent.push(n);
      else roots.set(n.year, n);
    }
    return n;
  };

  for (const inv of validInvoices(invoices)) {
    const mp = parseIso(inv.date)!;
    const q = quarterOf(mp.month0);
    const w = isoWeek(inv.date);
    const month = monthPeriod(monthIndex(mp.year, mp.month0));
    const start = w.start > month.start ? w.start : month.start;
    const end = w.end < month.end ? w.end : month.end;
    const y = get(`${mp.year}`, () => ({ level: "year", key: `${mp.year}`, year: mp.year, totalTetri: 0, count: 0, children: [] }), null, years);
    const qn = get(`${mp.year}-Q${q}`, () => ({ level: "quarter", key: `${mp.year}-Q${q}`, year: mp.year, quarter: q, totalTetri: 0, count: 0, children: [] }), y.children, years);
    const mn = get(`${mp.year}-M${mp.month0}`, () => ({ level: "month", key: `${mp.year}-M${mp.month0}`, year: mp.year, quarter: q, month0: mp.month0, totalTetri: 0, count: 0, children: [] }), qn.children, years);
    const wn = get(`W${start}`, () => ({ level: "week", key: `W${start}`, year: mp.year, quarter: q, month0: mp.month0, isoYear: w.year, isoWeek: w.week, start, end, totalTetri: 0, count: 0, children: [] }), mn.children, years);
    for (const n of [y, qn, mn, wn]) {
      n.totalTetri += inv.totalTetri;
      n.count += 1;
    }
  }

  const sortDesc = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => b.key.localeCompare(a.key, "en", { numeric: true }));
    nodes.forEach((n) => sortDesc(n.children));
  };
  const roots = [...years.values()];
  // Numeric-aware key compare is wrong for "W2026-.." vs month keys, but siblings always share a level:
  // years "2026", quarters "2026-Q1", months "2026-M10" (numeric), weeks "W2026-12-28" (ISO strings sort right).
  sortDesc(roots);
  return roots;
}

/** Index of the child with the highest / lowest total (first on ties), or -1 if fewer than 2 children. */
export function bestWorstChild(children: readonly TreeNode[]): { best: number; worst: number } {
  if (children.length < 2) return { best: -1, worst: -1 };
  let best = 0;
  let worst = 0;
  children.forEach((c, i) => {
    if (c.totalTetri > children[best].totalTetri) best = i;
    if (c.totalTetri < children[worst].totalTetri) worst = i;
  });
  return best === worst ? { best: -1, worst: -1 } : { best, worst };
}

/* --------------------------------- series --------------------------------- */

export type Period = { start: string; end: string; totalTetri: number; count: number };
export type WeekPeriod = Period & { isoYear: number; isoWeek: number };
export type MonthPeriod = Period & { year: number; month0: number };

/** The last `weeks` ISO weeks ending with the week of `today`, oldest first, zero weeks included. */
export function weeklySeries(invoices: readonly Invoice[], today: string, weeks: number): WeekPeriod[] {
  const lastMonday = mondayOf(today);
  const firstMonday = addDays(lastMonday, -7 * (weeks - 1));
  const out: WeekPeriod[] = [];
  for (let i = 0; i < weeks; i++) {
    const start = addDays(firstMonday, 7 * i);
    const w = isoWeek(start);
    out.push({ start, end: w.end, isoYear: w.year, isoWeek: w.week, totalTetri: 0, count: 0 });
  }
  for (const inv of validInvoices(invoices)) {
    const i = Math.floor((dayNumber(mondayOf(inv.date)) - dayNumber(firstMonday)) / 7);
    if (i >= 0 && i < weeks) {
      out[i].totalTetri += inv.totalTetri;
      out[i].count += 1;
    }
  }
  return out;
}

const monthIndex = (year: number, month0: number) => year * 12 + month0;

function monthWindow(today: string, months: number) {
  const t = parseIso(today)!;
  const last = monthIndex(t.year, t.month0);
  return { first: last - (months - 1), months };
}

function monthPeriod(mi: number): MonthPeriod {
  const year = Math.floor(mi / 12);
  const month0 = mi % 12;
  const next = mi + 1;
  const start = toIso(year, month0, 1);
  const end = addDays(toIso(Math.floor(next / 12), next % 12, 1), -1);
  return { year, month0, start, end, totalTetri: 0, count: 0 };
}

/** The last `months` calendar months ending with the month of `today`, oldest first, zero months included. */
export function monthlySeries(invoices: readonly Invoice[], today: string, months: number): MonthPeriod[] {
  const { first } = monthWindow(today, months);
  const out = Array.from({ length: months }, (_, i) => monthPeriod(first + i));
  for (const inv of validInvoices(invoices)) {
    const p = parseIso(inv.date)!;
    const i = monthIndex(p.year, p.month0) - first;
    if (i >= 0 && i < months) {
      out[i].totalTetri += inv.totalTetri;
      out[i].count += 1;
    }
  }
  return out;
}

/** Date of the earliest valid invoice, or null. */
export function firstInvoiceDate(invoices: readonly Invoice[]): string | null {
  let min: string | null = null;
  for (const i of validInvoices(invoices)) if (min === null || i.date < min) min = i.date;
  return min;
}

/**
 * Highest and lowest period. Periods that end before the business started are ignored:
 * `firstDate` is the first invoice date; without it the first period with an invoice is used.
 * With `today`, a period that hasn't ended yet can still be the highest but never the lowest (a half-finished
 * week isn't a "weak" week). Ties pick the earliest period. `lowest` is null when no period is below the highest
 * (e.g. the first month in business); the result is null if there is no activity.
 */
export function extremes<T extends Period>(
  series: readonly T[],
  firstDate?: string | null,
  today?: string,
): { highest: T; lowest: T | null } | null {
  const firstActive = series.findIndex((p) => p.count > 0);
  if (firstActive === -1) return null;
  const active = firstDate ? series.filter((p) => p.end >= firstDate) : series.slice(firstActive);
  if (active.length === 0) return null;
  let highest = active[0];
  for (const p of active) if (p.totalTetri > highest.totalTetri) highest = p;
  const finished = today ? active.filter((p) => p.end < today) : active;
  const pool = finished.length > 0 ? finished : active;
  let lowest = pool[0];
  for (const p of pool) if (p.totalTetri < lowest.totalTetri) lowest = p;
  return { highest, lowest: lowest.totalTetri < highest.totalTetri ? lowest : null };
}

/* ----------------------- new customers / products ------------------------- */

function firstDates(invoices: readonly Invoice[], keysOf: (i: Invoice) => string[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const inv of validInvoices(invoices)) {
    for (const k of keysOf(inv)) {
      const cur = m.get(k);
      if (cur === undefined || inv.date < cur) m.set(k, inv.date);
    }
  }
  return m;
}

const productKey = (name: string) => name.trim();

/** createdAt, else the date of the first invoice to that buyer code, else null (unknown). */
export function customerDates(data: Pick<Data, "customers" | "invoices">): { id: string; name: string; date: string | null }[] {
  const first = firstDates(data.invoices, (i) => [i.buyer.code]);
  return data.customers.map((c) => ({ id: c.id, name: c.name, date: (c.createdAt && parseIso(c.createdAt) ? c.createdAt : first.get(c.code)) ?? null }));
}

/** createdAt, else the date of the first invoice with a line of that name, else null (unknown). */
export function productDates(data: Pick<Data, "products" | "invoices">): { id: string; name: string; date: string | null }[] {
  const first = firstDates(data.invoices, (i) => i.lines.map((l) => productKey(l.name)));
  return data.products.map((p) => ({ id: p.id, name: p.name, date: (p.createdAt && parseIso(p.createdAt) ? p.createdAt : first.get(productKey(p.name))) ?? null }));
}

export type MonthCount = { year: number; month0: number; count: number };

function countByMonth(dates: readonly (string | null)[], today: string, months: number): MonthCount[] {
  const { first } = monthWindow(today, months);
  const out: MonthCount[] = Array.from({ length: months }, (_, i) => ({ year: Math.floor((first + i) / 12), month0: (first + i) % 12, count: 0 }));
  for (const d of dates) {
    const p = d ? parseIso(d) : null;
    if (!p) continue;
    const i = monthIndex(p.year, p.month0) - first;
    if (i >= 0 && i < months) out[i].count += 1;
  }
  return out;
}

export function newCustomersByMonth(data: Pick<Data, "customers" | "invoices">, today: string, months: number): MonthCount[] {
  return countByMonth(customerDates(data).map((c) => c.date), today, months);
}

export function newProductsByMonth(data: Pick<Data, "products" | "invoices">, today: string, months: number): MonthCount[] {
  return countByMonth(productDates(data).map((p) => p.date), today, months);
}

/* ---------------------------------- KPIs ---------------------------------- */

export type Kpis = {
  totalTetri: number;
  thisMonthTetri: number;
  lastMonthTetri: number;
  /** Percent vs last month, 1 decimal; null when last month had no revenue. */
  changePct: number | null;
  thisYearTetri: number;
  invoiceCount: number;
  averageTetri: number;
  customerCount: number;
  productCount: number;
  newCustomersThisMonth: number;
};

export function kpis(data: Pick<Data, "customers" | "products" | "invoices">, today: string): Kpis {
  const t = parseIso(today)!;
  const cur = monthIndex(t.year, t.month0);
  let total = 0, thisMonth = 0, lastMonth = 0, thisYear = 0, count = 0;
  for (const inv of validInvoices(data.invoices)) {
    const p = parseIso(inv.date)!;
    total += inv.totalTetri;
    count += 1;
    if (p.year === t.year) thisYear += inv.totalTetri;
    const mi = monthIndex(p.year, p.month0);
    if (mi === cur) thisMonth += inv.totalTetri;
    else if (mi === cur - 1) lastMonth += inv.totalTetri;
  }
  const newCustomersThisMonth = countByMonth(customerDates(data).map((c) => c.date), today, 1)[0].count;
  return {
    totalTetri: total,
    thisMonthTetri: thisMonth,
    lastMonthTetri: lastMonth,
    changePct: lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 1000) / 10 : null,
    thisYearTetri: thisYear,
    invoiceCount: count,
    averageTetri: count > 0 ? Math.round(total / count) : 0,
    customerCount: data.customers.length,
    productCount: data.products.length,
    newCustomersThisMonth,
  };
}

/* -------------------------------- top lists ------------------------------- */

export type TopItem = { name: string; totalTetri: number; count: number; share: number };

function top(rows: { key: string; name: string; tetri: number }[], n: number): TopItem[] {
  const m = new Map<string, TopItem>();
  let sum = 0;
  for (const r of rows) {
    sum += r.tetri;
    const e = m.get(r.key);
    if (e) {
      e.totalTetri += r.tetri;
      e.count += 1;
    } else m.set(r.key, { name: r.name, totalTetri: r.tetri, count: 1, share: 0 });
  }
  const list = [...m.values()].sort((a, b) => b.totalTetri - a.totalTetri || a.name.localeCompare(b.name));
  list.forEach((x) => (x.share = sum > 0 ? x.totalTetri / sum : 0));
  return list.slice(0, Math.max(0, n));
}

/** By revenue; count = invoices. Share is of all invoice revenue. Buyers are grouped by ID code (name if no code). */
export function topCustomers(invoices: readonly Invoice[], n: number): TopItem[] {
  return top(validInvoices(invoices).map((i) => ({ key: i.buyer.code.trim() || `n:${i.buyer.name.trim()}`, name: i.buyer.name, tetri: i.totalTetri })), n);
}

/**
 * Splits `total` over `weights` in integer tetri, proportionally; the leftover tetri go to the largest
 * remainders (ties: earlier line first), so the parts always add up to `total`.
 */
export function allocateTetri(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const T = BigInt(total), S = BigInt(sum);
  const parts = weights.map((w) => Number((T * BigInt(w)) / S));
  const rems = weights.map((w, i) => ({ i, r: (T * BigInt(w)) % S }));
  rems.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  let left = total - parts.reduce((a, b) => a + b, 0);
  for (const { i } of rems) {
    if (left <= 0) break;
    parts[i] += 1;
    left -= 1;
  }
  return parts;
}

/**
 * By revenue; count = lines. Each invoice's total (after discount, VAT as in the customer revenue) is
 * split over its lines in proportion to qty × price, so product revenue adds up to customer revenue.
 * Drafts and cancelled invoices are not counted. Share is of all product revenue.
 */
export function topProducts(invoices: readonly Invoice[], n: number): TopItem[] {
  const rows: { key: string; name: string; tetri: number }[] = [];
  for (const inv of validInvoices(invoices).filter(isSale)) {
    const lines = inv.lines
      .map((l) => ({ name: productKey(l.name), t: lineTotalTetri(l.qty, l.price) }))
      .filter((l): l is { name: string; t: number } => l.t !== null && l.name !== "");
    const parts = allocateTetri(inv.totalTetri, lines.map((l) => l.t));
    lines.forEach((l, i) => rows.push({ key: l.name, name: l.name, tetri: parts[i] }));
  }
  return top(rows, n);
}

/* -------------------------------- activity -------------------------------- */

export type ActivityEvent =
  | { type: "invoice"; date: string; number: string; buyer: string; totalTetri: number }
  | { type: "customer"; date: string; name: string }
  | { type: "product"; date: string; name: string };

/** Newest first; same-day events keep "later saved first" order (invoices, then products, then customers). */
export function activity(data: Pick<Data, "customers" | "products" | "invoices">, limit: number): ActivityEvent[] {
  const all: ActivityEvent[] = [];
  for (const c of customerDates(data)) if (c.date) all.push({ type: "customer", date: c.date, name: c.name });
  for (const p of productDates(data)) if (p.date) all.push({ type: "product", date: p.date, name: p.name });
  for (const i of validInvoices(data.invoices)) all.push({ type: "invoice", date: i.date, number: i.number, buyer: i.buyer.name, totalTetri: i.totalTetri });
  return all
    .map((e, idx) => ({ e, idx }))
    .sort((a, b) => (a.e.date < b.e.date ? 1 : a.e.date > b.e.date ? -1 : b.idx - a.idx))
    .slice(0, Math.max(0, limit))
    .map((x) => x.e);
}
