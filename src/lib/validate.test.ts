import { describe, expect, it } from "vitest";
import { passwordRules, validateCode, validateCodeFree, validateEmail, validateIban, validateName, validatePhone, validateUnit } from "./validate";
import { CODE_CASES, CODE_FREE_CASES, EMAIL_CASES, IBAN_CASES, PASSWORD_CASES, PHONE_CASES, UNIT_CASES } from "./validate.cases";

describe("validate", () => {
  it.each(EMAIL_CASES)("email %j valid=%s", (v, ok) => expect(validateEmail(v) === "").toBe(ok));
  it.each(PASSWORD_CASES)("password %j valid=%s", (v, ok) => expect(Object.values(passwordRules(v)).every(Boolean)).toBe(ok));
  it.each(IBAN_CASES)("iban %j valid=%s", (v, ok) => expect(validateIban(v) === "").toBe(ok));
  it.each(CODE_CASES)("code %j valid=%s", ([v, k], ok) => expect(validateCode(v, k) === "").toBe(ok));
  it.each(PHONE_CASES)("phone %j valid=%s", (v, ok) => expect(validatePhone(v) === "").toBe(ok));
  it.each(CODE_FREE_CASES)("code free %j valid=%s", ([v, taken], ok) => expect(validateCodeFree(v, taken) === "").toBe(ok));
  it.each(UNIT_CASES)("unit %j valid=%s", (v, ok) => expect(validateUnit(v) === "").toBe(ok));
});

describe("validate returns message keys", () => {
  it("keys", () => {
    expect(validateEmail("abc")).toBe("email");
    expect(validateIban("DE89370400440532013000")).toBe("ibanFormat");
    expect(validateIban("GE28NB0000000101904917")).toBe("ibanChecksum");
    expect(validateCode("", "company")).toBe("codeRequiredCompany");
    expect(validateCode("123", "person")).toBe("codeLengthPerson");
    expect(validatePhone("12345")).toBe("phone");
    expect(validateName(" ")).toBe("nameRequired");
  });
  it("every key exists in every dictionary", async () => {
    const { DICTS, LANGS } = await import("../i18n");
    const keys = ["email", "ibanFormat", "ibanChecksum", "codeRequiredCompany", "codeRequiredPerson", "codeLengthCompany", "codeLengthPerson", "phone", "nameRequired", "codeDuplicate", "unitRequired"];
    for (const l of LANGS) for (const k of keys) expect((DICTS[l].err as Record<string, string>)[k]).toBeTruthy();
  });
});
