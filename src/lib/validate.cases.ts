/** Shared cases for validate.ts: [value, valid?] (valid = returns "", else a message key). Used by Vitest and /tests. */
export const EMAIL_CASES: ReadonlyArray<readonly [string, boolean]> = [
  ["", true], ["a@b.ge", true], ["name.surname@mail.example.com", true],
  ["abc", false], ["a@b", false], ["a@b.c", false], ["a b@c.ge", false], ["@b.ge", false],
  ["first+tag@sub.example.co.uk", true], ["a-b_c@my-host.ge", true], ["1@2.ge", true], ["a@xn--p1ai.xn--p1ai", true],
  ["a@b..ge", false], ["a@b.ge;", false], ["a@b.ge,", false], [".@b.ge", false], ["a@b.ge.", false],
  [".a@b.ge", false], ["a.@b.ge", false], ["a..b@b.ge", false], ["a@@b.ge", false], ["a@b@c.ge", false],
  ["a@-b.ge", false], ["a@b-.ge", false], ["a@b.g1", false], ["a@.ge", false], ["a,b@c.ge", false],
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
/** [value, codes already used by other customers] → valid? */
export const CODE_FREE_CASES: ReadonlyArray<readonly [readonly [string, readonly string[]], boolean]> = [
  [["404000000", []], true],
  [["404000000", ["205000000"]], true],
  [["404000000", ["205000000", "404000000"]], false],
  [[" 404000000 ", ["404000000"]], false],
  [["", ["404000000"]], true], // empty is the "required" error's job
];
export const UNIT_CASES: ReadonlyArray<readonly [string, boolean]> = [["ც", true], ["კგ", true], [" სთ ", true], ["", false], ["   ", false]];

/** [new password, accepted] */
export const PASSWORD_CASES: ReadonlyArray<readonly [string, boolean]> = [
  ["Invoice1", true],
  ["1nvoicE!", true],
  ["Pass word 9", true],
  ["Invoic1", false], // 7 characters
  ["invoice1", false], // no capital
  ["Invoices", false], // no number
  ["ინვოისი12", false], // Georgian has no capitals
  ["", false],
];
