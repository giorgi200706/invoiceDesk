/**
 * Backup and spreadsheet exchange (ADR-25). A JSON backup holds all of `Data` and restores it
 * whole (replace, never merge). CSV: invoice list out; customers and products in and out.
 * Everything read from a file is checked here: a bad file never reaches storage.
 */

import type { Data, Invoice, Party, Product } from "../app/store";
import { priceToTetri, tetriToAmountString } from "./invoice";
import { counterOf, statusOf } from "./invoiceStatus";
import {
  validateCode,
  validateEmail,
  validateIban,
  validateName,
  validatePhone,
  type ValidationError,
} from "./validate";

export const BACKUP_APP = "invoice-desk";
export const BACKUP_VERSION = 1;

export type Backup = { app: typeof BACKUP_APP; version: number; exportedAt: string; data: Data };

export const makeBackup = (data: Data, today: string): Backup => ({
  app: BACKUP_APP,
  version: BACKUP_VERSION,
  exportedAt: today,
  data,
});

export type BackupError = "notJson" | "notBackup" | "newerVersion" | "broken";

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === "string";
const isIso = (x: unknown) => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
const isTetri = (x: unknown) => Number.isSafeInteger(x) && (x as number) >= 0;
/** Required keys are strings; optional ones are strings when present. */
const strings = (o: Obj, req: string[], opt: string[] = []) =>
  req.every((k) => isStr(o[k])) && opt.every((k) => o[k] === undefined || isStr(o[k]));

const partyOk = (p: unknown): p is Party =>
  isObj(p) &&
  (p.kind === "company" || p.kind === "person") &&
  strings(p, ["id", "name", "code", "address", "phone", "email", "iban"], ["createdAt"]);

const productOk = (p: unknown): p is Product => isObj(p) && strings(p, ["id", "name", "unit", "price"], ["createdAt"]);

const invoiceOk = (i: unknown): i is Invoice =>
  isObj(i) &&
  isStr(i.number) && /^\d{8}-\d+$/.test(i.number) &&
  isIso(i.date) &&
  partyOk(i.seller) && partyOk(i.buyer) &&
  Array.isArray(i.lines) && i.lines.every((l) => isObj(l) && strings(l, ["name", "unit", "qty", "price"])) &&
  isTetri(i.totalTetri) &&
  (i.subtotalTetri === undefined || isTetri(i.subtotalTetri)) &&
  (i.discountPct === undefined || (typeof i.discountPct === "number" && i.discountPct >= 0 && i.discountPct <= 100)) &&
  (i.status === undefined || i.status === "draft") &&
  (i.cancelledOn === undefined || isIso(i.cancelledOn)) &&
  (i.paidOn === undefined || isIso(i.paidOn)) &&
  strings(i, [], ["note", "cancelReason", "corrects"]);

/** Reads a backup file. The counter never goes below an existing invoice number (ADR-8). */
export function parseBackup(text: string): { data: Data; exportedAt: string } | { error: BackupError } {
  let b: unknown;
  try {
    b = JSON.parse(text);
  } catch {
    return { error: "notJson" };
  }
  if (!isObj(b) || b.app !== BACKUP_APP || !isObj(b.data)) return { error: "notBackup" };
  if (typeof b.version !== "number" || b.version > BACKUP_VERSION) return { error: "newerVersion" };
  const d = b.data;
  const ok =
    (d.seller === null || partyOk(d.seller)) &&
    Array.isArray(d.customers) && d.customers.every(partyOk) &&
    Array.isArray(d.products) && d.products.every(productOk) &&
    Array.isArray(d.invoices) && d.invoices.every(invoiceOk) &&
    new Set(d.invoices.map((i: Invoice) => i.number)).size === d.invoices.length &&
    Number.isSafeInteger(d.counter) && (d.counter as number) >= 0;
  if (!ok) return { error: "broken" };
  const invoices = d.invoices as Invoice[];
  const data: Data = {
    seller: d.seller as Party | null,
    customers: d.customers as Party[],
    products: d.products as Product[],
    invoices: invoices.map((i) => ({ ...i, note: i.note ?? "" })),
    counter: Math.max(d.counter as number, ...invoices.map((i) => counterOf(i.number))),
  };
  return { data, exportedAt: isIso(b.exportedAt) ? (b.exportedAt as string) : "" };
}

// ---------- CSV ----------

export const INVOICE_COLUMNS = ["number", "date", "status", "buyer", "buyer_code", "subtotal", "discount_pct", "total", "paid_on", "cancelled_on", "note"];
export const CUSTOMER_COLUMNS = ["kind", "name", "code", "address", "phone", "email", "iban"] as const;
export const PRODUCT_COLUMNS = ["name", "unit", "price"] as const;

const money = (t: number | undefined) => (t === undefined ? "" : tetriToAmountString(t));

export const invoicesTable = (invoices: readonly Invoice[]): string[][] => [
  INVOICE_COLUMNS,
  ...invoices.map((i) => [
    i.number, i.date, statusOf(i), i.buyer.name, i.buyer.code, money(i.subtotalTetri ?? i.totalTetri),
    String(i.discountPct ?? 0), money(i.totalTetri), i.paidOn ?? "", i.cancelledOn ?? "", i.note,
  ]),
];

export const customersTable = (c: readonly Party[]): string[][] => [
  [...CUSTOMER_COLUMNS],
  ...c.map((p) => CUSTOMER_COLUMNS.map((k) => p[k])),
];

export const productsTable = (p: readonly Product[]): string[][] => [
  [...PRODUCT_COLUMNS],
  ...p.map((x) => PRODUCT_COLUMNS.map((k) => x[k])),
];

export type ImportError = Exclude<ValidationError, ""> | "priceInvalid";
export type ImportResult = { data: Data; added: number; updated: number; skipped: { row: number; error: ImportError }[] };
/** "noHeader": the first row lacks the required column names. */
export type ImportOutcome = ImportResult | { error: "noHeader" };

/** Header names → column index, case and spaces ignored, so columns may come in any order. */
function columns(header: string[], required: readonly string[]): Map<string, number> | null {
  const m = new Map(header.map((h, i) => [h.trim().toLowerCase(), i]));
  return required.every((k) => m.has(k)) ? m : null;
}

/** Upserts customers by ID code. Kind comes from the "kind" column, else from the code length (11 = person). */
export function importCustomers(d: Data, rows: string[][], newId: () => string): ImportOutcome {
  const col = rows.length ? columns(rows[0], ["name", "code"]) : null;
  if (!col) return { error: "noHeader" };
  const get = (r: string[], k: string) => (col.has(k) ? (r[col.get(k)!] ?? "").trim() : "");
  const list = [...d.customers];
  const res: ImportResult = { data: d, added: 0, updated: 0, skipped: [] };
  rows.slice(1).forEach((r, i) => {
    const code = get(r, "code");
    const k = get(r, "kind").toLowerCase();
    const kind = k === "company" || k === "person" ? k : code.length === 11 ? "person" : "company";
    const p = {
      kind, name: get(r, "name"), code, address: get(r, "address"), phone: get(r, "phone"),
      email: get(r, "email"), iban: get(r, "iban").replace(/\s/g, "").toUpperCase(),
    } as const;
    const error = validateName(p.name) || validateCode(code, kind) || validateEmail(p.email) || validatePhone(p.phone) || validateIban(p.iban);
    if (error) return void res.skipped.push({ row: i + 2, error });
    const at = list.findIndex((c) => c.code === code);
    if (at >= 0) list[at] = { ...list[at], ...p };
    else list.push({ id: newId(), ...p });
    res[at >= 0 ? "updated" : "added"]++;
  });
  res.data = { ...d, customers: list };
  return res;
}

/** Upserts products by name. Unit defaults to "ც" (pieces); price must be above 0. */
export function importProducts(d: Data, rows: string[][], newId: () => string): ImportOutcome {
  const col = rows.length ? columns(rows[0], ["name", "price"]) : null;
  if (!col) return { error: "noHeader" };
  const get = (r: string[], k: string) => (col.has(k) ? (r[col.get(k)!] ?? "").trim() : "");
  const list = [...d.products];
  const res: ImportResult = { data: d, added: 0, updated: 0, skipped: [] };
  rows.slice(1).forEach((r, i) => {
    const p = { name: get(r, "name"), unit: get(r, "unit") || "ც", price: get(r, "price").replace(/\s/g, "") };
    const error: ImportError | "" = validateName(p.name) || (priceToTetri(p.price) === null ? "priceInvalid" : "");
    if (error) return void res.skipped.push({ row: i + 2, error });
    const at = list.findIndex((x) => x.name === p.name);
    if (at >= 0) list[at] = { ...list[at], ...p };
    else list.push({ id: newId(), ...p });
    res[at >= 0 ? "updated" : "added"]++;
  });
  res.data = { ...d, products: list };
  return res;
}

/** Days since the last backup (null = never). Dates are YYYY-MM-DD. */
export function daysSince(last: string | null, today: string): number | null {
  if (!last || !isIso(last)) return null;
  return Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000);
}

/** The reminder shows when there are invoices and no backup in the last `days` days. */
export const BACKUP_REMIND_DAYS = 7;
export const needsBackup = (invoiceCount: number, last: string | null, today: string) => {
  const n = daysSince(last, today);
  return invoiceCount > 0 && (n === null || n >= BACKUP_REMIND_DAYS);
};
