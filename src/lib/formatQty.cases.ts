/** Test cases for formatQty: [input, expected]. Used by Vitest and the /tests page. */
import { formatQty } from "./formatQty";

export const FORMAT_QTY_CASES: ReadonlyArray<readonly [string, string]> = [
  ["7", "7"],
  ["007", "7"],
  ["0", "0"],
  ["000", "0"],
  ["1.5", "1,5"],
  ["1,500", "1,5"],
  ["2.0", "2"],
  ["2,000", "2"],
  ["0.25", "0,25"],
  [".5", ".5"], // not a quantity the app accepts: shown as typed
  ["1234", "1 234"],
  ["1234,567", "1 234,567"],
  ["123456.789", "123 456,789"],
  ["1000000", "1 000 000"],
  ["  12 ", "12"],
  ["abc", "abc"],
  ["", ""],
];

export const formatQtyActual = (input: string) => formatQty(input);
