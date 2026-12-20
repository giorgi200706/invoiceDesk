import { expect, test } from "@playwright/test";
import { noPageErrors, openApp, sampleData } from "./helpers";

// Keyboard and screen-reader basics: page titles, skip link, focus after a step that removes the focused button.

test.describe("document title follows the screen and the UI language", () => {
  const titles: [string, string][] = [
    ["dashboard", "Dashboard · Invoice Desk"],
    ["new", "New invoice · Invoice Desk"],
    ["list", "Invoices · Invoice Desk"],
    ["customers", "Customers · Invoice Desk"],
    ["products", "Products / services · Invoice Desk"],
    ["me", "My details · Invoice Desk"],
    ["invoice/20261201-2", "Invoice 20261201-2 · Invoice Desk"],
  ];
  for (const [hash, title] of titles) {
    test(`#${hash}`, async ({ page }) => {
      await openApp(page, { data: sampleData(), hash });
      await expect(page).toHaveTitle(title);
    });
  }

  test("changes with the language", async ({ page }) => {
    await openApp(page, { data: sampleData(), hash: "customers" });
    await page.goto("/app/?lang=ru#customers");
    await expect(page).toHaveTitle(/ · Invoice Desk$/);
    expect(await page.title()).not.toContain("Customers");
  });
});

test("skip link is the first tab stop, shows on focus and moves focus into the page", async ({ page }) => {
  await openApp(page, { data: sampleData(), hash: "customers" });
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#customers$/); // the hash is the route: it must not change
  await expect(page.locator("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("main").locator(":focus")).toHaveCount(1); // the next Tab lands inside the page, after the header
});

test("deleting a customer or product keeps keyboard focus on the page", async ({ page }) => {
  const done = noPageErrors(page);
  page.on("dialog", (d) => d.accept());
  await openApp(page, { data: sampleData(), hash: "customers" });
  await page.getByRole("button", { name: "Delete: ბულკი ბაზარი" }).click();
  await expect(page.getByRole("button", { name: "+ New customer" })).toBeFocused();
  await page.goto("/app/?lang=en#products");
  await page.getByRole("button", { name: "Delete: კიტრი" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Products / services" })).toBeFocused();
  done();
});

test("\"Correct\" opens the replacement draft in the editor with focus on its heading", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await openApp(page, { data: sampleData(), hash: "invoice/20261201-2" });
  await page.getByRole("button", { name: "Correct" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Edit draft / })).toBeFocused();
});

test("/tests: every scrolling table is a keyboard-reachable region", async ({ page }) => {
  await page.goto("/tests?lang=en");
  await expect(page.getByText(/All tests passed/)).toBeVisible({ timeout: 20_000 });
  const n = await page.locator(".overflow-x-auto").count();
  expect(n).toBeGreaterThan(5);
  await expect(page.locator('.overflow-x-auto[role="region"][tabindex="0"][aria-label]')).toHaveCount(n);
});
