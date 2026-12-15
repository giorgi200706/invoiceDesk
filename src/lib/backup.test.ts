import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import { BACKUP_CASES, BACKUP_CHECKS, CSV_PARSE_CASES } from "./backup.cases";

describe("parseCsv", () => {
  it.each(CSV_PARSE_CASES)("%j", (input, expected) => {
    expect(JSON.stringify(parseCsv(input))).toBe(expected);
  });
});

describe("backup", () => {
  it.each(BACKUP_CASES)("%s", (name, expected) => {
    expect(BACKUP_CHECKS[name]()).toBe(expected);
  });
});
