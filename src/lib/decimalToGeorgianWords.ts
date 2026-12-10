/**
 * Converts a decimal number into Georgian words, e.g.
 *   "935807,71" → "ცხრაას ოცდათხუთმეტი ათას რვაას შვიდი მთელი სამოცდათერთმეტი მეასედი".
 *
 * Input is a string so decimals are exact; "." or "," is the separator.
 * Whole part 0–999 999 999, fraction 1–3 digits.
 * - Thousands/millions keep the full count word, the group noun drops "ი" when
 *   more follows: 2000 "ორი ათასი", 2500 "ორი ათას ხუთასი". 1000 is "ათასი"
 *   (no "ერთი"), 1 000 000 is "ერთი მილიონი".
 * - Fraction is read as an integer + denominator by its digit count:
 *   1 → "მეათედი", 2 → "მეასედი", 3 → "მეათასედი". "0,50" → "ნული მთელი ორმოცდაათი მეასედი".
 * - A zero fraction ("5,00") is left out → "ხუთი", same as ADR-4.
 */

import { numberToGeorgianWords } from "./numberToGeorgianWords";

export const MAX_DECIMAL_WHOLE = 999_999_999;

const DECIMAL_PATTERN = /^(\d{1,9})(?:[.,](\d{1,3}))?$/;
const DENOMINATORS = ["", "მეათედი", "მეასედი", "მეათასედი"];

/** 0–999 999 999 */
export function integerToWords(n: number): string {
  if (n === 0) return "ნული";

  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (millions > 0) {
    const more = thousands > 0 || rest > 0;
    parts.push(`${numberToGeorgianWords(millions)} ${more ? "მილიონ" : "მილიონი"}`);
  }
  if (thousands > 0) {
    const noun = rest > 0 ? "ათას" : "ათასი";
    parts.push(thousands === 1 ? noun : `${numberToGeorgianWords(thousands)} ${noun}`);
  }
  if (rest > 0) parts.push(numberToGeorgianWords(rest));
  return parts.join(" ");
}

export function decimalToGeorgianWords(input: string): string {
  const match = DECIMAL_PATTERN.exec(input.trim());
  if (!match) {
    throw new RangeError(
      `Expected a number from 0 to ${MAX_DECIMAL_WHOLE} with at most 3 decimals, got "${input}"`,
    );
  }

  const whole = integerToWords(Number(match[1]));
  const digits = match[2] ?? "";
  const fraction = Number(digits || "0");
  if (fraction === 0) return whole;

  return `${whole} მთელი ${integerToWords(fraction)} ${DENOMINATORS[digits.length]}`;
}
