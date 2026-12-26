import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import type { Data } from "../src/app/store";
import { firebaseConfig } from "../src/lib/firebaseConfig";
import { KEY, openApp, sampleData } from "./helpers";

// Account sync (ADR-33) against a fake Google: every request to googleapis.com is answered here, the real project is
// never touched. Each browser context is one device; devices share one Cloud, which enforces firestore.rules' main points.

test.skip(!firebaseConfig, "Firebase is not configured");

type Doc = { rev: number; data: string; time: string };
class Cloud {
  docs = new Map<string, Doc>();
  denied = 0;
  clock = 0;
  data = (uid: string): Data | null => (this.docs.has(uid) ? JSON.parse(this.docs.get(uid)!.data) : null);

  async device(browser: Browser): Promise<{ page: Page; context: BrowserContext }> {
    const context = await browser.newContext({ acceptDownloads: true });
    await context.route(/https:\/\/[a-z]+\.googleapis\.com\//, async (route) => {
      const req = route.request();
      const url = req.url();
      const reply = (json: unknown, status = 200) => route.fulfill({ status, json, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
      if (req.method() === "OPTIONS") return reply({});
      const body = JSON.parse(req.postData() || "{}");
      if (url.includes("accounts:lookup")) {
        const uid = String(body.idToken).replace("token-", "");
        return reply({ users: [{ localId: uid, email: `${uid}@example.ge`, displayName: uid }] });
      }
      const uid = (req.headers()["authorization"] ?? "").replace("Bearer token-", "");
      const name: string = body.documents?.[0] ?? body.writes?.[0]?.update?.name ?? "";
      if (!uid || !name.endsWith(`/accounts/${uid}`)) {
        this.denied++;
        return reply({ error: { code: 403, status: "PERMISSION_DENIED", message: "denied" } }, 403);
      }
      const doc = this.docs.get(uid);
      if (url.includes(":batchGet")) {
        const readTime = new Date().toISOString();
        return reply([doc
          ? { found: { name, fields: { rev: { integerValue: String(doc.rev) }, data: { stringValue: doc.data } }, createTime: doc.time, updateTime: doc.time }, readTime }
          : { missing: name, readTime }]);
      }
      const { update, currentDocument } = body.writes[0];
      const rev = Number(update.fields.rev.integerValue);
      const stale = currentDocument?.updateTime ? Date.parse(currentDocument.updateTime) !== Date.parse(doc?.time ?? "") : currentDocument?.exists === false && !!doc;
      if (stale || rev !== (doc?.rev ?? 0) + 1) return reply({ error: { code: 409, status: "ABORTED", message: "stale" } }, 409);
      const time = new Date(Date.UTC(2026, 0, 1, 0, 0, ++this.clock)).toISOString();
      this.docs.set(uid, { rev, data: update.fields.data.stringValue, time });
      return reply({ writeResults: [{ updateTime: time }], commitTime: time });
    });
    const page = await context.newPage();
    page.on("dialog", (d) => d.accept());
    return { page, context };
  }
}

/** Signs in without Google's window: puts the saved login where Firebase looks for it, then opens the account menu. */
async function signIn(page: Page, uid: string) {
  await page.evaluate(([key, id]) => {
    localStorage.setItem(`firebase:authUser:${key}:[DEFAULT]`, JSON.stringify({
      uid: id, email: `${id}@example.ge`, displayName: id, emailVerified: true, isAnonymous: false, providerData: [],
      stsTokenManager: { refreshToken: "r", accessToken: `token-${id}`, expirationTime: Date.now() + 3_600_000 },
      createdAt: "1", lastLoginAt: "1", apiKey: key, appName: "[DEFAULT]",
    }));
  }, [firebaseConfig!.apiKey!, uid]);
  await page.reload(); // Firebase may already be loaded, signed out
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: uid, exact: true })).toBeVisible();
}
const menu = (page: Page) => page.locator("#account-menu");
async function status(page: Page, uid: string, text: string | RegExp) {
  if (!(await menu(page).isVisible())) await page.getByRole("button", { name: uid, exact: true }).click();
  await expect(menu(page).getByRole("status")).toHaveText(text);
  await page.keyboard.press("Escape");
}
const SAVED = "Your work is saved to your account.";
const WAITING = /^Not saved to your account yet/;

const goTo = (page: Page, hash: string) => page.evaluate((h) => void (location.hash = h), hash);
async function deleteProduct(page: Page, name: string) {
  await goTo(page, "products");
  await page.getByRole("button", { name: `Delete: ${name}` }).click();
  await expect(page.getByRole("button", { name: `Delete: ${name}` })).toHaveCount(0);
}
const products = (d: Data | null) => d?.products.map((p) => p.name);
const keys = (page: Page) => page.evaluate(() => Object.keys(localStorage));

/** Device with nino's account already holding sampleData(). */
async function ninoWithWork(cloud: Cloud, browser: Browser) {
  if (!cloud.docs.has("nino")) cloud.docs.set("nino", { rev: 1, data: JSON.stringify(sampleData()), time: "2026-01-01T00:00:00.000Z" });
  const d = await cloud.device(browser);
  await openApp(d.page);
  await signIn(d.page, "nino");
  await status(d.page, "nino", SAVED);
  return d;
}

test("signed-out work moves to the account, shows on a second device, and leaves the browser on sign-out", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await cloud.device(browser);
  await openApp(page, { data: sampleData() });
  await signIn(page, "nino");
  await page.keyboard.press("Escape");
  await expect(page.getByText("work made without signing in (66 invoices)")).toBeVisible();
  expect(cloud.docs.size).toBe(0); // nothing is sent before the user agrees
  await page.getByRole("button", { name: "Move to my account" }).click();
  await status(page, "nino", SAVED);
  expect(cloud.data("nino")).toEqual(sampleData());
  expect(await keys(page)).not.toContain(KEY);

  const second = await ninoWithWork(cloud, browser);
  await goTo(second.page, "products");
  await expect(second.page.getByRole("button", { name: "Delete: კიტრი" })).toBeVisible();
  await deleteProduct(second.page, "კიტრი");
  await expect.poll(() => products(cloud.data("nino"))).toEqual(["პომიდორი"]);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); // back to the first device
  await goTo(page, "products");
  await expect(page.getByRole("button", { name: "Delete: კიტრი" })).toHaveCount(0);

  await page.getByRole("button", { name: "nino", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeFocused();
  await expect(page.getByRole("button", { name: "Delete: პომიდორი" })).toHaveCount(0);
  expect((await keys(page)).filter((k) => k.includes("nino") || k === KEY)).toEqual([]);
});

test("two accounts on one computer never mix; declined signed-out work stays apart", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.getByRole("button", { name: "nino", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await page.evaluate(([k, d]) => localStorage.setItem(k, d), [KEY, JSON.stringify(sampleData())]);
  await signIn(page, "gio");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "No, start empty" }).click();
  await status(page, "gio", SAVED);
  await goTo(page, "products");
  await expect(page.getByRole("button", { name: /^Delete: / })).toHaveCount(0);
  await page.reload();
  await status(page, "gio", SAVED); // not asked again
  expect(cloud.docs.has("gio")).toBe(false);
  expect(cloud.docs.get("nino")!.rev).toBe(1);
  expect(await keys(page)).toContain(KEY);
  expect(cloud.denied).toBe(0);
});

for (const keep of ["local", "cloud"] as const) {
  test(`changed on two devices: the user picks, the other copy is downloaded (keep ${keep})`, async ({ browser }) => {
    const cloud = new Cloud();
    const a = await ninoWithWork(cloud, browser);
    const b = await ninoWithWork(cloud, browser);
    await a.context.setOffline(true);
    await a.context.route(/firestore/, (r) => r.abort()); // routes answer even when offline
    await deleteProduct(a.page, "კიტრი");
    await status(a.page, "nino", WAITING);
    await deleteProduct(b.page, "პომიდორი");
    await expect.poll(() => cloud.docs.get("nino")!.rev).toBe(2);

    await a.context.unroute(/firestore/);
    await a.context.setOffline(false);
    await expect(a.page.getByText("Which version do you want to keep?")).toBeVisible();
    expect(products(cloud.data("nino"))).toEqual(["კიტრი"]); // nothing overwritten before the answer
    const [file] = await Promise.all([
      a.page.waitForEvent("download"),
      a.page.getByRole("button", { name: keep === "local" ? "Keep this device's" : "Keep the account's" }).click(),
    ]);
    expect(file.suggestedFilename()).toMatch(/^invoice-desk-.*\.xlsx$/);
    await status(a.page, "nino", SAVED);
    expect(products(cloud.data("nino"))).toEqual(keep === "local" ? ["პომიდორი"] : ["კიტრი"]);
    expect(cloud.data("nino")!.counter).toBe(70);
    await expect(a.page.getByRole("button", { name: `Delete: ${keep === "local" ? "პომიდორი" : "კიტრი"}` })).toBeVisible();
  });
}

test("a tab whose save failed shows the work as saved once another tab saves it", async ({ browser }) => {
  const cloud = new Cloud();
  const { page, context } = await ninoWithWork(cloud, browser);
  const other = await context.newPage();
  await other.route(/firestore/, (r) => r.abort());
  await other.goto("/app/?lang=en#products");
  await status(other, "nino", WAITING);
  await page.route(/firestore/, (r) => r.abort());
  await deleteProduct(page, "კიტრი");
  await status(page, "nino", WAITING);
  await other.unroute(/firestore/);
  await other.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => cloud.docs.get("nino")!.rev).toBe(2);
  await status(page, "nino", SAVED); // its own requests still fail
});

for (const choice of ["Save it to my account again", "Delete it here too"]) {
  test(`deleted account data: gone here and in the cloud, other devices ask first (${choice})`, async ({ browser }) => {
    const cloud = new Cloud();
    const a = await ninoWithWork(cloud, browser);
    const b = await ninoWithWork(cloud, browser);
    await a.page.getByRole("button", { name: "nino", exact: true }).click();
    await a.page.getByRole("button", { name: "Delete my data from the account…" }).click();
    await expect(a.page.getByRole("button", { name: "Cancel" })).toBeFocused();
    expect(cloud.docs.get("nino")!.rev).toBe(1); // asks first
    await Promise.all([a.page.waitForEvent("download"), a.page.getByRole("button", { name: "Delete my data", exact: true }).click()]);
    await expect(a.page.getByRole("button", { name: "Sign in", exact: true })).toBeFocused();
    expect(cloud.docs.get("nino")).toMatchObject({ rev: 2, data: "" });
    expect((await keys(a.page)).filter((k) => k.includes("nino"))).toEqual([]);

    await b.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(b.page.getByText("deleted on another device")).toBeVisible();
    await deleteProduct(b.page, "კიტრი"); // work goes on, but nothing is sent back unasked
    await b.page.waitForTimeout(1500); // longer than the save delay
    expect(cloud.docs.get("nino")!.rev).toBe(2);
    if (choice.startsWith("Save")) {
      await b.page.getByRole("button", { name: choice }).click();
      await status(b.page, "nino", SAVED);
      expect(products(cloud.data("nino"))).toEqual(["პომიდორი"]);
    } else {
      await Promise.all([b.page.waitForEvent("download"), b.page.getByRole("button", { name: choice }).click()]);
      await expect(b.page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
      expect(cloud.docs.get("nino")).toMatchObject({ rev: 2, data: "" });
      expect((await keys(b.page)).filter((k) => k.includes("nino"))).toEqual([]);
    }

    await signIn(a.page, "nino"); // a deleted account can be used again
    await status(a.page, "nino", SAVED);
  });
}

test("deleting without a connection deletes nothing", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.route(/firestore/, (r) => r.abort());
  await page.getByRole("button", { name: "nino", exact: true }).click();
  await page.getByRole("button", { name: "Delete my data from the account…" }).click();
  await page.getByRole("button", { name: "Delete my data", exact: true }).click();
  await expect(menu(page).getByRole("alert")).toHaveText(/^That didn't work/);
  expect(cloud.docs.get("nino")!.rev).toBe(1);
  await goTo(page, "products");
  await expect(page.getByRole("button", { name: "Delete: კიტრი" })).toBeVisible();
});

test("work too big for the account: deleting removes it from the browser too", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await cloud.device(browser);
  const big = sampleData();
  big.invoices[0].note = "x".repeat(1_000_001);
  await openApp(page, { data: big });
  await signIn(page, "nino");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Move to my account" }).click();
  await status(page, "nino", /^Your work is too big/);
  await page.getByRole("button", { name: "nino", exact: true }).click();
  await page.getByRole("button", { name: "Delete my data from the account…" }).click();
  await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Delete my data", exact: true }).click()]);
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  expect((await keys(page)).filter((k) => k.includes("nino"))).toEqual([]);
});

test("an edit made in another tab while deleting is kept, and the user is asked", async ({ browser }) => {
  const cloud = new Cloud();
  const { page, context } = await ninoWithWork(cloud, browser);
  const other = await context.newPage();
  other.on("dialog", (d) => d.accept());
  await other.goto("/app/?lang=en#products");
  await status(other, "nino", SAVED);
  await page.route(/:commit/, async (r) => {
    await deleteProduct(other, "კიტრი"); // after the Excel copy, before the cloud answers
    await r.fallback();
  });
  await page.getByRole("button", { name: "nino", exact: true }).click();
  await page.getByRole("button", { name: "Delete my data from the account…" }).click();
  await page.getByRole("button", { name: "Delete my data", exact: true }).click();
  await expect(page.getByText("deleted on another device")).toBeVisible();
  await expect(menu(page)).toBeHidden();
  expect(cloud.docs.get("nino")).toMatchObject({ rev: 2, data: "" });
  const kept = await page.evaluate((k) => localStorage.getItem(k), `${KEY}:account:nino`);
  expect(products(JSON.parse(kept!))).toEqual(["პომიდორი"]);
});

test("an edit made while the last copy is being saved to Excel is not dropped", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  cloud.docs.set("nino", { rev: 2, data: "", time: "2026-01-01T00:00:01.000Z" });
  await page.evaluate((k) => {
    document.dispatchEvent(new Event("visibilitychange"));
    const make = URL.createObjectURL;
    URL.createObjectURL = (b) => {
      localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), products: [] })); // as another tab would
      return make(b);
    };
  }, `${KEY}:account:nino`);
  await page.getByRole("button", { name: "Delete it here too" }).click();
  await expect(page.getByText(/^That didn't work/)).toBeVisible();
  expect(await keys(page)).toContain(`${KEY}:account:nino`);
});

test("a copy that can't be read, so can't be backed up, is not deleted", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  cloud.docs.set("nino", { rev: 2, data: "", time: "2026-01-01T00:00:01.000Z" });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("deleted on another device")).toBeVisible();
  await page.evaluate((k) => localStorage.setItem(k, "not json {"), `${KEY}:account:nino`);
  await page.getByRole("button", { name: "Delete it here too" }).click();
  await expect(page.getByText(/^That didn't work/)).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), `${KEY}:account:nino`)).toBe("not json {");
});

test("deleting an empty account also forgets \"start empty\": signed-out work is offered again", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.getByRole("button", { name: "nino", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await page.evaluate(([k, d]) => localStorage.setItem(k, d), [KEY, JSON.stringify(sampleData())]);
  await signIn(page, "gio");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "No, start empty" }).click();
  await status(page, "gio", SAVED);
  await page.getByRole("button", { name: "gio", exact: true }).click();
  await page.getByRole("button", { name: "Delete my data from the account…" }).click();
  await page.getByRole("button", { name: "Delete my data", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  expect((await keys(page)).filter((k) => k.includes("gio"))).toEqual([]);
  await signIn(page, "gio");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "No, start empty" })).toBeVisible();
});

test("a failed sync action says so and drops nothing", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  cloud.docs.set("nino", { rev: 2, data: "", time: "2026-01-01T00:00:01.000Z" }); // deleted on another device
  await page.evaluate(() => {
    document.dispatchEvent(new Event("visibilitychange"));
    URL.createObjectURL = () => { throw new Error("no download"); };
  });
  await page.getByRole("button", { name: "Delete it here too" }).click();
  await expect(page.getByText(/^That didn't work/)).toBeVisible();
  expect(await keys(page)).toContain(`${KEY}:account:nino`);
});

test("an unreadable cloud copy is not called a connection problem, nor saved", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  cloud.docs.set("nino", { rev: 2, data: "not json {", time: "2026-01-01T00:00:01.000Z" });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await status(page, "nino", /couldn't be opened in this browser/);
  await page.evaluate(() => window.dispatchEvent(new StorageEvent("storage"))); // another tab changed something
  await status(page, "nino", /couldn't be opened in this browser/);
  await goTo(page, "products");
  await expect(page.getByRole("button", { name: "Delete: კიტრი" })).toBeVisible();
});

test("work that could not be saved never shows to the next person", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await cloud.device(browser);
  await openApp(page);
  await signIn(page, "nino");
  await status(page, "nino", SAVED);
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith(key)) throw new Error("full");
      set.call(this, k, v);
    };
  }, KEY);
  await goTo(page, "products");
  await page.getByRole("textbox", { name: "Description" }).fill("Secret");
  await page.getByRole("textbox", { name: "Price ₾" }).fill("1");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("button", { name: "Delete: Secret" })).toBeVisible();
  await page.getByRole("button", { name: "nino", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete: Secret" })).toHaveCount(0);
});

test("a damaged browser copy never overwrites the account", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.evaluate((k) => localStorage.setItem(`${k}:account:nino`, "not json {"), KEY);
  await page.reload();
  await status(page, "nino", SAVED);
  await goTo(page, "products");
  await expect(page.getByRole("button", { name: "Delete: კიტრი" })).toBeVisible();
  expect(cloud.docs.get("nino")!.rev).toBe(1);
});

test("the demo never reaches the account", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.goto("/app/?lang=en&demo=1#products");
  await page.getByRole("button", { name: /^Delete: / }).first().click();
  await page.waitForTimeout(1500); // longer than the save delay
  expect(cloud.docs.get("nino")!.rev).toBe(1);
});
