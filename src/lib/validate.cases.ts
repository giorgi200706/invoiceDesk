/** Shared cases for validate.ts: [value, valid?] (valid = returns "", else a message key). Used by Vitest and /tests. */
export const EMAIL_CASES: ReadonlyArray<readonly [string, boolean]> = [
  ["", true], ["a@b.ge", true], ["name.surname@mail.example.com", true],
  ["abc", false], ["a@b", false], ["a@b.c", false], ["a b@c.ge", false], ["@b.ge", false],
];
export const IBAN_CASES: ReadonlyArray<readonly [string, boolean]> = [
  ["", true],
  ["GE29NB0000000101904917", true],
  ["ge29 nb00 0000 0101 9049 17", true],
  ["GE28NB0000000101904917", false],
  ["GE29NB000000010190491", false],
  ["DE89370400440532013000", false],
  ["GE2900000000101904917X", false],
];
export const CODE_CASES: ReadonlyArray<readonly [readonly [string, "company" | "person"], boolean]> = [
  [["404000000", "company"], true],
  [["01001010101", "person"], true],
  [["40400000", "company"], false],
  [["01001010101", "company"], false],
  [["404000000", "person"], false],
  [["", "company"], false],
  [["4040000a0", "company"], false],
];
export const PHONE_CASES: ReadonlyArray<readonly [string, boolean]> = [
  ["", true], ["555 12 34 56", true], ["+995555123456", true], ["555-12-34-56", true],
  ["12345", false], ["555abc123", false],
];
