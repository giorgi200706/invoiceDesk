/**
 * Single source of test cases for calc (via calcToText, 2 decimals).
 * Used by the Vitest suite (runs before every build) and by the /tests page.
 */

/** [expression, expected formatted result] */
export const CALC_CASES: ReadonlyArray<readonly [string, string]> = [
  ["25*17", "425"],
  ["25×17", "425"],
  ["12,5+0.5", "13"],
  ["(2+3)*4", "20"],
  ["2+3*4", "14"],
  ["10/3", "3,33"],
  ["20÷4", "5"],
  ["10−3", "7"],
  ["0.1*3", "0,3"],
  ["2.5", "2,5"],
  [" 7 + 3 ", "10"],
  ["-5+10", "5"],
  ["2*-3+7", "1"],
  ["((1+2))*(3)", "9"],
  ["1,005*1", "1,01"],
  ["0.1+0.2", "0,3"],
  ["100", "100"],
  ["0", "0"],
];

/** Expressions that must give null. */
export const INVALID_CALC_CASES: ReadonlyArray<string> = [
  "1/0",
  "5/(2-2)",
  "2+",
  "",
  "   ",
  "abc",
  "5-10",
  "(2+3",
  "2+3)",
  "2**3",
  "()",
  "1,2,3",
  "2 3",
  "alert(1)",
];
