/**
 * Field format checks for parties (seller, customers). Each returns "" when the value is fine,
 * otherwise a message KEY (translated in the UI via `t.err[key]`). Empty optional fields are fine.
 */

export type ValidationError =
  | ""
  | "email"
  | "ibanFormat"
  | "ibanChecksum"
  | "codeRequiredCompany"
  | "codeRequiredPerson"
  | "codeLengthCompany"
  | "codeLengthPerson"
  | "phone"
  | "nameRequired"
  | "codeDuplicate"
  | "unitRequired";

/** Field length limits (maxLength), sized to what the printed A4 sheet shows without cutting text (see InvoiceView). */
export const MAX_LEN = { name: 120, address: 200, code: 11, phone: 20, email: 100, iban: 34, productName: 80, unit: 6 } as const;

export function validateEmail(v: string): ValidationError {
  const s = v.trim();
  if (!s) return "";
  return EMAIL.test(s) ? "" : "email";
}

/** What a new password needs, one flag per rule. Only for signing up: Firebase's own reset page accepts weaker ones. */
export const passwordRules = (v: string) => ({ length: v.length >= 8, upper: /[A-Z]/.test(v), digit: /[0-9]/.test(v) });

// Local part: dot-separated pieces without spaces, quotes, brackets or ,;:<>. Domain: dot-separated letter/digit/hyphen
// labels (no leading/trailing hyphen), TLD of 2+ letters (or punycode xn--). Shortcut: no unicode domains, no quoted locals.
const EMAIL = /^[^\s@.,;:<>()[\]\\"]+(?:\.[^\s@.,;:<>()[\]\\"]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,}|xn--[a-z0-9-]+)$/i;

/** Georgian IBAN: GE + 2 check digits + 2-letter bank code + 16 digits, mod-97 checksum. */
export function validateIban(v: string): ValidationError {
  const s = v.replace(/\s/g, "").toUpperCase();
  if (!s) return "";
  if (!/^GE\d{2}[A-Z]{2}\d{16}$/.test(s)) return "ibanFormat";
  const moved = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let r = 0;
  for (const d of moved) r = (r * 10 + Number(d)) % 97;
  return r === 1 ? "" : "ibanChecksum";
}

/** Company tax ID: 9 digits. Personal number: 11 digits. Required. */
export function validateCode(v: string, kind: "company" | "person"): ValidationError {
  const s = v.trim();
  const n = kind === "company" ? 9 : 11;
  if (!s) return kind === "company" ? "codeRequiredCompany" : "codeRequiredPerson";
  if (new RegExp(`^\\d{${n}}$`).test(s)) return "";
  return kind === "company" ? "codeLengthCompany" : "codeLengthPerson";
}

/** Optional; digits with an optional leading +, spaces/dashes allowed, 9–15 digits. */
export function validatePhone(v: string): ValidationError {
  const s = v.trim();
  if (!s) return "";
  const digits = s.replace(/[\s-]/g, "");
  return /^\+?\d{9,15}$/.test(digits) ? "" : "phone";
}

export function validateName(v: string): ValidationError {
  return v.trim() ? "" : "nameRequired";
}

/** A customer's ID code identifies it (Excel restore keys on it): refuse a code another customer already has. */
export function validateCodeFree(v: string, takenCodes: readonly string[]): ValidationError {
  const s = v.trim();
  return s && takenCodes.includes(s) ? "codeDuplicate" : "";
}

/** Product unit: required (a blank unit prints as "—" and comes back as "ც" from Excel). */
export function validateUnit(v: string): ValidationError {
  return v.trim() ? "" : "unitRequired";
}
