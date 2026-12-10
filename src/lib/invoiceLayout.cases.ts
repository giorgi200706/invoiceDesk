/**
 * Test cases for layoutInvoice: [lineCount, [[from, rows], ...]].
 * Used by the Vitest suite.
 */
export const LAYOUT_CASES: ReadonlyArray<readonly [number, ReadonlyArray<readonly [number, number]>]> = [
  [0, [[0, 10]]],
  [1, [[0, 10]]],
  [10, [[0, 10]]],
  [11, [[0, 22], [22, 18]]],
  [22, [[0, 22], [22, 18]]],
  [23, [[0, 22], [22, 18]]],
  [40, [[0, 22], [22, 18]]],
];

export const LAYOUT_INVALID: ReadonlyArray<number> = [41, 100, -1, 1.5, Number.NaN];
