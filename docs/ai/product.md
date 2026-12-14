# Product

## Vision
Fast, simple invoice generator. A contractor fills in the work done and gets a ready invoice to print or send as PDF to the client who pays them.

## Portfolio goal
The user will send this project to recruiters/HR as a showcase of building a real product with AI. It must look and work like a polished product, and the repo must be presentable (README, case study, quality signals).

## Target users
Contractors and freelancers (Georgia first) who must give clients paperwork for payments. Public website.

## Goals
- Create an invoice in about a minute.
- Output: print and PDF.
- Amounts also written in Georgian words (common on Georgian invoices).

## Scope now
Prototype: seller profile (company or individual), saved customers and products/services, invoice form with auto date and number, total in Georgian words, print/PDF, invoice history with search (number, customer, code, item) and filters (date range, amount range). Data stays in the browser. Keep it simple while prototyping.

## Brand and look
- Name: Invoice Desk (user's choice, 2026-12-11; was "Kvitari"). Written in Latin letters in every language. Tagline: "ინვოისი ერთ წუთში".
- Branding on every page (header with logo). Short startup animation on entry, once per session, then it stops (must not bother users; skipped with reduced motion).
- Light/dark switch, easy to reach.
- UI languages: Georgian (default), English, Russian, with a switch.
- Inputs: Georgian typing switch (ქა/EN), number pad with calculator, calendar date picker (Georgian month names, quick year/month jump).- Navigation: left icon rail with tooltips (desktop), bottom bar (phones), ⌘K command palette.
- Dashboard ("desk"): earnings by week/month/quarter/year as a tree, best and worst weeks, charts, client and product counts, new clients/products over time, activity timeline.
- Invoice sheet: A4, 10 fixed line slots on one page, up to 40 lines on 2 pages, stamp + signature on seller side, Invoice Desk branding; PDF colorful and easy to read, printing plain.
- Public site: https://giorgi200706.github.io/invoiceDesk/ (GitHub Pages). Must be findable on Google by people looking for an invoice generator / amount in words, in ka, en and ru. Planned: Google Search Console, later a Google Play app (wrapping the web app).
