/**
 * Quantity as printed on the sheet, in the same style as money: "007" → "7", "1,500" → "1,5",
 * "1234.567" → "1 234,567" (space thousands, comma decimals). Text that isn't a plain number is returned as typed.
 */
export function formatQty(qty: string): string {
  const m = /^(\d+)(?:[.,](\d*))?$/.exec(qty.trim());
  if (!m) return qty;
  const int = (m[1].replace(/^0+/, "") || "0").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const frac = (m[2] ?? "").replace(/0+$/, "");
  return frac ? `${int},${frac}` : int;
}
