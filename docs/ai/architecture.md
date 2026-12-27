# Architecture

## Stack
Next.js 16 (App Router, `src/` dir), React 19, TypeScript, Tailwind CSS 4, Vitest, Playwright (browser tests). npm.

## Structure
- `src/app/`: routes and UI. Route-specific components live next to their page.
- `src/lib/`: pure logic (no React), unit-tested with a `*.test.ts` file beside it.
- `src/landing/`: landing pages (must not import the store or app shell, keeps them light).
- `src/i18n/`: UI dictionaries.
- `e2e/`: Playwright browser tests (`*.e2e.ts`, so Vitest skips them) for the QA plan: backup round trips, welcome card, reminder, CSV, ⌘K, widths, `/tests`. `xlsx_tool.py` reads and edits backups with openpyxl, as a third-party program would.

## Inventory
| Item | Where | Purpose |
|---|---|---|
| `numberToGeorgianWords` | `src/lib/` | Integer 1–1000 → Georgian words. Vigesimal system, see file header. |
| `amountToGeorgianWords`, `parseAmount` | `src/lib/` | Amount string (0–999 999 999.99, `.` or `,`) → "… ლარი და … თეთრი". |
| `decimalToGeorgianWords` | `src/lib/` | Decimal string (0–999 999 999, up to 3 decimals) → "… მთელი … მეასედი". |
| `diffText` | `src/lib/` | Character diff (same / extra / missing), slid to word boundaries. Used by `FileCheck`. |
| `latinToGeorgian`, `georgianToLatin` | `src/lib/georgianLayout.ts` | Georgian phonetic QWERTY layout, 1:1 per character (keeps caret position). |
| `evaluateExpression`, `formatCalcResult` | `src/lib/calc.ts` | Safe calculator parser (no eval) for the number pad; "," decimals, never negative. |
| `invoice.ts` | `src/lib/` | Line totals (qty in thousandths × price in tetri; a line worth 0,00 is invalid), money formatting, invoice number `YYYYMMDD-N`. Limits: `MAX_TETRI` (999 999 999,99, the words limit), `lineIssue`, `overLimit` (any line or the total after discount and VAT). Discount: `discountTetri` (any 0–100% with 2 decimals, half up), `discountFromTotal` (agreed total → discount + %), `parseDiscountPct`, `formatPct`; `DISCOUNTS` = quick buttons. VAT: `vatTetri` (included or on top), `VAT_PCT` (ADR-27). |
| `sendInvoice.ts` | `src/lib/` | "Send to client" e-mail text (Georgian) + Gmail compose / `mailto:` links (ADR-29). |
| `invoiceStatus.ts` | `src/lib/` | Draft → issued (paid/unpaid) → cancelled (ADR-23/24): `issue`, `editDraft`, `deleteDraft`, `cancel`, `correct` (cancel + saved replacement draft in one update), `setPaid`, `statusOf`, `waitingTetri`, `isSale`, `amountNow`. Pure, on `Data`. |
| `layoutInvoice`, `documentCode`, `MAX_INVOICE_LINES` | `src/lib/invoiceLayout.ts` | A4 page plan (10 slots / 22 + 18, max 40) and the content fingerprint printed by the signature. |
| `validate.ts` | `src/lib/` | Field checks (email, Georgian IBAN with checksum, tax ID 9 / personal no. 11 digits, phone, unit required, customer code not taken twice); return an error key or "". `MAX_LEN`: input length limits sized to what the A4 sheet can show. |
| `customers.ts` | `src/lib/` | Which customer an invoice's buyer is: `rememberCustomer`, `codesOfOthers`, `uniqueIds` (ADR-37). |
| `sanitizeAmountInput` | `src/lib/` | Amount inputs keep only digits, `.` and `,`. |
| `calendar.ts` | `src/lib/` | Month/weekday names (ka/en/ru), month grid, display dates. ISO strings built from numbers (no timezone bugs). |
| `stats.ts` | `src/lib/` | Dashboard math: ISO weeks, revenue tree, series, best/worst period, KPIs, top lists (product revenue = each invoice's total split over its lines, so it includes discounts and adds up to customer revenue), activity. `today` is passed in. |
| `formatQty.ts` | `src/lib/` | Quantity as printed: no leading/trailing zeros, space thousands, comma decimal ("1234,567" → "1 234,567"). |
| `search.ts` | `src/lib/` | In-memory autocomplete index: name/code ranking, code prefix, Latin→Georgian. Fast for 10 000+ items. |
| `demoData.ts` | `src/lib/` | Seeded demo dataset for the current year: vegetable seller, 24 clients, 55 products, ~215 invoices with patterns (driver/one-off clients, seasonality, baskets, discounts, ~4% restock orders of 12–40 lines). |
| `detectLang` | `src/lib/detectLang.ts` | First-visit language: saved choice → browser language → time zone → English. |
| `site.ts`, `seo.ts` | `src/lib/` | SITE_URL, base path, locales and landing paths; page metadata and JSON-LD. |
| `backup.ts`, `csv.ts`, `xlsx.ts` | `src/lib/` | Backup (ADR-25/26): `toWorkbook`/`fromWorkbook` (Excel sheets ↔ `Data`, refuses edited invoices, reports skipped rows), `parseBackup` (old JSON), `invoicesTable` (list CSV), `needsBackup`. `xlsx.ts`: minimal .xlsx writer/reader, no dependency, async (zip streams; `/tests` runs it after render). `csv.ts`: tiny CSV with BOM and formula guard (OWASP prefixes; numbers/phones untouched). `xmlText.ts`: the one place that drops XML-illegal characters, used by the writer and by the "was the file edited?" check, so every file the app writes opens again. The reader is hardened against crafted files (size caps, row/column limits, linear scanning). |
| `*.cases.ts` | `src/lib/` | Shared test cases per function: used by Vitest and by `/tests`. |
| `store.ts` | `src/app/` | Data in localStorage (one JSON key) + `useData`. Demo mode (`?demo=1`): data generated in memory, never saved. `syncDemoFromUrl` removes demo data saved by old versions; `openDemo` opens demo mode; links between app pages add `useDemoQuery()` so the demo stays open. `update` stamps `createdAt`; `replaceAll` (restore) does not. `lastBackup`/`markBackedUp` (`kvitari-last-backup`). A failed write (storage full/blocked) keeps the old stored data, keeps the change in memory and shows an alert (`DataNotices`); `update`/`replaceAll` return false. Stored data is checked on read (`storedData.ts`): unreadable data is copied to `invoice-generator:v1:damaged:<time>` before the app starts empty. Restore keeps the counter at max(current, file) (ADR-8). |
| `InvoiceApp` + `invoice/` | `src/app/`, `src/app/invoice/` | `InvoiceApp.tsx` is the thin shell; one file per screen in `invoice/` (`NewInvoice`, `InvoiceList`, `InvoiceActions`, `Customers`, `Products`, `Me`, shared classes in `ui.ts`). `/app/`: new invoice (discount: quick %, custom %, agreed total), invoice list (search, filters, sort by date or amount via the column headers; newest first by default), customers and products (both with search: same `search.ts` index as the pickers; products with Edit price), my data. Invoice view: `PrintActions` (Print/PDF → choose color or B&W), `PriceChanges` (on-screen note when product prices changed since the invoice). |
| `kept.ts` | `src/app/invoice/` | Unsaved new invoice, draft edits, My details and customer form, per account (ADR-37, 40), and the invoice list's filters while an invoice is open (ADR-38), kept in the tab. |
| `global-not-found.tsx` + `NotFoundText` | `src/app/` | The 404 page for any unknown address, in the user's language (ADR-39). |
| `Backup.tsx` | `src/app/` | Save my work / open saved file (Excel; old JSON accepted) on My details and the profile, welcome card on an empty app, reminder banner, `downloadBackup`. |
| `InvoiceView`, `printInvoice` | `src/app/InvoiceView.tsx` | Fixed A4 sheets with brand, stamp, signature; the only thing that prints. `printInvoice("color" \| "plain", fileName)` sets the style on `<html>`, then opens the print dialog (PDF = "Save as PDF"). |
| `account/` | `src/app/account/` | Optional sign-in with Google or e-mail and password (ADR-33, 35). `AccountLink` (header: to `/signin/` or `/profile/`), `auth.ts` (state, loads Firebase on demand), `firebaseAuth.ts` and `cloud.ts` (the only files importing Firebase; never import them statically). `sync.ts` keeps the account's browser copy and cloud copy the same (decision table: `lib/syncStep.ts`), `SyncNotices` asks what only the user can answer. `deleteCloudData`: "Delete my data from the account". Access rules: `firestore.rules`, pasted by hand into the Firebase console after every change. `e2e/sync.e2e.ts` runs devices and accounts against a fake cloud. Config: `src/lib/firebaseConfig.ts`, null = button hidden. |
| `SignIn`, `Profile` | `src/app/(app)/signin/`, `profile/` | ADR-34, 35. Each sends you to the other when the sign-in state doesn't fit. Not indexed. Profile reuses `BackupCard`. |
| `Privacy` | `src/app/(app)/privacy/` | `/privacy/`, in the UI language; linked from the sign-in and profile pages and landing footers. Must match what the code stores. |
| `Combobox` | `src/app/` | Autocomplete picker (ARIA combobox); value changes only by picking. Invoice lines (products) and buyer (clients). |
| `NumberInput` | `src/app/` | Amount/quantity field with on-screen pad + calculator. |
| `GeorgianModeProvider`, `TextInput`, `TextArea` | `src/app/GeorgianMode.tsx` | Global "ქა/EN" switch; free-text fields convert typed Latin to Georgian. Code, phone, e-mail, IBAN stay plain. |
| `DatePicker` | `src/app/` | Calendar popover: month/year dropdowns, keyboard, today/clear. |
| `Dashboard` | `src/app/` | KPI cards, hand-made SVG charts, revenue tree, top lists, timeline. No chart library. |
| `brand/` | `src/app/brand/` | `Logo`, `Header` (logo → `/`), `Intro` (startup animation). |
| `theme/` | `src/app/theme/` | `ThemeScript` (sets `.dark` before paint), `ThemeToggle`. |
| `shell/` | `src/app/shell/` | `nav.ts` (route in URL hash: `#new`, `#invoice/<n>`…), `Toolbar` + `ShellFrame` (rail / bottom bar, shortcuts N D I C P), `CommandPalette` (⌘K). |
| `i18n/` | `src/i18n/` | `LanguageProvider`/`useT()` (localStorage "kvitari-lang"), `LanguageSwitch`, `fmt()` with plurals `"a|b|c"`. Default English. |
| `pwa/` | `src/app/pwa/` | `PwaRegister` (service worker `public/sw.js?v=<build id>`, production only; the cache name follows the build id from `next.config` (`GITHUB_SHA`), so each deploy replaces the old cache), `InstallButton` (only when the browser fires `beforeinstallprompt`: Chrome/Edge/Android, not yet installed). |
| `logo.ts` | `src/lib/` | Seller logo (ADR-30): `logoSize` (fit 240 px), `isLogoDataUrl` (PNG/JPEG data URL, ≤ 80 000 chars), `withoutLogo` (invoice snapshots). Canvas resize lives in `invoice/Me.tsx`. |
| `AmountToWords` | `src/app/` | Amount input + live result on `/words`. |
| `TestResults`, `FileCheck` | `src/app/(app)/tests/` | `/tests`: every suite's cases green/red; JSON upload checker (`{amount, georgian}` or `{number, georgian}`) with a diff column. New suite = add it to `suites`. |

## Main ideas
- Business logic stays in `src/lib/` as pure functions, tested.
- Money: lari, 2 decimals (tetri), handled as strings / integer tetri, never floats. Never negative.
- Tests gate the build: `prebuild` runs Vitest. Browser tests (`npm run e2e`) run locally against `npm run dev` and in CI (job `e2e` in `pages.yml`, Python + openpyxl, runner's Chrome); deploy needs both jobs green. Every new logic function gets a `*.cases.ts`, a Vitest suite and a `/tests` section (user rule).
- Never save invalid input: forms validate on save, mark bad fields red, refuse to save (user rule).
- Saved invoices are snapshots: lines keep their own unit and price, so later product edits never change them.
- Routes: each route group has its own root layout (correct `<html lang>`): `(en)` `/`, `(ka)` `/ka/`, `(ru)` `/ru/`, `(app)` `/app/`, `/words/`, `/tests/` (noindex). `/en/` (old English address) is a meta-refresh page to `/` (noindex). Icons, `og.png`, manifest, sitemap, robots in `src/app/`. Landing → app passes the language as `/app/?lang=xx`.
- Security: meta Content-Security-Policy in both root layouts (`src/app/Csp.tsx`, production only; Pages can't send headers). The site loads nothing from other origins (fonts self-hosted, no analytics), except the Google hosts for sign-in and sync, allowed on app pages only (`<Csp signIn />`).
- Deploy: GitHub Pages static export (`GITHUB_PAGES=1` → `output: "export"`, basePath `/invoiceDesk`). `.github/workflows/pages.yml` runs lint + tests + build on push to `main`. Hand-built absolute URLs must use `NEXT_PUBLIC_BASE_PATH`. Cache Components off in all builds.
- Main address: Firebase Hosting (ADR-41), same static export at the site root; GitHub Pages above is the copy. By hand: `npx firebase-tools@16 deploy --only hosting` (needs `firebase login`; its predeploy step runs the tests and builds with `FIREBASE_HOSTING=1`, so a GitHub Pages `out/` is never uploaded).
- Phones: no horizontal scrolling anywhere (user rule). Checked at 320, 375, 768 and 1280 px in en/ka/ru: invoice lines use 2 rows, the invoice list becomes cards with sort buttons, the A4 view is scaled to the width with CSS `zoom` (`FitToWidth`, reset to 1 for print). Only `/tests` tables scroll inside their own box.
- Printing: colors are CSS variables keyed off `<html data-invoice-style>`; B&W also greys every SVG on the sheet.
