import { describe, expect, it } from "vitest";
import { validateCode, validateEmail, validateIban, validateName, validatePhone } from "./validate";
import { CODE_CASES, EMAIL_CASES, IBAN_CASES, PHONE_CASES } from "./validate.cases";

describe("validate", () => {
  it.each(EMAIL_CASES)("email %j valid=%s", (v, ok) => expect(validateEmail(v) === "").toBe(ok));
  it.each(IBAN_CASES)("iban %j valid=%s", (v, ok) => expect(validateIban(v) === "").toBe(ok));
  it.each(CODE_CASES)("code %j valid=%s", ([v, k], ok) => expect(validateCode(v, k) === "").toBe(ok));
  it.each(PHONE_CASES)("phone %j valid=%s", (v, ok) => expect(validatePhone(v) === "").toBe(ok));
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
    const keys = ["email", "ibanFormat", "ibanChecksum", "codeRequiredCompany", "codeRequiredPerson", "codeLengthCompany", "codeLengthPerson", "phone", "nameRequired"];
    for (const l of LANGS) for (const k of keys) expect((DICTS[l].err as Record<string, string>)[k]).toBeTruthy();
  });
});
