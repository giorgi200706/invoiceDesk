# Tasks

## Now

## Next
- Portfolio plan (in order): polished English landing → backup export/import + edit invoice → AI "describe work → draft invoice" (needs a serverless key proxy) → case-study page "How I built this with AI" → Playwright e2e + custom domain → real users.
- User feedback on the invoice prototype.

## Backlog
- Business analytics (user's ideas, later): returning vs one-time clients, client and product "drivers" (share of revenue, Pareto), products bought together (basket analysis), seasonality, clients who stopped buying. Demo data already contains these patterns.
- VAT (18%) option.
- Data export/import (backup), later a backend + accounts.
- Edit a saved invoice; logo on the invoice.
- Direct PDF download/email send (now: print dialog).
- Georgian web font: Geist has no Georgian glyphs, so Georgian text uses the system fallback font.

## Done
- 2026-12-15: Print and PDF both ask: in color or black & white.
- 2026-12-15: English is the main language: `/` = English landing, Georgian at `/ka/`.
- 2026-12-15: Demo data only in demo mode (`?demo=1`, in memory, never saved); app logo goes to the landing page.
- 2026-12-14: Portfolio README (screenshots in `docs/screenshots/`, badges, AI story); "Try the demo" button on landing pages.
- Live on GitHub Pages; landing pages ka/en/ru with SEO; rename to Invoice Desk; installable PWA (offline); Lighthouse fixes (stamp filter off on landing picture, toggle contrast).
- ka/en/ru UI language switch; A4 invoice (10 / 22+18 slots, max 40), stamp, signature, document code, PDF color vs plain print.
- 2026-12-11: Project setup, AI docs, number 1–1000 → Georgian words page.
- 2026-12-11: 36 + 5 test cases, run before every build and shown on `/tests`.
- 2026-12-11: Amounts with tetri ("125,75" → lari + tetri in words) on `/`, 32 more test cases.
- 2026-12-11: Minus (and other non-numeric chars) can't be typed in the amount input.
- 2026-12-11: `decimalToGeorgianWords` (up to 999 999 999, "მთელი/მეასედი") + JSON file upload checker on `/tests` with green/red totals.
- 2026-12-11: Diff column on the JSON checker: extra vs missing text in two colors, word-aligned.
- 2026-12-11: Invoice prototype: seller/customers/products saved in browser, invoice form, `YYYYMMDD-N` numbers, print/PDF, list with search and filters. Amount in words now up to 999 999 999,99.
- 2026-12-11: Field validation (email, IBAN, ID codes, phone) with error messages; save is blocked until fixed.
- 2026-12-11: JSON checker also accepts `{amount, georgian}` (lari/tetri).
- 2026-12-11: Amounts in words always include both parts ("ნული ლარი", "ნული თეთრი").
- 2026-12-11: 0 is a valid amount ("ნული ლარი და ნული თეთრი").
- 2026-12-11: Georgian keyboard switch (ქა/EN) on all free-text fields; number pad with calculator on all amount/quantity fields.
- 2026-12-11: Calendar date picker, Kvitari brand + startup animation, light/dark switch, dashboard, left rail / bottom bar toolbar + ⌘K palette.
- 2026-12-11: Compact calculator; invoice discount 5/10/20%; invoice lines only from product list; autocomplete for products and clients (name or ID); demo data generator.
