# Invoice Desk

**Free invoice generator for Georgia: make an invoice in about a minute, then print it or save it as PDF.**

[![Deploy](https://github.com/giorgi200706/invoiceDesk/actions/workflows/pages.yml/badge.svg)](https://github.com/giorgi200706/invoiceDesk/actions/workflows/pages.yml)
![Tests](https://img.shields.io/badge/tests-378%20passing-brightgreen)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)

**[Live site](https://giorgi200706.github.io/invoiceDesk/en/)** · **[Try the demo](https://giorgi200706.github.io/invoiceDesk/app/?lang=en&demo=1#dashboard)** (opens the app filled with a year of sample data)

![Landing page](docs/screenshots/landing.png)

![Dashboard with demo data](docs/screenshots/dashboard.png)

## What it does
- **Invoices in a minute:** pick a saved client, add products by autocomplete, choose a discount, and you're done. Number and date are filled in automatically.
- **A4 invoice sheet:** a fixed layout of up to 40 lines on 2 pages, with stamp, signature and a document code. PDF comes out in color, printing in plain black and white.
- **Amount in Georgian words** ("რვაას ოთხმოცდათერთმეტი ლარი და ნული თეთრი"), built from scratch for the Georgian base-20 number system.
- **Business dashboard:** income by week, month and year, best and worst periods, top clients and products, activity timeline. The SVG charts are drawn by hand, with no chart library.
- **Fast input:** an on-screen number pad that also calculates (`25×17`), live Latin→Georgian typing, a calendar picker, a ⌘K command palette and single-key shortcuts.
- **Three languages** (Georgian, English, Russian), dark mode, installable as an app (PWA) and works offline.
- **Private by design:** no sign-up, and all data stays in the browser.

## Engineering highlights
- **Money never uses floating point.** Amounts are integer tetri (1/100 lari), parsed from strings and rounded half-up.
- **Tests gate every build.** 378 Vitest cases run before `next build`, so a red test stops the deploy. The same cases are shown live in the browser on [`/tests`](https://giorgi200706.github.io/invoiceDesk/tests/).
- **Pure logic in `src/lib/`** (number-to-words, IBAN mod-97 checksum, statistics, search index for 10 000+ items, safe calculator parser with no `eval`), with the React UI kept separate.
- **SEO and performance:** static export to GitHub Pages, one landing page per language with hreflang, JSON-LD and Open Graph, aiming for PageSpeed scores near 100.
- **Accessibility:** ARIA comboboxes, keyboard navigation everywhere, and respect for reduced-motion settings.
- **Decisions are written down:** 23 architecture decision records in [`docs/ai/decisions.md`](docs/ai/decisions.md).

## Built with AI
I built this product with Claude Code as a pair programmer and dev manager: I set the product direction and requirements, and AI agents did most of the implementation, with cheaper models for routine work and stronger ones for design and review. To keep that quality high:
- [`docs/ai/`](docs/ai/) is the project's memory: product goals, architecture, decision log and task list, kept in sync with the code on every change.
- Every new logic function needs its own test cases, and the build refuses to ship if any test fails.
- Every requirement and trade-off is recorded as a decision, so the reasons are never lost.

## Tech stack
Next.js 16 (App Router, static export) · React 19 · TypeScript · Tailwind CSS 4 · Vitest · GitHub Actions → GitHub Pages

## Run locally
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # unit tests
npm run build   # tests, then production build
```
