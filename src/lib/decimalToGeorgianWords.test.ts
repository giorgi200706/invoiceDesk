import { describe, expect, it } from "vitest";
import { decimalToGeorgianWords } from "./decimalToGeorgianWords";
import {
  INVALID_DECIMAL_CASES,
  VALID_DECIMAL_CASES,
} from "./decimalToGeorgianWords.cases";

describe("decimalToGeorgianWords", () => {
  it.each(VALID_DECIMAL_CASES)('"%s" → %s', (input, expected) => {
    expect(decimalToGeorgianWords(input)).toBe(expected);
  });

  it.each(INVALID_DECIMAL_CASES)('rejects "%s"', (input) => {
    expect(() => decimalToGeorgianWords(input)).toThrow(RangeError);
  });
});
