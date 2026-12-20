import { describe, expect, it } from "vitest";
import { FORMAT_QTY_CASES, formatQtyActual } from "./formatQty.cases";

describe("formatQty", () => {
  it.each(FORMAT_QTY_CASES)("%s → %s", (input, expected) => {
    expect(formatQtyActual(input)).toBe(expected);
  });
});
