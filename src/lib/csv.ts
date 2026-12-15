/**
 * Minimal CSV for spreadsheets (Excel, Google Sheets, LibreOffice). No dependency.
 * Writes "," with a UTF-8 BOM (so Excel shows Georgian). Reads "," or ";" (Excel in
 * ka/ru locales saves with ";"), quoted cells, "" escapes and line breaks inside quotes.
 */

// Excel runs a cell that starts with = or @ (or +/- followed by text) as a formula: prefix it with '.
// "+995…" phones and plain numbers stay as they are.
const FORMULA = /^(?:[=@]|[+-]\D)/;

function cell(v: string): string {
  const s = FORMULA.test(v) ? "'" + v : v;
  return /[",;\r\n]|^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function toCsv(rows: readonly (readonly string[])[]): string {
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

const count = (s: string, ch: string) => s.split(ch).length - 1;

/** Rows of cells; blank lines dropped. Undoes toCsv's formula guard. */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, "");
  const head = s.split(/\r?\n/, 1)[0];
  const sep = count(head, ";") > count(head, ",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cur += c;
      else if (s[i + 1] === '"') {
        cur += '"';
        i++;
      }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cur);
      cur = "";
    }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else cur += c;
  }
  if (cur || row.length) rows.push([...row, cur]);
  return rows
    .filter((r) => r.some((x) => x.trim()))
    .map((r) => r.map((x) => (x.startsWith("'") && FORMULA.test(x.slice(1)) ? x.slice(1) : x)));
}
