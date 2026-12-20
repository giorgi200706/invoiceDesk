import { writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import {
  confirmButton, download, editXlsx, inspectXlsx, isoDaysAgo, noPageErrors, openApp, openFile, py, readData, sampleData, saveWork,
} from "./helpers";

// Part A of the QA plan: the Excel backup (ADR-25, ADR-26).

const EDITED = "Invoice rows were changed in Excel";

test("A1 save: sheets, hidden _data, Georgian, numbers, leading zeros, last saved", async ({ page }, info) => {
  const done = noPageErrors(page);
  await openApp(page, { data: sampleData() });
  await expect(page.getByRole("note")).toContainText("Save it to an Excel file");
  await expect(page.getByRole("main").getByText("Last saved: never", { exact: true })).toBeVisible();

  const file = await saveWork(page, info);
  expect(file).toMatch(/invoice-desk-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const { sheets } = inspectXlsx(file);
  expect(Object.keys(sheets)).toEqual(["Invoices", "Lines", "Customers", "Products", "My details", "_data"]);
  for (const name of ["Invoices", "Lines", "Customers", "Products", "My details"]) expect(sheets[name].state, name).toBe("visible");
  expect(sheets._data.state).toBe("hidden");

  const inv = sheets.Invoices;
  const total = (inv.rows[0] as string[]).indexOf("total");
  expect(inv.rows[5][total]).toBe(19.8); // the discounted invoice
  expect(inv.types.slice(1).every((r) => r[total] === "float" || r[total] === "int")).toBe(true);
  expect(sheets.Customers.rows[1]).toEqual(expect.arrayContaining(["ანა ბერიძე", "01001012345", "599111222"]));
  expect(sheets.Customers.types[1][2]).toBe("str");
  expect(sheets.Products.rows[1].slice(0, 3)).toEqual(["პომიდორი", "კგ", 3.5]);
  expect(sheets["My details"].rows).toContainEqual(["name", "შპს ბოსტანი"]);

  await expect(page.getByRole("main").getByText("Last saved: today", { exact: true })).toBeVisible();
  await expect(page.getByRole("note")).toHaveCount(0);
  done();
});

test("A2 round trip: clear storage, welcome card, open, everything back, counter kept", async ({ page }, info) => {
  const done = noPageErrors(page);
  const data = sampleData();
  await openApp(page, { data });
  const file = await saveWork(page, info);

  await openApp(page, { data: null });
  await expect(page.getByRole("heading", { name: "Welcome to Invoice Desk" })).toBeVisible();
  await openFile(page, file);
  await expect(page.getByRole("group")).toContainText("invoices 66, customers 4, products 2");
  await confirmButton(page).click(); // empty app: no safety copy to download
  await expect(page.getByRole("heading", { name: "Welcome to Invoice Desk" })).toHaveCount(0);

  const back = (await readData(page))!;
  expect(back.invoices).toEqual(data.invoices);
  expect(back.counter).toBe(70);
  expect(back.seller).toEqual(data.seller);
  expect(back.customers.map((c) => [c.name, c.code, c.phone])).toEqual(data.customers.map((c) => [c.name, c.code, c.phone]));
  expect(back.products.map((p) => [p.name, p.unit, Number(p.price)])).toEqual(data.products.map((p) => [p.name, p.unit, Number(p.price)])); // Excel keeps 3.50 as the number 3.5

  await page.goto("/app/?lang=en#new");
  await expect(page.getByText(/Number: \d{8}-71$/)).toBeVisible(); // next number continues the old counter
  done();
});

test.describe("A3 file edited in another program (openpyxl)", () => {
  let file = "";
  test.beforeEach(async ({ page }, info) => {
    await openApp(page, { data: sampleData() });
    file = await saveWork(page, info, "orig");
    await openApp(page, { data: null }); // restore into an empty app: no safety download in the way
  });

  test("phone change, new customer, new product come in", async ({ page }, info) => {
    const f = editXlsx(file, info, [
      { set: ["Customers", "E2", "+995 599 000 111"] },
      { append: ["Customers", ["person", "ახალი კლიენტი", "12345678901", "", "", "", "", ""]] },
      { append: ["Products", ["ბადრიჯანი", "კგ", 4.5, ""]] },
    ]);
    await openFile(page, f);
    await expect(page.getByRole("group")).toContainText("customers 5, products 3");
    await confirmButton(page).click();
    const d = (await readData(page))!;
    expect(d.customers[0].phone).toBe("+995 599 000 111");
    expect(d.customers.map((c) => c.name)).toContain("ახალი კლიენტი");
    expect(d.products.find((p) => p.name === "ბადრიჯანი")?.price).toBe("4.5");
  });

  test("bad code, duplicate code, price 0: listed, left out, rest imports", async ({ page }, info) => {
    const f = editXlsx(file, info, [
      { append: ["Customers", ["company", "ცუდი კოდი", "123", "", "", "", "", ""]] },
      { append: ["Customers", ["person", "დუბლიკატი", "01001012345", "", "", "", "", ""]] },
      { append: ["Products", ["უფასო", "ც", 0, ""]] },
    ]);
    await openFile(page, f);
    const group = page.getByRole("group");
    await expect(group).toContainText("3 rows will be left out:");
    await expect(group).toContainText("Customers, row 6");
    await expect(group).toContainText("Customers, row 7: same ID code / name as a row above");
    await expect(group).toContainText("Products / services, row 4: Price must be a number greater than 0");
    await confirmButton(page).click();
    const d = (await readData(page))!;
    expect(d.customers).toHaveLength(4);
    expect(d.products).toHaveLength(2);
  });

  test("invalid My details code refuses the whole file", async ({ page }, info) => {
    await openFile(page, editXlsx(file, info, [{ set: ["My details", "B4", "12"] }]));
    await expect(page.getByRole("main").getByRole("alert")).toContainText("My details in the file are not valid");
    expect(await readData(page)).toBeNull();
  });

  for (const [name, ops] of [
    ["changed invoice total", [{ set: ["Invoices", "H2", 999] }]],
    ["changed line qty", [{ set: ["Lines", "E2", 5] }]],
    ["deleted invoice row", [{ delete_row: ["Invoices", 3] }]],
  ] as const) {
    test(`${name} is refused`, async ({ page }, info) => {
      await openFile(page, editXlsx(file, info, [...ops]));
      await expect(page.getByRole("main").getByRole("alert")).toContainText(EDITED);
      expect(await readData(page)).toBeNull();
    });
  }

  test("open + re-save without changes still imports", async ({ page }, info) => {
    await openFile(page, editXlsx(file, info, []));
    await expect(page.getByRole("group")).toContainText("invoices 66");
    await confirmButton(page).click();
    expect((await readData(page))!.invoices).toHaveLength(66);
  });
});

test.describe("A4 bad files: clear error, nothing changed, no crash", () => {
  const files: [string, (p: string) => void][] = [
    ["text renamed to xlsx", (p) => writeFileSync(p, "hello, not a spreadsheet")],
    ["unrelated xlsx", (p) => void py("random", p)],
    ["empty file", (p) => writeFileSync(p, "")],
    ["huge file (40 MB of zeros)", (p) => writeFileSync(p, Buffer.alloc(40 * 1024 * 1024))],
  ];
  for (const [name, make] of files) {
    test(name, async ({ page }, info) => {
      const done = noPageErrors(page);
      const data = sampleData();
      await openApp(page, { data });
      const f = info.outputPath("bad.xlsx");
      make(f);
      await openFile(page, f);
      await expect(page.getByRole("main").getByRole("alert")).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole("button", { name: "Replace my data" })).toHaveCount(0);
      expect(await readData(page)).toEqual(data);
      done();
    });
  }
});

// Regression: the welcome card unmounts on restore, so it must show the success message itself.
test("A2b restore from the welcome card says it worked", async ({ page }, info) => {
  await openApp(page, { data: sampleData() });
  const file = await saveWork(page, info);
  await openApp(page, { data: null });
  await openFile(page, file);
  await confirmButton(page).click();
  await expect(page.getByRole("main").getByRole("status").filter({ hasText: "Your work is back." })).toHaveText("Your work is back."); // other (empty) status regions may exist
});

test("A5 restore over data: safety copy first, Cancel changes nothing", async ({ page }, info) => {
  const done = noPageErrors(page);
  const data = sampleData();
  await openApp(page, { data });
  const file = await saveWork(page, info, "full");

  const small = { ...data, invoices: data.invoices.slice(0, 2), counter: 2 };
  await openApp(page, { data: small });
  await openFile(page, file);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmButton(page)).toHaveCount(0);
  expect(await readData(page)).toEqual(small);

  await openFile(page, file);
  const safety = await download(page, info, () => confirmButton(page).click(), "safety");
  const kept = inspectXlsx(safety).sheets.Invoices.rows;
  expect(kept).toHaveLength(1 + 2); // the data that was there before, not the file being opened
  await expect(page.getByRole("main").getByRole("status").filter({ hasText: "Your work is back." })).toHaveText("Your work is back."); // other (empty) status regions may exist
  expect((await readData(page))!.invoices).toHaveLength(66);
  done();
});

test("A6 old JSON backup restores; version 99 is refused", async ({ page }, info) => {
  const data = sampleData();
  const json = (version: number) => {
    const f = info.outputPath(`backup-v${version}.json`);
    writeFileSync(f, JSON.stringify({ app: "invoice-desk", version, exportedAt: "2026-12-10", data }));
    return f;
  };
  await openApp(page, { data: null });
  await openFile(page, json(99));
  await expect(page.getByRole("main").getByRole("alert")).toContainText("newer version");
  expect(await readData(page)).toBeNull();

  await openFile(page, json(1));
  await expect(page.getByRole("group")).toContainText("invoices 66");
  await confirmButton(page).click();
  expect(await readData(page)).toEqual(data);
});

test("reminder respects last backup date", async ({ page }) => {
  await openApp(page, { data: sampleData(), lastBackup: isoDaysAgo(8) });
  await expect(page.getByRole("note")).toContainText("8 days ago");
  await openApp(page, { data: sampleData(), lastBackup: isoDaysAgo(2) });
  await expect(page.getByRole("note")).toHaveCount(0);
});
