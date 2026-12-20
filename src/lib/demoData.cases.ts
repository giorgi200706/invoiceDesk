/**
 * Checks for the demo dataset (Vitest + /tests). Each check returns a short string,
 * compared with the expected value.
 */
import { generateDemoData } from "./demoData";
import { discountTetri, lineTotalTetri } from "./invoice";
import { isDraft, statusOf } from "./invoiceStatus";
import { validateCode, validateIban } from "./validate";

export const DEMO_TODAY = "2026-12-11";
const D = generateDemoData(DEMO_TODAY);

const firstInvoice = (code: string) =>
  D.invoices.filter((i) => i.buyer.code === code).map((i) => i.date).sort()[0];

export const DEMO_CHECKS: Record<string, () => string> = {
  "customers ≥ 20": () => String(D.customers.length >= 20),
  "products ≥ 50": () => String(D.products.length >= 50),
  "invoices 200–260, all this year up to today": () =>
    String(
      D.invoices.length >= 200 && D.invoices.length <= 260 &&
        D.invoices.every((i) => i.date >= "2026-01-01" && i.date <= DEMO_TODAY),
    ),
  "has 2-page invoices, one at the 40-line maximum, none above": () =>
    String(
      D.invoices.some((i) => i.lines.length > 10) &&
        D.invoices.some((i) => i.lines.length === 40) &&
        D.invoices.every((i) => i.lines.length <= 40),
    ),
  "invoice totals = lines − discount": () =>
    String(
      D.invoices.every((i) => {
        const sub = i.lines.reduce((s, l) => s + (lineTotalTetri(l.qty, l.price) ?? NaN), 0);
        return sub === i.subtotalTetri && i.totalTetri === sub - discountTetri(sub, i.discountPct ?? 0);
      }),
    ),
  "every line is a listed product, added before the invoice": () =>
    String(
      D.invoices.every((i) =>
        i.lines.every((l) => D.products.some((p) => p.name === l.name && p.price === l.price && p.createdAt! <= i.date)),
      ),
    ),
  "client joined on or before first invoice": () =>
    String(D.customers.every((c) => !firstInvoice(c.code) || c.createdAt! <= firstInvoice(c.code))),
  "codes and seller IBAN pass validation": () =>
    String(D.customers.every((c) => validateCode(c.code, c.kind) === "") && validateIban(D.seller.iban) === ""),
  "unique invoice numbers, counter = count": () =>
    String(new Set(D.invoices.map((i) => i.number)).size === D.invoices.length && D.counter === D.invoices.length),
  "some clients buy once, some are regulars (≥ 30 invoices)": () => {
    const n = (c: string) => D.invoices.filter((i) => i.buyer.code === c).length;
    return `${D.customers.some((c) => n(c.code) === 1)} ${D.customers.some((c) => n(c.code) >= 30)}`;
  },
  "has 3 recent drafts, 2 cancelled with a reason, 6 unpaid issued, older ones paid": () => {
    const st = (k: string) => D.invoices.filter((i) => statusOf(i) === k);
    const recent = [...D.invoices].sort((a, b) => (a.number < b.number ? 1 : -1)).slice(0, 3);
    return String(
      st("draft").length === 3 && recent.every(isDraft) &&
        st("cancelled").length === 2 && st("cancelled").every((i) => i.cancelReason) &&
        st("unpaid").length === 6 && st("paid").length > 150,
    );
  },
  "same seed → same data": () =>
    String(JSON.stringify(generateDemoData(DEMO_TODAY)) === JSON.stringify(D)),
};

export const DEMO_CASES: ReadonlyArray<readonly [string, string]> = Object.keys(DEMO_CHECKS).map(
  (k) => [k, k.startsWith("some clients") ? "true true" : "true"] as const,
);
