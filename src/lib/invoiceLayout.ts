/**
 * Page layout of the printed invoice (A4) and a content fingerprint.
 * One page: 10 fixed row slots. Two pages: 22 + 18 slots. More than 40 lines is rejected.
 */

// Measured on the A4 sheet (8 mm rows): page 1 fits 22 rows under the header and parties,
// page 2 fits 18 rows plus totals, note and signatures. 2 pages max (ADR-14).
export const MAX_INVOICE_LINES = 40;
export const ONE_PAGE_ROWS = 10;
export const FIRST_PAGE_ROWS = 22;
export const SECOND_PAGE_ROWS = 18;

/** `from` = index of the first line on the page, `rows` = number of row slots (filled or empty). */
export type PageLayout = { from: number; rows: number };

export function layoutInvoice(lineCount: number, opts: { allowOverflow?: boolean } = {}): { pages: PageLayout[] } {
  // Only for showing invoices saved before the 40-line limit: extra pages of SECOND_PAGE_ROWS.
  if (opts.allowOverflow && Number.isInteger(lineCount) && lineCount > MAX_INVOICE_LINES) {
    const pages: PageLayout[] = [{ from: 0, rows: FIRST_PAGE_ROWS }];
    for (let from = FIRST_PAGE_ROWS; from < lineCount; from += SECOND_PAGE_ROWS) pages.push({ from, rows: SECOND_PAGE_ROWS });
    return { pages };
  }
  if (!Number.isInteger(lineCount) || lineCount < 0 || lineCount > MAX_INVOICE_LINES) {
    throw new RangeError(`Invoice supports 0..${MAX_INVOICE_LINES} lines, got ${lineCount}`);
  }
  if (lineCount <= ONE_PAGE_ROWS) return { pages: [{ from: 0, rows: ONE_PAGE_ROWS }] };
  return {
    pages: [
      { from: 0, rows: FIRST_PAGE_ROWS },
      { from: FIRST_PAGE_ROWS, rows: SECOND_PAGE_ROWS },
    ],
  };
}

function fnv1a(str: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export type FingerprintInput = {
  number: string;
  date: string;
  seller: { code: string };
  buyer: { code: string };
  lines: ReadonlyArray<{ name: string; unit: string; qty: string; price: string }>;
  totalTetri: number;
  subtotalTetri?: number;
  discountPct?: number;
};

/** Deterministic "4F2A-9C1E-77B0" code; any change to the invoice content changes it. */
export function documentCode(inv: FingerprintInput): string {
  const canon = JSON.stringify([
    inv.number,
    inv.date,
    inv.seller.code,
    inv.buyer.code,
    inv.lines.map((l) => [l.name, l.unit, l.qty, l.price]),
    inv.totalTetri,
    inv.subtotalTetri ?? null,
    inv.discountPct ?? 0,
  ]);
  const a = fnv1a(canon, 0x811c9dc5);
  const b = fnv1a(canon, 0x9747b28c);
  const hex = a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
  const s = hex.slice(0, 12).toUpperCase();
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}
