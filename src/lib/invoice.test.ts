import { describe, expect, it } from "vitest";
import { discountFromTotal, discountTetri, formatPct, formatTetri, invoiceNumber, lineIssue, lineTotalTetri, overLimit, parseDiscountPct, vatTetri } from "./invoice";
import {
  DISCOUNT_CASES,
  DISCOUNT_FROM_TOTAL_CASES,
  INVALID_DISCOUNT_FROM_TOTAL_CASES,
  PARSE_DISCOUNT_PCT_CASES,
  INVALID_DISCOUNT_CASES,
  INVALID_VAT_CASES,
  VAT_CASES,
  INVALID_INVOICE_NUMBER_CASES,
  INVALID_LINE_CASES,
  INVOICE_NUMBER_CASES,
  LINE_ISSUE_CASES,
  OVER_LIMIT_CASES,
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

describe("lineIssue", () => {
  it.each(LINE_ISSUE_CASES)("%j → %s", ([q, p], expected) => {
    expect(String(lineIssue(q, p))).toBe(expected);
  });
});

describe("overLimit", () => {
  it.each(OVER_LIMIT_CASES)("%j → %s", (amounts, expected) => {
    expect(overLimit(...amounts)).toBe(expected);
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


describe("discountFromTotal", () => {
  it.each(DISCOUNT_FROM_TOTAL_CASES)("%j → %s", ([sub, agreed], expected) => {
    const { discount, pct } = discountFromTotal(sub, agreed);
    expect(`${formatTetri(discount)} · ${formatPct(pct)}%`).toBe(expected);
  });
  it.each(INVALID_DISCOUNT_FROM_TOTAL_CASES)("rejects %s, %s", (sub, agreed) => {
    expect(() => discountFromTotal(sub, agreed)).toThrow(RangeError);
  });
});

describe("vatTetri", () => {
  it.each(VAT_CASES)("%j → %s", ([amount, included], expected) => {
    expect(formatTetri(vatTetri(amount, included))).toBe(expected);
  });
  it.each(INVALID_VAT_CASES)("rejects %s, %s", (amount, included) => {
    expect(() => vatTetri(amount, included)).toThrow(RangeError);
  });
});

describe("parseDiscountPct", () => {
  it.each(PARSE_DISCOUNT_PCT_CASES)("%j → %s", (input, expected) => {
    expect(String(parseDiscountPct(input))).toBe(expected);
  });
});

describe("formatTetri", () => {
  it("formats negative amounts with one minus sign", () => {
    expect(formatTetri(-114717)).toBe("−1 147,17");
    expect(formatTetri(-5)).toBe("−0,05");
    expect(formatTetri(123456789)).toBe("1 234 567,89");
  });
});
