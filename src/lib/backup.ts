/**
 * Backup (ADR-25, ADR-26). The backup is an Excel workbook (toWorkbook / fromWorkbook); older JSON
 * backups still restore (parseBackup). Restore replaces everything, never merges. CSV: invoice list out.
 * Everything read from a file is checked here: a bad file never reaches storage.
 */

import type { Data, Invoice, Party, Product } from "../app/store";
import { lineTotalTetri, parseQuantity, priceToTetri, tetriToAmountString } from "./invoice";
import { uniqueIds } from "./customers";
import { isLogoDataUrl } from "./logo";
import type { Cell, Sheet } from "./xlsx";
import { xmlText } from "./xmlText";
import { counterOf, isSale, statusOf } from "./invoiceStatus";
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
  strings(p, ["id", "name", "code", "address", "phone", "email", "iban"], ["createdAt"]) &&
  (p.vatPayer === undefined || typeof p.vatPayer === "boolean") &&
  (p.logo === undefined || isLogoDataUrl(p.logo));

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
  (i.vatTetri === undefined || isTetri(i.vatTetri)) &&
  (i.vatIncluded === undefined || typeof i.vatIncluded === "boolean") &&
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
    customers: uniqueIds(d.customers as Party[]),
    products: d.products as Product[],
    invoices: invoices.map((i) => ({ ...i, note: i.note ?? "" })),
    counter: Math.max(d.counter as number, ...invoices.map((i) => counterOf(i.number))),
  };
  return { data, exportedAt: isIso(b.exportedAt) ? (b.exportedAt as string) : "" };
}

// ---------- CSV ----------

export const INVOICE_COLUMNS = ["number", "date", "status", "buyer", "buyer_code", "subtotal", "discount_pct", "total", "vat", "paid_on", "cancelled_on", "cancel_reason", "note"];
export const CUSTOMER_COLUMNS = ["kind", "name", "code", "address", "phone", "email", "iban"] as const;
export const PRODUCT_COLUMNS = ["name", "unit", "price"] as const;

const money = (t: number | undefined) => (t === undefined ? "" : tetriToAmountString(t));

/** Invoice list as text cells: the base of the Excel "Invoices" sheet (its columns must not change: old files must still open). */
const invoiceRows = (invoices: readonly Invoice[]): string[][] => [
  INVOICE_COLUMNS,
  ...invoices.map((i) => [
    i.number, i.date, statusOf(i), i.buyer.name, i.buyer.code, money(i.subtotalTetri ?? i.totalTetri),
    String(i.discountPct ?? 0), money(i.totalTetri), money(i.vatTetri), i.paidOn ?? "", i.cancelledOn ?? "", i.cancelReason ?? "", i.note,
  ]),
];

/** Invoice list for the CSV export: the sheet's columns plus "counted_total", what the app counts (0 for drafts and cancelled), so a column sum matches the app. */
export const invoicesTable = (invoices: readonly Invoice[]): string[][] =>
  invoiceRows(invoices).map((r, n) => [...r, n === 0 ? "counted_total" : money(isSale(invoices[n - 1]) ? invoices[n - 1].totalTetri : 0)]);

// ---------- Excel workbook (ADR-26) ----------

/** The Excel file has no logo (a cell holds 32 767 characters, a logo ~80 000). Opening it keeps the logo already in the app. */
export const keepLogo = (opened: Data, current: Data): Data =>
  opened.seller && !opened.seller.logo && current.seller?.logo ? { ...opened, seller: { ...opened.seller, logo: current.seller.logo } } : opened;

export const SHEET = { invoices: "Invoices", lines: "Lines", customers: "Customers", products: "Products", me: "My details", data: "_data" } as const;
const MONEY_COLS = new Set([5, 6, 7, 8]); // subtotal, discount %, total, VAT: real numbers so Excel can sum them
const CHUNK = 30_000; // Excel cells hold at most 32 767 characters

/** Cuts text into pieces of at most CHUNK characters, never between the halves of an emoji (a lone half can't be saved in XML). */
function chunks(s: string): string[] {
  const out: string[] = [];
  for (let at = 0; at < s.length; ) {
    let end = Math.min(at + CHUNK, s.length);
    if (end < s.length && /[\ud800-\udbff]/.test(s[end - 1])) end--;
    out.push(s.slice(at, end));
    at = end;
  }
  return out;
}

/** Invoices + Lines sheets, read-only views of the invoices. Import rebuilds them to detect edits. */
function invoiceSheets(invoices: readonly Invoice[]): { inv: Cell[][]; lines: Cell[][] } {
  const [head, ...rows] = invoiceRows(invoices);
  return {
    inv: [head, ...rows.map((r) => r.map((v, c): Cell => (MONEY_COLS.has(c) ? Number(v) : v)))],
    lines: [
      ["invoice", "line", "name", "unit", "qty", "price", "total"],
      ...invoices.flatMap((i) =>
        i.lines.map((l, n): Cell[] => [
          i.number, n + 1, l.name, l.unit, (parseQuantity(l.qty) ?? 0) / 1000,
          (priceToTetri(l.price) ?? 0) / 100, (lineTotalTetri(l.qty, l.price) ?? 0) / 100,
        ]),
      ),
    ],
  };
}

/** The whole business as sheets. Invoices + counter also go, exact, into the hidden "_data" sheet. */
export function toWorkbook(d: Data, today: string): Sheet[] {
  const { inv, lines } = invoiceSheets(d.invoices);
  // U+FFFE / U+FFFF can't be saved in XML as they are: write them as \u escapes (JSON.stringify already does so for control characters and lone surrogates).
  const json = JSON.stringify({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: today, sellerId: d.seller?.id, invoices: d.invoices, counter: d.counter }).replace(/[\ufffe\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16));
  return [
    { name: SHEET.invoices, rows: inv, textCols: [4] },
    { name: SHEET.lines, rows: lines },
    {
      name: SHEET.customers,
      rows: [[...CUSTOMER_COLUMNS, "added"], ...d.customers.map((c) => [...CUSTOMER_COLUMNS.map((k) => c[k]), c.createdAt ?? ""])],
      textCols: [0, 1, 2, 3, 4, 5, 6, 7],
    },
    {
      name: SHEET.products,
      rows: [[...PRODUCT_COLUMNS, "added"], ...d.products.map((p) => [p.name, p.unit, (priceToTetri(p.price) ?? 0) / 100, p.createdAt ?? ""])],
      textCols: [0, 1, 3],
    },
    { name: SHEET.me, rows: [["field", "value"], ...CUSTOMER_COLUMNS.map((k) => [k, d.seller?.[k] ?? ""]), ["vat_payer", d.seller?.vatPayer ? "yes" : "no"]], textCols: [1] },
    { name: SHEET.data, rows: [["json"], ...chunks(json).map((c) => [c])], hidden: true },
  ];
}

export type ImportError = Exclude<ValidationError, ""> | "priceInvalid" | "duplicate";
export type Skipped = { sheet: "customers" | "products"; row: number; error: ImportError };
export type WorkbookError = BackupError | "invoicesEdited" | "sellerInvalid";

/** Header names → column index, case and spaces ignored, so columns may come in any order. */
function columns(header: string[] | undefined, required: readonly string[]): Map<string, number> | null {
  const m = new Map((header ?? []).map((h, i) => [h.trim().toLowerCase(), i]));
  return required.every((k) => m.has(k)) ? m : null;
}

/** A customer / seller from named cells, checked like the forms. Kind from "kind", else from the code length (11 = person). */
function partyFrom(get: (k: string) => string): { p: Omit<Party, "id">; error: ImportError | "" } {
  const code = get("code");
  const k = get("kind").toLowerCase();
  const kind = k === "company" || k === "person" ? k : code.length === 11 ? "person" : "company";
  const p = {
    kind, name: get("name"), code, address: get("address"), phone: get("phone"),
    email: get("email"), iban: get("iban").replace(/\s/g, "").toUpperCase(),
  } as const;
  return { p, error: validateName(p.name) || validateCode(code, kind) || validateEmail(p.email) || validatePhone(p.phone) || validateIban(p.iban) };
}

/** Excel saves 2.2 as "2.2000000000000002": 15 significant digits (Excel's own precision) drop that float noise. */
const excelNumber = (s: string) => (/^\d+(\.\d+)?(e[+-]?\d+)?$/i.test(s) ? String(Number(Number(s).toPrecision(15))) : s);

/** Cells match when equal; number cells (amounts, qty) match as values, so 3 = "3.00". */
const sameCell = (x: string | undefined, y: Cell) =>
  typeof y === "number" ? (x ?? "").trim() !== "" && Math.round(Number(x) * 1000) === Math.round(y * 1000) : (x ?? "") === xmlText(y); // the file holds only what XML can hold
const trimRows = <T>(rows: T[][], empty: (v: T) => boolean) => {
  const out = rows.map((r) => {
    const x = [...r];
    while (x.length && empty(x[x.length - 1])) x.pop();
    return x;
  });
  while (out.length && !out[out.length - 1].length) out.pop();
  return out;
};
function sameSheet(got: string[][] | undefined, want: Cell[][]): boolean {
  const a = trimRows(got ?? [], (v) => v === "");
  const b = trimRows(want, (v) => v === "");
  return a.length === b.length && b.every((row, r) => a[r].length === row.length && row.every((v, c) => sameCell(a[r][c], v)));
}

/**
 * Reads a workbook made by toWorkbook (sheet name → rows, from readXlsx). Replaces everything (ADR-26):
 * invoices and counter from the hidden "_data" sheet, refused if the visible invoice rows were edited;
 * customers, products and my details from their sheets, checked like the forms (bad customer/product rows
 * are skipped and reported, bad seller details refuse the file).
 */
export function fromWorkbook(
  sheets: Map<string, string[][]>,
  newId: () => string,
): { data: Data; exportedAt: string; skipped: Skipped[] } | { error: WorkbookError } {
  const raw = sheets.get(SHEET.data);
  if (!raw) return { error: "notBackup" };
  let obj: unknown;
  try {
    obj = JSON.parse(raw.slice(1).map((r) => r[0] ?? "").join(""));
  } catch {
    return { error: "notBackup" };
  }
  if (!isObj(obj) || obj.app !== BACKUP_APP) return { error: "notBackup" };
  // Same checks as a JSON backup, on the invoices and counter only.
  const inner = parseBackup(JSON.stringify({ ...obj, data: { seller: null, customers: [], products: [], invoices: obj.invoices, counter: obj.counter } }));
  if ("error" in inner) return inner;
  const { invoices, counter } = inner.data;

  const { inv, lines } = invoiceSheets(invoices);
  // Files saved before VAT (ADR-27) have no "vat" column, and their invoices no VAT.
  const gotInv = sheets.get(SHEET.invoices);
  const vatCol = INVOICE_COLUMNS.indexOf("vat");
  const wantInv = gotInv?.[0]?.includes("vat") ? inv : inv.map((r) => r.filter((_, c) => c !== vatCol));
  if (!sameSheet(gotInv, wantInv) || !sameSheet(sheets.get(SHEET.lines), lines)) return { error: "invoicesEdited" };

  const skipped: Skipped[] = [];
  const read = (sheet: "customers" | "products", required: readonly string[], make: (get: (k: string) => string) => { key: string; item: unknown; error: ImportError | "" }) => {
    const rows = sheets.get(SHEET[sheet]);
    const col = columns(rows?.[0], required);
    if (!rows || !col) return null;
    const seen = new Set<string>();
    const items: unknown[] = [];
    rows.slice(1).forEach((r, i) => {
      if (!r.some((v) => v.trim())) return; // blank row
      const get = (k: string) => (col.has(k) ? (r[col.get(k)!] ?? "").trim() : "");
      const { key, item, error } = make(get);
      const err: ImportError | "" = error || (seen.has(key) ? "duplicate" : "");
      if (err) return void skipped.push({ sheet, row: i + 2, error: err });
      seen.add(key);
      items.push(item);
    });
    return items;
  };
  const added = (get: (k: string) => string) => (isIso(get("added")) ? { createdAt: get("added") } : {});
  const customers = read("customers", ["name", "code"], (get) => {
    const { p, error } = partyFrom(get);
    return { key: p.code, item: { id: newId(), ...p, ...added(get) }, error };
  }) as Party[] | null;
  const products = read("products", ["name", "price"], (get) => {
    const p = { name: get("name"), unit: get("unit") || "ც", price: excelNumber(get("price").replace(/\s/g, "")) };
    const error: ImportError | "" = validateName(p.name) || (priceToTetri(p.price) === null ? "priceInvalid" : "");
    return { key: p.name, item: { id: newId(), ...p, ...added(get) }, error };
  }) as Product[] | null;
  if (!customers || !products) return { error: "broken" };

  const me = new Map((sheets.get(SHEET.me) ?? []).slice(1).map((r) => [(r[0] ?? "").trim().toLowerCase(), (r[1] ?? "").trim()]));
  let seller: Party | null = null;
  if (me.get("name") || me.get("code")) {
    const { p, error } = partyFrom((k) => me.get(k) ?? "");
    if (error) return { error: "sellerInvalid" };
    seller = { id: isStr(obj.sellerId) ? obj.sellerId : newId(), ...p, ...(/^(yes|true|1)$/i.test(me.get("vat_payer") ?? "") ? { vatPayer: true } : {}) };
  }
  return { data: { seller, customers, products, invoices, counter }, exportedAt: inner.exportedAt, skipped };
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
