import { describe, expect, it } from "vitest";
import { discountTetri, formatTetri, invoiceNumber, lineTotalTetri } from "./invoice";
import {
  DISCOUNT_CASES,
  INVALID_DISCOUNT_CASES,
  INVALID_INVOICE_NUMBER_CASES,
  INVALID_LINE_CASES,
  INVOICE_NUMBER_CASES,
  LINE_TOTAL_CASES,
} from "./invoice.cases";

describe("lineTotalTetri", () => {
  it.each(LINE_TOTAL_CASES)("%j → %s", ([q, p], expected) => {
    expect(formatTetri(lineTotalTetri(q, p)!)).toBe(expected);
  });
  it.each(INVALID_LINE_CASES)("rejects %s × %s", (q, p) => {
    expect(lineTotalTetri(q, p)).toBeNull();
  });
});

describe("invoiceNumber", () => {
  it.each(INVOICE_NUMBER_CASES)("%j → %s", ([d, n], expected) => {
    expect(invoiceNumber(d, n)).toBe(expected);
  });
  it.each(INVALID_INVOICE_NUMBER_CASES)("rejects %s, %s", (d, n) => {
    expect(() => invoiceNumber(d, n)).toThrow(RangeError);
  });
});

describe("discountTetri", () => {
  it.each(DISCOUNT_CASES)("%j → %s", ([sub, pct], expected) => {
    expect(formatTetri(discountTetri(sub, pct))).toBe(expected);
  });
  it.each(INVALID_DISCOUNT_CASES)("rejects %s, %s%%", (sub, pct) => {
    expect(() => discountTetri(sub, pct)).toThrow(RangeError);
  });
});

