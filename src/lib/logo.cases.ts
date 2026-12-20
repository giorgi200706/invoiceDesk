/** Shared cases for logo.ts (Vitest). */
import type { Party } from "../app/store";
import { LOGO_MAX_CHARS, withoutLogo } from "./logo";

/** [width, height] → expected [w, h] as JSON. */
export const LOGO_SIZE_CASES: ReadonlyArray<readonly [readonly [number, number], string]> = [
  [[1000, 500], "[240,120]"],
  [[500, 1000], "[120,240]"],
  [[100, 50], "[100,50]"],
  [[240, 240], "[240,240]"],
  [[5000, 1], "[240,1]"],
];

export const LOGO_URL_CASES: ReadonlyArray<readonly [string, boolean]> = [
  ["data:image/png;base64,iVBORw0KGgo=", true],
  ["data:image/jpeg;base64,/9j/4AAQ", true],
  ["data:image/svg+xml;base64,PHN2Zz4=", false],
  ["data:text/html;base64,PGI+", false],
  ["https://example.com/a.png", false],
  ["data:image/png;base64,", false],
  ['data:image/png;base64,a"onerror="x', false],
  ["data:image/png;base64," + "A".repeat(LOGO_MAX_CHARS), false],
];

export const LOGO_CHECKS: Record<string, () => string> = {
  "withoutLogo drops only the logo": () => {
    const p: Party = { id: "1", kind: "person", name: "n", code: "", address: "", phone: "", email: "", iban: "", logo: "data:image/png;base64,AA" };
    const q = withoutLogo(p);
    return String(!("logo" in q) && q.name === "n" && "logo" in p);
  },
};
