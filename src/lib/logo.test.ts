import { describe, expect, it } from "vitest";
import { isLogoDataUrl, logoSize } from "./logo";
import { LOGO_CHECKS, LOGO_SIZE_CASES, LOGO_URL_CASES } from "./logo.cases";

describe("logo", () => {
  it.each(LOGO_SIZE_CASES)("size %j", (wh, expected) => expect(JSON.stringify(logoSize(...wh))).toBe(expected));
  it.each(LOGO_URL_CASES)("data URL %#", (s, ok) => expect(isLogoDataUrl(s)).toBe(ok));
  it.each(Object.keys(LOGO_CHECKS))("%s", (name) => expect(LOGO_CHECKS[name]()).toBe("true"));
});
