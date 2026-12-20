import { defineConfig, devices } from "@playwright/test";

// Browser tests (e2e/*.e2e.ts; Vitest only picks up *.test.ts). `npm run e2e` reuses a running `npm run dev`.
export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:3000",
    // shortcut: uses the installed Google Chrome, no Playwright browser download; switch to bundled Chromium for CI.
    ...devices["Desktop Chrome"],
    channel: "chrome",
    acceptDownloads: true,
    trace: "retain-on-failure",
  },
  webServer: { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
});
