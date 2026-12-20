import { describe, expect, it } from "vitest";
import { generateDemoData } from "./demoData";
import { DEMO_CASES, DEMO_CHECKS, DEMO_TODAY } from "./demoData.cases";

describe("generateDemoData", () => {
  it.each(DEMO_CASES)("%s", (name, expected) => {
    expect(DEMO_CHECKS[name]()).toBe(expected);
  });
  it("has a realistic size", () => {
    const d = generateDemoData(DEMO_TODAY);
    expect(d.customers.length).toBeGreaterThanOrEqual(20);
    expect(d.products.length).toBeGreaterThanOrEqual(50);
    expect(d.invoices.length).toBeGreaterThanOrEqual(200);
  });
});
