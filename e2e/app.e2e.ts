import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { download, noPageErrors, openApp, readData, sampleData } from "./helpers";

// Parts B–F of the QA plan: welcome card, reminder, CSV export, ⌘K, layout widths, /tests page.

const WELCOME = "Welcome to Invoice Desk";
const TABS = ["dashboard", "new", "list", "customers", "products", "me"];

test.describe("B welcome card", () => {
  test("shows on every tab of an empty app; the X hides it for this tab session", async ({ page, context }) => {
    await openApp(page, { data: null });
    for (const tab of TABS) {
      await page.goto(`/app/?lang=en#${tab}`);
      await expect(page.getByRole("heading", { name: WELCOME }), tab).toBeVisible();
    }
    await page.getByRole("main").getByRole("button", { name: "Dismiss" }).click();
    await expect(page.getByRole("heading", { name: WELCOME })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("main").getByRole("heading", { name: "Save and continue" })).toBeVisible();
    await expect(page.getByRole("heading", { name: WELCOME })).toHaveCount(0);

    const other = await context.newPage(); // a new tab is a new session: the card is back
    await other.goto("/app/?lang=en#me");
    await expect(other.getByRole("heading", { name: WELCOME })).toBeVisible();
  });

  test("Start: fill in your details opens My details and hides the card", async ({ page }) => {
    await openApp(page, { data: null, hash: "new" });
    await page.getByRole("button", { name: "Start: fill in your details" }).click();
    await expect(page).toHaveURL(/#me$/);
    await expect(page.getByRole("heading", { name: WELCOME })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name: "My details" })).toBeFocused();
  });

  test("Try the demo opens demo mode, without the card", async ({ page }) => {
    await openApp(page, { data: null });
    await page.getByRole("button", { name: "Try the demo" }).click();
    await expect(page).toHaveURL(/demo=1/);
    await expect(page.getByRole("heading", { name: WELCOME })).toHaveCount(0);
    expect(await readData(page)).toBeNull(); // demo data stays in memory
  });

  test("never with data or in demo mode", async ({ page }) => {
    await openApp(page, { data: { ...sampleData(), invoices: [], customers: [], products: [] } }); // only a seller
    await expect(page.getByRole("heading", { name: WELCOME })).toHaveCount(0);
    await openApp(page, { data: null, query: "&demo=1" });
    await expect(page.getByRole("heading", { name: WELCOME })).toHaveCount(0);
  });
});

test.describe("C reminder banner", () => {
  test("shows with invoices and no save; Later hides it for the session", async ({ page }) => {
    await openApp(page, { data: sampleData() });
    const note = page.getByRole("note");
    await expect(note).toContainText("Last saved: never");
    await note.getByRole("button", { name: "Later" }).click();
    await expect(note).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("main").getByRole("heading", { name: "Save and continue" })).toBeVisible();
    await expect(note).toHaveCount(0);
  });

  test("not without invoices, not in demo mode", async ({ page }) => {
    await openApp(page, { data: { ...sampleData(), invoices: [] } });
    await expect(page.getByRole("note")).toHaveCount(0);
    await openApp(page, { data: null, query: "&demo=1" });
    await expect(page.getByRole("note")).toHaveCount(0);
  });
});

/** Minimal CSV reader (quotes, "" escapes) for checking the export. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") endCell();
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      endCell();
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell || row.length) {
    endCell();
    rows.push(row);
  }
  return rows;
}

test.describe("D invoice list CSV", () => {
  test("exports exactly the filtered rows (all, not one page), Georgian intact, formulas guarded", async ({ page }, info) => {
    const done = noPageErrors(page);
    await openApp(page, { data: sampleData(), hash: "list" });
    const exportCsv = () => page.getByRole("button", { name: "Export CSV" }).click();

    const all = readFileSync(await download(page, info, exportCsv, "all"), "utf8");
    expect(all.charCodeAt(0)).toBe(0xfeff); // BOM: Excel opens it as UTF-8
    const allRows = parseCsv(all.slice(1));
    expect(allRows).toHaveLength(1 + 66);
    expect(allRows.flat()).toContain("შეცდომა");
    expect(allRows.flat()).not.toContain("=1+1");
    expect(allRows.flat().some((c) => /^'=1\+1$/.test(c))).toBe(true);

    await page.getByLabel("Search (number, customer, code, product)").fill("ბულკი");
    const bulk = parseCsv(readFileSync(await download(page, info, exportCsv, "bulk"), "utf8").slice(1));
    expect(bulk).toHaveLength(1 + 60);
    expect(bulk.slice(1).every((r) => r.includes("ბულკი ბაზარი"))).toBe(true);
    done();
  });
});

test("E ⌘K palette: Save my work (Excel)", async ({ page }, info) => {
  await openApp(page, { data: sampleData(), hash: "dashboard" });
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("Save my work");
  const file = await download(page, info, () => page.keyboard.press("Enter"), "palette");
  expect(file).toMatch(/\.xlsx$/);
  await expect(page.getByRole("note")).toHaveCount(0); // counts as saved
});

test.describe("F layout and self-tests", () => {
  for (const width of [320, 375, 768, 1280]) {
    test(`no sideways scroll at ${width}px (en, ka, ru)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openApp(page, { data: null }); // empty app: welcome card shown
      for (const lang of ["en", "ka", "ru"]) {
        for (const tab of TABS) {
          await page.goto(`/app/?lang=${lang}#${tab}`);
          await expect(page.locator("main")).toBeVisible();
          const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          expect(over, `${lang} #${tab}`).toBeLessThanOrEqual(0);
        }
      }
    });
  }

  test("/tests page: every suite green, including Excel", async ({ page }) => {
    // Language pinned: without it the page follows the machine's time zone (Tbilisi → ka, CI's UTC → en).
    await page.goto("/tests?lang=en");
    await expect(page.getByText(/Excel file \(\.xlsx\)/)).toBeVisible();
    await expect(page.getByText(/All tests passed/)).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[aria-label="failed"]')).toHaveCount(0);
    await expect(page.getByText(/tests failed/)).toHaveCount(0);
  });

  test("file inputs and new buttons have names; keyboard reaches Save", async ({ page }) => {
    await openApp(page, { data: null });
    await expect(page.getByLabel("Open saved file").first()).toBeAttached();
    for (const name of ["Start: fill in your details", "Try the demo", "Save my work (Excel)"]) {
      const b = page.getByRole("main").getByRole("button", { name }).first();
      await b.focus();
      await expect(b).toBeFocused();
    }
  });
});

test("a new screen starts at its top; Back returns to the place left", async ({ page }) => {
  const data = sampleData();
  data.customers = Array.from({ length: 60 }, (_, i) => ({ ...data.customers[0], id: `c${i}`, code: `${10000000000 + i}` }));
  await openApp(page, { data, hash: "list" });
  const y = () => page.evaluate(() => window.scrollY);
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect.poll(y).toBe(900);
  await page.keyboard.press("c");
  await expect(page.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();
  expect(await y()).toBe(0);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Invoices" })).toBeVisible();
  await expect.poll(y).toBe(900);
});

test("the stamp shows the whole company name", async ({ page }) => {
  for (const name of ["შპს ქარვა", "შპს „მწვანე კალათა“", "შპს „მთაწმინდის სამზარეულო“", "ООО СТРОИТЕЛЬНАЯ КОМПАНИЯ ЮГ", "GEORGIAN WINE COMPANY EXPORTS"]) {
    const data = sampleData();
    data.invoices[1].seller = { ...data.invoices[1].seller, name };
    await openApp(page, { data });
    await page.goto("/app/?lang=en#invoice/20261201-2");
    const text = page.locator(".inv-stamp textPath");
    await expect(text).toHaveText(name);
    await page.evaluate(() => document.fonts.ready);
    const spare = await text.evaluate((el: SVGTextPathElement) =>
      document.querySelector<SVGPathElement>(el.getAttribute("href")!)!.getTotalLength() - el.getComputedTextLength());
    expect(spare, name).toBeGreaterThanOrEqual(0); // SVG drops letters that don't fit
  }
});
