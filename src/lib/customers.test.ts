import { describe, expect, it } from "vitest";
import { OTHERS_CASES, othersResult, REMEMBER_CASES, rememberResult, UNIQUE_CASES, uniqueResult } from "./customers.cases";

describe("customers", () => {
  it.each(REMEMBER_CASES)("remember %j", (buyer, expected) => expect(rememberResult(buyer)).toBe(expected));
  it.each(OTHERS_CASES)("codes of others for %j", (buyer, expected) => expect(othersResult(buyer)).toBe(expected));
  it.each(UNIQUE_CASES)("unique ids %j", (list, expected) => expect(uniqueResult(list)).toBe(expected));
});
