import { expect, test } from "@playwright/test";
import { firebaseConfig } from "../src/lib/firebaseConfig";
import { noPageErrors, openApp, sampleData } from "./helpers";

// Optional Google sign-in. Google's own window can't be automated, so these tests stop at the button that opens it.

test("without a Firebase config there is no sign-in link", async ({ page }) => {
  test.skip(!!firebaseConfig, "Firebase is configured");
  await openApp(page, { data: sampleData() });
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
});

test("sign-in is optional: Firebase loads only on the sign-in page, which also leads back to the app", async ({ page }) => {
  test.skip(!firebaseConfig, "Firebase is not configured");
  const done = noPageErrors(page);
  await openApp(page, { data: sampleData() });
  const loaded = () => page.evaluate(() => performance.getEntriesByType("resource").some((r) => /firebase/i.test(r.name)));
  expect(await loaded()).toBe(false);
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sign in or sign up");
  await expect(page.getByRole("button", { name: "Sign in with Google" })).toBeEnabled();
  expect(await loaded()).toBe(true);
  await page.getByRole("link", { name: "Continue without an account" }).click();
  await expect(page).toHaveURL(/\/app/);
  done();
});

test("Back from another page returns to the screen it was opened from", async ({ page }) => {
  await openApp(page, { data: sampleData() });
  const rail = page.getByRole("navigation").first();
  const h1 = page.getByRole("heading", { level: 1 });
  await rail.getByRole("button", { name: "Products", exact: true }).click();
  await expect(h1).toHaveText("Products / services");
  await rail.getByRole("link", { name: "Amount in words" }).click();
  await expect(page).toHaveURL(/\/words/);
  await page.goBack();
  await expect(h1).toHaveText("Products / services");
  await page.goBack();
  await expect(h1).toHaveText("My details");
});

test("the header logo opens the app from any page and screen", async ({ page }) => {
  await openApp(page, { data: sampleData(), hash: "products" });
  const logo = page.locator("header").getByRole("link", { name: /^Invoice Desk/ });
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveText("Products / services");
  await logo.click();
  await expect(h1).toHaveText("New invoice");
  for (const path of ["privacy", "words", "signin"]) {
    await page.goto(`/${path}/?lang=en`);
    await logo.click();
    await expect(page).toHaveURL(/\/app/);
    await expect(h1).toHaveText("New invoice");
  }
  await page.goto("/app/?lang=en&demo=1#products");
  await logo.click();
  await expect(h1).toHaveText("New invoice");
  await expect(page.getByRole("button", { name: "Exit demo" })).toBeVisible();
});

test("About opens the first page in the UI language, from the menu and the phone's More list", async ({ page }) => {
  for (const [lang, about, path] of [["ka", "პროექტის შესახებ", "/ka"], ["ru", "О проекте", "/ru"], ["en", "About", "/"]]) {
    await page.goto(`/app/?lang=${lang}`);
    await page.getByRole("navigation").first().getByRole("link", { name: about }).click();
    await expect(page).toHaveURL((u) => (u.pathname.replace(/\/$/, "") || "/") === path);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/app/?lang=en");
  const more = page.getByRole("button", { name: "More" });
  await expect(async () => { // the server's page already shows the button; a click before React starts does nothing
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
  }).toPass();
  await page.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL((u) => u.pathname === "/");
});

test("a blocked Google window is explained and can be tried again", async ({ page }) => {
  test.skip(!firebaseConfig, "Firebase is not configured");
  await page.addInitScript(() => { window.open = () => null; });
  await page.goto("/signin/?lang=en");
  const google = page.getByRole("button", { name: "Sign in with Google" });
  await google.click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(/^The browser blocked the Google window/);
  await expect(google).toBeEnabled();
});

test("sign-in stays usable after Firebase failed to load: a retry works and the buttons don't lock", async ({ page }) => {
  test.skip(!firebaseConfig, "Firebase is not configured");
  await openApp(page, {});
  await page.route(/firebase/i, (r) => r.abort());
  await page.goto("/signin/?lang=en");
  const main = page.locator("main");
  const google = page.getByRole("button", { name: "Sign in with Google" });
  await expect(main.getByRole("alert")).toBeVisible();
  // switching to sign-up and back clears the message, not the buttons
  await main.getByRole("button", { name: "Sign up" }).click();
  await expect(main.getByRole("alert")).toHaveCount(0);
  await expect(google).toBeEnabled();
  await main.getByRole("button", { name: "Sign in", exact: true }).click();
  // back online: the retry succeeds
  await page.unroute(/firebase/i);
  await page.route(/accounts:sendOobCode/, (r) => r.fulfill({ json: { email: "a@example.com" } }));
  await page.getByLabel("E-mail").fill("a@example.com");
  await main.getByRole("button", { name: /forgot/i }).click();
  await expect(main.getByRole("status")).toContainText("a@example.com");
  await expect(google).toBeEnabled();
});

test("the privacy and sign-in pages follow the language", async ({ page }) => {
  for (const [lang, privacy, signIn] of [["ka", "კონფიდენციალურობა", "შესვლა ან რეგისტრაცია"], ["ru", "Конфиденциальность", "Вход или регистрация"], ["en", "Privacy", "Sign in or sign up"]]) {
    await page.goto(`/signin/?lang=${lang}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(signIn);
    await page.locator("main").getByRole("link", { name: privacy }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(privacy);
  }
});

test("header buttons fit on the smallest phone (en, ka, ru)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openApp(page, { data: sampleData() });
  for (const lang of ["en", "ka", "ru"]) {
    await page.goto(`/app/?lang=${lang}#me`);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    const box = await page.locator("header").getByRole("switch").last().boundingBox();
    expect(box!.x + box!.width, lang).toBeLessThanOrEqual(320 - 8);
  }
});
