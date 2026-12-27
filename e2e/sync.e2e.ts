import { type Browser, type BrowserContext, expect, type Page, test } from "@playwright/test";
import type { Data } from "../src/app/store";
import { firebaseConfig } from "../src/lib/firebaseConfig";
import { download, KEY, openApp, sampleData } from "./helpers";

// Account sync (ADR-33) against a fake Google: every request to googleapis.com is answered here, the real project is
// never touched. Each browser context is one device; devices share one Cloud, which enforces firestore.rules' main points.

test.skip(!firebaseConfig, "Firebase is not configured");

/** Shaped like a real login token (a JWT): Firebase reads the account from it when it asks for the password again. */
const token = (uid: string) => `h.${Buffer.from(JSON.stringify({ sub: uid })).toString("base64url")}.s`;
const uidOf = (t: string): string => (t ? JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString()).sub : "");

type Doc = { rev: number; data: string; time: string };
class Cloud {
  docs = new Map<string, Doc>();
  passwords = new Map<string, string>(); // e-mail → password
  resets: string[] = [];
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
        const uid = uidOf(body.idToken);
        const email = `${uid}@example.ge`;
        // with a password: as if also used with Google, whose name Firebase keeps
        return reply({ users: [this.passwords.has(email) ? { localId: uid, email, displayName: "Google Name", providerUserInfo: [{ providerId: "google.com" }, { providerId: "password" }] } : { localId: uid, email, displayName: uid }] });
      }
      const refuse = (message: string) => reply({ error: { code: 400, message } }, 400);
      const login = () => reply({ idToken: token(body.email.split("@")[0]), refreshToken: "r", expiresIn: "3600", localId: body.email.split("@")[0], email: body.email });
      if (url.includes("accounts:signUp")) {
        if (this.passwords.has(body.email)) return refuse("EMAIL_EXISTS");
        this.passwords.set(body.email, body.password);
        return login();
      }
      if (url.includes("accounts:signInWithPassword")) return this.passwords.get(body.email) === body.password ? login() : refuse("INVALID_LOGIN_CREDENTIALS");
      if (url.includes("accounts:update")) {
        const uid = uidOf(body.idToken);
        this.passwords.set(`${uid}@example.ge`, body.password);
        return reply({ localId: uid, idToken: body.idToken, refreshToken: "r", expiresIn: "3600" });
      }
      if (url.includes("accounts:sendOobCode")) {
        this.resets.push(body.email);
        return reply({ email: body.email });
      }
      const uid = uidOf((req.headers()["authorization"] ?? "").replace(/^\w+ /, ""));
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

const link = (page: Page, name: string) => page.locator("header").getByRole("link", { name, exact: true });

/** Signs in without Google's window: puts the saved login where Firebase looks for it, then opens the sign-in page. Ends on the app page. */
async function signIn(page: Page, uid: string) {
  await page.evaluate(([key, id, accessToken]) => {
    localStorage.setItem(`firebase:authUser:${key}:[DEFAULT]`, JSON.stringify({
      uid: id, email: `${id}@example.ge`, displayName: id, emailVerified: true, isAnonymous: false, providerData: [],
      stsTokenManager: { refreshToken: "r", accessToken, expirationTime: Date.now() + 3_600_000 },
      createdAt: "1", lastLoginAt: "1", apiKey: key, appName: "[DEFAULT]",
    }));
  }, [firebaseConfig!.apiKey!, uid, token(uid)]);
  const there = /\/signin/.test(page.url());
  await page.reload(); // Firebase may already be loaded, signed out
  if (!there) await link(page, "Sign in").click();
  await expect(page).toHaveURL(/\/profile/); // the sign-in page sends signed-in people on
  await expect(link(page, uid)).toBeVisible();
  await back(page);
}
async function profile(page: Page, uid: string) {
  await link(page, uid).click();
  await expect(page).toHaveURL(/\/profile/);
}
async function back(page: Page) {
  await page.goBack();
  await expect(page).toHaveURL(/\/app/);
}
async function status(page: Page, uid: string, text: string | RegExp) {
  await profile(page, uid);
  await expect(page.locator("main").getByRole("status")).toHaveText(text);
  await back(page);
}
async function signOut(page: Page, uid: string) {
  await profile(page, uid);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin/);
  await expect(link(page, "Sign in")).toBeFocused();
  await back(page);
}
async function deleteData(page: Page, uid: string) {
  await profile(page, uid);
  await page.getByRole("button", { name: "Delete my data from the account…" }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.getByRole("button", { name: "Delete my data", exact: true }).click();
}
const SAVED = "Your work is saved to your account.";
const WAITING = /^Not saved to your account yet/;

const goToProducts = (page: Page) => page.getByRole("navigation").first().getByRole("button", { name: "Products", exact: true }).click();
async function deleteProduct(page: Page, name: string) {
  await goToProducts(page);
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
  await expect(page.getByText("work made without signing in (66 invoices)")).toBeVisible();
  expect(cloud.docs.size).toBe(0); // nothing is sent before the user agrees
  await page.getByRole("button", { name: "Move to my account" }).click();
  await status(page, "nino", SAVED);
  expect(cloud.data("nino")).toEqual(sampleData());
  expect(await keys(page)).not.toContain(KEY);

  const second = await ninoWithWork(cloud, browser);
  await goToProducts(second.page);
  await expect(second.page.getByRole("button", { name: "Delete: კიტრი" })).toBeVisible();
  await deleteProduct(second.page, "კიტრი");
  await expect.poll(() => products(cloud.data("nino"))).toEqual(["პომიდორი"]);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); // back to the first device
  await goToProducts(page);
  await expect(page.getByRole("button", { name: "Delete: კიტრი" })).toHaveCount(0);

  await signOut(page, "nino");
  await expect(page.getByRole("button", { name: "Delete: პომიდორი" })).toHaveCount(0);
  expect((await keys(page)).filter((k) => k.includes("nino") || k === KEY)).toEqual([]);
});

test("two accounts on one computer never mix; declined signed-out work stays apart", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await signOut(page, "nino");
  await page.evaluate(([k, d]) => localStorage.setItem(k, d), [KEY, JSON.stringify(sampleData())]);
  await signIn(page, "gio");
  await page.getByRole("button", { name: "No, start empty" }).click();
  await status(page, "gio", SAVED);
  await goToProducts(page);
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
    await a.context.route(/firestore/, (r) => r.abort());
    await deleteProduct(a.page, "კიტრი");
    await status(a.page, "nino", WAITING);
    await deleteProduct(b.page, "პომიდორი");
    await expect.poll(() => cloud.docs.get("nino")!.rev).toBe(2);

    await a.context.unroute(/firestore/);
    await a.page.evaluate(() => window.dispatchEvent(new Event("online")));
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
    await profile(a.page, "nino");
    await a.page.getByRole("button", { name: "Delete my data from the account…" }).click();
    await expect(a.page.getByRole("button", { name: "Cancel" })).toBeFocused();
    expect(cloud.docs.get("nino")!.rev).toBe(1); // asks first
    await Promise.all([a.page.waitForEvent("download"), a.page.getByRole("button", { name: "Delete my data", exact: true }).click()]);
    await expect(link(a.page, "Sign in")).toBeFocused();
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
      await expect(link(b.page, "Sign in")).toBeVisible();
      expect(cloud.docs.get("nino")).toMatchObject({ rev: 2, data: "" });
      expect((await keys(b.page)).filter((k) => k.includes("nino"))).toEqual([]);
    }

    await expect(a.page).toHaveURL(/\/signin/);
    await back(a.page);
    await signIn(a.page, "nino"); // a deleted account can be used again
    await status(a.page, "nino", SAVED);
  });
}

test("deleting without a connection deletes nothing", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.route(/firestore/, (r) => r.abort());
  await deleteData(page, "nino");
  await expect(page.locator("main").getByRole("alert")).toHaveText(/^That didn't work/);
  expect(cloud.docs.get("nino")!.rev).toBe(1);
  await back(page);
  await goToProducts(page);
  await expect(page.getByRole("button", { name: "Delete: კიტრი" })).toBeVisible();
});

test("work too big for the account: deleting removes it from the browser too", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await cloud.device(browser);
  const big = sampleData();
  big.invoices[0].note = "x".repeat(1_000_001);
  await openApp(page, { data: big });
  await signIn(page, "nino");
  await page.getByRole("button", { name: "Move to my account" }).click();
  await status(page, "nino", /^Your work is too big/);
  await Promise.all([page.waitForEvent("download"), deleteData(page, "nino")]);
  await expect(link(page, "Sign in")).toBeVisible();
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
  await deleteData(page, "nino");
  await expect(page.getByText("deleted on another device")).toBeVisible();
  await expect(page).toHaveURL(/\/profile/); // still signed in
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
  await signOut(page, "nino");
  await page.evaluate(([k, d]) => localStorage.setItem(k, d), [KEY, JSON.stringify(sampleData())]);
  await signIn(page, "gio");
  await page.getByRole("button", { name: "No, start empty" }).click();
  await status(page, "gio", SAVED);
  await deleteData(page, "gio");
  await expect(page).toHaveURL(/\/signin/);
  await back(page);
  await expect(link(page, "Sign in")).toBeVisible();
  expect((await keys(page)).filter((k) => k.includes("gio"))).toEqual([]);
  await signIn(page, "gio");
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
  await goToProducts(page);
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
  await goToProducts(page);
  await page.getByRole("textbox", { name: "Description" }).fill("Secret");
  await page.getByRole("textbox", { name: "Price ₾" }).fill("1");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("button", { name: "Delete: Secret" })).toBeVisible();
  await signOut(page, "nino");
  await expect(page.getByRole("button", { name: "Delete: Secret" })).toHaveCount(0);
});

test("a damaged browser copy never overwrites the account", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.evaluate((k) => localStorage.setItem(`${k}:account:nino`, "not json {"), KEY);
  await page.reload();
  await status(page, "nino", SAVED);
  await goToProducts(page);
  await expect(page.getByRole("button", { name: "Delete: კიტრი" })).toBeVisible();
  expect(cloud.docs.get("nino")!.rev).toBe(1);
});

test("profile: signed-out visitors are sent to sign in; Excel save and open work there and reach the account", async ({ browser }, info) => {
  const cloud = new Cloud();
  const { page } = await cloud.device(browser);
  await openApp(page);
  await page.goto("/profile/?lang=en");
  await expect(page).toHaveURL(/\/signin/);
  await page.goto("/app/?lang=en#products");
  cloud.docs.set("nino", { rev: 1, data: JSON.stringify(sampleData()), time: "2026-01-01T00:00:00.000Z" });
  await signIn(page, "nino");
  await status(page, "nino", SAVED);
  await profile(page, "nino");
  await expect(page.locator("main")).toContainText("nino@example.ge");
  const main = page.locator("main");
  const file = await download(page, info, () => main.getByRole("button", { name: "Save my work (Excel)" }).click());
  await back(page);
  await deleteProduct(page, "კიტრი");
  await expect.poll(() => cloud.docs.get("nino")!.rev).toBe(2);
  await profile(page, "nino");
  await main.getByLabel("Open saved file").setInputFiles(file);
  await main.getByRole("group").getByRole("button").first().click();
  await expect.poll(() => products(cloud.data("nino"))).toEqual(["პომიდორი", "კიტრი"]);
});

test("the profile opened from the demo shows the real account, not demo data", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.goto("/app/?lang=en&demo=1#products");
  await profile(page, "nino");
  await expect(page.locator("main").getByRole("status")).toHaveText(SAVED);
  await expect(page.getByRole("button", { name: "Exit demo" })).toHaveCount(0);
});

test("the demo never reaches the account", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await ninoWithWork(cloud, browser);
  await page.goto("/app/?lang=en&demo=1#products");
  await page.getByRole("button", { name: /^Delete: / }).first().click();
  await page.waitForTimeout(1500); // longer than the save delay
  expect(cloud.docs.get("nino")!.rev).toBe(1);
});

test("e-mail and password: checks both, signs up, signs in again, explains mistakes, sends a reset link, changes the password", async ({ browser }) => {
  const cloud = new Cloud();
  const { page } = await cloud.device(browser);
  await page.goto("/signin/?lang=en");
  const main = page.locator("main");
  const email = main.getByLabel("E-mail");
  const password = main.getByLabel("Password", { exact: true });
  const button = (name: string) => main.getByRole("button", { name, exact: true });
  const alert = main.getByRole("alert");

  await button("Sign up").click();
  for (const bad of ["", "nino", "nino@example", "ni no@example.ge"]) {
    await email.fill(bad);
    await button("Create account").click();
    await expect(alert).toHaveText(/^Invalid e-mail format/);
    await expect(email).toBeFocused();
  }
  await email.fill("nino@example.ge");
  for (const weak of ["Short1", "nocapital1", "NoNumberHere"]) {
    await password.fill(weak);
    await expect(main.getByRole("listitem").filter({ hasText: "✓" })).toHaveCount(2);
    await button("Create account").click();
    await expect(alert).toHaveText("The password doesn't meet all the rules below.");
    await expect(password).toBeFocused();
  }
  expect(cloud.passwords.size).toBe(0);
  await password.fill("Invoice123");
  await password.press("Enter");
  await expect(page).toHaveURL(/\/profile/);
  await expect(main.getByText("Username: nino")).toBeVisible();
  await expect(main.getByText("E-mail: nino@example.ge")).toBeVisible();
  await expect(link(page, "nino")).toBeVisible(); // the username is the part before "@", never the Google name
  await expect(page.getByText("Google Name")).toHaveCount(0);
  expect(cloud.passwords.get("nino@example.ge")).toBe("Invoice123");
  expect(page.url()).not.toContain("Invoice123");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/signin/);
  await email.fill("nino@example.ge");
  await button("Sign in").click();
  await expect(alert).toHaveText("Enter your password.");
  await password.fill("wrong");
  await button("Sign in").click();
  await expect(alert).toHaveText(/^Wrong e-mail or password/);
  await button("Forgot password?").click();
  await expect(main.getByRole("status")).toHaveText(/^If nino@example.ge has an account/);
  expect(cloud.resets).toEqual(["nino@example.ge"]);
  await button("Sign up").click(); // the typed e-mail stays
  await password.fill("Another123");
  await button("Create account").click();
  await expect(alert).toHaveText(/^This e-mail already has an account/);
  await button("Sign in").click();
  await password.fill("Invoice123");
  await button("Sign in").click();
  await expect(page).toHaveURL(/\/profile/);

  await button("Change password").click();
  const current = main.getByLabel("Current password");
  const next = main.getByLabel("New password");
  await expect(current).toBeFocused();
  await current.fill("Wrong1234");
  await next.fill("weak");
  await button("Change password").click();
  await expect(alert).toHaveText("The password doesn't meet all the rules below.");
  await next.fill("Changed456");
  await button("Change password").click();
  await expect(alert).toHaveText("The current password is wrong.");
  expect(cloud.passwords.get("nino@example.ge")).toBe("Invoice123");
  await current.fill("Invoice123");
  await button("Change password").click();
  await expect(main.getByText("Your password is changed.")).toBeVisible();
  await expect(current).toHaveCount(0);
  expect(cloud.passwords.get("nino@example.ge")).toBe("Changed456");
  await page.reload();
  await expect(link(page, "nino")).toBeVisible(); // still signed in
  for (const lang of ["ka", "ru", "en"]) {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(`/profile/?lang=${lang}`);
    await main.locator("section[aria-labelledby=password-title] button").click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), lang).toBeLessThanOrEqual(0);
  }
});

// ADR-40: what one person typed never reaches the next one at the same computer.

const note = (page: Page) => page.getByRole("textbox", { name: "Note (optional)" });
const shop = (): Data => ({ ...sampleData(), customers: [], invoices: [] });

test("a half-typed new invoice stays with its account, and goes when the account's data is deleted", async ({ browser }) => {
  const cloud = new Cloud();
  cloud.docs.set("gio", { rev: 1, data: JSON.stringify(shop()), time: "2026-01-01T00:00:00.000Z" });
  const { page } = await ninoWithWork(cloud, browser);
  await page.goto("/app/?lang=en#new");
  await note(page).fill("nino's");
  await signOut(page, "nino");
  await page.evaluate(([k, d]) => localStorage.setItem(k, d), [KEY, JSON.stringify(shop())]);
  await page.reload();
  await expect(note(page)).toHaveValue(""); // signed out
  await signIn(page, "gio");
  await expect(note(page)).toHaveValue("");
  await signOut(page, "gio");
  await signIn(page, "nino");
  await expect(note(page)).toHaveValue("nino's");
  await deleteData(page, "nino");
  await expect(page).toHaveURL(/\/signin/);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain("nino's");
});

test("a customer form open in another tab closes when the account changes", async ({ browser }) => {
  const cloud = new Cloud();
  const { page, context } = await ninoWithWork(cloud, browser);
  const other = await context.newPage();
  await other.goto("/app/?lang=en#customers");
  await other.getByRole("button", { name: "Edit: ანა ბერიძე" }).click();
  const address = other.getByRole("textbox", { name: "Address" });
  await address.fill("typed by nino");
  await signOut(page, "nino");
  await expect(address).toHaveCount(0);
  await signIn(page, "gio");
  await expect(link(other, "gio")).toBeVisible();
  await expect(address).toHaveCount(0);
});

test("moved work leaves nothing for the next person even if the connection drops; typed work moves too", async ({ browser }) => {
  const cloud = new Cloud();
  const { page, context } = await cloud.device(browser);
  await openApp(page, { data: sampleData(), hash: "new" });
  await note(page).fill("half typed");
  await signIn(page, "nino");
  await expect(page.getByRole("button", { name: "Move to my account" })).toBeVisible();
  await context.route(/firestore/, (r) => r.abort());
  await page.getByRole("button", { name: "Move to my account" }).click();
  await expect(note(page)).toHaveValue("half typed");
  await status(page, "nino", WAITING);
  expect(await keys(page)).not.toContain(KEY);
  await signOut(page, "nino"); // not in the account yet: kept for nino, shown to nobody else
  await signIn(page, "gio");
  await expect(page.getByRole("button", { name: "Move to my account" })).toHaveCount(0);
  await signOut(page, "gio");
  await context.unroute(/firestore/);
  await signIn(page, "nino");
  await status(page, "nino", SAVED);
  expect(cloud.data("nino")).toEqual(sampleData());
});

test("moving signed-out work never replaces a customer half typed in the account", async ({ browser }) => {
  const { page } = await new Cloud().device(browser);
  await openApp(page, { data: sampleData(), hash: "customers" });
  const address = page.getByRole("textbox", { name: "Address" });
  const add = page.getByRole("button", { name: "+ New customer" });
  await add.click();
  await address.fill("typed signed out");
  await signIn(page, "nino");
  await add.click();
  await address.fill("typed by nino");
  const move = page.getByRole("button", { name: "Move to my account" });
  await move.click();
  await expect(move).toHaveCount(0);
  await page.reload();
  await expect(address).toHaveValue("typed by nino");
  await signOut(page, "nino");
  await expect(address).toHaveValue("typed signed out"); // not lost either
});

test("typed work moves to the account also when the tab's storage is almost full", async ({ browser }) => {
  const { page } = await new Cloud().device(browser);
  await openApp(page, { data: sampleData(), hash: "new" });
  await note(page).fill("half typed ".repeat(30));
  await signIn(page, "nino");
  const move = page.getByRole("button", { name: "Move to my account" });
  await expect(move).toBeVisible();
  await page.evaluate(() => { // room for the account's name in the key, not for a second copy of the form
    let fill = "";
    for (let n = 1 << 22; n >= 1; n >>= 1) try { sessionStorage.setItem("fill", fill + "x".repeat(n)); fill += "x".repeat(n); } catch {}
    sessionStorage.setItem("fill", fill.slice(100));
  });
  await move.click();
  await expect(note(page)).toHaveValue("half typed ".repeat(30));
});
