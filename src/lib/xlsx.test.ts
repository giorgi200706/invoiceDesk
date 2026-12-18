import { describe, expect, it } from "vitest";
import { XLSX_CASES, XLSX_CHECKS } from "./xlsx.cases";

describe("xlsx", () => {
  it.each(XLSX_CASES)("%s", async (name, expected) => {
    expect(await XLSX_CHECKS[name]()).toBe(expected);
  });
});
