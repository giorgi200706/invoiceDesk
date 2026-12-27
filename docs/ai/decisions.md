# Decisions

Format: `## ADR-N: title (YYYY-MM-DD)`, then decision and why. Newest last. Mark replaced ones "Superseded by ADR-N". (Two decisions were once numbered 7–11 twice; the later ones are 7b–11b.)

## ADR-1: Next.js App Router (2026-12-11)
User's choice: the project will grow into a public product. App Router + TypeScript + Tailwind.

## ADR-2: Number-to-words in pure code, no library (2026-12-11)
Georgian vigesimal rules are small and fully covered by tests.

## ADR-3: Tests run before every build and are shown in the UI (2026-12-11)
User wants every build blocked by a red test and the results visible on `/tests`. Cases shared via `*.cases.ts`.

## ADR-4: Amounts in words as "X ლარი და Y თეთრი" (2026-12-11)
Parsed from the string into integer lari + tetri (no floats). Zero-part rule superseded by ADR-7b.

## ADR-5: Claude is dev manager and delegates to sub-agents (2026-12-11)
Faster delivery, lower token spend: cheapest model/effort that does the job well; audits fan out by area. Rules in `~/.claude/CLAUDE.md`, project audit areas in `CLAUDE.md`.

## ADR-6: Decimal numbers in words as "X მთელი Y მეასედი" (2026-12-11)
For checking external `{number, georgian}` JSON files on `/tests`. Denominator by digit count (მეათედი/მეასედი/მეათასედი), zero fraction left out, "ათას რვაას" (group nouns drop "ი" when more follows), "ერთი მილიონი".

## ADR-7: Data in browser localStorage, no backend yet (2026-12-11)
Extended by ADR-33: still the working copy, now also synced to Firebase for signed-in users.
Serverless and private per user; one JSON key `invoice-generator:v1`. Downside: one browser only; backup/backend later.

## ADR-8: Invoice number = `YYYYMMDD-N`, N a global running counter (2026-12-11)
Unique, never reset or reused (deleting doesn't free a number); date part = invoice date. Restoring an older backup keeps the higher counter (2026-12-20, from QA: a restore used to rewind it and repeat numbers already sent).

## ADR-9: PDF via the browser's print dialog (2026-12-11)
No PDF library: "Save as PDF" gives a vector PDF with correct Georgian text. Page title = invoice number, so the file gets that name.

## ADR-10: Auto-remember customers (2026-12-11)
Never type the same data twice: saving an invoice upserts the customer by ID code; seller entered once in "My details". (Products: see ADR-12.)

## ADR-11: Validate party fields before saving (2026-12-11)
Tax ID 9 digits, personal number 11, name required; optional email, phone (9–15 digits, optional +), Georgian IBAN with mod-97 check (stored uppercase, no spaces). Format errors while typing; "required" only after a save attempt.

## ADR-7b: Amounts always name both lari and tetri (2026-12-11)
User's choice: "5" → "ხუთი ლარი და ნული თეთრი"; "0" is valid. Invoice prices must still be above 0 (`priceToTetri`).

## ADR-8b: Georgian typing switch and calculator pad (2026-12-11)
Georgian typing without an OS keyboard (phonetic layout, 1:1; until the user picks, on only when the UI is Georgian, after a QA report found English notes turned into Georgian letters); number fields open a pad that also calculates (own parser, no `eval`). E-mail, IBAN, code, phone stay Latin.

## ADR-9b: Navigation: left icon rail + phone bottom bar + ⌘K palette (2026-12-11)
User picked Claude's recommendation. New invoice is always the most prominent item. Single-key shortcuts (N, D, I, C, P). Route in the URL hash so back/forward works.
Phones (user, 2026-12-27): "+" is exactly in the middle, so Products moved into More; a third tab on the right would cut Georgian names at 320 px.

## ADR-10b: Customers and products remember when they were added (2026-12-11)
For "new clients/products over time": `store.update` stamps `createdAt` (customers by code, products by name). Older items fall back to their first invoice.

## ADR-11b: No `opacity-*` on field labels (2026-12-11)
Opacity creates a stacking context that trapped the number pad and calendar under later content; use a muted text color.

## ADR-12: Invoice lines only from the product list (2026-12-11)
User rule: products must exist in the list; name/price can't be typed on the invoice. Unit and price are copied to the line (snapshot); a copied invoice takes today's price. Clients can still be typed as new. Discount values: see ADR-21.

## ADR-13: Demo data is generated and deterministic (2026-12-11)
Seeded PRNG in code (stable for tests), always in the current year. Where it is shown: ADR-19.

## ADR-14: Invoice sheet is fixed A4, max 2 pages / 40 lines (2026-12-11)
Stable, recognisable invoice: 1 page = 10 drawn slots; 11–40 lines → 2 pages (22 + 18), never more; a 41st line is refused. Signatures at the bottom of the last page; visual stamp + handwritten-style signature + document code (content hash) — a visual, not a legal e-signature, and the sheet must not claim it is. Brand on every page. The sheet stays Georgian in every UI language. Print and PDF both ask first (2026-12-15): in color (branded, zebra rows) or black & white (saves ink; logos, stamp and signature turn grey too).

## ADR-15: Three UI languages without an i18n library (2026-12-11)
Typed dictionaries (`dict.ka.ts` source, en/ru typed `typeof ka`, so a missing key fails the build), plurals `"a|b|c"`, choice saved in localStorage. Kept Georgian on purpose: printed invoice, amount in words, `/tests`, user data.

## ADR-16: SEO structure on the GitHub Pages address (2026-12-11)
Site https://giorgi200706.github.io/invoiceDesk/ (address replaced by ADR-41; SITE_URL in one place). Static landing page per language linked with hreflang (paths: ADR-20), app at `/app/`, Georgian "amount in words" at `/words/`. Title, description, canonical, Open Graph, sitemap, manifest, JSON-LD on every page; `/tests` noindex; meta robots instead of robots.txt (project Pages site). Intro animation only in the app. Goal: PageSpeed near 100.

## ADR-17: Brand renamed to Invoice Desk (2026-12-11)
Was "Kvitari". Latin spelling in all languages. Storage keys keep `kvitari-*` names so saved settings survive.

## ADR-18: Language from location without IP lookup (2026-12-11)
No server and no third-party IP lookup: saved choice → first ka/ru browser language → time zone (Tbilisi → ka, Russian zones → ru) → English. App: applied on first visit, an explicit choice wins. Landing pages never auto-redirect (crawlers need each page); a dismissible "available in your language" banner instead.

## ADR-19: Demo data lives only in demo mode (2026-12-15)
User wants demo data only while trying the demo, never in the normal app or other tabs. Demo mode = `?demo=1` in the tab's URL (landing "Try the demo", ⌘K): data generated in memory, edits stay in memory, nothing written to storage, user data never touched, no confirm. On app entry, demo data saved by older versions (seller id `demo-seller`) is removed. Leave with "Exit demo" (links inside the app keep the demo open, ADR-38).

## ADR-20: English is the main language (2026-12-15)
`/` = English landing, `/ka/`, `/ru/` (old `/en/` links now 404); fallback UI language and x-default hreflang are English. Georgian/Russian visitors still get their language in the app (ADR-18).

## ADR-21: Discount = any percent or an agreed total (2026-12-15)
User wants any discount and, after agreeing a price with the buyer (2 281 → 2 200), to enter that total and get the percent. Quick buttons 0/5/10/20%, typed percent 0–100 with up to 2 decimals, or agreed total ≤ subtotal. The total is stored exactly (`totalTetri`); `discountPct` is rounded to 2 decimals and only shown, so the sheet's discount amount is always subtotal − total.

## ADR-22: Editing a product price leaves saved invoices unchanged (2026-12-15)
"Edit price" changes the product only; invoice lines keep their own price. An invoice whose prices differ from today's product prices shows an amber on-screen note listing them (never printed, never in the PDF). Products are matched by name.

## ADR-23: Drafts, issued and cancelled invoices (2026-12-15)
Numbers are never reused or lost. A saved invoice is a draft: it can be edited (same counter; the date part follows a new date) or deleted (deleting the newest draft frees its number). "Issue" locks it (Print/PDF ask first, ADR-24): an issued invoice is never edited or deleted, only cancelled. User's choice: a simple cancel, no credit note (a minus invoice was too heavy for small freelancers). The cancelled invoice keeps its number and old amount, shows "0,00 ₾ after cancel", a red stamp with the date and the reason (required), and counts as 0 everywhere. Invoices saved before this count as issued. Credit notes may come back if VAT payers need them (ask an accountant).

## ADR-24: Correct, print as draft, paid/unpaid, form kept while typing (2026-12-15)
From the invoice user stories (product.md):
- "Correct" on an issued invoice = cancel it (reason "შესწორებულია, ცვლის ახალი ინვოისი") + a new draft with the same content (lines, prices, exact total), dated today, linked both ways by `corrects`. Both happen in one saved update (2026-12-20, from QA: the draft used to live only in the open tab, so closing it lost the replacement after the cancel).
- Print/PDF on a draft asks: "Issue and print" or "Print as draft". A draft prints with a big grey "მონახაზი" watermark, so it can't pass for a real invoice.
- Issued invoices are unpaid until "Mark as paid" (with a date, never before the invoice date; can be undone). The dashboard shows "Waiting for payment" and the number of drafts. Invoices saved before this count as unpaid. The demo marks invoices paid 3–16 days after their date.
- The new-invoice form lives in sessionStorage until saved, so leaving the page loses nothing; "Start over" clears it. "+ New product" adds a product from inside the form and refuses a name already in the list.

## ADR-25: Backup = JSON file, restore replaces; CSV for spreadsheets (2026-12-15)
File format and customer/product CSV superseded by ADR-26; restore-replaces, safety copy, reminder and invoice-list CSV still hold.
Data lives in one browser (ADR-7), so clearing site data wipes a business. User's choices:
- JSON backup `{app: "invoice-desk", version, exportedAt, data}` holds everything. Restore **replaces** all data after an on-page confirm with counts; the current data is downloaded first, so a wrong restore can be undone. No merge (invoice numbers and the counter make it error-prone). Every field is checked before anything is written; the counter is raised to the highest invoice number (ADR-8). A newer `version` is refused.
- CSV: invoice list out (the rows the filters show); customers and products out and in. Import upserts (customers by ID code, products by name), validates each row like the forms and skips bad rows with a report. CSV can't restore a whole business (no seller, lines, counter). Writes "," + UTF-8 BOM; reads "," or ";". Cells that Excel would run as formulas get a leading `'`.
- Reminder banner when there are invoices and no JSON backup in 7+ days (`kvitari-last-backup`); "Later" hides it for the session; never in demo mode.

## ADR-26: Backup = one Excel file to "save and continue" (2026-12-18)
User's goal: save your work at the end of a session, open the file next time (any browser or device) and continue as if there was no pause. User's choices:
- One `.xlsx` is the only backup (old `.json` backups still restore). Sheets: Invoices, Lines, Customers, Products, My details, plus a hidden `_data` sheet with the exact invoices + counter as JSON.
- Customers, products and my details can be edited in Excel and come back checked like the forms (bad or duplicate customer/product rows are left out and listed before confirming; bad my details refuse the file). Invoices can't be edited (ADR-23): import rebuilds the Invoices/Lines sheets from `_data` and refuses the file if they differ (amounts compared as numbers, so Excel's 3 vs 3.00 is no edit).
- An empty app (not demo) greets with "Continue from your saved file" / "Start fresh".
- Only business records come back; not settings or a half-filled new invoice.
- Own minimal xlsx writer/reader (`src/lib/xlsx.ts`, zip via the platform's CompressionStream), no library: SheetJS on npm is outdated with known issues, exceljs is heavy. Loaded only when saving/opening. Codes and phones are text cells so Excel keeps leading zeros.

## ADR-27: VAT 18% for VAT-registered sellers (2026-12-18)
Georgian VAT payers can't use the tool without it. A "VAT payer" checkbox on the seller; their invoices get VAT 18%, worked out after the discount, rounded half up to the tetri. User's choice: prices include VAT by default (VAT = total × 18/118); "add on top" is a per-invoice switch (VAT = net × 18%, total = net + VAT). `totalTetri` stays the amount to pay, so stats, statuses and backups are unchanged; the invoice keeps `vatTetri` and `vatIncluded` as a snapshot. An agreed total (ADR-21) is before VAT added on top. Excel files saved before this (no "vat" column) still open. Not done: 0% / VAT-free items, mixed rates, credit notes. Limit: the legal VAT invoice (ანგარიშ-ფაქტურა) is issued on rs.ge; ours is the payment request showing VAT, so don't promise more (ask an accountant).

## ADR-28: Playwright browser tests replace repeated manual/AI QA (2026-12-18)
User's goal: rerun the QA plan after every change for free, instead of spending AI agent quota on the same clicks. Playwright tests in `e2e/` seed localStorage directly (fast, deterministic) and check downloads; Excel edits go through openpyxl (Python) to prove files from another program still import. Runs on the installed Google Chrome (`channel: "chrome"`) to avoid a browser download; runs in CI on the runner's Chrome too (2026-12-20). A test that shows a known bug stays red until the bug is fixed. Not covered: LibreOffice/real Excel re-saves, screen-reader output, dark mode visuals, ka/ru wording.

## ADR-29: "Send to client" opens a ready e-mail; the user attaches the PDF (2026-12-18)
User wants to send the invoice to the client by Gmail right after making the PDF. The PDF comes from the print dialog (ADR-9), so the page never holds the file and can't attach it. User chose the cheapest option: open Gmail compose (or `mailto:` for other mail apps) with the client's address, subject and a Georgian text (amount, IBAN), and the user attaches the saved PDF. Offered after "Save as PDF" and by its own button; only on issued, not cancelled invoices (a draft must be issued first, as with print). A typed address is saved on the customer. Later, if asked: an in-browser PDF + phone Share sheet (file attached), and direct sending with the Gmail API only with a backend (Google's verification for the send scope).

## ADR-30: Seller logo stored once, not in invoices or Excel (2026-12-20)
Portfolio/product polish: the seller's logo replaces the Invoice Desk mark at the top of the sheet (Invoice Desk stays in the footer). Stored once on the seller as a resized data URL (max 240 px, ~60 KB), stripped from invoice snapshots so localStorage (~5 MB) isn't filled by copies; so the sheet always shows the current logo, even on old invoices (branding, not legal content). JSON backup keeps it; the Excel file leaves it out (base64 would pass Excel's 32 767-char cell limit), and opening an Excel file keeps the logo already in the app.

## ADR-31: `/words` stays Georgian for search engines; tools follow the UI language (2026-12-20)
`/words` is the Georgian search entry (ADR-16). Its heading, intro, examples and FAQ (with FAQ JSON-LD) stay server-rendered in Georgian to match its Georgian title and description; translating them would serve English in the indexed HTML (client components render in the default language). The converter's controls and links follow the UI language. `/tests` (noindex) is fully translated except test data.

## ADR-32: QA pass before publishing; robustness rules (2026-12-20)
User wants the project "ideal and done" before writing a public post. Five parallel QA agents (correctness, security, UX/a11y/i18n, performance/SEO/PWA/print, code review) tested the production build; every finding was reproduced before fixing. Rules that came out of it:
- A save that fails (storage full or blocked) is never silent: an alert says the change wasn't saved and points to the Excel save. Unreadable stored data is kept aside, never overwritten.
- Limits: totals and lines ≤ 999 999 999,99 (the amount-in-words range), no line worth 0,00, input lengths sized to the A4 sheet (`MAX_LEN`).
- Files from outside are untrusted: the .xlsx reader caps sizes and rows and scans linearly; any failure ends in the "damaged file" message.
- Meta CSP (production) and least-privilege CI (only the deploy job gets the Pages token; PRs are checked, not deployed).
- Accessibility target: 0 axe violations (WCAG 2.1 AA) outside the printed sheet, keyboard focus never lost to the page.
Closed by ADR-41 (own origin on Firebase, no custom domain): the app shared the github.io origin, so other sites of the same account could read its localStorage. (The other open point, weeks across two months in the revenue tree: ADR-36.)

## ADR-33: Optional accounts with Firebase, hosting stays on GitHub Pages (2026-12-26)
User wants Google sign-in and data linked to the account, free, for the portfolio. Firebase (Auth + Firestore) needs no card and doesn't pause; Supabase's free projects pause after a week without activity, so a recruiter could find it broken. GitHub Pages stays: already live, links and SEO keep working. Sign-in is optional, the app and demo work without it. Popup sign-in, because redirect needs the app on Firebase's own domain. Firebase loads when the account menu opens (not on the Google button: a download between click and popup gets the popup blocked) or for someone already signed in.
Hosting (asked again and checked 2026-12-26): "adding a backend" did not mean new hosting. The browser talks to Firebase directly. Server code is needed only for a secret key or work done while the app is closed (automatic e-mails, payments, scheduled reminders). Suggested then, not decided: one Cloudflare Worker (free, 100,000 requests a day) beside the site. Vercel's free plan is non-commercial only.
Sync: localStorage stays the working copy (offline works, screens unchanged); one Firestore document per account, holding everything and sent whole on each save, not one record per invoice (≤ 1 MB, ~750 invoices) with a version number that rises by one per save, enforced by `firestore.rules`. Rules that must hold:
- If two devices changed the data, nothing is overwritten: the user picks, and the dropped copy is downloaded as Excel first. The counter is the higher of the two (ADR-8).
- A missing or damaged browser copy never replaces a good cloud copy.
- Each account has its own browser copy; on sign-out it is removed once the cloud has everything. Work made without signing in moves to an account only if the user agrees.
- Demo data never reaches an account.
- Deleting account data (user's request, 2026-12-26) saves an empty document as the next version instead of removing it. With the document gone, another device would send its copy back, and versions restarting at 1 could make an old copy look current. Other devices ask: save it again or delete it here too. An Excel copy is downloaded before every deletion. The Firebase sign-in record stays (deleting it needs a fresh Google login); the privacy page says so.

## ADR-34: Sign-in page and profile page instead of the header popup (2026-12-26)
User's request and choices: the header's profile button leads to a page, not a popup. Signed out → `/signin/` (Google; e-mail added by ADR-35; "Continue without an account" leads to the app). Signed in → `/profile/`: account, sync status, sign out, save / open Excel, delete my data. Not chosen: CSV or merging import on the profile, deleting the sign-in record. The header's Save / Open button is gone (user, 2026-12-27: less important now that there are accounts); saving and opening Excel stays on My details (works without an account) and on the profile. Replaces ADR-33's "Firebase loads when the account menu opens": it now loads with the sign-in page, for the same pop-up reason.
In-app screens change the URL with `history.pushState`, not `location.hash =`: Next ignores entries it didn't create, so Back from another page changed the URL but kept that page on screen.
The header logo opens the app (`/app/`, New invoice), no longer the landing page (user, 2026-12-26). In the demo it stays in the demo; "Exit demo" leaves it. The landing page is reached with "About" (bottom of the rail, phones: More), in the UI language.

## ADR-35: E-mail and password next to Google (2026-12-26)
User's request: sign up and sign in with e-mail and password on the same page, same fields, Google stays; check the e-mail and require a capital letter and a number, "as in popular websites". One form with a Sign in / Sign up switch; the Google button does both. New passwords: 8+ characters, A–Z, 0–9. Checked in the browser only, and only when signing up: Firebase itself enforces 6 characters, and its reset page accepts those, so signing in must not apply our rules.
- "Forgot password?" sends Firebase's reset e-mail; without it a forgotten password would mean lost work. The answer never says whether the address has an account.
- Signing up does say that an address is taken: the account opens at once, so the result shows it anyway, and the message helps people who forgot they signed up. Hiding it would need confirming the e-mail before the account opens.
- The e-mail is checked for its format, not confirmed with a link. Consequence: if someone signs up with a password and later uses Google with the same address, Firebase keeps the account but drops the unconfirmed password (reset sets a new one).
- Username of an account with a password = the part of the e-mail before "@", even if it was also used with Google (user, 2026-12-26). Google-only accounts show the Google name.
- Change password is on the profile, only for accounts that have a password; it asks for the current one, so an open browser alone is not enough to take over the account (user asked for the function, 2026-12-26).
- Needs the Email/Password provider switched on in the Firebase console.

## ADR-36: Income tree by calendar month; the sheet says "created electronically" (2026-12-27)
User's choices after a page-by-page review:
- The dashboard showed two different sums for the same month, because the tree put a whole week in the month of its Monday. Now a week across two months is split and each month shows only its own days, so the tree, the charts and "This month" agree.
- The line under the seller's signature is "შექმნილია ელექტრონულად" (was "ელექტრონულად ხელმოწერილია", signed electronically): the signature is only a visual (ADR-14).

## ADR-37: Typed work is kept, not guarded by a "leave?" question; customers are matched by ID code (2026-12-27)
From the UI/UX test (7 serious bugs, each with a test in `e2e/mixups.e2e.ts`):
- Unsaved draft edits, My details and the open customer form stay in this tab (sessionStorage, `invoice/kept.ts`) until saved or cancelled. Not a warning on leaving: the browser's Back can't be stopped reliably, and the new-invoice form already works this way (ADR-24). A draft with unsaved edits always opens in the editor, so it can't be issued or printed without them. Kept edits are dropped if the saved record has changed since.
- Only what replaces typed work asks first: "Copy as new", "Start over", Edit on another customer.
- An invoice's buyer can't use an ID code that belongs to a customer with another name. The same name and code = the same customer (Excel restore gives new ids), and what was left empty stays as saved. A picked customer given a new code becomes a new customer.
- Number pad: the field follows every key, "Insert" only closes the pad; the first digit replaces the old value.

## ADR-38: Medium bugs from the UI/UX test (2026-12-27)
Tests: `e2e/fixes.e2e.ts`. What the code doesn't explain:
- A new invoice left open takes the products' current prices when it is opened again; a saved draft keeps its own prices, and can keep a product that was deleted since. A new invoice can't use a deleted product.
- A note longer than 3 printed lines only warns (the sheet still cuts it): the form measures it with the sheet's own text style.
- Payment date: from the invoice date to today. An invoice dated ahead can only be paid on its own date.
- A discount that makes the total 0,00 is refused, by percent as well as by agreed total.
- Adding a product with a name already in the list is refused (it used to replace the price silently); prices change with "Edit price".
- The invoice list keeps its search, filters and sorting only between the list and its invoices; any other screen resets them.

## ADR-39: Small bugs from the UI/UX test (2026-12-27)
Tests: `e2e/fixes.e2e.ts`. What the code doesn't explain:
- "Weakest" week or month is shown only when something is below the best one; with one active month there is nothing to compare.
- One 404 page for the whole site (`global-not-found.tsx`) needs Next's experimental `globalNotFound` flag, because each language has its own root layout. Check it when Next is upgraded. GitHub Pages serves it as `404.html`.
- Discount and VAT options are real radio inputs, so arrow keys and the single Tab stop come from the browser. The one-letter shortcuts work while a radio has focus.

## ADR-40: Serious bugs from the second test (2026-12-27)
User: fix only the serious ones; the small ones are in the backlog. Tests: `e2e/mixups.e2e.ts`, `e2e/sync.e2e.ts`.
- Everything typed belongs to one account (the new-invoice form too), and every screen starts anew when the account changes, also from another tab. Typed work moves along with "Move to my account" (but never replaces a customer half typed in the account) and is dropped when the account's data is deleted, without a copy in the Excel backup: deleting means everything.
- "Move to my account" removes the signed-out copy at once, not when the cloud has it: the account's copy in this browser is kept until then anyway, and a leftover was offered to the next person.
- An invoice's buyer changes the saved customer only in the fields typed on that invoice. Its other fields may be an older copy.
- An open edit of a customer or draft is dropped when that record is saved or deleted in another tab, as kept edits already were (ADR-37): the newer saved version wins.

## ADR-41: Firebase Hosting is the main address (2026-12-27)
User asked for Firebase Hosting, then to make it the main address; no custom domain. Address: https://invoicedesk-4a226.web.app (its own origin, so no other site of the GitHub account shares its localStorage). GitHub Pages stays on: saved work lives in localStorage per address, so signed-out users would not find their invoices on a new one, and shared links point there.
- `SITE_URL` (canonical links, sitemap, share previews) is the Firebase address in both builds, so Google keeps one copy. No redirect from GitHub Pages: signed-out users still need to reach their work there.
- Pages are served `no-cache`: Firebase's default hour would leave old pages asking for script files the next deploy removed.
- The pre-deploy command must not contain `=`: the Firebase CLI then skips it without an error and uploads whatever is in `out/` (the first deploy went out without styles this way). Hence the `build:firebase` script.
- Not done: automatic deploy from CI (needs a Google service-account key as a GitHub secret).
