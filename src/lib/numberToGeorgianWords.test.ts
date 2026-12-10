import { describe, expect, it } from "vitest";
import { numberToGeorgianWords } from "./numberToGeorgianWords";
import { INVALID_CASES, VALID_CASES } from "./numberToGeorgianWords.cases";

describe("numberToGeorgianWords", () => {
  it.each(VALID_CASES)("%i → %s", (n, expected) => {
    expect(numberToGeorgianWords(n)).toBe(expected);
  });

  it.each(INVALID_CASES)("rejects %s", (n) => {
    expect(() => numberToGeorgianWords(n)).toThrow(RangeError);
  });
});
