import { describe, expect, it } from "vitest";
import {
  amountToGeorgianWords,
  sanitizeAmountInput,
} from "./amountToGeorgianWords";
import {
  INVALID_AMOUNT_CASES,
  SANITIZE_CASES,
  VALID_AMOUNT_CASES,
} from "./amountToGeorgianWords.cases";

describe("amountToGeorgianWords", () => {
  it.each(VALID_AMOUNT_CASES)('"%s" → %s', (input, expected) => {
    expect(amountToGeorgianWords(input)).toBe(expected);
  });

  it.each(INVALID_AMOUNT_CASES)('rejects "%s"', (input) => {
    expect(() => amountToGeorgianWords(input)).toThrow(RangeError);
  });
});

describe("sanitizeAmountInput", () => {
  it.each(SANITIZE_CASES)('"%s" → "%s"', (typed, kept) => {
    expect(sanitizeAmountInput(typed)).toBe(kept);
  });
});
