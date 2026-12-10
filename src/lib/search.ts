import { latinToGeorgian } from "./georgianLayout";

export type Match<T> = {
  item: T;
  /** Index of the field the (first word of the) query matched in; 0 for an empty query. */
  field: number;
  /** Offset/length of the match inside `normalizeSpace(fields(item)[field])`. 0/0 when nothing to highlight. */
  start: number;
  length: number;
};

type Entry<T> = { item: T; order: number; raw: string[]; low: string[] };
export type Index<T> = { entries: Entry<T>[] };

/** Trim and collapse whitespace runs to one space. Match offsets refer to text normalised this way. */
export function normalizeSpace(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function buildIndex<T>(items: T[], fields: (item: T) => string[]): Index<T> {
  const entries = items.map((item, order) => {
    const raw = fields(item).map(normalizeSpace);
    return { item, order, raw, low: raw.map((s) => s.toLowerCase()) };
  });
  return { entries };
}

// Tiers (lower is better).
const EXACT = 0;
const CODE_PREFIX = 1;
const STARTS = 2;
const WORD_START = 3;
const SUBSTRING = 4;

const DIGITS = /^\d+$/;

/** Best tier of `w` inside lowercase field `s`, plus position; null when absent. */
function matchIn(s: string, w: string, digitsQuery: boolean): { tier: number; pos: number } | null {
  if (s === w) return { tier: EXACT, pos: 0 };
  if (s.startsWith(w)) return { tier: digitsQuery && DIGITS.test(s) ? CODE_PREFIX : STARTS, pos: 0 };
  let pos = s.indexOf(w);
  if (pos < 0) return null;
  const first = pos;
  while (pos >= 0) {
    if (s.charCodeAt(pos - 1) === 32 || /[^\p{L}\p{N}]/u.test(s[pos - 1])) return { tier: WORD_START, pos };
    pos = s.indexOf(w, pos + 1);
  }
  return { tier: SUBSTRING, pos: first };
}

type Scored<T> = { e: Entry<T>; score: number; len: number; field: number; start: number; length: number };

function scoreEntry<T>(e: Entry<T>, q: string, words: string[]): Scored<T> | null {
  const digits = DIGITS.test(q);
  // Whole-phrase match in a single field ranks above word-by-word matches.
  let best: { tier: number; pos: number; field: number } | null = null;
  for (let f = 0; f < e.low.length; f++) {
    const m = matchIn(e.low[f], q, digits);
    if (m && (!best || m.tier < best.tier)) best = { ...m, field: f };
  }
  if (best) {
    return {
      e,
      score: best.tier * 2,
      len: e.low[best.field].length,
      field: best.field,
      start: best.pos,
      length: q.length,
    };
  }
  if (words.length < 2) return null;
  let worst = 0;
  let first: { field: number; pos: number; len: number } | null = null;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    let wb: { tier: number; pos: number; field: number } | null = null;
    for (let f = 0; f < e.low.length; f++) {
      const m = matchIn(e.low[f], w, DIGITS.test(w));
      if (m && (!wb || m.tier < wb.tier)) wb = { ...m, field: f };
    }
    if (!wb) return null;
    if (wb.tier > worst) worst = wb.tier;
    if (i === 0) first = { field: wb.field, pos: wb.pos, len: w.length };
  }
  return {
    e,
    score: worst * 2 + 1,
    len: e.low[first!.field].length,
    field: first!.field,
    start: first!.pos,
    length: first!.len,
  };
}

export function searchIndex<T>(index: Index<T>, query: string, limit = 8): Match<T>[] {
  const spaced = normalizeSpace(query);
  if (!spaced) {
    return index.entries.slice(0, limit).map((e) => ({ item: e.item, field: 0, start: 0, length: 0 }));
  }
  const variants = [spaced.toLowerCase()];
  const ka = latinToGeorgian(spaced).toLowerCase();
  if (ka !== variants[0]) variants.push(ka);

  const results: Scored<T>[] = [];
  for (const e of index.entries) {
    let best: Scored<T> | null = null;
    for (const q of variants) {
      const s = scoreEntry(e, q, q.split(" "));
      if (s && (!best || s.score < best.score)) best = s;
    }
    if (best) results.push(best);
  }
  results.sort(
    (a, b) =>
      a.score - b.score ||
      a.len - b.len ||
      (a.e.low[0] < b.e.low[0] ? -1 : a.e.low[0] > b.e.low[0] ? 1 : 0) ||
      a.e.order - b.e.order,
  );
  return results.slice(0, limit).map((r) => ({ item: r.e.item, field: r.field, start: r.start, length: r.length }));
}
