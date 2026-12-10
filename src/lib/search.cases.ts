/**
 * Test data for search.ts. Used by the Vitest suite.
 */

export type Row = { name: string; code: string };

export const ROWS: readonly Row[] = [
  { name: "ალფა", code: "204567891" },
  { name: "ბეტა სერვისი", code: "405111222" },
  { name: "ალფა პლუსი", code: "211111111" },
  { name: "ახალი ალფა", code: "300000001" },
  { name: "მალფა", code: "204599999" },
  { name: "გამა ბეტა", code: "100200300" },
];

export const rowFields = (r: Row) => [r.name, r.code];

/** [query, expected names in order] */
export const SEARCH_CASES: ReadonlyArray<readonly [string, readonly string[]]> = [
  // ranking: exact > starts > word start > substring
  ["ალფა", ["ალფა", "ალფა პლუსი", "ახალი ალფა", "მალფა"]],
  // case / whitespace
  ["  ბეტა   ", ["ბეტა სერვისი", "გამა ბეტა"]],
  // multi-word: every word must match
  ["ბეტა გამა", ["გამა ბეტა"]],
  ["ალფა პლუს", ["ალფა პლუსი"]],
  // digits-only: code prefix
  ["2045", ["ალფა", "მალფა"]],
  // Latin typed on a Latin keyboard finds Georgian
  ["alfa", ["ალფა", "ალფა პლუსი", "ახალი ალფა", "მალფა"]],
  ["beta", ["ბეტა სერვისი", "გამა ბეტა"]],
  // no match
  ["zzzz9", []],
];
