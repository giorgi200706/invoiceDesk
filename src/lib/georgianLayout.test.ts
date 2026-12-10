import { describe, expect, it } from "vitest";
import { georgianToLatin, latinToGeorgian } from "./georgianLayout";
import { GEORGIAN_TO_LATIN_CASES, LATIN_TO_GEORGIAN_CASES } from "./georgianLayout.cases";

describe("latinToGeorgian", () => {
  it.each(LATIN_TO_GEORGIAN_CASES)("%j → %s", (input, expected) => {
    expect(latinToGeorgian(input)).toBe(expected);
  });

  it("keeps length (1:1 mapping)", () => {
    for (const [input] of LATIN_TO_GEORGIAN_CASES) {
      expect(latinToGeorgian(input).length).toBe(input.length);
    }
  });
});

describe("georgianToLatin", () => {
  it.each(GEORGIAN_TO_LATIN_CASES)("%j → %s", (input, expected) => {
    expect(georgianToLatin(input)).toBe(expected);
  });

  it("round-trips Georgian text", () => {
    for (const [input] of GEORGIAN_TO_LATIN_CASES) {
      if (/[A-Za-z]/.test(input)) continue;
      expect(latinToGeorgian(georgianToLatin(input))).toBe(input);
    }
    const all = "აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ";
    expect(latinToGeorgian(georgianToLatin(all))).toBe(all);
  });
});
