# Architecture

## Stack
Next.js 16 (App Router, `src/` dir), React 19, TypeScript, Tailwind CSS 4, Vitest. npm.

## Structure
- `src/app/`: routes and UI. Route-specific components live next to their page.
- `src/lib/`: pure logic (no React), unit-tested with a `*.test.ts` file beside it.

## Inventory
| Item | Where | Purpose |
|---|---|---|
| `numberToGeorgianWords` | `src/lib/` | Integer 1–1000 → Georgian words. Vigesimal system, see file header. |
| `amountToGeorgianWords`, `parseAmount` | `src/lib/` | Amount string (0–999 999 999.99, `.` or `,`) → "… ლარი და … თეთრი". Builds on `numberToGeorgianWords`. |
| `decimalToGeorgianWords` | `src/lib/` | Decimal string (0–999 999 999, up to 3 decimals) → "… მთელი … მეასედი". Builds on `numberToGeorgianWords`. |
| `diffText` | `src/lib/` | Character diff of two texts (same / extra / missing), edits slid to word boundaries. Used by `FileCheck`. |
| `latinToGeorgian`, `georgianToLatin` | `src/lib/georgianLayout.ts` | Georgian phonetic QWERTY layout, 1:1 per character (keeps caret position). |
| `evaluateExpression`, `formatCalcResult` | `src/lib/calc.ts` | Safe calculator parser (no eval) for the number pad; result rounded, "," decimals, never negative. |
| `GeorgianModeProvider`, `GeorgianToggle`, `TextInput`, `TextArea` | `src/app/GeorgianMode.tsx` | Global "ქა/EN" switch (bottom-right, saved in localStorage). `TextInput`/`TextArea` convert typed Latin to Georgian when on. Used for free-text fields only (names, address, product, unit, note, search); code, phone, e-mail, IBAN stay plain. |
| `NumberInput` | `src/app/NumberInput.tsx` | Drop-in for amount/quantity fields: tap opens an on-screen pad + calculator, "ჩასმა" inserts the result. Hides the phone keyboard on touch devices. |
| `calendar.ts` | `src/lib/` | Month/weekday names (ka/en/ru, Monday-first), month grid, display dates. ISO strings built from numbers (no timezone bugs). |
| `stats.ts` | `src/lib/` | Dashboard math: ISO weeks, revenue tree (a week belongs to the month of its Monday), weekly/monthly series, best/worst period (an unfinished period is never "worst"), KPIs, top lists, activity. `today` is always passed in. |
| `DatePicker` | `src/app/` | Calendar popover replacing `<input type="date">`: month/year dropdowns, arrows, keyboard, today/clear. |
| `Dashboard` | `src/app/` | Business desk: KPI cards, hand-made SVG charts (best green, worst amber), revenue tree, new clients/products, top lists, timeline. No chart library. |
| `brand/` | `src/app/brand/` | `Logo`, `Header` (sticky, actions slot), `Intro` (startup animation, once per session, skipped on reduced motion). |
| `theme/` | `src/app/theme/` | `ThemeScript` (sets `.dark` before paint), `ThemeToggle`/`toggleTheme`. Dark mode is class-based (`@custom-variant dark` in globals.css). |
| `shell/` | `src/app/shell/` | `nav.ts` (route in URL hash: `#new`, `#dashboard`, `#invoice/<n>`…), `Toolbar` + `ShellFrame` (left rail / phone bottom bar, shortcuts N D I C P), `CommandPalette` (⌘K). |
| `discountTetri`, `DISCOUNTS` | `src/lib/invoice.ts` | Invoice discount 0/5/10/20%, half-up to the tetri. Invoice stores `subtotalTetri`, `discountPct`, `totalTetri` (= to pay). |
| `src/i18n/` | `src/i18n/` | `LanguageProvider`/`useT()` (localStorage "kvitari-lang"), `LanguageSwitch`, `fmt()` with plural strings `"a|b|c"`. |
| `layoutInvoice`, `documentCode`, `MAX_INVOICE_LINES` | `src/lib/invoiceLayout.ts` | A4 page plan (10 slots / 22 + 18, max 40) and the content fingerprint printed by the signature. |
| `InvoiceView`, `printInvoice` | `src/app/InvoiceView.tsx` | Fixed A4 sheets with brand, stamp, signature; `printInvoice("plain"\|"color", name)` picks the style, then opens the print dialog. |
| `search.ts` | `src/lib/` | In-memory index for autocomplete: name/code ranking, code prefix, Latin→Georgian. Fast for 10 000+ items. |
| `Combobox` | `src/app/` | Autocomplete picker (ARIA combobox). Value changes only by picking from the list; free text is reverted. Used for invoice lines (products) and buyer (clients by name or code). |
| `demoData.ts` | `src/lib/` | Seeded demo dataset: vegetable seller, 24 clients, 55 products, ~210 invoices this year with built-in patterns (driver/one-off clients, seasonality, baskets bought together, discounts). Loaded from ⌘K ("სადემონსტრაციო მონაცემები") or the landing "Try the demo" link (`/app/?demo=1`, `loadDemoFromUrl`: no confirm if data is empty, flag removed from the URL); replaces existing data only after a confirm. |
| `sanitizeAmountInput` | `src/lib/` | Amount inputs keep only digits, `.` and `,` as the user types, so `-` can't be entered. |
| `*.cases.ts` | `src/lib/` | Shared test cases per function: used by Vitest and by `/tests`. |
| `invoice.ts` | `src/lib/` | Line totals (qty in thousandths × price in tetri), money formatting, invoice number `YYYYMMDD-N`. |
| `validate.ts` | `src/lib/` | Field format checks (email, Georgian IBAN with checksum, tax ID 9 / personal no. 11 digits, phone); return an error key (translated in the UI) or "". |
| `store.ts` | `src/app/` | Client data store in localStorage (seller, customers, products, invoices, counter) + `useData` hook. |
| `InvoiceApp` | `src/app/` | `/app/`: tabs for new invoice, invoice list (search/filter), customers, products, my data. |
| `InvoiceView` | `src/app/` | Printable invoice sheet; the only thing that prints. PDF = browser print → "Save as PDF". |
| `AmountToWords` | `src/app/` | Client component: amount input + live result on `/words`. |
| `/tests` page, `TestResults` | `src/app/tests/` | Runs every suite's cases in the browser, shows each green/red plus a summary. New suite = add it to the `suites` list there. |
| `FileCheck` | `src/app/tests/` | Upload a JSON array; each entry is compared (whitespace-normalized) by its key: `{amount, georgian}` with `amountToGeorgianWords`, `{number, georgian}` with `decimalToGeorgianWords`. Both schemas can be mixed in one file, shown green/red with totals; red rows get a diff column (extra = amber strikethrough, missing = blue underline). Runs only in the browser, nothing is sent anywhere. |

## Main ideas
- Business logic stays in `src/lib/` as pure functions so it can be reused (e.g. in the PDF later) and tested.
- UI text: Georgian (default), English, Russian via `src/i18n/` (`dict.ka.ts` is the source; en/ru typed `typeof ka`). The printed invoice, amount in words and `/tests` stay Georgian.
- Money: currency is lari (GEL), 2 decimals (tetri). Amounts are handled as strings / integer tetri, never floats, to avoid rounding errors. Amounts are never negative: inputs block `-`, logic rejects it.
- Tests gate the build: `prebuild` runs `vitest run`, so `npm run build` fails if any test is red.
- Test cases live in a `*.cases.ts` file so the same list is checked at build time and shown in the UI.
- User rule: never save invalid input. Every form validates on save, marks bad fields red with a message, and refuses to save.
- User rule: every new logic function gets a `*.cases.ts` file, a Vitest suite and a section on `/tests`.
- Deploy: GitHub Pages (static export, `GITHUB_PAGES=1` → `output: "export"`, basePath `/invoiceDesk`; Cache Components off there). Workflow `.github/workflows/pages.yml` runs lint + tests + build on push to `main`. Any absolute URL built by hand must use `NEXT_PUBLIC_BASE_PATH`.
- Routes: each route group has its own root layout (correct `<html lang>`): `(ka)` `/` landing, `(en)` `/en/`, `(ru)` `/ru/`, `(app)` `/app/` (the app shell + `InvoiceApp`), `/words/` (tool + SEO text), `/tests/` (noindex). Landing pages live in `src/landing/` and must not import the store or app shell (keeps them light). `src/lib/site.ts` holds SITE_URL/name; `src/lib/seo.ts` builds metadata and JSON-LD. Icons, `og.png`, manifest, sitemap, robots are in `src/app/`. Cache Components is off in all builds (static export needs it off; one setting avoids dev-only errors).
- `detectLang` (`src/lib/detectLang.ts`): first-visit language from saved choice, browser language, time zone. Landing → app hands the language over as `/app/?lang=xx`.
- PWA: `public/sw.js` (network-first pages, cache-first hashed files; bump VERSION to reset caches), registered by `src/app/pwa/PwaRegister.tsx` in production only; `InstallButton` in the app header appears when the browser offers install. iPhone has no install prompt: Share → Add to Home Screen.
