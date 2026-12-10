/**
 * Converts an integer from 1 to 1000 into Georgian words.
 *
 * Georgian counts in a vigesimal (base-20) system:
 *   35 = 20 + 15 → "ოცდათხუთმეტი", 99 = 4×20 + 19 → "ოთხმოცდაცხრამეტი".
 * When a number continues after a twenty-multiple or a hundred, the final "ი"
 * is dropped: "ოცი" → "ოც" + "და" + …, "ასი" → "ას" + " " + ….
 */

export const MIN_NUMBER = 1;
export const MAX_NUMBER = 1000;

// 1–19
const UNITS = [
  "",
  "ერთი",
  "ორი",
  "სამი",
  "ოთხი",
  "ხუთი",
  "ექვსი",
  "შვიდი",
  "რვა",
  "ცხრა",
  "ათი",
  "თერთმეტი",
  "თორმეტი",
  "ცამეტი",
  "თოთხმეტი",
  "თხუთმეტი",
  "თექვსმეტი",
  "ჩვიდმეტი",
  "თვრამეტი",
  "ცხრამეტი",
];

// Multiples of 20, indexed by n / 20 (1–4), as stems without the final "ი".
const TWENTIES_STEM = ["", "ოც", "ორმოც", "სამოც", "ოთხმოც"];

// Hundreds, indexed by n / 100 (1–9), as stems without the final "ი".
const HUNDREDS_STEM = [
  "",
  "ას",
  "ორას",
  "სამას",
  "ოთხას",
  "ხუთას",
  "ექვსას",
  "შვიდას",
  "რვაას",
  "ცხრაას",
];

/** 1–99 */
function belowHundred(n: number): string {
  if (n < 20) return UNITS[n];
  const twenties = Math.floor(n / 20);
  const rest = n % 20;
  const stem = TWENTIES_STEM[twenties];
  return rest === 0 ? `${stem}ი` : `${stem}და${UNITS[rest]}`;
}

export function numberToGeorgianWords(n: number): string {
  if (!Number.isInteger(n) || n < MIN_NUMBER || n > MAX_NUMBER) {
    throw new RangeError(
      `Expected an integer from ${MIN_NUMBER} to ${MAX_NUMBER}, got ${n}`,
    );
  }
  if (n === 1000) return "ათასი";
  if (n < 100) return belowHundred(n);

  const stem = HUNDREDS_STEM[Math.floor(n / 100)];
  const rest = n % 100;
  return rest === 0 ? `${stem}ი` : `${stem} ${belowHundred(rest)}`;
}
