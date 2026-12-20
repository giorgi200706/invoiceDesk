import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, type Page, type TestInfo } from "@playwright/test";
import type { Data, Invoice, Party } from "../src/app/store";

export const KEY = "invoice-generator:v1";
export const BACKUP_KEY = "kvitari-last-backup";
const TOOL = path.join(__dirname, "xlsx_tool.py");

const party = (p: Partial<Party> & Pick<Party, "id" | "kind" | "name" | "code">): Party =>
  ({ address: "", phone: "", email: "", iban: "", ...p });

export const seller = party({
  id: "s1", kind: "company", name: "შპს ბოსტანი", code: "204566978", address: "თბილისი, ვაკე", phone: "+995555123456",
});
const anna = party({ id: "c1", kind: "person", name: "ანა ბერიძე", code: "01001012345", phone: "599111222" });
const karva = party({ id: "c2", kind: "company", name: "შპს ქარვა", code: "405123456" });
const bulk = party({ id: "c3", kind: "company", name: "ბულკი ბაზარი", code: "305000111" });
const formula = party({ id: "c4", kind: "company", name: "=1+1", code: "206000222" }); // CSV must not run it

const inv = (n: number, buyer: Party, extra: Partial<Invoice> = {}): Invoice => ({
  number: `20261201-${n}`, date: "2026-12-01", seller, buyer,
  lines: [{ name: "პომიდორი", unit: "კგ", qty: "2", price: "3.50" }], totalTetri: 700, subtotalTetri: 700, discountPct: 0, note: "", ...extra,
});

/** A small business: one invoice in every state, a discount, 60 invoices for one customer (more than a list page). */
export function sampleData(): Data {
  const invoices: Invoice[] = [
    inv(1, anna, { status: "draft" }),
    inv(2, karva),
    inv(3, anna, { paidOn: "2026-12-05" }),
    inv(4, karva, { cancelledOn: "2026-12-06", cancelReason: "შეცდომა", totalTetri: 0 }),
    inv(5, anna, { lines: [{ name: "კიტრი", unit: "კგ", qty: "10", price: "2.20" }], subtotalTetri: 2200, discountPct: 10, totalTetri: 1980 }),
    inv(6, formula),
    ...Array.from({ length: 60 }, (_, i) => inv(7 + i, bulk)),
  ];
  return {
    seller,
    customers: [anna, karva, bulk, formula],
    products: [
      { id: "p1", name: "პომიდორი", unit: "კგ", price: "3.50", createdAt: "2026-12-01" },
      { id: "p2", name: "კიტრი", unit: "კგ", price: "2.20", createdAt: "2026-12-01" },
    ],
    invoices,
    counter: 70, // above the highest number on purpose: a restore must keep it
  };
}

/** Opens the app with exactly this localStorage (no data = empty app). */
export async function openApp(page: Page, opts: { data?: Data | null; lastBackup?: string; hash?: string; query?: string } = {}) {
  await page.goto(`/app/?lang=en${opts.query ?? ""}#${opts.hash ?? "me"}`);
  await page.evaluate(({ key, data, bk, last }) => {
    localStorage.clear();
    sessionStorage.clear();
    if (data) localStorage.setItem(key, JSON.stringify(data));
    if (last) localStorage.setItem(bk, last);
  }, { key: KEY, data: opts.data ?? null, bk: BACKUP_KEY, last: opts.lastBackup });
  await page.reload();
  await expect(page.locator("main h1, main h2").first()).toBeVisible();
}

export const readData = (page: Page): Promise<Data | null> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);

/** Runs `click` and saves the download it starts. */
export async function download(page: Page, info: TestInfo, click: () => Promise<unknown>, name = "file"): Promise<string> {
  const [dl] = await Promise.all([page.waitForEvent("download"), click()]);
  const file = info.outputPath(`${name}-${dl.suggestedFilename()}`);
  await dl.saveAs(file);
  return file;
}

export const saveButton = (page: Page) => page.getByRole("main").getByRole("button", { name: "Save my work (Excel)" }).first();
export const saveWork = (page: Page, info: TestInfo, name?: string) => download(page, info, () => saveButton(page).click(), name);

/** Picks a file in "Open saved file" (the first one on the page: welcome card, else the My data card). */
export const openFile = (page: Page, file: string) => page.getByRole("main").getByLabel("Open saved file").first().setInputFiles(file);

export const confirmButton = (page: Page) => page.getByRole("button", { name: "Replace my data" });

export const py = (...args: string[]) => execFileSync("python3", ["-I", TOOL, ...args], { encoding: "utf8" });
export type Inspect = { sheets: Record<string, { state: string; rows: unknown[][]; types: string[][] }> };
export const inspectXlsx = (file: string): Inspect => JSON.parse(py("inspect", file));
export function editXlsx(src: string, info: TestInfo, ops: object[], name = "edited.xlsx"): string {
  const out = info.outputPath(name);
  py("edit", src, out, JSON.stringify(ops));
  return out;
}

/** Fails the test on any uncaught page error. Call at the start of a test. */
export function noPageErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return () => expect(errors, "uncaught page errors").toEqual([]);
}

export const isoDaysAgo = (n: number) => {
  const d = new Date(Date.now() - n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
