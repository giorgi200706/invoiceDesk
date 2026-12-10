import { describe, expect, it } from "vitest";
import { buildIndex, searchIndex } from "./search";
import { ROWS, SEARCH_CASES, rowFields } from "./search.cases";

const index = buildIndex([...ROWS], rowFields);

describe("searchIndex", () => {
  it.each(SEARCH_CASES)("%j", (q, expected) => {
    expect(searchIndex(index, q).map((m) => m.item.name)).toEqual(expected);
  });

  it("returns match info for highlighting", () => {
    const [m] = searchIndex(index, "2045");
    expect(m.field).toBe(1);
    expect([m.start, m.length]).toEqual([0, 4]);
    const sub = searchIndex(index, "ალფა").find((x) => x.item.name === "მალფა")!;
    expect([sub.field, sub.start, sub.length]).toEqual([0, 1, 4]);
  });

  it("is case-insensitive", () => {
    const idx = buildIndex(["Hello World", "help"], (s) => [s]);
    expect(searchIndex(idx, "HELLO").map((m) => m.item)).toEqual(["Hello World"]);
  });

  it("empty query returns first `limit` items in original order", () => {
    expect(searchIndex(index, "", 3).map((m) => m.item.name)).toEqual(["ალფა", "ბეტა სერვისი", "ალფა პლუსი"]);
    expect(searchIndex(index, "   ").length).toBe(6);
  });

  it("respects limit", () => {
    expect(searchIndex(index, "ა", 2).length).toBe(2);
  });

  it("searches 10 000 items in under 50 ms", () => {
    const items = Array.from({ length: 10000 }, (_, i) => ({ name: `პროდუქტი ${i} ალფა`, code: String(200000000 + i) }));
    const big = buildIndex(items, rowFields);
    // Warm up, then best of 5: one cold run on a shared CI machine is noise, not speed.
    const r = searchIndex(big, "alfa 99");
    let best = Infinity;
    for (let k = 0; k < 5; k++) {
      const t = performance.now();
      searchIndex(big, "alfa 99");
      searchIndex(big, "2000");
      best = Math.min(best, performance.now() - t);
    }
    expect(best).toBeLessThan(50);
    expect(r.length).toBeGreaterThan(0);
  });
});
