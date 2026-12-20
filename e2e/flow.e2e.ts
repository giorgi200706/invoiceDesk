import { expect, test, type Page } from "@playwright/test";
import { noPageErrors, openApp, readData, seller } from "./helpers";
import type { Data } from "../src/app/store";

// The product's main path: make an invoice, issue it, get paid, fix a mistake with "Correct".

const buyer = { id: "c1", kind: "company" as const, name: "Buyer LLC", code: "405123456", address: "", phone: "", email: "", iban: "" };
const start = (): Data => ({
  seller,
  customers: [buyer],
  products: [{ id: "p1", name: "Design", unit: "h", price: "50" }],
  invoices: [],
  counter: 0,
});

const main = (page: Page) => page.getByRole("main");

async function makeInvoice(page: Page, qty: string) {
  await page.getByRole("combobox", { name: "Search saved customers" }).fill("Buyer");
  await page.getByRole("option", { name: /Buyer LLC/ }).click();
  await page.getByRole("combobox", { name: "Line 1: product" }).fill("Des");
  await page.getByRole("option", { name: /Design/ }).click();
  await page.getByRole("textbox", { name: "Quantity, line 1" }).fill(qty);
  await page.keyboard.press("Escape"); // closes the number pad
}

test("new invoice → issue → paid; Correct saves the replacement draft at once", async ({ page }) => {
  const noErrors = noPageErrors(page);
  await openApp(page, { data: start(), hash: "new" });

  await makeInvoice(page, "3");
  await main(page).getByRole("button", { name: "Save and view" }).click();
  await expect(page).toHaveURL(/#invoice\/\d{8}-1$/);
  await expect(main(page).getByText("150,00").first()).toBeVisible(); // 3 h × 50 ₾
  let d = await readData(page);
  expect(d?.invoices).toHaveLength(1);
  expect(d?.invoices[0]).toMatchObject({ status: "draft", totalTetri: 15000 });

  // Issue: confirm step, then the invoice is locked
  await main(page).getByRole("button", { name: "Issue", exact: true }).click();
  await main(page).getByRole("button", { name: "Issue invoice" }).click();
  await expect(main(page).getByRole("button", { name: "Mark as paid" })).toBeVisible();
  await expect(main(page).getByRole("button", { name: "Edit" })).toHaveCount(0);
  d = await readData(page);
  expect(d?.invoices[0].status).toBeUndefined(); // issued

  // Paid
  await main(page).getByRole("button", { name: "Mark as paid" }).click();
  await main(page).getByRole("button", { name: "Confirm payment" }).click();
  d = await readData(page);
  expect(d?.invoices[0].paidOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  // Correct: the original is cancelled and the replacement draft is already saved (survives a reload)
  page.once("dialog", (dlg) => dlg.accept());
  await main(page).getByRole("button", { name: "Correct" }).click();
  await expect(page).toHaveURL(/#invoice\/\d{8}-2$/);
  await page.reload();
  d = await readData(page);
  const [orig, fix] = [d!.invoices.find((i) => i.number.endsWith("-1"))!, d!.invoices.find((i) => i.number.endsWith("-2"))!];
  expect(orig.cancelledOn).toBeTruthy();
  expect(fix).toMatchObject({ status: "draft", corrects: orig.number, totalTetri: 15000 });
  expect(d!.counter).toBe(2);

  // Dashboard counts only live, issued invoices: the cancelled one is 0 and the draft isn't income yet
  await page.goto("/app/?lang=en#dashboard");
  await expect(main(page).getByText("Drafts")).toBeVisible();
  noErrors();
});

test("the form refuses a total over 999 999 999,99 and a line worth 0,00", async ({ page }) => {
  const data = start();
  data.products.push({ id: "p2", name: "Expensive", unit: "pc", price: "999999999.99" }, { id: "p3", name: "Tiny", unit: "g", price: "0.01" });
  await openApp(page, { data, hash: "new" });

  await page.getByRole("combobox", { name: "Search saved customers" }).fill("Buyer");
  await page.getByRole("option", { name: /Buyer LLC/ }).click();
  await page.getByRole("combobox", { name: "Line 1: product" }).fill("Expen");
  await page.getByRole("option", { name: /Expensive/ }).click();
  await page.getByRole("textbox", { name: "Quantity, line 1" }).fill("2");
  await page.keyboard.press("Escape");
  await main(page).getByRole("button", { name: "Save and view" }).click();
  await expect(page).toHaveURL(/#new$/);
  expect((await readData(page))?.invoices).toHaveLength(0);

  await page.getByRole("combobox", { name: "Line 1: product" }).fill("Tiny");
  await page.getByRole("option", { name: /Tiny/ }).click();
  await page.getByRole("textbox", { name: "Quantity, line 1" }).fill("0,001");
  await page.keyboard.press("Escape");
  await main(page).getByRole("button", { name: "Save and view" }).click();
  await expect(page).toHaveURL(/#new$/);
  expect((await readData(page))?.invoices).toHaveLength(0);
});
