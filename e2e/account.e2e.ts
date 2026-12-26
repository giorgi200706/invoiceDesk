import { expect, test } from "@playwright/test";
import { firebaseConfig } from "../src/lib/firebaseConfig";
import { noPageErrors, openApp, sampleData } from "./helpers";

// Optional Google sign-in. Google's own window can't be automated, so these tests stop at the button that opens it.

test("without a Firebase config there is no sign-in button", async ({ page }) => {
  test.skip(!!firebaseConfig, "Firebase is configured");
  await openApp(page, { data: sampleData() });
  await expect(page.getByRole("button", { name: "Save / Open" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
});

test("sign-in is optional: Firebase loads only when the account menu opens", async ({ page }) => {
  test.skip(!firebaseConfig, "Firebase is not configured");
  const done = noPageErrors(page);
  await openApp(page, { data: sampleData() });
  const google = page.getByRole("button", { name: "Sign in with Google" });
  const loaded = () => page.evaluate(() => performance.getEntriesByType("resource").some((r) => /firebase/i.test(r.name)));
  expect(await loaded()).toBe(false);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(google).toBeEnabled();
  expect(await loaded()).toBe(true);
  await page.keyboard.press("Escape");
  await expect(google).toBeHidden();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeFocused();
  done();
});

test("the privacy page follows the language and opens from the account menu", async ({ page }) => {
  for (const [lang, title] of [["ka", "კონფიდენციალურობა"], ["ru", "Конфиденциальность"], ["en", "Privacy"]]) {
    await page.goto(`/privacy/?lang=${lang}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
  test.skip(!firebaseConfig, "Firebase is not configured");
  await openApp(page);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy/);
  await expect(page.locator("#account-menu")).toBeHidden();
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
