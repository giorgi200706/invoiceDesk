import { describe, expect, it } from "vitest";
import { detectLang } from "./detectLang";
import { DETECT_LANG_CASES } from "./detectLang.cases";

describe("detectLang", () => {
  for (const [label, hints, want] of DETECT_LANG_CASES) {
    it(label, () => expect(detectLang(hints)).toBe(want));
  }
});
