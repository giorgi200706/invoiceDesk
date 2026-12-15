# Tasks

## Now

## Next
- Portfolio plan (in order): backup export/import + edit invoice → AI "describe work → draft invoice" (needs a serverless key proxy) → case-study page "How I built this with AI" → Playwright e2e + custom domain → real users.
- User feedback on the invoice prototype.

## Backlog
- Business analytics (user's ideas): returning vs one-time clients, client/product "drivers" (share of revenue, Pareto), products bought together, seasonality, clients who stopped buying. Demo data already has these patterns.
- VAT (18%) option.
- Data export/import (backup), later a backend + accounts.
- Edit a saved invoice; logo on the invoice.
- Direct PDF download/email send (now: print dialog).
- Georgian web font: Geist has no Georgian glyphs, Georgian text uses the system font.
- Maybe: redirect page for the old `/en/` address (404 since ADR-20); install hint for Safari/iPhone (no install prompt there).

## Done
- 2026-12-15: Invoice list sorts by date or amount, up or down (click the column header). Search on Customers (name or ID code) and Products (name). Landing language switch shows KA / EN / RU. Phone layout: no sideways scrolling at 320–1280 px (invoice lines on 2 rows, invoice list as cards, product rows on 2 lines, invoice view scaled to fit, dashboard tree without word breaks). Deleting a customer or product asks first.
- 2026-12-15: English is the main language (`/` English, `/ka/`, `/ru/`). Demo data only in demo mode (in memory). App logo → landing. Print/PDF ask color or black & white (B&W greys logos, stamp, signature). Discount: any % or an agreed total. "Edit price" on products + on-screen note on invoices whose prices changed. Hover hint on "New customer". Demo has 2-page invoices up to 40 lines.
- 2026-12-14: Portfolio README (screenshots in `docs/screenshots/`), "Try the demo" on landing pages.
- 2026-12-11 and after: live on GitHub Pages; landing pages ka/en/ru with SEO; Invoice Desk brand; installable PWA (offline); Lighthouse fixes; ka/en/ru UI; A4 invoice (max 40 lines, 2 pages) with stamp, signature, document code.
- 2026-12-11: amount in words (lari + tetri, up to 999 999 999,99) on `/words`; decimal numbers in words; `/tests` page with every suite + JSON file checker with diff; invoice prototype (seller, customers, products, form, `YYYYMMDD-N` numbers, list with search/filters, print/PDF); field validation; Georgian keyboard switch; number pad with calculator; date picker; dashboard; toolbar + ⌘K palette; autocomplete; lines only from the product list; demo data generator.
