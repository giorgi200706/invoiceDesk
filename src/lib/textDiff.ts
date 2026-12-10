/**
 * Character-level diff between a text to check and the correct text.
 *   "same"    – in both
 *   "extra"   – only in the checked text (should be removed)
 *   "missing" – only in the correct text (should be added)
 * Uses the longest common subsequence, so a single dropped letter shows up as
 * one small "missing" part: "ოცდთ" vs "ოცდათ" → "ოცდ" [missing "ა"] "თ".
 */

export type DiffPart = { type: "same" | "extra" | "missing"; text: string };

export function diffText(checked: string, correct: string): DiffPart[] {
  const a = Array.from(checked); // code points, safe for any script
  const b = Array.from(correct);

  // lcs[i][j] = LCS length of a[i:] and b[j:]
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const parts: DiffPart[] = [];
  const push = (type: DiffPart["type"], ch: string) => {
    const last = parts[parts.length - 1];
    if (last?.type === type) last.text += ch;
    else parts.push({ type, text: ch });
  };

  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push("same", a[i++]);
      j++;
    } else if (j < b.length && (i === a.length || lcs[i][j + 1] >= lcs[i + 1][j])) {
      push("missing", b[j++]);
    } else {
      push("extra", a[i++]);
    }
  }
  // Sliding can empty a one-letter "same" part; merge neighbours and slide again.
  let result = parts;
  for (let n = -1; n !== result.length; ) {
    n = result.length;
    result = merge(alignToWords(result));
  }
  return result;
}

function merge(parts: DiffPart[]): DiffPart[] {
  const out: DiffPart[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last?.type === p.type) last.text += p.text;
    else out.push({ ...p });
  }
  return out;
}

/**
 * An edit between two equal parts can often slide left/right without changing
 * the result ("მ[თელი ხუთი მ]ეათედი" = "[მთელი ხუთი ]მეათედი").
 * Slide each such edit to where it best lines up with word boundaries.
 */
function alignToWords(parts: DiffPart[]): DiffPart[] {
  for (let k = 1; k < parts.length - 1; k++) {
    const prev = parts[k - 1];
    const edit = parts[k];
    const next = parts[k + 1];
    if (prev.type !== "same" || edit.type === "same" || next.type !== "same") continue;

    let before = prev.text;
    let mid = edit.text;
    let after = next.text;
    // Slide fully left, then try every position to the right.
    while (before && before.at(-1) === mid.at(-1)) {
      after = mid.at(-1) + after;
      mid = before.at(-1) + mid.slice(0, -1);
      before = before.slice(0, -1);
    }
    // Best: the edit starts a word and ends at a word end, "თორმეტი [მთელი ხუთი ]მეათედი".
    const score = (b: string, m: string, a: string) =>
      Number(b === "" || b.endsWith(" ")) + Number(a === "" || a.startsWith(" ") || m.endsWith(" "));
    let best = { before, mid, after, s: score(before, mid, after) };
    while (after && after[0] === mid[0]) {
      before += mid[0];
      mid = mid.slice(1) + after[0];
      after = after.slice(1);
      const s = score(before, mid, after);
      if (s > best.s) best = { before, mid, after, s };
    }
    prev.text = best.before;
    edit.text = best.mid;
    next.text = best.after;
  }
  return parts.filter((p) => p.text !== "");
}

/** Plain-text form for tests: extra as [+x], missing as [-x]. */
export function diffToMarkup(checked: string, correct: string): string {
  return diffText(checked, correct)
    .map((p) => (p.type === "same" ? p.text : p.type === "extra" ? `[+${p.text}]` : `[-${p.text}]`))
    .join("");
}
