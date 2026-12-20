/** Shared cases for storedData.ts (Vitest). */
import { parseStored, restoredCounter } from "./storedData";

const inv = (extra: object = {}) => ({
  number: "20260101-3", date: "2026-01-01", lines: [], totalTetri: 0, note: "",
  seller: { id: "s", kind: "company", name: "A", code: "", address: "", phone: "", email: "", iban: "" },
  buyer: { id: "b", kind: "company", name: "B", code: "", address: "", phone: "", email: "", iban: "" },
  ...extra,
});

/** [stored text, expected "ok" or "damaged", counter if ok] */
export const STORED_CASES: ReadonlyArray<readonly [string, string]> = [
  [JSON.stringify({ seller: null, customers: [], products: [], invoices: [], counter: 0 }), "ok 0"],
  ["{}", "ok 0"], // missing keys are fine
  [JSON.stringify({ invoices: [inv()], counter: 1 }), "ok 3"], // counter raised to the highest invoice number
  [JSON.stringify({ invoices: "x" }), "damaged"],
  [JSON.stringify({ customers: null }), "damaged"],
  [JSON.stringify({ invoices: [inv({ lines: undefined })] }), "damaged"],
  ["not json {", "damaged"],
  ["[]", "damaged"],
  ["null", "damaged"],
];

export const parseStoredResult = (raw: string) => {
  const d = parseStored(raw);
  return d ? `ok ${d.counter}` : "damaged";
};

/** [current, fromFile, expected] */
export const COUNTER_CASES: ReadonlyArray<readonly [number, number, number]> = [
  [10, 4, 10], // older backup: counter stays
  [4, 10, 10],
  [0, 0, 0],
];
export const counterResult = (c: number, f: number) => restoredCounter(c, f);
