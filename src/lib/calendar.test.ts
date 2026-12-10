import { describe, expect, it } from "vitest";
import { addDays, daysInMonth, formatDisplayDate, isValidIso, monthGrid, MONTH_NAMES, todayIso, WEEKDAY_SHORT } from "./calendar";
import { DISPLAY_CASES, MONTH_LENGTH_CASES, VALID_ISO_CASES } from "./calendar.cases";

describe("formatDisplayDate", () => {
  it.each(DISPLAY_CASES)("%s (%s) → %s", (iso, locale, expected) => {
    expect(formatDisplayDate(iso, locale)).toBe(expected);
  });
});

describe("isValidIso", () => {
  it.each(VALID_ISO_CASES)("%j → %s", (iso, expected) => {
    expect(isValidIso(iso)).toBe(expected);
  });
});

describe("daysInMonth", () => {
  it.each(MONTH_LENGTH_CASES)("%i/%i → %i", (y, m, n) => {
    expect(daysInMonth(y, m)).toBe(n);
  });
});

describe("monthGrid", () => {
  it("Feb 2027 starts on Monday and fits 4 rows", () => {
    const g = monthGrid(2027, 1);
    expect(g).toHaveLength(28);
    expect(g[0]).toBe("2027-02-01");
    expect(g[27]).toBe("2027-02-28");
  });
  it("Dec 2026: Tuesday start, one leading null", () => {
    const g = monthGrid(2026, 11);
    expect(g[0]).toBeNull();
    expect(g[1]).toBe("2026-12-01");
    expect(g.filter(Boolean)).toHaveLength(31);
    expect(g).toHaveLength(35);
    expect(g[34]).toBeNull();
  });
  it("leap Feb 2024 has 29 days", () => {
    expect(monthGrid(2024, 1).filter(Boolean)).toHaveLength(29);
  });
  it("can need 6 rows (Aug 2026 starts on Saturday)", () => {
    expect(monthGrid(2026, 7)).toHaveLength(42);
  });
});

describe("helpers", () => {
  it("addDays crosses month/year/leap boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("todayIso uses local components", () => {
    expect(todayIso(new Date(2026, 11, 11, 23, 59))).toBe("2026-12-11");
  });
  it("names are complete", () => {
    for (const l of ["ka", "en", "ru"] as const) {
      expect(MONTH_NAMES[l]).toHaveLength(12);
      expect(WEEKDAY_SHORT[l]).toHaveLength(7);
    }
  });
});
