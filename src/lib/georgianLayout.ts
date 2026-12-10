/**
 * Georgian phonetic QWERTY layout (Windows "Georgian (QWERTY)").
 * Lowercase Latin letters map to the Georgian letter they sound like;
 * the aspirated/rare letters sit on Shift: T თ, J ჟ, R ღ, S შ, C ჩ, Z ძ, W ჭ.
 * Other uppercase letters map like their lowercase. Everything else is unchanged.
 * Mapping is strictly 1:1 per UTF-16 unit, so caret positions stay valid.
 */

const PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["a", "ა"], ["b", "ბ"], ["g", "გ"], ["d", "დ"], ["e", "ე"], ["v", "ვ"], ["z", "ზ"],
  ["T", "თ"], ["i", "ი"], ["k", "კ"], ["l", "ლ"], ["m", "მ"], ["n", "ნ"], ["o", "ო"],
  ["p", "პ"], ["J", "ჟ"], ["r", "რ"], ["s", "ს"], ["t", "ტ"], ["u", "უ"], ["f", "ფ"],
  ["q", "ქ"], ["R", "ღ"], ["y", "ყ"], ["S", "შ"], ["C", "ჩ"], ["c", "ც"], ["Z", "ძ"],
  ["w", "წ"], ["W", "ჭ"], ["x", "ხ"], ["j", "ჯ"], ["h", "ჰ"],
];

const TO_GEORGIAN = new Map<string, string>(PAIRS);
const TO_LATIN = new Map<string, string>(PAIRS.map(([l, g]) => [g, l]));

// Uppercase letters without their own Georgian letter fall back to lowercase.
for (const [l] of PAIRS) {
  const upper = l.toUpperCase();
  if (upper !== l && !TO_GEORGIAN.has(upper)) TO_GEORGIAN.set(upper, TO_GEORGIAN.get(l)!);
}

function mapChars(text: string, table: Map<string, string>): string {
  let out = "";
  for (let i = 0; i < text.length; i++) out += table.get(text[i]) ?? text[i];
  return out;
}

export function latinToGeorgian(text: string): string {
  return mapChars(text, TO_GEORGIAN);
}

export function georgianToLatin(text: string): string {
  return mapChars(text, TO_LATIN);
}
