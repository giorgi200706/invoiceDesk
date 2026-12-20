@AGENTS.md

# Invoice Generator

Web app for contractors/freelancers to create an invoice quickly, then print it or send it as a PDF. Planned to go public, so treat it as a real product. UI language: English (main), Georgian, Russian.

Start of every session: read `docs/ai/` (it is short). It holds what the code can't tell you.

## Commands
- `npm run dev`: dev server (http://localhost:3000)
- `npm test`: Vitest unit tests
- `npm run build`: runs the tests first; a red test stops the build
- `npm run lint`
- `npm run e2e`: Playwright browser tests (needs Python 3 + openpyxl; reuses or starts the dev server). Report: `npx playwright show-report`

## Working mode
The dev-manager / sub-agent delegation rule is global (`~/.claude/CLAUDE.md`). Project specifics:
- Audit areas here: correctness (incl. amounts and number-to-words), security, UX/accessibility, performance, Georgian text/i18n, print/PDF output.
- Sub-agents don't edit `docs/ai/`; you keep it in sync yourself.

## AI docs (`docs/ai/`): rules
Claude owns these files and keeps them in sync with the code in the same change. Never leave them stale.
- `product.md`: vision, target users, goals, scope.
- `architecture.md`: stack, structure, key modules/components inventory, main ideas.
- `decisions.md`: decision records (ADR log), newest last.
- `tasks.md`: current, next, backlog, done.

Rules:
- Minimal. Write only what the living code can't show: intent, reasons, plans, conventions. Don't duplicate code details.
- Whenever the user shares a goal, requirement, preference or decision in chat, record it in the right file without being asked, so they never repeat it.
- Remove or rewrite anything that is no longer true. Summaries, not history (except `decisions.md`).
- Add a new doc only when a topic clearly outgrows these four; link it here.
