/** Shared cases for invoice.ts: Vitest + /tests. [[qty, price], expected total]. */
export const LINE_TOTAL_CASES: ReadonlyArray<readonly [readonly [string, string], string]> = [
  [["1", "100"], "100,00"],
  [["2", "12,50"], "25,00"],
  [["1,5", "10"], "15,00"],
  [["3", "0,33"], "0,99"],
  [["0,333", "1"], "0,33"],
  [["0,005", "1"], "0,01"],
  [["1000", "1234,56"], "1 234 560,00"],
];

export const INVALID_LINE_CASES: ReadonlyArray<readonly [string, string]> = [
  ["0", "10"],
  ["-1", "10"],
  ["1", "0"],
  ["1", "-5"],
  ["abc", "10"],
  ["1", ""],
];

/** [[isoDate, counter], number] */
export const INVOICE_NUMBER_CASES: ReadonlyArray<readonly [readonly [string, number], string]> = [
  [["2026-12-11", 1], "20261211-1"],
  [["2026-12-11", 7], "20261211-7"],
  [["2027-01-02", 12345], "20270102-12345"],
];

export const INVALID_INVOICE_NUMBER_CASES: ReadonlyArray<readonly [string, number]> = [
  ["2026-12-11", 0],
  ["11.12.2026", 1],
  ["2026-12-11", 1.5],
];

/** [[subtotal tetri, percent], discount as "1 234,56"] */
export const DISCOUNT_CASES: ReadonlyArray<readonly [readonly [number, number], string]> = [
  [[10000, 0], "0,00"],
  [[10000, 5], "5,00"],
  [[10000, 10], "10,00"],
  [[10000, 20], "20,00"],
  [[12345, 10], "12,35"], // 12,345 → half up
  [[12344, 10], "12,34"],
  [[5, 10], "0,01"],
  [[4, 10], "0,00"],
  [[0, 20], "0,00"],
  [[123456789, 5], "61 728,39"],
];

export const INVALID_DISCOUNT_CASES: ReadonlyArray<readonly [number, number]> = [
  [10000, 15],
  [10000, -5],
  [-100, 10],
  [10.5, 10],
];

