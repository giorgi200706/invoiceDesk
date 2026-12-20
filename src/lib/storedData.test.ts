import { describe, expect, it } from "vitest";
import { COUNTER_CASES, STORED_CASES, counterResult, parseStoredResult } from "./storedData.cases";

describe("storedData", () => {
  it.each(STORED_CASES)("stored %# ", (raw, expected) => expect(parseStoredResult(raw)).toBe(expected));
  it.each(COUNTER_CASES)("counter %i vs file %i", (c, f, expected) => expect(counterResult(c, f)).toBe(expected));
});
