import { describe, expect, it } from "vitest";
import { documentCode, layoutInvoice, type FingerprintInput } from "./invoiceLayout";
import { LAYOUT_CASES, LAYOUT_INVALID } from "./invoiceLayout.cases";

describe("layoutInvoice", () => {
  it.each(LAYOUT_CASES)("%i lines", (n, pages) => {
    expect(layoutInvoice(n).pages.map((p) => [p.from, p.rows])).toEqual(pages);
  });
  it.each(LAYOUT_INVALID)("rejects %s", (n) => {
    expect(() => layoutInvoice(n)).toThrow(RangeError);
  });
});

const base: FingerprintInput = {
  number: "20261211-1",
  date: "2026-12-11",
  seller: { code: "123456789" },
  buyer: { code: "987654321" },
  lines: [{ name: "სამუშაო", unit: "სთ", qty: "2", price: "50" }],
  totalTetri: 10000,
};

describe("documentCode", () => {
  it("has the XXXX-XXXX-XXXX shape", () => {
    expect(documentCode(base)).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
  });
  it("is stable", () => {
    expect(documentCode(base)).toBe(documentCode(structuredClone(base)));
  });
  it.each([
    ["number", { ...base, number: "20261211-2" }],
    ["date", { ...base, date: "2026-12-12" }],
    ["seller", { ...base, seller: { code: "123456780" } }],
    ["buyer", { ...base, buyer: { code: "987654320" } }],
    ["line", { ...base, lines: [{ ...base.lines[0], qty: "3" }] }],
    ["total", { ...base, totalTetri: 10001 }],
    ["discount", { ...base, discountPct: 5 }],
  ])("changes when %s changes", (_n, other) => {
    expect(documentCode(other)).not.toBe(documentCode(base));
  });
});

describe("layoutInvoice with allowOverflow (old invoices over the limit)", () => {
  it("still renders 45 lines on 3 pages without throwing", () => {
    const { pages } = layoutInvoice(45, { allowOverflow: true });
    expect(pages.map((p) => [p.from, p.rows])).toEqual([[0, 22], [22, 18], [40, 18]]);
  });
  it("is the normal layout up to 40", () => {
    expect(layoutInvoice(40, { allowOverflow: true })).toEqual(layoutInvoice(40));
  });
});
