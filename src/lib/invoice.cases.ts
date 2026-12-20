/** Shared cases for invoice.ts: Vitest + /tests. [[qty, price], expected total]. */
export const LINE_TOTAL_CASES: ReadonlyArray<readonly [readonly [string, string], string]> = [
  [["1", "100"], "100,00"],
  [["2", "12,50"], "25,00"],
  [["1,5", "10"], "15,00"],
  [["3", "0,33"], "0,99"],
  [["0,333", "1"], "0,33"],
  [["0,005", "1"], "0,01"],
  [["1000", "1234,56"], "1 234 560,00"],
  [["1", "999999999,99"], "999 999 999,99"], // the largest line
  [["0,001", "10"], "0,01"],
];

export const INVALID_LINE_CASES: ReadonlyArray<readonly [string, string]> = [
  ["0", "10"],
  ["-1", "10"],
  ["1", "0"],
  ["1", "-5"],
  ["abc", "10"],
  ["1", ""],
  ["0,001", "0,01"], // rounds to 0,00: a line can't cost nothing
  ["0,001", "0,04"],
  ["2", "999999999,99"], // above 999 999 999,99
  ["999999,999", "999999999,99"], // beyond 2^53 tetri, still refused
  ["1000000", "1"], // quantity has at most 6 whole digits
];

/** [[qty, price], what is wrong]: the reason a line is refused (null = fine). */
export const LINE_ISSUE_CASES: ReadonlyArray<readonly [readonly [string, string], string]> = [
  [["1", "100"], "null"],
  [["1", "999999999,99"], "null"],
  [["abc", "10"], "qty"],
  [["0", "10"], "qty"],
  [["1", "0"], "price"],
  [["1", ""], "price"],
  [["0,001", "0,01"], "zero"],
  [["0,001", "4,99"], "zero"], // 0,499 tetri
  [["0,001", "5"], "null"], // 0,5 tetri → 1
  [["2", "999999999,99"], "max"],
  [["999999,999", "999999999,99"], "max"],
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
  [[228100, 7], "159,67"],
  [[228100, 3.55], "80,98"], // 80,9755 → half up
  [[10000, 12.5], "12,50"],
  [[10000, 100], "100,00"],
];

export const INVALID_DISCOUNT_CASES: ReadonlyArray<readonly [number, number]> = [
  [10000, -5],
  [10000, 100.5],
  [10000, 3.555],
  [10000, NaN],
  [-100, 10],
  [10.5, 10],
];


/** [[subtotal tetri, agreed total tetri], "discount · percent"] */
export const DISCOUNT_FROM_TOTAL_CASES: ReadonlyArray<readonly [readonly [number, number], string]> = [
  [[228100, 220000], "81,00 · 3,55%"],
  [[10000, 9000], "10,00 · 10%"],
  [[10000, 10000], "0,00 · 0%"],
  [[10000, 0], "100,00 · 100%"],
  [[30000, 20000], "100,00 · 33,33%"],
  [[30000, 10000], "200,00 · 66,67%"],
];

export const INVALID_DISCOUNT_FROM_TOTAL_CASES: ReadonlyArray<readonly [number, number]> = [
  [10000, 10001], // more than the subtotal
  [10000, -1],
  [0, 0],
  [10000, 99.5],
];

/** [typed percent, parsed or "null"] */
export const PARSE_DISCOUNT_PCT_CASES: ReadonlyArray<readonly [string, string]> = [
  ["7", "7"],
  ["3,5", "3.5"],
  ["12.75", "12.75"],
  [" 100 ", "100"],
  ["0", "0"],
  ["101", "null"],
  ["3,555", "null"],
  ["-5", "null"],
  ["abc", "null"],
  ["", "null"],
];

/** [[amount tetri, prices include VAT], VAT 18% as "1 234,56"] */
export const VAT_CASES: ReadonlyArray<readonly [readonly [number, boolean], string]> = [
  [[11800, true], "18,00"],
  [[10000, true], "15,25"], // 15,254… → down
  [[220000, true], "335,59"], // 335,593…
  [[4, true], "0,01"], // 0,61 tetri → up
  [[3, true], "0,00"],
  [[0, true], "0,00"],
  [[10000, false], "18,00"],
  [[12345, false], "22,22"], // 22,221
  [[3, false], "0,01"], // 0,54 tetri → up
  [[2, false], "0,00"],
  [[99999999999, false], "180 000 000,00"], // 17 999 999 999,82 tetri → up
];

export const INVALID_VAT_CASES: ReadonlyArray<readonly [number, boolean]> = [
  [-1, true],
  [10.5, false],
  [NaN, true],
];

/** [amounts in tetri, over the limit] */
export const OVER_LIMIT_CASES: ReadonlyArray<readonly [readonly number[], boolean]> = [
  [[99_999_999_999], false], // 999 999 999,99 ₾
  [[100_000_000_000], true],
  [[100, 99_999_999_999], false],
  [[100, 100_000_000_000], true], // subtotal fine, total with VAT on top is not
  [[], false],
];
