# Product

## Vision
Fast, simple invoice generator. A contractor fills in the work done and gets a ready invoice to print or send as PDF to the client who pays them.

## Portfolio goal
The user sends this project to recruiters/HR as a showcase of building a real product with AI. It must look and work like a polished product, and the repo must be presentable (README, case study, quality signals).

The user (2026-12-26): it is only for the portfolio. No existing users to migrate, free-tier limits are fine, no AI feature; wanted: simple Google sign-in, data linked to the account, simple SEO, all free.

## Target users
Contractors and freelancers (Georgia first) who must give clients paperwork for payments. Public website.

## Goals
- Create an invoice in about a minute.
- Output: print and PDF, each in color or black & white.
- Amounts also written in Georgian words (common on Georgian invoices).

## Scope now
Prototype, data stays in the browser, plus a copy in the user's account if they sign in: seller profile (company or individual), saved customers and products/services (price editable; issued invoices keep their prices), invoice form with auto date and number, discount (quick 5/10/20%, any %, or an agreed total that gives the %), VAT 18% for VAT payers (prices include VAT by default, or on top), total in Georgian words, print/PDF, "Send to client" (ready Gmail / mail app message, the PDF attached by hand), invoice history with search and filters (CSV export); drafts can be edited, issued invoices are cancelled with a reason and count as 0 (numbers never reused). "Try the demo" shows a realistic sample business without touching the user's data. Keep it simple while prototyping.

## User stories (invoices)
Nino, a freelancer, 10–30 invoices a month. ✅ done · ⏳ later.
- Make: in a minute ✅; add a missing product from the form ✅; leave the form without losing it ✅; copy last month's invoice ✅; date in the past ✅; discount ✅; VAT 18% for VAT payers ✅; due date ⏳; line notes / reorder ⏳; start from a customer ⏳.
- Change: edit a draft ✅; fix a sent invoice in one click ("Correct") ✅; check the print without locking it ✅; cancel with a reason (old amount shown, now 0) ✅; partial cancel ⏳; "issued on" date ⏳.
- Delete: drafts only ✅ (sent invoices are cancelled); many drafts at once ⏳.
- Get paid: mark paid / unpaid ✅; see what is still owed ✅; late invoices ⏳; part payment ⏳.
- Find: search, filters, status filter ✅; a customer's own page ⏳.

## User stories (backup)
Without an account, data lives only in the browser, so: save your work to one Excel file and continue later from it, on any device ✅; edit customers/products/my details in Excel ✅; invoices stay locked ✅; back up everything in one click ✅; move to a new device by restoring the file ✅; undo a wrong restore (current data downloaded first) ✅; a broken file changes nothing ✅; invoice list to Excel for the accountant ✅; bring clients / price list from Excel (in the saved file) ✅; reminder when there is no recent backup ✅; sync between devices ✅ and deleting the account's data ✅ (ADR-33); sign-in page and profile page ✅ (ADR-34, not published yet).

## Brand and look
- Name: Invoice Desk (Latin letters in every language). Tagline: "Invoices in a minute".
- Branding on every page (header with logo; logo goes to the app's first screen, `/app/`: user's request 2026-12-26). Short startup animation once per session (skipped with reduced motion).
- Light/dark switch, easy to reach.
- Must work on phones: nothing may scroll sideways.
- UI languages: English (main), Georgian, Russian, with a switch. Printed invoice and amount in words stay Georgian.
- Inputs: Georgian typing switch (ქა/EN), number pad with calculator, calendar date picker. Buttons that need explaining get a hover hint.
- Navigation: left icon rail with tooltips (desktop), bottom bar (phones), ⌘K command palette.
- Dashboard ("desk"): earnings by week/month/quarter/year, best and worst weeks, charts, client and product counts, new clients/products over time, activity timeline.
- Invoice sheet: A4, 10 fixed line slots on one page, up to 40 lines on 2 pages, stamp + signature on seller side, Invoice Desk branding. Color for sending, black & white for printing.
- Public site: https://invoicedesk-4a226.web.app/ (Firebase Hosting; a copy stays on GitHub Pages). Must be findable on Google (invoice generator / amount in words) in en, ka and ru. Planned: Google Search Console, later a Google Play app.
