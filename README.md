# Invoice Desk

**Free invoice generator for Georgia: make an invoice in about a minute, then print it, save it as PDF or send it to the client.**

[![CI and deploy](https://github.com/giorgi200706/invoiceDesk/actions/workflows/pages.yml/badge.svg)](https://github.com/giorgi200706/invoiceDesk/actions/workflows/pages.yml)
![Unit tests: Vitest](https://img.shields.io/badge/unit%20tests-Vitest-6E9F18)
![Browser tests: Playwright](https://img.shields.io/badge/browser%20tests-Playwright-2EAD33)
![Accessibility: WCAG 2.1 AA](https://img.shields.io/badge/axe-WCAG%202.1%20AA-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-green)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6)

**[Live site](https://invoicedesk-4a226.web.app/)** · **[Try the demo](https://invoicedesk-4a226.web.app/app/?lang=en&demo=1#dashboard)** (a sample business with a year of invoices; your own data is not touched)

![Invoice Desk demo: dashboard, ⌘K palette, Latin-to-Georgian typing, calculator number pad, discount, issue, the A4 sheet with the amount in Georgian words, mark as paid, invoice filters, dark mode and Georgian UI](docs/screenshots/demo.gif)

![Landing page](docs/screenshots/landing.png)

| Dashboard (demo data) | The A4 invoice it prints |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Invoice sheet](docs/screenshots/invoice.png) |

## What it does
- **Invoices in a minute:** pick a saved client, add products by autocomplete, set a discount (a percentage or an agreed total) and VAT 18% for VAT payers. Number and date are filled in automatically.
- **A real invoice life cycle:** drafts can be edited, "Issue" locks the invoice, and a sent invoice can be corrected or cancelled with a reason (its number is never reused). You can mark invoices paid and see what you're still owed.
- **A4 invoice sheet with your logo:** a fixed layout of up to 40 lines on 2 pages, with stamp, signature and a document code. Choose color for sending or black and white for printing.
- **Send to client:** after saving the PDF, a ready e-mail (Gmail or your mail app) opens with the client's address and the text filled in.
- **Amount in Georgian words** ("ორას ორმოცდათოთხმეტი ლარი და სამოცდაათი თეთრი"), built from scratch for the Georgian base-20 number system.
- **Business dashboard:** income by week, month and year, best and worst periods, money still owed, top clients and products, an activity timeline. The SVG charts are drawn by hand, with no chart library.
- **Your data, your choice:** without signing in, everything stays in the browser. Optional sign-in (Google, or e-mail and password) saves it to your account and syncs your devices; you can delete it from the account at any time. One click also saves it all to an Excel file; edit clients and prices there and open the file again later or on another device.
- **Fast input:** an on-screen number pad that also calculates (`25×17`), live Latin→Georgian typing, a calendar picker, a ⌘K command palette and single-key shortcuts.
- **English, Georgian and Russian**, dark mode, installable as an app (PWA), works offline and on phones from 320 px wide.

## Quality
- **Every push runs lint, type checks, ~600 unit tests and 50+ Playwright browser tests; a red check stops the deploy.**
  - Unit tests cover every pure function. The same cases also run live in the browser on [`/tests`](https://invoicedesk-4a226.web.app/tests/).
  - Browser tests cover the main flow (create → issue → paid → correct), backup round trips (including an Excel file edited by a third-party program), keyboard focus, page titles in 3 languages, and no sideways scrolling at 4 screen widths.
- **QA pass before release:** five parallel review passes (money correctness, security, accessibility and translations, performance/SEO/print, code review) tested the production build. Every finding was reproduced before it was fixed, and the bugs got regression tests. Highlights:
  - Restoring an old backup could repeat invoice numbers.
  - A pasted Word line break made the Excel backup unreadable.
  - A full browser storage failed silently.
- **Accessibility:** 0 axe violations (WCAG 2.1 AA) on every app screen in light and dark mode, a skip link, full keyboard use, focus that never gets lost, and errors linked to their fields.
- **Performance:** Lighthouse 99–100 in all four categories on the landing pages (mobile). With 3 000 invoices, every interaction stays under 100 ms.

## Engineering decisions
- **Money never uses floating point.** Amounts are integer tetri (1/100 lari), parsed from strings and rounded half-up; totals are capped at the amount-in-words range.
- **Local first, cloud optional.** Data lives in `localStorage`, so the app works offline and without an account. Signing in (Firebase) syncs a copy; if two devices changed it, the user picks and the other version is downloaded first. There's no server of my own: database rules let each account reach only its own data. A failed save is never silent, and unreadable data is kept aside, never overwritten.
- **No PDF library.** The A4 sheet is HTML/CSS printed by the browser, which gives a vector PDF with correct Georgian text for free.
- **Files from outside are untrusted.** The hand-written .xlsx reader caps sizes and rows and scans linearly (no zip bombs, no regex freezes). CSV export guards against formula injection.
- **Static and private.** It's a static export on Firebase Hosting with a Content-Security-Policy, self-hosted fonts and no analytics. Your data leaves the browser only if you sign in.
- **Every decision is written down:** 30+ decision records in [`docs/ai/decisions.md`](docs/ai/decisions.md), with the reasons and the trade-offs.

## Project structure
```
src/
  lib/        pure logic, no React: money, VAT, discounts, number-to-words, validation,
              invoice statuses, stats, search, xlsx/csv backup. Each module has
              a *.cases.ts (shared by Vitest and the /tests page) and a *.test.ts
  app/        Next.js routes and UI: (app)/ = app, /words, /tests; (en|ka|ru)/ = landing pages
    invoice/  one file per app screen (new invoice, list, customers, products, my details)
    shell/    navigation rail / phone bar, ⌘K palette, notices
    store.ts  the data store (localStorage) and its React hook
  i18n/       typed dictionaries (en/ru must match ka, or the build fails)
  landing/    static landing pages (no app code, so they load fast)
e2e/          Playwright browser tests
docs/ai/      product goals, architecture notes, decision log, task list
```

## Built with AI
I built this product with Claude Code as a pair programmer and dev manager. I set the product direction, wrote the requirements and user stories, and reviewed the results. AI agents did most of the implementation, with cheaper models for routine work and stronger ones for design and review. How the quality stays high:
- [`docs/ai/`](docs/ai/) is the project's memory: product goals, user stories, architecture, decision log and task list, kept in sync with the code on every change.
- Every new logic function needs its own test cases, and nothing ships if a test fails.
- QA findings become tests, so the same bug can't come back.

## Known limitations
- Without signing in, data stays in one browser until you save the Excel file. An account holds up to 1 MB (about 750 invoices).
- The PDF is attached to the e-mail by hand (the browser's print dialog makes the PDF).
- This is not the official rs.ge VAT tax invoice; it's an invoice/bill for clients.

## Tech stack
Next.js 16 (App Router, static export) · React 19 · TypeScript · Tailwind CSS 4 · Vitest · Playwright · Firebase Hosting · GitHub Actions (tests, GitHub Pages copy)

## Run locally
```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run typecheck
npm run e2e        # browser tests (uses Google Chrome; the backup tests need Python 3 with openpyxl)
npm run build      # unit tests, then production build
```

## License
[MIT](LICENSE) © 2026 George Tchanturia
