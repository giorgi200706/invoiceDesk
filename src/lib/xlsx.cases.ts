/**
 * Checks for the .xlsx writer/reader (Vitest + /tests). Async: zip uses the platform's streams.
 */
import { readXlsx, writeXlsx, zip } from "./xlsx";
import { fromWorkbook, toWorkbook } from "./backup";
import { sameBusiness } from "./backup.cases";
import { generateDemoData } from "./demoData";
import type { Data } from "../app/store";

const rt = async (rows: (string | number)[][]) => {
  const r = await readXlsx(await writeXlsx([{ name: "S", rows, textCols: [0] }]));
  return JSON.stringify(r?.get("S"));
};

// What Excel itself saves: shared strings (one with rich-text runs and a phonetic hint), numbers, a gap, no inline strings.
const excelStyle = () =>
  zip([
    ["xl/workbook.xml", '<workbook><sheets><sheet name="Customers &amp; co" sheetId="1" r:id="rId3"/></sheets></workbook>'],
    ["xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="rId3" Type="x" Target="/xl/worksheets/a.xml"/></Relationships>'],
    ["xl/sharedStrings.xml", '<sst><si><t>name</t></si><si><r><t>შპს </t></r><r><rPr><b/></rPr><t xml:space="preserve">ალფა</t></r><rPh><t>x</t></rPh></si><si><t>01001012345</t></si></sst>'],
    ["xl/worksheets/a.xml", '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c></row><row r="3"><c r="A3" t="s"><v>1</v></c><c r="C3" t="s"><v>2</v></c><c r="D3"><v>12.5</v></c><c r="E3" t="str"><v>a&lt;b</v></c></row></sheetData></worksheet>'],
  ]);

/** A one-sheet workbook with hand-written sheet XML (what a crafted file looks like). */
const withSheet = (sheetXml: string, extra: [string, string][] = []) =>
  zip([
    ["xl/workbook.xml", '<workbook><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ["xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/a.xml"/></Relationships>'],
    ["xl/worksheets/a.xml", `<worksheet><sheetData>${sheetXml}</sheetData></worksheet>`],
    ...extra,
  ]);
const readS = async (bytes: Uint8Array) => JSON.stringify((await readXlsx(bytes))?.get("S") ?? null);

/** The app's own file must open again whatever the user typed (round-trip property). Returns "ok" or the error. */
const reopens = async (d: Data) => {
  const sheets = await readXlsx(await writeXlsx(toWorkbook(d, "2026-12-11")));
  let n = 0;
  const r = sheets ? fromWorkbook(sheets, () => `id-${++n}`) : { error: "unreadable" };
  return "error" in r ? r.error : sameBusiness(r.data, d) ? "ok" : "differs";
};
const D0 = generateDemoData("2026-12-11");
const withNote = (note: string): Data => ({ ...D0, invoices: D0.invoices.map((i, n) => (n === 0 ? { ...i, note, lines: [{ ...i.lines[0], name: note }] } : i)) });

export const XLSX_CHECKS: Record<string, () => Promise<string>> = {
  "round trip: Georgian, symbols, leading zero, numbers": () =>
    rt([["code", "name", "price"], ["01001012345", "შპს „ალფა“ <&>\"", 1.5], ["", "two\nlines", 0]]),
  "control characters are dropped": () => rt([["a\u0001b"]]),
  "hidden sheet keeps its name and data": async () => {
    const r = await readXlsx(await writeXlsx([{ name: "A", rows: [["1"]] }, { name: "_data", rows: [["x"]], hidden: true }]));
    return JSON.stringify([...(r?.keys() ?? [])]) + JSON.stringify(r?.get("_data"));
  },
  "reads an Excel-style file (shared strings, rich text, gaps)": async () => {
    const r = await readXlsx(await excelStyle());
    return JSON.stringify([...(r ?? [])]);
  },
  "demo business through a real .xlsx file and back": async () => {
    const d = generateDemoData("2026-12-11");
    const sheets = await readXlsx(await writeXlsx(toWorkbook(d, "2026-12-11")));
    let n = 0;
    const r = sheets ? fromWorkbook(sheets, () => `id-${++n}`) : { error: "unreadable" };
    return "error" in r ? r.error : String(sameBusiness(r.data, d));
  },
  "XML-illegal characters and a lone surrogate are dropped, emoji kept": () => rt([["a\u000bb\ud800c\uffffd😀\udc00"]]),
  "file with a soft line break (U+000B) in a note opens again": () => reopens(withNote("line one\u000bline two")),
  "file with control characters, U+FFFE and lone surrogates opens again": () => reopens(withNote("a\u0000b\u0008\u000c\u001f\ufffe\uffff\ud800x\udc00 end")),
  "file with an emoji across the 30 000-character chunk boundary opens again (both alignments)": async () =>
    (await Promise.all(["", "x"].map((k) => reopens(withNote(k + "😀".repeat(40_000)))))).join(),
  "numeric entity beyond Unicode or a surrogate does not crash": async () =>
    readS(await withSheet('<row r="1"><c r="A1" t="inlineStr"><is><t>a&#1114112;b&#xD800;c&#99999999999;d&#65;</t></is></c></row>')),
  "row number 500 000 000 is refused fast, not allocated": async () => String(await readXlsx(await withSheet('<row r="500000000"><c r="A1"><v>1</v></c></row>'))),
  "column beyond XFD is refused": async () => String(await readXlsx(await withSheet('<row r="1"><c r="ZZZZZ1"><v>1</v></c></row>'))),
  "many gaps in one sheet are refused (padding budget)": async () => String(await readXlsx(await withSheet(Array.from({ length: 400 }, (_, i) => `<row r="${i + 1}"><c r="XFD${i + 1}"><v>1</v></c></row>`).join("")))),
  "150 000 unclosed <row> tags read in linear time": async () => {
    const t0 = Date.now();
    await readXlsx(await withSheet('<row r="1">'.repeat(150_000)));
    return String(Date.now() - t0 < 3000);
  },
  "zip bomb (51 MB inflated) is refused": async () => String(await readXlsx(await withSheet("", [["big.bin", "a".repeat(51_000_000)]]))),
  "not a zip": async () => String(await readXlsx(new Uint8Array([80, 75, 1, 2, 3]))),
  "a zip that is not a workbook": async () => String(await readXlsx(await zip([["a.txt", "hi"]]))),
};

export const XLSX_CASES: ReadonlyArray<readonly [string, string]> = [
  ["round trip: Georgian, symbols, leading zero, numbers", JSON.stringify([["code", "name", "price"], ["01001012345", "შპს „ალფა“ <&>\"", "1.5"], ["", "two\nlines", "0"]])],
  ["control characters are dropped", '[["ab"]]'],
  ["hidden sheet keeps its name and data", '["A","_data"][["x"]]'],
  ["reads an Excel-style file (shared strings, rich text, gaps)", JSON.stringify([["Customers & co", [["name"], [], ["შპს ალფა", "", "01001012345", "12.5", "a<b"]]]])],
  ["demo business through a real .xlsx file and back", "true"],
  ["XML-illegal characters and a lone surrogate are dropped, emoji kept", JSON.stringify([["abcd😀"]])],
  ["file with a soft line break (U+000B) in a note opens again", "ok"],
  ["file with control characters, U+FFFE and lone surrogates opens again", "ok"],
  ["file with an emoji across the 30 000-character chunk boundary opens again (both alignments)", "ok,ok"],
  ["numeric entity beyond Unicode or a surrogate does not crash", JSON.stringify([["a\ufffdb\ufffdc\ufffdd" + "A"]])],
  ["row number 500 000 000 is refused fast, not allocated", "null"],
  ["column beyond XFD is refused", "null"],
  ["many gaps in one sheet are refused (padding budget)", "null"],
  ["150 000 unclosed <row> tags read in linear time", "true"],
  ["zip bomb (51 MB inflated) is refused", "null"],
  ["not a zip", "null"],
  ["a zip that is not a workbook", "null"],
];
