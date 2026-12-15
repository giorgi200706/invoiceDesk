/**
 * Checks for backup + CSV (Vitest + /tests). Each check returns a short string, compared with the expected value.
 */
import type { Data } from "../app/store";
import {
  customersTable,
  importCustomers,
  importProducts,
  invoicesTable,
  makeBackup,
  needsBackup,
  parseBackup,
  productsTable,
  type ImportOutcome,
} from "./backup";
import { parseCsv, toCsv } from "./csv";
import { generateDemoData } from "./demoData";

const D: Data = generateDemoData("2026-12-11");
const json = (x: unknown) => JSON.stringify(x);
let n = 0;
const id = () => `id-${++n}`;
const outcome = (r: ImportOutcome) =>
  "error" in r ? r.error : `+${r.added} ~${r.updated} skip ${r.skipped.map((s) => `${s.row}:${s.error}`).join(",") || "-"}`;
const err = (text: string) => {
  const r = parseBackup(text);
  return "error" in r ? r.error : "ok";
};
const broken = (fn: (d: Record<string, unknown>) => void) => {
  const b = JSON.parse(json(makeBackup(D, "2026-12-11")));
  fn(b.data);
  return err(json(b));
};

/** [input as JSON, expected parse as JSON]. */
export const CSV_PARSE_CASES: ReadonlyArray<readonly [string, string]> = [
  ["a,b\n1,2", json([["a", "b"], ["1", "2"]])],
  ["﻿name;price\r\nპური;1,50\r\n", json([["name", "price"], ["პური", "1,50"]])],
  ['"a, b","say ""hi""","two\nlines"', json([["a, b", 'say "hi"', "two\nlines"]])],
  ["a,b\n\n,\n1,2", json([["a", "b"], ["1", "2"]])],
  ["'=1+1,'+995,+995", json([["=1+1", "'+995", "+995"]])],
];

export const BACKUP_CHECKS: Record<string, () => string> = {
  "CSV round trip (Georgian, quotes, ; and formulas)": () => {
    const rows = [["ა,ბ", 'x"y', "a;b", "=SUM(A1)", "-x", "-5", "+995 555", " pad "]];
    return String(json(parseCsv(toCsv(rows))) === json(rows));
  },
  "CSV starts with a BOM for Excel": () => String(toCsv([["a"]]).startsWith("﻿")),
  "backup round trip keeps every record": () => {
    const r = parseBackup(json(makeBackup(D, "2026-12-11")));
    return "error" in r ? r.error : String(json(r.data) === json(D) && r.exportedAt === "2026-12-11");
  },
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
  "customers CSV export → import: all updated, none added": () =>
    outcome(importCustomers(D, parseCsv(toCsv(customersTable(D.customers))), id)) === `+0 ~${D.customers.length} skip -` ? "ok" : "differs",
  "products CSV export → import: all updated, none added": () =>
    outcome(importProducts(D, parseCsv(toCsv(productsTable(D.products))), id)) === `+0 ~${D.products.length} skip -` ? "ok" : "differs",
  "customers import: kind from code, bad rows skipped": () =>
    outcome(
      importCustomers(
        { ...D, customers: [] },
        parseCsv("Name;Code;Email\nშპს ალფა;123456789;\nნინო;01001012345;\nბეტა;12345;\n;123456780;\nგამა;223456789;bad"),
        id,
      ),
    ),
  "customers import: missing columns": () => outcome(importCustomers(D, parseCsv("title,id\nx,1"), id)),
  "products import: unit default, bad price skipped": () => {
    const r = importProducts({ ...D, products: [] }, parseCsv("name,price\nპური,\"1,50\"\nრძე,0\nყველი,abc"), id);
    return outcome(r) + ("error" in r ? "" : ` unit ${r.data.products[0].unit}`);
  },
  "reminder: invoices and no backup": () => String(needsBackup(3, null, "2026-12-15")),
  "reminder: backup 6 days ago": () => String(needsBackup(3, "2026-12-09", "2026-12-15")),
  "reminder: backup 7 days ago": () => String(needsBackup(3, "2026-12-08", "2026-12-15")),
  "reminder: no invoices yet": () => String(needsBackup(0, null, "2026-12-15")),
};

export const BACKUP_CASES: ReadonlyArray<readonly [string, string]> = [
  ["CSV round trip (Georgian, quotes, ; and formulas)", "true"],
  ["CSV starts with a BOM for Excel", "true"],
  ["backup round trip keeps every record", "true"],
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
  ["customers CSV export → import: all updated, none added", "ok"],
  ["products CSV export → import: all updated, none added", "ok"],
  ["customers import: kind from code, bad rows skipped", "+2 ~0 skip 4:codeLengthCompany,5:nameRequired,6:email"],
  ["customers import: missing columns", "noHeader"],
  ["products import: unit default, bad price skipped", "+1 ~0 skip 3:priceInvalid,4:priceInvalid unit ც"],
  ["reminder: invoices and no backup", "true"],
  ["reminder: backup 6 days ago", "false"],
  ["reminder: backup 7 days ago", "true"],
  ["reminder: no invoices yet", "false"],
];
