import { describe, expect, it } from "vitest";
import { STATS_ACTUAL, STATS_CASES } from "./stats.cases";

describe("stats", () => {
  it.each(STATS_CASES)("%s", (id, expected) => {
    expect(STATS_ACTUAL[id]()).toBe(expected);
  });
});
