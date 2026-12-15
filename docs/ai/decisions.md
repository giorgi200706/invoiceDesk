# Decisions

Format: `## ADR-N: title (YYYY-MM-DD)`, then decision and why. Newest last. Mark replaced ones "Superseded by ADR-N".

## ADR-1: Next.js App Router (2026-12-11)
Chosen by the user: the project will grow into a public product. App Router + TypeScript + Tailwind, default `create-next-app` setup.

## ADR-2: Number-to-words in pure code, no library (2026-12-11)
Georgian vigesimal rules are small and fully covered by unit tests; no dependency needed.

## ADR-3: Tests run before every build and are shown in the UI (2026-12-11)
User wants every build blocked by a red test and wants to see the results on a page. `prebuild` runs Vitest; cases are shared via `*.cases.ts` and rendered on `/tests`.

## ADR-4: Amounts in words as "X ლარი და Y თეთრი" (2026-12-11)
Prices have 2 decimals (tetri), entered with "." or ",". Parsed from the string into integer lari + tetri (no floats). Zero parts are omitted ("5" → "ხუთი ლარი", "0.50" → "ორმოცდაათი თეთრი"). Range 0.01–1000.00 for now, limited by the number function. Zero-part rule and minimum 0.01 superseded by ADR-7.

## ADR-5: Claude works as dev manager and delegates to sub-agents (2026-12-11)
User wants faster delivery and lower token spend. Claude decides per task whether to use sub-agents and picks the cheapest model/effort that does the job well (haiku for search/mechanical, sonnet for routine work, opus for hard judgment). Audits fan out to parallel agents by area. Rules live in the global `~/.claude/CLAUDE.md` (applies to all projects); project-specific audit areas in `CLAUDE.md` → "Working mode".

## ADR-6: Decimal numbers in words as "X მთელი Y მეასედი" (2026-12-11)
User checks externally produced JSON files of `{number, georgian}` (e.g. "935807,71") against our code on `/tests`. Those use the math-style decimal format, so a separate `decimalToGeorgianWords` was added (user's choice) instead of stretching the lari/tetri one. Conventions: fraction denominator by digit count (მეათედი/მეასედი/მეათასედი), zero fraction left out, 1000 = "ათასი", group nouns drop "ი" when more follows ("ათას რვაას"), 1 000 000 = "ერთი მილიონი". The user's first sample spelled "ოცდთ…" and "ათასი რვაას"; we treat "ოცდათ…" and "ათას რვაას" as correct.

## ADR-7: Data in browser localStorage, no backend yet (2026-12-11)
Prototype stage; user offered SQLite or browser storage. localStorage keeps it serverless and private per user. One JSON key (`invoice-generator:v1`). Downside: data stays in one browser; export/backup or a backend comes later.

## ADR-8: Invoice number = `YYYYMMDD-N`, N a global running counter (2026-12-11)
User wants unique numbers starting at 1, growing forever, with the issue date visible. N never resets or gets reused (deleting an invoice doesn't free it). Date part is the invoice date.

## ADR-9: PDF via the browser's print dialog (2026-12-11)
No PDF library: "Save as PDF" in the print dialog gives a vector PDF with correct Georgian text for free. Page title is set to the invoice number so the file gets that name.

## ADR-10: Auto-remember customers and items (2026-12-11)
User must never type the same data twice. Saving an invoice upserts the customer (by ID code) and each line item (by name, with unit and last price). Seller data is entered once in "my data".

## ADR-11: Validate party fields before saving (2026-12-11)
User requirement: wrong formats are never saved and the user is told what's wrong. Rules: tax ID 9 digits, personal number 11 digits, name required; optional email, phone (9–15 digits, optional +), IBAN (Georgian only: GE + 2 digits + 2 letters + 16 digits, mod-97 checksum). Format errors show while typing; "required" errors only after a save attempt. IBAN is stored uppercase without spaces.

## ADR-7: Amounts always name both lari and tetri (2026-12-11)
User's choice, matching their reference data: zero parts are written as "ნული", never dropped. "0.01" → "ნული ლარი და ერთი თეთრი", "5" → "ხუთი ლარი და ნული თეთრი". Applies everywhere `amountToGeorgianWords` is used (invoice included). Zero is a valid amount: "0" → "ნული ლარი და ნული თეთრი" (user, same day). Invoice line prices still must be above 0; `priceToTetri` enforces that, not the words function. `decimalToGeorgianWords` keeps leaving out a zero fraction (ADR-6).

## ADR-8: Georgian typing switch and calculator pad (2026-12-11)
User wants Georgian typing without a Georgian OS keyboard, and fast number entry without the keyboard. Typed Latin is converted live with the standard phonetic layout (1:1, so the caret doesn't jump), switch on by default. Number fields open a custom pad that also calculates ("25×17" → 425); own parser, no `eval`. Fields that must stay Latin/digits (e-mail, IBAN, code, phone) are not converted.

## ADR-9: Navigation as left icon rail + phone bottom bar + ⌘K palette (2026-12-11)
User asked for a "command action center" toolbar with icon tooltips and asked for advice; chose Claude's recommendation. Desktop: vertical rail on the left (wide screens have spare width; the top is taken by the brand header and switches; familiar from Linear/Notion/Slack). Phones: bottom bar with icon + label (no hover on touch, thumb reach), raised "+" for the main action. New invoice is always the most prominent item. ⌘K/Ctrl+K palette for fast actions and search; single-key shortcuts (N, D, I, C, P). Route state lives in the URL hash so back/forward works without splitting the app into many routes yet.

## ADR-10: Customers and products remember when they were added (2026-12-11)
Needed for "new clients / new products over time" on the dashboard. `store.update` stamps `createdAt` on new items and keeps it on edits (customers keyed by code, products by name), so no screen has to remember to do it. Older items have no date; the dashboard falls back to the first invoice that used them.

## ADR-11: Popovers and opacity (2026-12-11)
Field labels must not use `opacity-*`: opacity creates a stacking context that trapped the number pad and calendar under later content. Use a muted text color instead.

## ADR-12: Invoice lines only from the product list; discounts (2026-12-11)
User rule: a product that isn't in the list can't be put on an invoice, and name/price can't be typed on the invoice. Lines are picked with autocomplete; unit and price are copied from the product (snapshot, so old invoices keep their prices; a copied invoice takes today's price). Saving an invoice no longer adds products. Clients can still be typed as new (only products are restricted). Discount: one per invoice, 5/10/20%, applied to the subtotal; invoices from before keep working (no `discountPct` = none).

## ADR-13: Demo data is generated, deterministic, and replaces data only after a confirm (2026-12-11)
User wants realistic test data with patterns to grow analytics on. Generated in code with a seeded PRNG (stable for tests), not a static JSON file, so it always lands in the current year.

## ADR-14: Invoice sheet is fixed A4, max 2 pages / 40 lines; PDF in color, print plain (2026-12-11)
User wants a stable, recognisable invoice. One page = always 10 line slots (empty slots drawn) so nothing jumps; 11–40 lines → 2 pages (22 + 18 slots, measured to fit totals, note and signatures), never more. Adding a 41st line is refused with a message to start a new invoice. Signatures sit at the bottom of the last page. Seller side gets a visual stamp and a handwritten-style signature plus a document code (hash of the invoice content); it is a visual, not a legally valid e-signature, and the sheet must not claim it is. Brand (now Invoice Desk) on every page (header mark + footer). Print and PDF both use the browser print dialog; clicking either first asks for the style (2026-12-15, user request): in color (branded, zebra rows, print-color-adjust exact) or black and white (saves ink; every drawing on the sheet, i.e. logos, stamp, signature, is turned grey too). The printed sheet stays Georgian in every UI language.

## ADR-15: Three UI languages without an i18n library (2026-12-11)
Plain typed dictionaries (`dict.ka.ts` as source, en/ru typed `typeof ka` so a missing key fails the build), plural forms inline as `"a|b|c"`. Language saved in localStorage; server renders Georgian first. Kept Georgian on purpose: the printed invoice (legal document for Georgian clients), amount in words, the `/tests` tools, user data.

## ADR-16: SEO structure on the GitHub Pages address (2026-12-11)
Site URL is https://giorgi200706.github.io/invoiceDesk/ (user's choice; a custom domain can come later, SITE_URL lives in one place). The app only renders in the browser, so search engines need real pages: a static landing page per language at `/` (en, since ADR-20), `/ka/`, `/ru/` linked with hreflang, the app moved to `/app/`, the Georgian "amount in words" tool at `/words/` as its own search entry. Every page has title, description, canonical, Open Graph; sitemap, web manifest, JSON-LD (WebApplication + FAQ). `/tests` is noindex. On a project Pages site robots.txt is not read at the domain root, so indexing rules use meta robots and the sitemap is submitted in Search Console. Intro animation only inside the app (it would slow the landing page score). Goal: PageSpeed Insights (pagespeed.web.dev) near 100 in all four areas.

## ADR-17: Brand renamed to Invoice Desk (2026-12-11)
User renamed the product from "Kvitari" to "Invoice Desk" (matches the repo `invoiceDesk`). Latin spelling in all languages. Storage keys keep the old `kvitari-*` names so saved settings survive; they are internal and never shown.

## ADR-18: Language from location without IP lookup (2026-12-11)
User wants visitors from Russia to get Russian automatically. GitHub Pages has no server and an IP-geolocation service would send every visitor's IP to a third party, so `detectLang` uses only what the browser knows: saved choice → first ka/ru browser language → time zone (Asia/Tbilisi → ka, Russian zones → ru) → English browser → en (was ka before ADR-20). App: applied automatically on first visit; an explicit choice always wins. Landing pages: never auto-redirect (crawlers must see each language page), a dismissible "available in your language" banner instead.

## ADR-19: Demo data lives only in demo mode (2026-12-15)
User wants demo data visible only while trying the demo, never in the normal app or other tabs. Demo mode = `?demo=1` in the tab's URL (landing "Try the demo", ⌘K opens the same); the data is generated in memory, edits stay in memory, nothing is written to storage, so the user's own data is never touched and no confirm is needed. On app entry, demo data saved by older versions (seller id `demo-seller`) is removed. Leaving: any link without `?demo=1` (e.g. the logo → landing). App logo links to the landing (`/`), not `/app/`. Supersedes ADR-13's "replaces data after a confirm".

## ADR-20: English is the main language (2026-12-15)
User wants English as the site's main language. `/` is the English landing page, Georgian moved to `/ka/` (old `/en/` links now 404); fallback UI language is English; x-default hreflang points to English. Georgian/Russian visitors still get their language in the app by detection (ADR-18). Printed invoice and amount in words stay Georgian (ADR-15).
