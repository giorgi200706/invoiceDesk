import { describe, expect, it } from "vitest";
import { fmt, pluralIndex } from "./format";

describe("fmt", () => {
  it("fills placeholders", () => expect(fmt("a {x} b {n}", { x: "X", n: 2 })).toBe("a X b 2"));
  it("missing variable becomes empty", () => expect(fmt("a {x}")).toBe("a "));
  it.each([
    [0, "{n} счетов"], [1, "{n} счёт"], [2, "{n} счёта"], [4, "{n} счёта"], [5, "{n} счетов"],
    [11, "{n} счетов"], [12, "{n} счетов"], [14, "{n} счетов"], [21, "{n} счёт"], [22, "{n} счёта"], [111, "{n} счетов"], [101, "{n} счёт"],
  ])("ru plural n=%i", (n, out) => {
    expect(fmt("{n} счёт|{n} счёта|{n} счетов", { n })).toBe(out.replace("{n}", String(n)));
  });
  it.each([[1, "1 invoice"], [0, "0 invoices"], [2, "2 invoices"]])("en plural n=%i", (n, out) => {
    expect(fmt("{n} invoice|{n} invoices", { n })).toBe(out);
  });
  it("single form has no plural", () => expect(pluralIndex(1, 5)).toBe(0));
});
