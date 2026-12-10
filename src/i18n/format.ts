/**
 * Tiny string helpers for the UI dictionaries.
 *
 * Placeholders: "{n}". Plural forms: "form1|form2|form3", picked by the numeric `n` variable:
 *   3 forms = Russian (one / few / many), 2 forms = English (one / other), 1 form = no plural (Georgian).
 */

/** Index of the plural form for `n` given how many forms the string has. */
export function pluralIndex(forms: number, n: number): number {
  const a = Math.abs(Math.trunc(n));
  if (forms >= 3) {
    const m10 = a % 10;
    const m100 = a % 100;
    if (m10 === 1 && m100 !== 11) return 0; // one
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 1; // few
    return 2; // many
  }
  if (forms === 2) return a === 1 ? 0 : 1;
  return 0;
}

export function fmt(str: string, vars: Record<string, string | number> = {}): string {
  let s = str;
  if (s.includes("|") && typeof vars.n === "number") {
    const forms = s.split("|");
    s = forms[pluralIndex(forms.length, vars.n)] ?? forms[0];
  }
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}
