/**
 * Minimal .xlsx writer and reader, no dependency (ADR-26). An .xlsx is a zip of XML files.
 * Zip compression uses the platform's CompressionStream / DecompressionStream ("deflate-raw"),
 * in browsers and in Node (tests). Writes inline strings and numbers; reads what Excel,
 * Google Sheets, LibreOffice and Numbers save (shared strings, inline strings, rich text, numbers).
 * shortcut: no Zip64 (files over 4 GB / 65 535 parts), far beyond any invoice workbook.
 */

export type Cell = string | number;
/** textCols: 0-based columns formatted as text, so Excel keeps "01001012345" as typed. */
export type Sheet = { name: string; rows: Cell[][]; hidden?: boolean; textCols?: number[] };

// ---------- zip ----------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (const x of b) c = CRC_TABLE[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function pipe(data: Uint8Array, s: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(s)).arrayBuffer());
}

/** Zips text files (exported for tests that build Excel-style workbooks by hand). */
export async function zip(files: [string, string][]): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const raw = enc.encode(text);
    const data = await pipe(raw, new CompressionStream("deflate-raw"));
    const nameB = enc.encode(name);
    const crc = crc32(raw);
    // Shared part of the local and central headers: version, UTF-8 flag, deflate, 1980-01-01, crc, sizes.
    const common = (v: DataView, at: number) => {
      v.setUint16(at, 20, true);
      v.setUint16(at + 2, 0x0800, true);
      v.setUint16(at + 4, 8, true);
      v.setUint16(at + 6, 0, true);
      v.setUint16(at + 8, 0x21, true);
      v.setUint32(at + 10, crc, true);
      v.setUint32(at + 14, data.length, true);
      v.setUint32(at + 18, raw.length, true);
      v.setUint16(at + 22, nameB.length, true);
    };
    const local = new Uint8Array(30 + nameB.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    common(lv, 4);
    local.set(nameB, 30);
    const cen = new Uint8Array(46 + nameB.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    common(cv, 6);
    cv.setUint32(42, offset, true);
    cen.set(nameB, 46);
    parts.push(local, data);
    central.push(cen);
    offset += local.length + data.length;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + cdSize + 22);
  let at = 0;
  for (const p of [...parts, ...central, end]) out.set(p, (at += p.length) - p.length);
  return out;
}

/** File name → text, or null if this is not a zip we can read. */
async function unzip(b: Uint8Array): Promise<Map<string, string> | null> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let end = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) return null;
  const count = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const dec = new TextDecoder();
  const files = new Map<string, string>();
  for (let n = 0; n < count; n++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) return null;
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const skip = nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    p += 46 + skip;
    if (local + 30 > b.length || v.getUint32(local, true) !== 0x04034b50) return null;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = b.subarray(start, start + size);
    if (method !== 0 && method !== 8) continue; // a part we don't need (images etc. in odd formats)
    files.set(name, dec.decode(method === 8 ? await pipe(data, new DecompressionStream("deflate-raw")) : data));
  }
  return files;
}

// ---------- xml ----------

const esc = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "") // not allowed in XML
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const unesc = (s: string) =>
  s.replace(/&(lt|gt|amp|quot|apos|#x[0-9a-f]+|#\d+);/gi, (_, e: string) => {
    const k = e.toLowerCase();
    if (k[0] === "#") return String.fromCodePoint(k[1] === "x" ? parseInt(k.slice(2), 16) : Number(k.slice(1)));
    return { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[k] ?? "";
  });

/** 0 → A, 25 → Z, 26 → AA. */
const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const colIndex = (ref: string) => [...ref.replace(/\d+$/, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const RNS = 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PKG_REL = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"';

// Cell styles: 0 normal, 1 text (@), 2 bold header (text).
const STYLES =
  XML +
  `<styleSheet ${NS}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
  `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs>` +
  `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function sheetXml(s: Sheet): string {
  const text = new Set(s.textCols ?? []);
  const width = Math.max(1, ...s.rows.map((r) => r.length));
  const cols = Array.from({ length: width }, (_, i) =>
    `<col min="${i + 1}" max="${i + 1}" width="18" customWidth="1"${text.has(i) ? ' style="1"' : ""}/>`,
  ).join("");
  const rows = s.rows
    .map((r, ri) => {
      const cells = r
        .map((v, ci) => {
          const ref = colName(ci) + (ri + 1);
          if (typeof v === "number") return Number.isFinite(v) ? `<c r="${ref}"><v>${v}</v></c>` : "";
          if (v === "") return "";
          const style = ri === 0 ? 2 : text.has(ci) ? 1 : 0;
          return `<c r="${ref}" t="inlineStr"${style ? ` s="${style}"` : ""}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
        })
        .join("");
      return `<row r="${ri + 1}">${cells}</row>`;
    })
    .join("");
  return XML + `<worksheet ${NS}><cols>${cols}</cols><sheetData>${rows}</sheetData></worksheet>`;
}

export async function writeXlsx(sheets: Sheet[]): Promise<Uint8Array> {
  const n = sheets.map((_, i) => i + 1);
  return zip([
    [
      "[Content_Types].xml",
      XML +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        n.map((i) => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") +
        `</Types>`,
    ],
    ["_rels/.rels", XML + `<Relationships ${PKG_REL}><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    [
      "xl/workbook.xml",
      XML +
        `<workbook ${NS} ${RNS}><sheets>` +
        sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}"${s.hidden ? ' state="hidden"' : ""} r:id="rId${i + 1}"/>`).join("") +
        `</sheets></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      XML +
        `<Relationships ${PKG_REL}>` +
        n.map((i) => `<Relationship Id="rId${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i}.xml"/>`).join("") +
        `<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ["xl/styles.xml", STYLES],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ]);
}

const attr = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
/** Text of every <t> in a fragment (rich-text runs joined), phonetic hints dropped. */
const texts = (frag: string) =>
  [...frag.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>|<t\b[^>]*\/>/g)].map((m) => unesc(m[1] ?? "")).join("");

/** Sheet name → rows of cell texts (numbers as Excel stored them, e.g. "1.5"). null if not a workbook. */
export async function readXlsx(bytes: Uint8Array): Promise<Map<string, string[][]> | null> {
  const files = await unzip(bytes).catch(() => null);
  const wb = files?.get("xl/workbook.xml");
  const rels = files?.get("xl/_rels/workbook.xml.rels");
  if (!files || !wb || !rels) return null;
  const target = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [attr(m[0], "Id"), attr(m[0], "Target") ?? ""]));
  const shared = [...(files.get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1]));
  const out = new Map<string, string[][]>();
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const t = target.get(attr(m[0], "r:id"));
    if (!t) continue;
    const path = t.startsWith("/") ? t.slice(1) : "xl/" + t;
    const xml = files.get(path);
    if (xml === undefined) continue;
    const rows: string[][] = [];
    let nextRow = 0;
    for (const r of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const ri = Number(attr(r[1], "r") ?? nextRow + 1) - 1;
      nextRow = ri + 1;
      const row: string[] = [];
      let nextCol = 0;
      for (const c of (r[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(c[1], "r");
        const ci = ref ? colIndex(ref) : nextCol;
        nextCol = ci + 1;
        const type = attr(c[1], "t");
        const body = c[2] ?? "";
        const v = unesc(/<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "");
        const val = type === "s" ? (shared[Number(v)] ?? "") : type === "inlineStr" ? texts(body) : v;
        while (row.length < ci) row.push("");
        row[ci] = val;
      }
      while (rows.length < ri) rows.push([]);
      rows[ri] = row;
    }
    out.set(unesc(attr(m[0], "name") ?? ""), rows);
  }
  return out;
}
