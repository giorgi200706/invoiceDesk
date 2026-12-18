/**
 * Invoice math and numbering. Money is integer tetri (1 lari = 100 tetri),
 * quantity is integer thousandths, so no float rounding reaches a total.
 */

import { parseAmount } from "./amountToGeorgianWords";

const QTY_PATTERN = /^(\d{1,6})(?:[.,](\d{1,3}))?$/;

/** "2", "1,5", "0.25" → thousandths (2000, 1500, 250). null if invalid or 0. */
export function parseQuantity(input: string): number | null {
  const m = QTY_PATTERN.exec(input.trim());
  if (!m) return null;
  const q = Number(m[1]) * 1000 + Number((m[2] ?? "0").padEnd(3, "0"));
  return q > 0 ? q : null;
}

/** Price string → tetri, null if invalid or 0 (a line can't cost nothing). */
export function priceToTetri(input: string): number | null {
  const a = parseAmount(input);
  const tetri = a ? a.lari * 100 + a.tetri : 0;
  return tetri > 0 ? tetri : null;
}

/** Line total in tetri (rounded half up to the tetri). null if qty or price invalid. */
export function lineTotalTetri(qty: string, price: string): number | null {
  const q = parseQuantity(qty);
  const p = priceToTetri(price);
  if (q === null || p === null) return null;
  return Math.floor((q * p + 500) / 1000);
}

/** 123456 → "1 234,56" (Georgian style: space thousands, comma decimals). */
export function formatTetri(tetri: number): string {
  if (tetri < 0) return "−" + formatTetri(-tetri); // one clean minus sign, never "-1 148,-17"
  const lari = Math.floor(tetri / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${lari},${String(tetri % 100).padStart(2, "0")}`;
}

/** 123456 → "1234.56", input for amountToGeorgianWords. */
export function tetriToAmountString(tetri: number): string {
  return `${Math.floor(tetri / 100)}.${String(tetri % 100).padStart(2, "0")}`;
}

/** Date "2026-12-11" + running counter 7 → "20261211-7". Counter is global, never reused. */
export function invoiceNumber(isoDate: string, counter: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || !Number.isInteger(counter) || counter < 1) {
    throw new RangeError(`Bad invoice number input: ${isoDate}, ${counter}`);
  }
  return `${isoDate.replaceAll("-", "")}-${counter}`;
}

/** Quick discount buttons on an invoice, in percent (0 = none). Any 0–100 with up to 2 decimals is allowed. */
export const DISCOUNTS = [0, 5, 10, 20] as const;

/** Percent → hundredths of a percent (3.55 → 355). RangeError unless 0–100 with at most 2 decimals. */
function pctHundredths(pct: number): number {
  const h = Math.round(pct * 100);
  if (!Number.isFinite(pct) || h < 0 || h > 10000 || Math.abs(h - pct * 100) > 1e-6) {
    throw new RangeError(`Bad discount percent: ${pct}`);
  }
  return h;
}

/** Discount in tetri, rounded half up to the tetri: 10% of 0,05 ₾ (5 tetri) → 1 tetri. */
export function discountTetri(subtotalTetri: number, pct: number): number {
  if (!Number.isInteger(subtotalTetri) || subtotalTetri < 0) {
    throw new RangeError(`Bad discount input: ${subtotalTetri}, ${pct}%`);
  }
  return Math.floor((subtotalTetri * pctHundredths(pct) + 5000) / 10000);
}

/** Typed percent ("7", "3,5", "12.75") → number, null if not 0–100 with at most 2 decimals. */
export function parseDiscountPct(input: string): number | null {
  const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!m) return null;
  const pct = Number(`${m[1]}.${m[2] ?? "0"}`);
  return pct <= 100 ? pct : null;
}

/**
 * Agreed price → discount. The agreed total is kept exactly; the percent is
 * only shown, rounded to 2 decimals (2 281,00 → 2 200,00 = 81,00 off = 3,55%).
 */
export function discountFromTotal(subtotalTetri: number, agreedTetri: number): { discount: number; pct: number } {
  if (!Number.isInteger(subtotalTetri) || !Number.isInteger(agreedTetri) || agreedTetri < 0 || agreedTetri > subtotalTetri || subtotalTetri <= 0) {
    throw new RangeError(`Bad agreed total: ${agreedTetri} of ${subtotalTetri}`);
  }
  const discount = subtotalTetri - agreedTetri;
  return { discount, pct: Math.round((discount * 10000) / subtotalTetri) / 100 };
}

/** Georgian VAT rate, percent (ADR-27). */
export const VAT_PCT = 18;

/**
 * VAT in tetri, rounded half up. `included`: the amount already has VAT in it (118 ₾ → 18 ₾);
 * otherwise VAT is added on top of it (100 ₾ → 18 ₾).
 */
export function vatTetri(amountTetri: number, included: boolean): number {
  if (!Number.isInteger(amountTetri) || amountTetri < 0) throw new RangeError(`Bad VAT input: ${amountTetri}`);
  const base = included ? 100 + VAT_PCT : 100;
  return Math.floor((amountTetri * VAT_PCT * 2 + base) / (base * 2));
}

/** 3.5 → "3,5" (comma, like the money amounts). */
export const formatPct = (pct: number) => String(pct).replace(".", ",");

