/**
 * Converts a money amount in lari into Georgian words, e.g.
 *   "125.75" / "125,75" → "ას ოცდახუთი ლარი და სამოცდათხუთმეტი თეთრი".
 *
 * 1 lari = 100 tetri. Input is a string so decimals are exact (no float
 * rounding) and both "." and "," work as the decimal separator.
 * Range: 0 to 999 999 999.99, at most 2 decimals. "0" → "ნული ლარი და ნული თეთრი".
 * Nouns stay singular after numerals in Georgian: "ლარი", "თეთრი".
 * Both parts are always written, zero as "ნული" (ADR-7b):
 *   "5" → "ხუთი ლარი და ნული თეთრი", "0.01" → "ნული ლარი და ერთი თეთრი".
 */

import { integerToWords } from "./decimalToGeorgianWords";

export const MAX_AMOUNT_LARI = 999_999_999;

export type Amount = { lari: number; tetri: number };

const AMOUNT_PATTERN = /^(\d{1,9})(?:[.,](\d{1,2}))?$/;

/**
 * Keeps only what an amount can contain: digits, "." and ",".
 * Invoice amounts are never negative, so "-" (and letters, spaces, "+", "e")
 * can't even be typed.
 */
export function sanitizeAmountInput(raw: string): string {
  return raw.replace(/[^\d.,]/g, "");
}

/** Parses "125", "125.7", "125,75". Returns null when invalid or out of range. */
export function parseAmount(input: string): Amount | null {
  const match = AMOUNT_PATTERN.exec(input.trim());
  if (!match) return null;

  const lari = Number(match[1]);
  const tetri = Number((match[2] ?? "0").padEnd(2, "0")); // "7" → 70 tetri
  return { lari, tetri };
}

export function amountToGeorgianWords(input: string): string {
  const amount = parseAmount(input);
  if (!amount) {
    throw new RangeError(
      `Expected an amount from 0 to ${MAX_AMOUNT_LARI}.99 with at most 2 decimals, got "${input}"`,
    );
  }

  return `${integerToWords(amount.lari)} ლარი და ${integerToWords(amount.tetri)} თეთრი`;
}
