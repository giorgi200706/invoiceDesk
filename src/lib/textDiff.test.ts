import { describe, expect, it } from "vitest";
import { diffToMarkup } from "./textDiff";
import { DIFF_CASES } from "./textDiff.cases";

describe("diffText", () => {
  it.each(DIFF_CASES)("%j → %s", ([checked, correct], expected) => {
    expect(diffToMarkup(checked, correct)).toBe(expected);
  });
});
