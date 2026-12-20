# Invoice Desk

**Free invoice generator for Georgia: make an invoice in about a minute, then print it, save it as PDF or send it to the client.**

[![Deploy](https://github.com/giorgi200706/invoiceDesk/actions/workflows/pages.yml/badge.svg)](https://github.com/giorgi200706/invoiceDesk/actions/workflows/pages.yml)
![Unit tests](https://img.shields.io/badge/unit%20tests-496%20passing-brightgreen)
![Browser tests](https://img.shields.io/badge/browser%20tests-30%20passing-brightgreen)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)

**[Live site](https://giorgi200706.github.io/invoiceDesk/)** · **[Try the demo](https://giorgi200706.github.io/invoiceDesk/app/?lang=en&demo=1#dashboard)** (a sample business with a year of invoices; your own data is not touched)

![Landing page](docs/screenshots/landing.png)

![Dashboard with demo data](docs/screenshots/dashboard.png)

![Invoice list with drafts and paid invoices](docs/screenshots/invoices.png)

## What it does
- **Invoices in a minute:** pick a saved client, add products by autocomplete, set a discount (a percentage or an agreed total) and VAT 18% for VAT payers. Number and date are filled in automatically.
- **A real invoice life cycle:** drafts can be edited, "Issue" locks the invoice, a sent invoice can be corrected or cancelled with a reason (its number is never reused), and you can mark invoices paid or unpaid and see what you're still owed.
- **A4 invoice sheet with your logo:** a fixed layout of up to 40 lines on 2 pages, with stamp, signature and a document code. Choose color for sending or black and white for printing.
- **Send to client:** after saving the PDF, a ready e-mail (Gmail or your mail app) opens with the client's address and the text filled in.
- **Amount in Georgian words** ("რვაას ოთხმოცდათერთმეტი ლარი და ნული თეთრი"), built from scratch for the Georgian base-20 number system.
- **Business dashboard:** income by week, month and year, best and worst periods, money still owed, top clients and products, an activity timeline. The SVG charts are drawn by hand, with no chart library.
- **Your data, your file:** everything stays in the browser. One click saves it all to an Excel file. You can edit clients and prices there and open the file again later or on another device.
- **Fast input:** an on-screen number pad that also calculates (`25×17`), live Latin→Georgian typing, a calendar picker, a ⌘K command palette and single-key shortcuts.
- **English, Georgian and Russian**, dark mode, installable as an app (PWA), works offline and on phones from 320 px wide.

## Engineering highlights
- **Two layers of tests gate every deploy.**
  - 496 Vitest unit tests run before `next build`.
  - 30 Playwright browser tests run in CI: the full backup and restore flow, an Excel file edited by a third-party program, no sideways scrolling in 3 languages × 4 screen widths, and the self-test page.
  - A red test stops the deploy.
  - The unit cases are also shown live in the browser on [`/tests`](https://giorgi200706.github.io/invoiceDesk/tests/).
- **Money never uses floating point.** Amounts are integer tetri (1/100 lari), parsed from strings and rounded half-up.
- **Pure logic in `src/lib/`**, each module with its own test cases: number-to-words, IBAN mod-97 checksum, VAT and discounts, invoice statuses, statistics, a search index for 10 000+ items, a safe calculator parser with no `eval`, and an Excel (.xlsx) reader and writer. The React UI is kept separate, one file per screen in `src/app/invoice/`.
- **Untrusted input is checked.** Restoring a backup validates every field, a broken file changes nothing, and your current data is downloaded before a restore replaces it.
- **SEO and performance:** static export to GitHub Pages, one landing page per language with hreflang, JSON-LD and Open Graph, aiming for PageSpeed scores near 100.
- **Accessibility:** ARIA comboboxes, keyboard navigation everywhere, and respect for reduced-motion settings.
- **Decisions are written down:** 34 architecture decision records in [`docs/ai/decisions.md`](docs/ai/decisions.md).

## Built with AI
I built this product with Claude Code as a pair programmer and dev manager: I set the product direction, wrote the requirements and user stories, and reviewed the results; AI agents did most of the implementation, with cheaper models for routine work and stronger ones for design and review. To keep that quality high:
- [`docs/ai/`](docs/ai/) is the project's memory: product goals, user stories, architecture, decision log and task list, kept in sync with the code on every change.
- Every new logic function needs its own test cases, and the build refuses to ship if any test fails.
- Manual QA reports became Playwright tests, so the same bugs can't come back.
- Every requirement and trade-off is recorded as a decision, so the reasons are never lost.

## Tech stack
Next.js 16 (App Router, static export) · React 19 · TypeScript · Tailwind CSS 4 · Vitest · Playwright · GitHub Actions → GitHub Pages

## Run locally
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # unit tests
npm run e2e     # browser tests (needs Google Chrome and Python 3 with openpyxl)
npm run build   # unit tests, then production build
```
