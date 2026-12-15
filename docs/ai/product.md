# Product

## Vision
Fast, simple invoice generator. A contractor fills in the work done and gets a ready invoice to print or send as PDF to the client who pays them.

## Portfolio goal
The user sends this project to recruiters/HR as a showcase of building a real product with AI. It must look and work like a polished product, and the repo must be presentable (README, case study, quality signals).

## Target users
Contractors and freelancers (Georgia first) who must give clients paperwork for payments. Public website.

## Goals
- Create an invoice in about a minute.
- Output: print and PDF, each in color or black & white.
- Amounts also written in Georgian words (common on Georgian invoices).

## Scope now
Prototype, data stays in the browser: seller profile (company or individual), saved customers and products/services (price editable; issued invoices keep their prices), invoice form with auto date and number, discount (quick 5/10/20%, any %, or an agreed total that gives the %), total in Georgian words, print/PDF, invoice history with search and filters. "Try the demo" shows a realistic sample business without touching the user's data. Keep it simple while prototyping.

## Brand and look
- Name: Invoice Desk (Latin letters in every language). Tagline: "Invoices in a minute".
- Branding on every page (header with logo; logo goes to the landing page). Short startup animation once per session (skipped with reduced motion).
- Light/dark switch, easy to reach.
- Must work on phones: nothing may scroll sideways.
- UI languages: English (main), Georgian, Russian, with a switch. Printed invoice and amount in words stay Georgian.
- Inputs: Georgian typing switch (ქა/EN), number pad with calculator, calendar date picker. Buttons that need explaining get a hover hint.
- Navigation: left icon rail with tooltips (desktop), bottom bar (phones), ⌘K command palette.
- Dashboard ("desk"): earnings by week/month/quarter/year, best and worst weeks, charts, client and product counts, new clients/products over time, activity timeline.
- Invoice sheet: A4, 10 fixed line slots on one page, up to 40 lines on 2 pages, stamp + signature on seller side, Invoice Desk branding. Color for sending, black & white for printing.
- Public site: https://giorgi200706.github.io/invoiceDesk/ (GitHub Pages). Must be findable on Google (invoice generator / amount in words) in en, ka and ru. Planned: Google Search Console, later a Google Play app.
