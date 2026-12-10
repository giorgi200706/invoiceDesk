/** Shared test cases for calendar.ts (Vitest, and usable by the /tests page). */
import type { CalLocale } from "./calendar";

export const DISPLAY_CASES: ReadonlyArray<readonly [string, CalLocale, string]> = [
  ["2026-12-11", "ka", "11 დეკემბერი 2026"],
  ["2026-12-11", "en", "11 December 2026"],
  ["2026-12-11", "ru", "11 декабря 2026"],
  ["2024-02-29", "en", "29 February 2024"],
  ["2026-03-01", "ru", "1 марта 2026"],
  ["", "ka", ""],
  ["2026-13-01", "en", ""],
];

export const VALID_ISO_CASES: ReadonlyArray<readonly [string, boolean]> = [
  ["2026-12-11", true],
  ["2024-02-29", true],
  ["2026-02-29", false],
  ["1900-02-29", false],
  ["2000-02-29", true],
  ["2026-04-31", false],
  ["2026-00-10", false],
  ["2026-12-00", false],
  ["2026-1-1", false],
  ["26-12-11", false],
  ["", false],
  ["abcd-ef-gh", false],
];

/** [year, month0, number of days] */
export const MONTH_LENGTH_CASES: ReadonlyArray<readonly [number, number, number]> = [
  [2024, 1, 29],
  [2026, 1, 28],
  [2100, 1, 28],
  [2000, 1, 29],
  [2026, 0, 31],
  [2026, 3, 30],
];
