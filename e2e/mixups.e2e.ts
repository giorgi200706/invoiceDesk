import { expect, test, type Page } from "@playwright/test";
import type { Data } from "../src/app/store";
import { noPageErrors, openApp, readData, seller } from "./helpers";

// Work must never be lost, or end up on another customer or invoice, without the user being asked.

const customer = (id: string, name: string, code: string, email: string) =>
  ({ id, kind: "company" as const, name, code, address: "", phone: "", email, iban: "" });
const anna = customer("c1", "Anna LLC", "405000001", "anna@example.com");
const karva = customer("c2", "Karva LLC", "405000002", "karva@example.com");
const invoice = (n: number, buyer: typeof anna, draft = false) => ({
  number: `20261201-${n}`, date: "2026-12-01", seller, buyer, lines: [{ name: "Design", unit: "h", qty: "2", price: "50" }],
  totalTetri: 10000, subtotalTetri: 10000, discountPct: 0, note: "", ...(draft ? { status: "draft" as const } : {}),
});
const start = (): Data => ({
  seller,
  customers: [anna, karva],
  products: [{ id: "p1", name: "Design", unit: "h", price: "50" }],
  invoices: [invoice(1, anna, true), invoice(2, karva), invoice(3, anna), invoice(4, karva, true)],
  counter: 4,
});

const button = (page: Page, name: string | RegExp) => page.getByRole("main").getByRole("button", { name, exact: true });
const box = (page: Page, name: string | RegExp) => page.getByRole("main").getByRole("textbox", { name });
const customers = async (page: Page) => (await readData(page))!.customers.map((c) => `${c.name} ${c.code} ${c.email}`).sort();
async function pick(page: Page, field: string, text: string) {
  await page.getByRole("combobox", { name: field }).fill(text);
  await page.getByRole("option", { name: new RegExp(text) }).click();
}
/** ⌘K → an invoice, without leaving the invoice screen. */
async function jumpTo(page: Page, number: string) {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("dialog").getByRole("combobox").fill(number);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`#invoice/${number}$`));
}
/** Answers the next question and checks that there was one. */
function answer(page: Page, accept: boolean) {
  const asked = page.waitForEvent("dialog").then((d) => (accept ? d.accept() : d.dismiss()));
  return () => asked;
}

test("1: a picked customer given another name and code becomes a new customer; deleting it leaves the first", async ({ page }) => {
  const noErrors = noPageErrors(page);
  await openApp(page, { data: start(), hash: "new" });
  await pick(page, "Search saved customers", "Karva");
  await box(page, /^Company name/).fill("New LLC");
  await box(page, /^Tax ID/).fill("405000003");
  await pick(page, "Line 1: product", "Design");
  await button(page, "Save and view").click();
  await expect(page).toHaveURL(/-5$/);
  const d = (await readData(page))!;
  expect(new Set(d.customers.map((c) => c.id)).size).toBe(3);

  await page.goto("/app/?lang=en#customers");
  const asked = answer(page, true);
  await button(page, "Delete: New LLC").click();
  await asked();
  await expect(button(page, "Delete: New LLC")).toHaveCount(0);
  expect((await customers(page)).map((c) => c.split(" ")[0])).toEqual(["Anna", "Karva"]);
  noErrors();
});

test("2: Send to client follows the open invoice", async ({ page }) => {
  await openApp(page, { data: start(), hash: "invoice/20261201-2" });
  await button(page, "Send to client").click();
  await expect(box(page, "Client e-mail")).toHaveValue("karva@example.com");
  await jumpTo(page, "20261201-3");
  await expect(box(page, "Client e-mail")).toHaveCount(0);
  await button(page, "Send to client").click();
  await expect(box(page, "Client e-mail")).toHaveValue("anna@example.com");
  await expect(page.getByRole("link", { name: "Open in Gmail" })).toHaveAttribute("href", /to=anna%40example\.com/);
});

test("3: an open Cancel or Issue step closes when another invoice opens", async ({ page }) => {
  await openApp(page, { data: start(), hash: "invoice/20261201-2" });
  await button(page, "Cancel invoice").click();
  await box(page, /Why cancel/).fill("Karva's reason");
  await jumpTo(page, "20261201-3");
  await expect(box(page, /Why cancel/)).toHaveCount(0);
  await button(page, "Cancel invoice").click();
  await expect(box(page, /Why cancel/)).toHaveValue("");

  await jumpTo(page, "20261201-1");
  await button(page, "Issue").click();
  await expect(button(page, "Issue invoice")).toBeVisible();
  await jumpTo(page, "20261201-4");
  await expect(button(page, "Issue")).toBeVisible();
  await expect(button(page, "Issue invoice")).toHaveCount(0);
});

test.describe("phone", () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true });

  test("4: the number pad fills the field without Insert, and the first digit replaces the old value", async ({ page }) => {
    await openApp(page, { data: start(), hash: "new" });
    await pick(page, "Line 1: product", "Design");
    const qty = box(page, "Quantity, line 1");
    const pad = page.getByRole("dialog", { name: "Calculator" });
    const press = async (...keys: string[]) => { for (const k of keys) await pad.getByRole("button", { name: k, exact: true }).tap(); };
    await qty.tap();
    await press("5");
    await page.getByRole("heading", { name: "Products / services" }).tap();
    await expect(pad).toHaveCount(0);
    await expect(qty).toHaveValue("5");
    // still a calculator: an operator continues from the old value, half an expression keeps the last result
    await qty.tap();
    await press("Multiply");
    await expect(qty).toHaveValue("5");
    await press("3");
    await expect(qty).toHaveValue("15");
    await press("Clear");
    await expect(qty).toHaveValue("");
    await press("1", "2", "Decimal comma", "5", "Insert");
    await expect(qty).toHaveValue("12,5");

    await page.goto("/app/?lang=en#products");
    await button(page, "Edit price: Design").tap();
    await press("9");
    await page.getByRole("heading", { level: 1 }).tap();
    await page.getByRole("listitem").getByRole("button", { name: "Save", exact: true }).tap();
    await expect.poll(async () => (await readData(page))!.products[0].price).toBe("9");
  });
});

test("5: typing in a clicked quantity replaces the 1; a second click places the caret", async ({ page }) => {
  await openApp(page, { data: start(), hash: "new" });
  const qty = box(page, "Quantity, line 1");
  await qty.click();
  await page.keyboard.type("5");
  await expect(qty).toHaveValue("5");
  await qty.click();
  await page.keyboard.press("End");
  await page.keyboard.type("0");
  await expect(qty).toHaveValue("50");
});

test("6: a new buyer can't take another customer's ID code; the same customer typed again keeps the e-mail", async ({ page }) => {
  await openApp(page, { data: start(), hash: "new" });
  const before = await customers(page);
  await box(page, /^Company name/).fill("Other LLC");
  await box(page, /^Tax ID/).fill(karva.code);
  await pick(page, "Line 1: product", "Design");
  await button(page, "Save and view").click();
  await expect(page.getByText("A customer with this ID code already exists")).toBeVisible();
  await expect(page).toHaveURL(/#new$/);
  expect(await customers(page)).toEqual(before);

  await box(page, /^Company name/).fill(karva.name);
  await button(page, "Save and view").click();
  await expect(page).toHaveURL(/-5$/);
  expect(await customers(page)).toEqual(before);
});

test("7: Copy as new and Start over ask before replacing a half-filled invoice", async ({ page }) => {
  await openApp(page, { data: start(), hash: "new" });
  await box(page, "Note (optional)").fill("my work");
  await page.keyboard.press("Tab");
  await page.goto("/app/?lang=en#list");
  let asked = answer(page, false);
  await button(page, "Copy as new: 20261201-2").click();
  await asked();
  await expect(page).toHaveURL(/#list$/);
  await page.goto("/app/?lang=en#new");
  asked = answer(page, false);
  await button(page, "Start over").click();
  await asked();
  await expect(box(page, "Note (optional)")).toHaveValue("my work");
  asked = answer(page, true);
  await button(page, "Start over").click();
  await asked();
  await expect(box(page, "Note (optional)")).toHaveValue("");
  await page.goto("/app/?lang=en#list");
  await button(page, "Copy as new: 20261201-2").click(); // nothing to lose: no question
  await expect(box(page, /^Company name/)).toHaveValue("Karva LLC");
});

test("7: draft edits survive a shortcut, Back and a reload, until saved or cancelled", async ({ page }) => {
  await openApp(page, { data: start(), hash: "invoice/20261201-1" });
  const note = box(page, "Note (optional)");
  await button(page, "Edit").click();
  await note.fill("edited");
  await page.getByRole("radio", { name: "5%", exact: true }).click();
  await page.keyboard.press("c");
  await expect(page).toHaveURL(/#customers$/);
  await page.goBack();
  await expect(note).toHaveValue("edited");
  await page.reload();
  await expect(note).toHaveValue("edited"); // the editor, not the sheet: the draft can't be issued without the edits
  await button(page, "Save changes").click();
  await expect(button(page, "Issue")).toBeVisible();
  expect((await readData(page))!.invoices.find((i) => i.number === "20261201-1")).toMatchObject({ note: "edited", discountPct: 5 });

  await button(page, "Edit").click();
  await note.fill("dropped");
  await button(page, "Cancel").click();
  await page.reload();
  await expect(button(page, "Issue")).toBeVisible();
  await button(page, "Edit").click();
  await expect(note).toHaveValue("edited");
});

test("7: My details and a customer form survive leaving the screen", async ({ page }) => {
  await openApp(page, { data: start(), hash: "me" });
  await box(page, "Address").fill("New street 1");
  await page.getByRole("navigation").getByRole("button", { name: "Customers" }).first().click();
  await button(page, "Edit: Karva LLC").click();
  await box(page, "Address").fill("Karva street 2");
  const asked = answer(page, false);
  await button(page, "Edit: Anna LLC").click(); // would replace the open form
  await asked();
  await page.getByRole("navigation").getByRole("button", { name: "My details" }).first().click();
  await expect(box(page, "Address")).toHaveValue("New street 1");
  await expect(page.getByText("Not saved yet")).toBeVisible();
  await button(page, "Save").click();
  await expect(page.getByText("Not saved yet")).toHaveCount(0);
  await page.getByRole("navigation").getByRole("button", { name: "Customers" }).first().click();
  await expect(box(page, "Address")).toHaveValue("Karva street 2");
  await button(page, "Save").click();
  await expect(box(page, "Address")).toHaveCount(0);
  const d = (await readData(page))!;
  expect([d.seller!.address, d.customers.find((c) => c.id === "c2")!.address]).toEqual(["New street 1", "Karva street 2"]);
});

// Serious bugs from the second test of 2026-12-27 (ADR-40).

test("an older copy of a customer on an invoice never brings the old contacts back", async ({ page }) => {
  await openApp(page, { data: start(), hash: "new" });
  await pick(page, "Search saved customers", "Anna");
  await pick(page, "Line 1: product", "Design");
  await page.goto("/app/?lang=en#customers");
  await button(page, "Edit: Anna LLC").click();
  await box(page, "E-mail").fill("new@example.com");
  await button(page, "Save").click();
  const annaNow = async () => (await customers(page)).find((c) => c.includes(anna.code));
  const kept = `Anna LLC ${anna.code} new@example.com`;

  await page.goto("/app/?lang=en#new"); // the form left open
  await button(page, "Save and view").click();
  await expect(page).toHaveURL(/-5$/);
  expect(await annaNow()).toBe(kept);
  await page.goto("/app/?lang=en#list");
  await button(page, "Copy as new: 20261201-3").click();
  await button(page, "Save and view").click();
  await expect(page).toHaveURL(/-6$/);
  expect(await annaNow()).toBe(kept);
  await page.goto("/app/?lang=en#invoice/20261201-1"); // an old draft
  await button(page, "Edit").click();
  await box(page, "Note (optional)").fill("x");
  await button(page, "Save changes").click();
  await expect(button(page, "Issue")).toBeVisible();
  expect(await annaNow()).toBe(kept);
  await button(page, "Edit").click(); // typed on the invoice: that still updates the customer
  await box(page, "E-mail").fill("typed@example.com");
  await button(page, "Save changes").click();
  await expect(button(page, "Issue")).toBeVisible();
  expect(await annaNow()).toBe(`Anna LLC ${anna.code} typed@example.com`);
});

test("another customer's name and code typed over a picked one doesn't replace their e-mail", async ({ page }) => {
  await openApp(page, { data: start(), hash: "new" });
  const before = await customers(page);
  await pick(page, "Search saved customers", "Karva");
  await box(page, /^Company name/).fill(anna.name);
  await box(page, /^Tax ID/).fill(anna.code);
  await pick(page, "Line 1: product", "Design");
  await button(page, "Save and view").click();
  await expect(page).toHaveURL(/-5$/);
  expect(await customers(page)).toEqual(before);
});

test("an edit open here never overwrites what another tab saved or deleted", async ({ page, context }) => {
  await openApp(page, { data: start(), hash: "customers" });
  const other = await context.newPage();
  other.on("dialog", (d) => d.accept());
  await other.goto("/app/?lang=en#customers");

  await button(page, "Edit: Karva LLC").click();
  await box(page, "Address").fill("old edit");
  await button(other, "Edit: Karva LLC").click();
  await box(other, "E-mail").fill("fresh@example.com");
  await button(other, "Save").click();
  await expect(box(page, "Address")).toHaveCount(0);
  await page.reload();
  await expect(button(page, "Edit: Karva LLC")).toBeVisible();
  await expect(box(page, "Address")).toHaveCount(0);
  await button(page, "Edit: Karva LLC").click();
  await expect(box(page, "E-mail")).toHaveValue("fresh@example.com");
  await button(other, "Delete: Karva LLC").click();
  await expect(box(page, "Address")).toHaveCount(0);

  await page.goto("/app/?lang=en#invoice/20261201-1");
  await button(page, "Edit").click();
  await box(page, "Note (optional)").fill("old edit");
  await other.goto("/app/?lang=en#invoice/20261201-1");
  await button(other, "Edit").click();
  await box(other, "Note (optional)").fill("newer");
  await button(other, "Save changes").click();
  await expect(box(page, "Note (optional)")).toHaveValue("newer"); // still the editor, from what is saved now
});

test("Cancel drops a draft's edits also after a reload", async ({ page }) => {
  await openApp(page, { data: start(), hash: "invoice/20261201-1" });
  await button(page, "Edit").click();
  await box(page, "Note (optional)").fill("typed");
  await page.reload();
  await expect(box(page, "Note (optional)")).toHaveValue("typed");
  await button(page, "Cancel").click();
  await expect(button(page, "Issue")).toBeVisible();
  await button(page, "Edit").click();
  await expect(box(page, "Note (optional)")).toHaveValue("");
});
