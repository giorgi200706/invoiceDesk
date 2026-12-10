/** Pure calendar helpers. All dates are ISO "YYYY-MM-DD" strings built from numbers (no timezone math). */

export type CalLocale = "ka" | "en" | "ru";

export const MONTH_NAMES: Record<CalLocale, readonly string[]> = {
  ka: ["იანვარი", "თებერვალი", "მარტი", "აპრილი", "მაისი", "ივნისი", "ივლისი", "აგვისტო", "სექტემბერი", "ოქტომბერი", "ნოემბერი", "დეკემბერი"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ru: ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"],
};

/** Month names as used after a day number (Russian genitive). */
const MONTH_NAMES_IN_DATE: Record<CalLocale, readonly string[]> = {
  ...MONTH_NAMES,
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
};

/** Monday-first. */
export const WEEKDAY_SHORT: Record<CalLocale, readonly string[]> = {
  ka: ["ორ", "სა", "ოთ", "ხუ", "პა", "შა", "კვ"],
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  ru: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
};

const pad = (n: number, w: number) => String(n).padStart(w, "0");

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(year: number, month0: number): number {
  if (month0 === 1) return isLeapYear(year) ? 29 : 28;
  return [3, 5, 8, 10].includes(month0) ? 30 : 31;
}

export function toIso(year: number, month0: number, day: number): string {
  return `${pad(year, 4)}-${pad(month0 + 1, 2)}-${pad(day, 2)}`;
}

/** Parses a valid ISO date to numbers (month is 0-based), else null. */
export function parseIso(iso: string): { year: number; month0: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const year = Number(m[1]);
  const month0 = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (month0 < 0 || month0 > 11 || day < 1 || day > daysInMonth(year, month0)) return null;
  return { year, month0, day };
}

export function isValidIso(iso: string): boolean {
  return parseIso(iso) !== null;
}

/** Local "today" as ISO. */
export function todayIso(now: Date = new Date()): string {
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Shifts an ISO date by whole days (UTC arithmetic, so DST cannot interfere). */
export function addDays(iso: string, n: number): string {
  const p = parseIso(iso);
  if (!p) return iso;
  const d = new Date(Date.UTC(p.year, p.month0, p.day + n));
  return toIso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Monday-first grid: null padding, then ISO days, rounded up to full weeks (4 to 6 rows). */
export function monthGrid(year: number, month0: number): (string | null)[] {
  const lead = (new Date(Date.UTC(year, month0, 1)).getUTCDay() + 6) % 7;
  const count = daysInMonth(year, month0);
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= count; d++) cells.push(toIso(year, month0, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** "11 დეკემბერი 2026" / "11 December 2026" / "11 декабря 2026". Invalid input gives "". */
export function formatDisplayDate(iso: string, locale: CalLocale): string {
  const p = parseIso(iso);
  if (!p) return "";
  return `${p.day} ${MONTH_NAMES_IN_DATE[locale][p.month0]} ${p.year}`;
}
