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
  | "nameRequired";

export function validateEmail(v: string): ValidationError {
  const s = v.trim();
  if (!s) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? "" : "email";
}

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
