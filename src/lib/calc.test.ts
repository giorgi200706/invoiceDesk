import { describe, expect, it } from "vitest";
import { calcToText, evaluateExpression, formatCalcResult } from "./calc";
import { CALC_CASES, INVALID_CALC_CASES } from "./calc.cases";

describe("calc", () => {
  it.each(CALC_CASES)("%s → %s", (expr, expected) => {
    expect(calcToText(expr)).toBe(expected);
  });

  it.each(INVALID_CALC_CASES)("invalid: %j → null", (expr) => {
    expect(calcToText(expr)).toBeNull();
  });

  it("evaluateExpression allows negative intermediate values", () => {
    expect(evaluateExpression("5-10")).toBe(-5);
  });

  it("formatCalcResult respects decimals", () => {
    expect(formatCalcResult(1 / 3, 3)).toBe("0,333");
    expect(formatCalcResult(2.5, 0)).toBe("3");
    expect(formatCalcResult(-1, 2)).toBeNull();
  });
});
