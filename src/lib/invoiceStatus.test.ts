import { describe, expect, it } from "vitest";
import type { Data, Invoice } from "../app/store";
import { amountNow, cancel, correct, counterOf, deleteDraft, editDraft, isSale, issue, setPaid, statusOf, waitingTetri } from "./invoiceStatus";

const party = { id: "p", kind: "company" as const, name: "A", code: "123456789", address: "", phone: "", email: "", iban: "" };
const inv = (number: string, extra: Partial<Invoice> = {}): Invoice => ({
  number, date: "2026-12-10", seller: party, buyer: party, lines: [], totalTetri: 1000, note: "n", ...extra,
});
const data = (): Data => ({
  seller: party, customers: [], products: [], counter: 3,
  invoices: [inv("20261210-3", { status: "draft" }), inv("20261210-2", { status: "draft" }), inv("20261210-1")],
});

describe("invoice status", () => {
  it("issues a draft and refuses to issue twice", () => {
    const d = issue(data(), "20261210-3");
    expect(isSale(d.invoices[0])).toBe(true);
    expect(() => issue(d, "20261210-3")).toThrow(RangeError);
  });

  it("edits a draft, keeps the counter, follows the new date", () => {
    const { data: d, inv: e } = editDraft(data(), "20261210-2", { ...inv("x"), date: "2026-12-12", totalTetri: 5 });
    expect(e.number).toBe("20261212-2");
    expect(d.invoices.map((i) => i.number)).toEqual(["20261210-3", "20261212-2", "20261210-1"]);
    expect(d.counter).toBe(3);
    expect(() => editDraft(d, "20261210-1", inv("x"))).toThrow(RangeError);
  });

  it("deletes drafts only; the newest frees its number", () => {
    expect(deleteDraft(data(), "20261210-3").counter).toBe(2);
    expect(deleteDraft(data(), "20261210-2").counter).toBe(3);
    expect(() => deleteDraft(data(), "20261210-1")).toThrow(RangeError);
  });

  it("cancels an issued invoice: same number, old amount kept, counts as 0", () => {
    const d = cancel(data(), "20261210-1", "  wrong customer ", "2026-12-15");
    const c = d.invoices[2];
    expect(c).toMatchObject({ number: "20261210-1", totalTetri: 1000, cancelledOn: "2026-12-15", cancelReason: "wrong customer" });
    expect(d.counter).toBe(3); // no new number
    expect(amountNow(c)).toBe(0);
    expect(statusOf(c)).toBe("cancelled");
    expect(isSale(c)).toBe(false);
    expect(() => cancel(d, "20261210-1", "again", "2026-12-15")).toThrow(RangeError); // already cancelled
    expect(() => cancel(data(), "20261210-3", "x", "2026-12-15")).toThrow(RangeError); // draft
    expect(() => cancel(data(), "20261210-1", "  ", "2026-12-15")).toThrow(RangeError); // no reason
  });

  it("never dates a cancel before its invoice", () => {
    expect(cancel(data(), "20261210-1", "x", "2026-12-01").invoices[2].cancelledOn).toBe("2026-12-10");
  });

  it("reads the counter", () => expect(counterOf("20261210-17")).toBe(17));

  it("marks paid and unpaid; only open issued invoices", () => {
    let d = setPaid(data(), "20261210-1", "2026-12-12");
    expect(statusOf(d.invoices[2])).toBe("paid");
    expect(waitingTetri(d.invoices)).toBe(0);
    expect(setPaid(data(), "20261210-1", "2026-12-01").invoices[2].paidOn).toBe("2026-12-10"); // not before the invoice
    d = setPaid(d, "20261210-1", null);
    expect(statusOf(d.invoices[2])).toBe("unpaid");
    expect(waitingTetri(d.invoices)).toBe(1000); // drafts don't count
    expect(() => setPaid(data(), "20261210-3", "2026-12-12")).toThrow(RangeError); // draft
    const c = cancel(setPaid(data(), "20261210-1", "2026-12-12"), "20261210-1", "refund", "2026-12-15");
    expect(statusOf(c.invoices[2])).toBe("cancelled");
    expect(waitingTetri(c.invoices)).toBe(0);
    expect(() => setPaid(c, "20261210-1", "2026-12-15")).toThrow(RangeError); // cancelled
  });

  it("corrects an issued invoice in one step: cancels it and saves a linked draft with a new number", () => {
    const d0 = { ...data(), invoices: [inv("20261210-1", { paidOn: "2026-12-11", lines: [{ name: "x", unit: "ც", qty: "1", price: "10" }] })], counter: 1 };
    const { data: d, draft } = correct(d0, "20261210-1", "fix", "2026-12-15");
    expect(d.invoices.map((i) => i.number)).toEqual(["20261215-2", "20261210-1"]);
    expect(d.counter).toBe(2);
    expect(d.invoices[1]).toMatchObject({ cancelledOn: "2026-12-15", cancelReason: "fix" });
    expect(draft).toMatchObject({ status: "draft", corrects: "20261210-1", date: "2026-12-15", totalTetri: 1000, lines: d0.invoices[0].lines });
    expect(draft.cancelledOn ?? draft.cancelReason ?? draft.paidOn).toBeUndefined();
    expect(() => correct(d, "20261210-1", "again", "2026-12-16")).toThrow(RangeError); // already cancelled
    expect(() => correct(data(), "20261210-3", "x", "2026-12-16")).toThrow(RangeError); // a draft
  });
});
