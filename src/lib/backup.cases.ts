/**
 * Checks for backup: JSON, Excel workbook mapping, CSV (Vitest + /tests). Each check returns a short string, compared with the expected value.
 */
import type { Data } from "../app/store";
import { fromWorkbook, INVOICE_COLUMNS, invoicesTable, keepLogo, makeBackup, needsBackup, parseBackup, SHEET, toWorkbook } from "./backup";
import { parseCsv, toCsv } from "./csv";
import { generateDemoData } from "./demoData";
import { priceToTetri } from "./invoice";
import { isSale } from "./invoiceStatus";

const D: Data = generateDemoData("2026-12-11");
/** A VAT payer (ADR-27): one invoice with VAT on top, one with VAT included. */
const DV: Data = {
  ...D,
  seller: { ...D.seller!, vatPayer: true },
  invoices: D.invoices.map((i, n) =>
    n === 0 ? { ...i, vatTetri: 1800, vatIncluded: false, totalTetri: i.totalTetri + 1800 } : n === 1 ? { ...i, vatTetri: 1525, vatIncluded: true } : i,
  ),
};
const LOGO = "data:image/png;base64,iVBORw0KGgo=";
const DL: Data = { ...D, seller: { ...D.seller!, logo: LOGO } };
const json = (x: unknown) => JSON.stringify(x);
let n = 0;
const id = () => `id-${++n}`;
const err = (text: string) => {
  const r = parseBackup(text);
  return "error" in r ? r.error : "ok";
};
const broken = (fn: (d: Record<string, unknown>) => void) => {
  const b = JSON.parse(json(makeBackup(D, "2026-12-11")));
  fn(b.data);
  return err(json(b));
};

/** The workbook as readXlsx returns it: sheet name → text cells (numbers as Excel writes them). */
export const asRead = (d: Data) => new Map(toWorkbook(d, "2026-12-11").map((s) => [s.name, s.rows.map((r) => r.map(String))]));
/** Same business, ignoring what a restore may change: new ids, price written as 1.5 instead of "1,50". */
export const sameBusiness = (a: Data, b: Data) => {
  const people = (d: Data) => json(d.customers.map((c) => ({ ...c, id: "" })));
  const goods = (d: Data) => json(d.products.map((p) => [p.name, p.unit, priceToTetri(p.price), p.createdAt]));
  return json(a.invoices) === json(b.invoices) && a.counter === b.counter && json(a.seller) === json(b.seller) && people(a) === people(b) && goods(a) === goods(b);
};
const fromWb = (m: Map<string, string[][]>) => {
  const r = fromWorkbook(m, id);
  return "error" in r ? r.error : `ok skip ${r.skipped.map((s) => `${s.sheet}:${s.error}`).join(",") || "-"}`;
};
const edited = (sheet: string, fn: (rows: string[][]) => void) => {
  const m = asRead(D);
  fn(m.get(sheet)!);
  return fromWb(m);
};

/** [input as JSON, expected parse as JSON]. */
export const CSV_PARSE_CASES: ReadonlyArray<readonly [string, string]> = [
  ["a,b\n1,2", json([["a", "b"], ["1", "2"]])],
  ["﻿name;price\r\nპური;1,50\r\n", json([["name", "price"], ["პური", "1,50"]])],
  ['"a, b","say ""hi""","two\nlines"', json([["a, b", 'say "hi"', "two\nlines"]])],
  ["a,b\n\n,\n1,2", json([["a", "b"], ["1", "2"]])],
  ["'=1+1,'+995,+995", json([["=1+1", "'+995", "+995"]])],
  ["'+1+HYPERLINK(1),'-2+3+cmd,-5", json([["+1+HYPERLINK(1)", "-2+3+cmd", "-5"]])],
];

export const BACKUP_CHECKS: Record<string, () => string> = {
  "CSV round trip (Georgian, quotes, ; and formulas)": () => {
    const rows = [["ა,ბ", 'x"y', "a;b", "=SUM(A1)", "-x", "-5", "+995 555", " pad "]];
    return String(json(parseCsv(toCsv(rows))) === json(rows));
  },
  "CSV formula guard: +1+HYPERLINK, -2+3+cmd, TAB or LF before =; numbers and phones untouched": () => {
    const rows = [['+1+HYPERLINK("http://x","y")', "-2+3+cmd|' /C calc'!A0", "\t=1+1", "\n=1", "-5", "+995 555 12 34", "1,50"]];
    const guarded = rows[0].map((v) => (/^"?'/.test(toCsv([[v]]).slice(1)) ? "1" : "0")).join("");
    return `${guarded} ${json(parseCsv(toCsv(rows))) === json(rows)}`;
  },
  "invoice CSV: counted_total is 0 for cancelled and drafts, like the app; Excel sheet columns unchanged": () => {
    const inv = D.invoices.map((i, n) => (n === 0 ? { ...i, cancelledOn: "2026-12-11" } : n === 1 ? { ...i, status: "draft" as const } : { ...i, status: undefined, cancelledOn: undefined }));
    const t = invoicesTable(inv);
    const cents = t.slice(1).reduce((s, r) => s + Math.round(Number(r[r.length - 1]) * 100), 0);
    const want = inv.reduce((s, i) => s + (isSale(i) ? i.totalTetri : 0), 0);
    const sheet = toWorkbook({ ...D, invoices: inv }, "2026-12-11")[0].rows[0];
    return `${t[0][t[0].length - 1]} ${t[1].at(-1)} ${t[2].at(-1)} ${cents === want} ${sheet.length === INVOICE_COLUMNS.length}`;
  },
  "CSV starts with a BOM for Excel": () => String(toCsv([["a"]]).startsWith("﻿")),
  "backup round trip keeps every record": () => {
    const r = parseBackup(json(makeBackup(D, "2026-12-11")));
    return "error" in r ? r.error : String(json(r.data) === json(D) && r.exportedAt === "2026-12-11");
  },
  "backup round trip keeps VAT": () => {
    const r = parseBackup(json(makeBackup(DV, "2026-12-11")));
    return "error" in r ? r.error : String(json(r.data) === json(DV));
  },
  "backup round trip keeps the logo": () => {
    const r = parseBackup(json(makeBackup(DL, "2026-12-11")));
    return "error" in r ? r.error : String(json(r.data) === json(DL));
  },
  "backup with a non-image logo": () => broken((d) => ((d.seller as { logo?: string }).logo = "javascript:alert(1)")),
  "Excel file has no logo; opening it keeps the app's logo": () => {
    const r = fromWorkbook(asRead(DL), id);
    if ("error" in r) return r.error;
    return String(!r.data.seller!.logo && keepLogo(r.data, DL).seller!.logo === LOGO && keepLogo(r.data, D).seller!.logo === undefined);
  },
  "invoice with a text VAT": () => broken((d) => ((d.invoices as Record<string, unknown>[])[0].vatTetri = "18")),
  "not JSON": () => err("hello"),
  "another app's JSON": () => err(json({ invoices: [] })),
  "backup from a newer version": () => err(json({ ...makeBackup(D, "2026-12-11"), version: 99 })),
  "invoice with a float total": () => broken((d) => ((d.invoices as { totalTetri: number }[])[0].totalTetri = 1.5)),
  "invoice with a negative total": () => broken((d) => ((d.invoices as { totalTetri: number }[])[0].totalTetri = -1)),
  "two invoices with one number": () =>
    broken((d) => {
      const i = d.invoices as { number: string }[];
      i[1].number = i[0].number;
    }),
  "customer without a code": () => broken((d) => delete (d.customers as Record<string, unknown>[])[0].code),
  "invoice lines not a list": () => broken((d) => ((d.invoices as Record<string, unknown>[])[0].lines = "x")),
  "counter below an invoice number is raised": () => {
    const r = parseBackup(json(makeBackup({ ...D, counter: 1 }, "2026-12-11")));
    return "error" in r ? r.error : String(r.data.counter === D.counter);
  },
  "invoice CSV: header + one row per invoice": () => {
    const t = invoicesTable(D.invoices);
    return String(t.length === D.invoices.length + 1 && t[0][0] === "number" && t[1].length === t[0].length);
  },
  "Excel: every record comes back": () => {
    const r = fromWorkbook(asRead(D), id);
    return "error" in r ? r.error : String(sameBusiness(r.data, D) && r.exportedAt === "2026-12-11");
  },
  "Excel: VAT payer and invoice VAT come back": () => {
    const r = fromWorkbook(asRead(DV), id);
    return "error" in r ? r.error : String(sameBusiness(r.data, DV));
  },
  "Excel: file saved before VAT (no vat column) opens": () => {
    const m = asRead(D);
    m.set(SHEET.invoices, m.get(SHEET.invoices)!.map((r) => r.filter((_, c) => c !== 8)));
    return fromWb(m);
  },
  "Excel: hidden data split over several cells": () => String(asRead(D).get(SHEET.data)!.length > 2),
  "Excel: invoice total edited": () => edited(SHEET.invoices, (r) => void (r[1][7] = "1")),
  "Excel: invoice line edited": () => edited(SHEET.lines, (r) => void (r[1][2] = "x")),
  "Excel: invoice row deleted": () => edited(SHEET.invoices, (r) => void r.splice(1, 1)),
  "Excel: total shown as 3.00 is not an edit": () => edited(SHEET.invoices, (r) => void (r[1][7] = Number(r[1][7]).toFixed(2))),
  "Excel: edited customer phone comes in": () => {
    const m = asRead(D);
    m.get(SHEET.customers)![1][4] = "555 11 22 33";
    const r = fromWorkbook(m, id);
    return "error" in r ? r.error : r.data.customers[0].phone;
  },
  "Excel: bad customer code and a duplicate are skipped, blank rows ignored": () =>
    edited(SHEET.customers, (r) => {
      r.push([...r[2]], ["", "", ""]);
      r[1][0] = "company";
      r[1][2] = "12345";
    }),
  "Excel: bad product price skipped, empty unit = ც": () => {
    const m = asRead(D);
    const p = m.get(SHEET.products)!;
    p[1][2] = "0";
    p[2][1] = "";
    const r = fromWorkbook(m, id);
    return "error" in r ? r.error : `${r.skipped.map((s) => `${s.sheet}${s.row}:${s.error}`)} ${r.data.products[0].unit}`;
  },
  "Excel: price saved by Excel as 2.2000000000000002 / 1.555": () => {
    const m = asRead(D);
    const p = m.get(SHEET.products)!;
    p[1][2] = "2.2000000000000002";
    p[2][2] = "1.555";
    const r = fromWorkbook(m, id);
    return "error" in r ? r.error : `${r.data.products[0].price} ${r.skipped.map((s) => `${s.sheet}${s.row}:${s.error}`)}`;
  },
  "Excel: invalid my details": () => edited(SHEET.me, (r) => void (r.find((x) => x[0] === "code")![1] = "12")),
  "Excel: my details emptied → no seller": () => {
    const m = asRead(D);
    m.get(SHEET.me)!.forEach((x, i) => i && (x[1] = ""));
    const r = fromWorkbook(m, id);
    return "error" in r ? r.error : String(r.data.seller);
  },
  "Excel: no hidden data sheet": () => fromWb(new Map([...asRead(D)].filter(([k]) => k !== SHEET.data))),
  "Excel: hidden data from another app": () => edited(SHEET.data, (r) => void r.splice(1, r.length, ['{"app":"x"}'])),
  "Excel: Customers sheet deleted": () => fromWb(new Map([...asRead(D)].filter(([k]) => k !== SHEET.customers))),
  "reminder: invoices and no backup": () => String(needsBackup(3, null, "2026-12-15")),
  "reminder: backup 6 days ago": () => String(needsBackup(3, "2026-12-09", "2026-12-15")),
  "reminder: backup 7 days ago": () => String(needsBackup(3, "2026-12-08", "2026-12-15")),
  "reminder: no invoices yet": () => String(needsBackup(0, null, "2026-12-15")),
};

export const BACKUP_CASES: ReadonlyArray<readonly [string, string]> = [
  ["CSV round trip (Georgian, quotes, ; and formulas)", "true"],
  ["CSV formula guard: +1+HYPERLINK, -2+3+cmd, TAB or LF before =; numbers and phones untouched", "1111000 true"],
  ["invoice CSV: counted_total is 0 for cancelled and drafts, like the app; Excel sheet columns unchanged", "counted_total 0.00 0.00 true true"],
  ["CSV starts with a BOM for Excel", "true"],
  ["backup round trip keeps every record", "true"],
  ["backup round trip keeps VAT", "true"],
  ["backup round trip keeps the logo", "true"],
  ["backup with a non-image logo", "broken"],
  ["Excel file has no logo; opening it keeps the app's logo", "true"],
  ["invoice with a text VAT", "broken"],
  ["not JSON", "notJson"],
  ["another app's JSON", "notBackup"],
  ["backup from a newer version", "newerVersion"],
  ["invoice with a float total", "broken"],
  ["invoice with a negative total", "broken"],
  ["two invoices with one number", "broken"],
  ["customer without a code", "broken"],
  ["invoice lines not a list", "broken"],
  ["counter below an invoice number is raised", "true"],
  ["invoice CSV: header + one row per invoice", "true"],
  ["Excel: every record comes back", "true"],
  ["Excel: VAT payer and invoice VAT come back", "true"],
  ["Excel: file saved before VAT (no vat column) opens", "ok skip -"],
  ["Excel: hidden data split over several cells", "true"],
  ["Excel: invoice total edited", "invoicesEdited"],
  ["Excel: invoice line edited", "invoicesEdited"],
  ["Excel: invoice row deleted", "invoicesEdited"],
  ["Excel: total shown as 3.00 is not an edit", "ok skip -"],
  ["Excel: edited customer phone comes in", "555 11 22 33"],
  ["Excel: bad customer code and a duplicate are skipped, blank rows ignored", "ok skip customers:codeLengthCompany,customers:duplicate"],
  ["Excel: bad product price skipped, empty unit = ც", "products2:priceInvalid ც"],
  ["Excel: price saved by Excel as 2.2000000000000002 / 1.555", "2.2 products3:priceInvalid"],
  ["Excel: invalid my details", "sellerInvalid"],
  ["Excel: my details emptied → no seller", "null"],
  ["Excel: no hidden data sheet", "notBackup"],
  ["Excel: hidden data from another app", "notBackup"],
  ["Excel: Customers sheet deleted", "broken"],
  ["reminder: invoices and no backup", "true"],
  ["reminder: backup 6 days ago", "false"],
  ["reminder: backup 7 days ago", "true"],
  ["reminder: no invoices yet", "false"],
];
