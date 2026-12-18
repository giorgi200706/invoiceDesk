/**
 * Checks for the .xlsx writer/reader (Vitest + /tests). Async: zip uses the platform's streams.
 */
import { readXlsx, writeXlsx, zip } from "./xlsx";
import { fromWorkbook, toWorkbook } from "./backup";
import { sameBusiness } from "./backup.cases";
import { generateDemoData } from "./demoData";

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
  "not a zip": async () => String(await readXlsx(new Uint8Array([80, 75, 1, 2, 3]))),
  "a zip that is not a workbook": async () => String(await readXlsx(await zip([["a.txt", "hi"]]))),
};

export const XLSX_CASES: ReadonlyArray<readonly [string, string]> = [
  ["round trip: Georgian, symbols, leading zero, numbers", JSON.stringify([["code", "name", "price"], ["01001012345", "შპს „ალფა“ <&>\"", "1.5"], ["", "two\nlines", "0"]])],
  ["control characters are dropped", '[["ab"]]'],
  ["hidden sheet keeps its name and data", '["A","_data"][["x"]]'],
  ["reads an Excel-style file (shared strings, rich text, gaps)", JSON.stringify([["Customers & co", [["name"], [], ["შპს ალფა", "", "01001012345", "12.5", "a<b"]]]])],
  ["demo business through a real .xlsx file and back", "true"],
  ["not a zip", "null"],
  ["a zip that is not a workbook", "null"],
];
