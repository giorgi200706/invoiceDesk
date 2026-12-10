import { describe, expect, it } from "vitest";
import { generateDemoData } from "./demoData";
import { DEMO_CASES, DEMO_CHECKS, DEMO_TODAY } from "./demoData.cases";

describe("generateDemoData", () => {
  it.each(DEMO_CASES)("%s", (name, expected) => {
    expect(DEMO_CHECKS[name]()).toBe(expected);
  });
  it("prints a size summary", () => {
    const d = generateDemoData(DEMO_TODAY);
    expect(d.invoices.length).toBeGreaterThan(0);
    console.log(`demo: ${d.customers.length} clients, ${d.products.length} products, ${d.invoices.length} invoices`);
  });
});
