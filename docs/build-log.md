# Build Log

## Phase 1 — Initial MVP (5 December 2026)

- Built Next.js App Router prototype with 32 synthetic e-invoice fixtures, deterministic integer-paise validation rules, restricted `/api/investigate` endpoint behind `InvestigationProvider`, local session persistence, and Vitest + Playwright verification.

## Phase 2 — Masters India Brand Alignment (5 December 2026)

- Replaced legacy teal palette with Masters India-inspired royal-blue tokens (`#1B2883`, `#14216E`, `#1890FF`, `#498BE6`, `#F2F5FC`, `#F8F9FC`, `#FFFFFF`, `#1D2933`, `#667085`, `#E2E6ED`, `#63A844`, `#C58A18`, `#C83E3E`) and accessible semantic text variants.
- Applied category-specific Lucide outline iconography (`1.85` stroke weight), operational shortcut tiles on Overview, compact icon-assisted table controls (`Investigate`, `Review`, `View`, `Export`, `Escalate`), and semantic status pills.
- Added optional `PLAYWRIGHT_PORT` override in `playwright.config.ts` (defaulting to `3000`) to allow isolated E2E verification when port `3000` is occupied.

## Phase 3 — Pilot-Ready Customer Validation Refinement (5 December 2026)

- **Actionable Overview:** Added dynamic `High-priority exceptions` KPI, `Recommended next action` bar, deterministic rule-ranked `Prioritized exception worklist` with explicit age/value/urgency factors, and replayable `Guided demonstration`.
- **Exception Triage:** Added Inbox view tabs (`All exceptions`, `Ready for review`, `Missing evidence`, `High priority`, `Escalated`, `Resolved`), priority and evidence availability filters, active filter counts and reset, sortable headings, and batch selection with batch deterministic demo investigation (explicitly disallowing bulk financial approval).
- **Flagship Investigation & Human Review:** Added persistent 4-step workflow strip (`Investigate → Verify evidence → Approve correction → Revalidate`), non-blocking right-side Evidence Drawer (`role="dialog"`), `scenarioInsights` separating verified facts vs AI/demo interpretations vs missing evidence & assumptions, `Request additional evidence` workflow, tax-term tooltips, and explicit Original vs Proposed vs Human-edited value display with human-readable chronological audit summaries.
- **Usability Research Mode & Reporting:** Built `src/components/research.tsx` with anonymous participant IDs, sensitive-pattern rejection, consent disclosure, `Participant research` vs `Internal QA` separation, Guided Demo suppression during research, task abandonment tracking, 5-point post-task questionnaire, JSON/CSV export, schema-validated multi-file import with duplicate prevention, grounded feedback themes, and three separated analytics views (`Current demo session`, `Actual usability research`, `Illustrative dashboard preview`).
- **QA & Visual Polish:** Centered modal `<dialog>` (`margin: auto` overriding Tailwind v4 Preflight reset), fixed scroll/focus state before full-page screenshot capture, expanded unit and E2E tests, and updated pilot documentation.

## Key Trade-offs

### GitHub/Vercel installation repair

- Reconciled divergent local and remote histories with a merge after verifying their source trees were identical. Preserved the Gemini integration and both histories; no force push.
- Diagnosed the failed GitHub Actions install from its actual job log: `npm ci` rejected missing bundled `@emnapi` dependency entries in `package-lock.json`.
- Regenerated the lockfile in an isolated directory with npm 10.9.4. Existing package versions were preserved. The npm 10 Linux-targeted clean-install dry run passed.
- Excluded temporary repair directories from lint/type checking and Vercel uploads. Temporary caches and private source references remain Git-ignored.

- Browser `localStorage` + portable validated JSON exports allow multi-participant research aggregation without requiring database infrastructure, while enterprise authentication, RBAC, and immutable audit storage remain documented prerequisites for a live-data pilot.
- Conservative deterministic `allowedCorrections` prevent hallucinated invoice edits or blind duplicate/classification guesses, prioritizing safety and abstention over automation coverage.
