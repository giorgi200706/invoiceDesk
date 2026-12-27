import { expect, test, type Page } from "@playwright/test";
import type { Data } from "../src/app/store";
import { isoDaysAgo, noPageErrors, openApp, readData, sampleData } from "./helpers";

// Medium bugs found in the UI/UX test of 2026-12-27 (ADR-38). Sample data: 20261201-1 is a draft with პომიდორი.

const button = (page: Page, name: string | RegExp) => page.getByRole("main").getByRole("button", { name, exact: true });
const box = (page: Page, name: string | RegExp) => page.getByRole("main").getByRole("textbox", { name });
const total = (page: Page) => page.getByRole("main").locator("dl");
const railTo = (page: Page, name: string) => page.getByRole("navigation").getByRole("button", { name }).first().click();
async function pick(page: Page, field: string, text: string) {
  await page.getByRole("combobox", { name: field }).fill(text);
  await page.getByRole("option", { name: new RegExp(text) }).click();
}
const small = (): Data => { const d = sampleData(); return { ...d, invoices: d.invoices.slice(0, 6) }; };

test("an open new invoice takes a product's new price", async ({ page }) => {
  await openApp(page, { data: small(), hash: "new" });
  await pick(page, "Line 1: product", "პომიდორი");
  await expect(total(page)).toContainText("3,50");
  await railTo(page, "Products");
  await button(page, "Edit price: პომიდორი").click();
  await box(page, "Price ₾: პომიდორი").fill("9.99");
  await page.keyboard.press("Enter");
  await railTo(page, "New invoice");
  await expect(total(page)).toContainText("9,99");
});

test("a draft whose product was deleted can still be edited; a new invoice can't use that product", async ({ page }) => {
  const data = small();
  data.products = data.products.filter((p) => p.name !== "პომიდორი");
  await openApp(page, { data, hash: "invoice/20261201-1" });
  await button(page, "Edit").click();
  await expect(page.getByRole("combobox", { name: "Line 1: product" })).toHaveValue("პომიდორი");
  await box(page, "Note (optional)").fill("changed");
  await button(page, "Save changes").click();
  await expect(button(page, "Issue")).toBeVisible();
  expect((await readData(page))!.invoices.find((i) => i.number === "20261201-1")).toMatchObject({ note: "changed", totalTetri: 700, lines: [{ name: "პომიდორი", unit: "კგ", price: "3.50" }] });
  await railTo(page, "Invoices");
  await button(page, "Copy as new: 20261201-1").click();
  await expect(page.getByRole("combobox", { name: "Line 1: product" })).toHaveValue("");
});

test("+ New product on the invoice has the same length limits as Products", async ({ page }) => {
  await openApp(page, { data: small(), hash: "new" });
  await button(page, "+ New product").click();
  await box(page, "Description").pressSequentially("x".repeat(90));
  await expect(box(page, "Description")).toHaveValue("x".repeat(80));
  await box(page, "Unit").fill("");
  await box(page, "Unit").pressSequentially("kilogram");
  await expect(box(page, "Unit")).toHaveValue("kilogr");
});

for (const width of [1280, 375])
  test(`the form warns exactly when the sheet cuts the note (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openApp(page, { data: small(), hash: "invoice/20261201-1" });
    const warning = page.getByText("Only the first 3 lines of this note");
    const sheetCuts = () => page.locator(".invoice-sheet p.line-clamp-3").evaluate((e) => e.scrollHeight > e.clientHeight + 1);
    for (const [note, cut] of [["1\n2\n3", false], ["1\n2\n3\n4", true], ["სიტყვა ".repeat(40), false], ["სიტყვა ".repeat(90), true]] as const) {
      await button(page, "Edit").click();
      await box(page, "Note (optional)").fill(note);
      await expect(warning).toHaveCount(cut ? 1 : 0);
      await button(page, "Save changes").click();
      await expect(button(page, "Issue")).toBeVisible();
      expect(await sheetCuts()).toBe(cut);
    }
  });

test("a product name already in the list is refused, not replaced", async ({ page }) => {
  await openApp(page, { data: small(), hash: "products" });
  await box(page, "Description").fill("კიტრი");
  await box(page, "Price ₾").fill("77");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Already in your product list")).toBeVisible();
  await expect(button(page, "Add").last()).toBeDisabled();
  await box(page, "Description").fill("კიტრი დიდი");
  await button(page, "Add").last().click();
  await expect(page.getByText("Added: კიტრი დიდი")).toBeVisible();
  expect((await readData(page))!.products.map((p) => p.price)).toEqual(["3.50", "2.20", "77"]);
});

test("an invoice can't be paid in the future; one dated ahead is paid on its date", async ({ page }) => {
  const data = small();
  const ahead = isoDaysAgo(-40);
  data.invoices[2] = { ...data.invoices[2], date: isoDaysAgo(1), paidOn: undefined };
  data.invoices[4] = { ...data.invoices[4], date: ahead };
  await openApp(page, { data, hash: "invoice/20261201-3" });
  await button(page, "Mark as paid").click();
  await button(page, /^Payment date/).click();
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByRole("button", { name: "Next month" }).click();
  const days = page.locator("button[data-iso]");
  expect(await days.count()).toBeGreaterThan(27);
  await expect(page.locator("button[data-iso]:enabled")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await button(page, "Confirm payment").click();
  await page.goto("/app/?lang=en#invoice/20261201-5");
  await button(page, "Mark as paid").click();
  await button(page, "Confirm payment").click();
  const paid = Object.fromEntries((await readData(page))!.invoices.map((i) => [i.number, i.paidOn]));
  expect([paid["20261201-3"], paid["20261201-5"]]).toEqual([isoDaysAgo(0), ahead]);
});

test("a discount can't make the total 0,00", async ({ page }) => {
  await openApp(page, { data: small(), hash: "new" });
  await pick(page, "Search saved customers", "ქარვა");
  await pick(page, "Line 1: product", "პომიდორი");
  await box(page, "Custom %").fill("100");
  await button(page, "Save and view").click();
  await expect(page.getByText("The total can't be 0,00 ₾").first()).toBeVisible();
  await expect(page).toHaveURL(/#new$/);
  await box(page, "Custom %").fill("99");
  await button(page, "Save and view").click();
  await expect(page).toHaveURL(/#invoice\//);
});

test("the demo stays open through Amount in words and Tests", async ({ page }) => {
  const noErrors = noPageErrors(page);
  await openApp(page, { hash: "dashboard", query: "&demo=1" });
  const demo = page.getByText("Demo: sample data");
  await page.getByRole("navigation").getByRole("link", { name: "Amount in words" }).first().click();
  await expect(page).toHaveURL(/\/words\/?\?demo=1$/);
  await expect(demo).toBeVisible();
  await railTo(page, "Dashboard");
  await expect(page).toHaveURL(/\/app\/?\?demo=1#dashboard$/);
  await expect(demo).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: "Tests" }).first().click();
  await expect(page).toHaveURL(/\/tests\/?\?demo=1$/);
  await page.getByRole("banner").getByRole("link").first().click(); // the logo
  await expect(page).toHaveURL(/\/app\/?\?demo=1/);
  await expect(demo).toBeVisible();
  noErrors();
});

test("invoice search finds Georgian names typed in Latin; filters stay while an invoice is open", async ({ page }) => {
  await openApp(page, { data: small(), hash: "list" });
  const search = box(page, /^Search/);
  await search.fill("qarva");
  await expect(page.getByText(/^Found: 2 /)).toBeVisible();
  await search.fill("=1+1"); // plain text still works
  await expect(page.getByText(/^Found: 1 /)).toBeVisible();
  await search.fill("qarva");
  await page.getByRole("combobox", { name: "Status" }).selectOption("cancelled");
  await expect(page.getByText(/^Found: 1 /)).toBeVisible();
  for (const back of [() => button(page, "← Back").click(), () => page.goBack()]) {
    await page.getByRole("table").getByRole("button", { name: "20261201-4", exact: true }).click();
    await expect(page).toHaveURL(/#invoice\//);
    await back();
    await expect(search).toHaveValue("qarva");
    await expect(page.getByText(/^Found: 1 /)).toBeVisible();
  }
  await railTo(page, "Customers"); // another screen: a fresh list next time
  await railTo(page, "Invoices");
  await expect(search).toHaveValue("");
});

// Small bugs from the same test.

test("the invoice list says when nothing matches, and when a linked invoice doesn't exist", async ({ page }) => {
  await openApp(page, { data: small(), hash: "list" });
  const main = page.getByRole("main");
  await expect(main.getByText("Nothing found")).toHaveCount(0);
  await box(page, /^Search/).fill("zzz");
  await expect(main.getByText("Nothing found")).toBeVisible();
  await page.goto("/app/?lang=en#invoice/20269999-1");
  await expect(main.getByText("Invoice 20269999-1 was not found.")).toBeVisible();
  await page.goto("/app/?lang=en#list");
  await expect(main.getByText("was not found")).toHaveCount(0);
});

test("the product picker says when there are more than 8 results", async ({ page }) => {
  const data = small();
  data.products = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, name: `Item ${i + 1}`, unit: "h", price: "1" }));
  await openApp(page, { data, hash: "new" });
  const picker = page.getByRole("combobox", { name: "Line 1: product" });
  const more = page.getByText("More results: type to narrow the list");
  await picker.click();
  await expect(page.getByRole("option")).toHaveCount(8);
  await expect(more).toBeVisible();
  await picker.fill("Item 9");
  await expect(page.getByRole("option")).toHaveCount(1);
  await expect(more).toHaveCount(0);
});

test("dashboard: the only month isn't also the weakest; count charts have no repeated axis numbers", async ({ page }) => {
  const data = small();
  const today = isoDaysAgo(0);
  data.invoices = data.invoices.slice(1, 3).map((i) => ({ ...i, date: today }));
  data.customers = [{ ...data.customers[0], createdAt: today }];
  await openApp(page, { data, hash: "dashboard" });
  const main = page.getByRole("main");
  await expect(main.getByText(/^Best/)).toHaveCount(2); // week and month
  await expect(main.getByText(/Weakest/)).toHaveCount(0);
  const axis = await page.getByRole("img", { name: /^New customers/ }).locator('text[text-anchor="end"]').allTextContents();
  expect(axis).toEqual(["0", "1"]);
});

test("outside the app the open page is marked as current, not an app screen", async ({ page }) => {
  await openApp(page, { data: small(), hash: "new" });
  const current = page.locator('nav [aria-current="page"]');
  await expect(current).not.toHaveCount(0);
  for (const [path, name] of [["/words", "Amount in words"], ["/tests", "Tests"]]) {
    await page.goto(`${path}?lang=en&demo=1`);
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText(name);
  }
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/words?lang=ru"); // Russian labels = the page's script runs
  await page.getByRole("button", { name: "Ещё" }).click();
  await expect(page.locator('nav [aria-current="page"]:visible')).toHaveText("Сумма прописью");
});

test("discount and VAT options: arrow keys move the choice, one Tab stop, shortcuts still work", async ({ page }) => {
  const data = small();
  data.seller = { ...data.seller!, vatPayer: true } as Data["seller"];
  await openApp(page, { data, hash: "new" });
  await pick(page, "Line 1: product", "პომიდორი");
  const radio = (name: string | RegExp) => page.getByRole("radio", { name, exact: true });
  await radio("5%").click();
  await page.keyboard.press("ArrowRight");
  await expect(radio("10%")).toBeChecked();
  await expect(radio("10%")).toBeFocused();
  await expect(box(page, "Custom %")).toHaveValue("10");
  await page.keyboard.press("ArrowLeft");
  await expect(radio("5%")).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).not.toHaveAttribute("type", "radio");
  await radio("5%").focus();
  await page.keyboard.press("d");
  await expect(page).toHaveURL(/#dashboard$/);
});

test("an unknown address shows our own page, in the user's language, with a way back", async ({ page }) => {
  await openApp(page, {});
  const res = await page.goto("/no-such-page");
  expect(res!.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Open the app" }).click();
  await expect(page).toHaveURL(/\/app\/?/);
  await expect(page.locator("main h1")).toBeVisible();
});

test("the Price heading stands over its numbers", async ({ page }) => {
  await openApp(page, { data: small(), hash: "new" });
  await pick(page, "Line 1: product", "პომიდორი");
  const main = page.getByRole("main");
  const right = (text: string) => main.getByText(text, { exact: true }).first().evaluate((e) => {
    const r = document.createRange(); r.selectNodeContents(e); return Math.round(r.getBoundingClientRect().right);
  });
  expect(await right("Price ₾")).toBe(await right("× 3,50"));
});

for (const lang of ["ka", "en", "ru"])
  test(`phone tab names are not cut on a 320 px screen, and "+" is in the middle (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await openApp(page, { data: small() });
    await page.goto(`/app/?lang=${lang}#dashboard`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await page.evaluate(() => document.fonts.ready);
    const cut = await page.locator("nav span.truncate:visible").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent));
    expect(cut).toEqual([]);
    const plus = (await page.locator("nav:visible button.rounded-full").boundingBox())!;
    expect(plus.x + plus.width / 2).toBeCloseTo(160, 0);
  });

test("on phones Products opens from More, which is then marked as the open tab", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await openApp(page, { data: small() });
  const nav = page.locator("nav:visible");
  const products = nav.getByRole("button", { name: "Products", exact: true });
  await expect(nav.getByRole("button", { name: "More" })).toBeVisible();
  await expect(products).toHaveCount(0);
  await nav.getByRole("button", { name: "More" }).click();
  await products.click();
  await expect(page).toHaveURL(/#products$/);
  await expect(products).toHaveCount(0); // the menu closed
  await expect(nav.getByRole("button", { name: "More" })).toHaveClass(/text-blue-600/);
});
