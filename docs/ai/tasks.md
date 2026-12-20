# Tasks

## Now

## Next
- Portfolio plan (in order): LinkedIn post (draft ready, user posts it with the video) → AI "describe work → draft invoice" (needs a serverless key proxy) → case-study page "How I built this with AI" → custom domain → real users.
- User feedback on the invoice prototype.

## Backlog
- Decisions for the user (ADR-32): custom domain (own origin for localStorage); dashboard revenue tree by calendar month instead of week-of-Monday.
- From QA, small: duplicate-code check on the new-invoice buyer form; Delete draft / Correct still use the browser's confirm(); IDN e-mail domains not accepted; long Georgian tab labels truncated at 320 px.
- Business analytics (user's ideas): returning vs one-time clients, client/product "drivers" (share of revenue, Pareto), products bought together, seasonality, clients who stopped buying. Demo data already has these patterns.
- Later: a backend + accounts (sync between devices).
- VAT follow-ups (ADR-27): 0% / VAT-free products, credit notes if VAT payers need them; landing/FAQ line about VAT (say it is not the rs.ge tax invoice).
- From the user stories (later): "issued on / cancelled on" dates (B5), due date + late invoices (A11, D3), line notes (A5), line reorder (A6), new invoice from a customer page (A4, E3), partial cancel (B6), part payment (D4), bulk delete of drafts (C4). Products page still silently replaces a product with the same name. From the QA report: on a failed save, highlight and focus the bad invoice line.
- Send with the PDF attached (ADR-29 follow-ups): in-browser PDF + phone Share sheet; direct Gmail sending needs a backend. "Sent on" date and reminder e-mails, with due dates.
- Maybe: install hint for Safari/iPhone (no install prompt there).

## Done
- 2026-12-21: demo video recorded with a browser script (live demo, ~35 s): GIF at the top of the README, MP4 for LinkedIn.
- 2026-12-20: MIT license (user's choice); GitHub About box filled in (description, site link, topics).
- 2026-12-20 (QA pass, ADR-32): 5 parallel QA reviews of the production build, findings reproduced and fixed. Data: restore keeps the counter, "Correct" saves the replacement draft at once, failed saves alert, unreadable stored data is kept aside, totals capped, 0,00 lines refused, Excel round trip with control characters/emoji, hardened .xlsx reader, CSV formula guard, duplicate customer codes and empty units refused, stricter e-mail. UX/a11y: 0 axe violations, skip link, focus handling, page titles per language, tap targets, demo banner, welcome card for new visitors, empty states, styled logo button. Sheet: clear cancelled totals, formatted quantities, true B&W. Dashboard top products include discounts. RU wording. PWA cache per build. CSP, least-privilege CI with PR checks, `package.json` metadata, README rewrite. Browser tests: 45 (main flow + a11y added).
- 2026-12-20 (portfolio polish): README updated (live link fixed, new screenshots, test counts, features); Playwright tests in CI before deploy; `InvoiceApp.tsx` split into `src/app/invoice/`; seller logo on the invoice (ADR-30); `/tests` translated, `/words` text stays Georgian (ADR-31); `/en/` redirects to `/`; demo has drafts, cancelled and unpaid invoices. Georgian font (Noto Sans Georgian) was already in place.
- 2026-12-18: "Send to client" (ADR-29): after Save as PDF (or by its button) Gmail / the mail app opens with the client address, subject and Georgian text; the user attaches the PDF. A missing address is typed there and saved on the customer.
- 2026-12-18: Playwright browser tests (ADR-28): `npm run e2e`, 30 tests for the backup QA plan (A–F); fixed the missing "Your work is back." after a restore from the welcome card.
- 2026-12-18: VAT 18% (ADR-27): seller "VAT payer" checkbox, prices include VAT by default or VAT on top per invoice, VAT rows on the form and sheet, "დღგ-ს გადამხდელი" by the seller code, VAT in backups (JSON, Excel, CSV). Needed: Georgian VAT payers couldn't use the tool without it.
- 2026-12-18: Backup is one Excel file (ADR-26): save my work / open saved file, editable customers, products and my details, edited invoices refused, welcome card on an empty app. Tested with a file re-saved by real Excel: fixed prices Excel stores as 2.2000000000000002, and a restored demo-mode file being deleted on the next load. 2026-12-18: the user wants Save/Open shown more: "Save / Open" button in the app header on every page, landing feature card and FAQ answer about it.
- 2026-12-15: Backup (ADR-25): JSON download/restore (replace, safety copy first), invoice list CSV, customers/products CSV export + import with a skipped-row report, reminder banner after 7 days without a backup, ⌘K "Download backup".
- 2026-12-15 (QA report fixes): Georgian keyboard off by default in EN/RU; "Issue" and "Mark as paid" open a confirm step on the page (no browser popup: some browsers auto-accept those); Print's "Issue it now?" says it locks; language switch updates `?lang=`; invoice list shows 50 at a time ("Show more") + "Clear filters"; note that the sheet is always Georgian; product field hint.
- 2026-12-15: Invoice user stories (product.md). Correct button, print as draft (watermark), mark as paid / unpaid, status filter, dashboard "Waiting for payment" + drafts, form kept while typing, "+ New product" in the form, negative money format fixed (ADR-24).
- 2026-12-15: Drafts (edit, delete), Issue, cancel with a reason (amount becomes 0, number kept, printed note); statuses in the list (ADR-23).
- 2026-12-15: Invoice list sorts by date or amount, up or down (click the column header). Search on Customers (name or ID code) and Products (name). Landing language switch shows KA / EN / RU. Phone layout: no sideways scrolling at 320–1280 px (invoice lines on 2 rows, invoice list as cards, product rows on 2 lines, invoice view scaled to fit, dashboard tree without word breaks). Deleting a customer or product asks first.
- 2026-12-15: English is the main language (`/` English, `/ka/`, `/ru/`). Demo data only in demo mode (in memory). App logo → landing. Print/PDF ask color or black & white (B&W greys logos, stamp, signature). Discount: any % or an agreed total. "Edit price" on products + on-screen note on invoices whose prices changed. Hover hint on "New customer". Demo has 2-page invoices up to 40 lines.
- 2026-12-14: Portfolio README (screenshots in `docs/screenshots/`), "Try the demo" on landing pages.
- 2026-12-11 and after: live on GitHub Pages; landing pages ka/en/ru with SEO; Invoice Desk brand; installable PWA (offline); Lighthouse fixes; ka/en/ru UI; A4 invoice (max 40 lines, 2 pages) with stamp, signature, document code.
- 2026-12-11: amount in words (lari + tetri, up to 999 999 999,99) on `/words`; decimal numbers in words; `/tests` page with every suite + JSON file checker with diff; invoice prototype (seller, customers, products, form, `YYYYMMDD-N` numbers, list with search/filters, print/PDF); field validation; Georgian keyboard switch; number pad with calculator; date picker; dashboard; toolbar + ⌘K palette; autocomplete; lines only from the product list; demo data generator.
