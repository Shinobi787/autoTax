# autoTax — Exception Resolution (Pilot Validation Prototype)

**autoTax — Exception Resolution** is an independent concept prototype for **Masters India IT Solutions**. It demonstrates an evidence-backed e-invoice exception triage, investigation, human verification, and supervised usability research workflow built on synthetic fixtures.

> **Disclosure:** Independent concept prototype for Masters India · Synthetic data. Not an official Masters India product. No real taxpayer records or government portal submissions occur.

## Run Locally

Requires Node.js `22.12+` and npm.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. No login, database, or API key is required for deterministic demo mode, manual workflow, or usability research sessions.

For production build verification:

```sh
npm run build
npm start
```

## Key Capabilities

- **Operational Overview:** Dynamic session KPIs (`Open`, `High-priority`, `Awaiting human review`, `Resolved`), Recommended next action, operational shortcuts, deterministic priority-ranked worklist (`age`, `amount`, `conflict`), session chart, and category breakdown.
- **Exception Inbox:** Filtered view tabs (`All`, `Ready for review`, `Missing evidence`, `High priority`, `Escalated`, `Resolved`), multi-facet filters, sortable column headings, active filter reset, CSV export, and batch selection for deterministic demo investigation (bulk financial approval is explicitly disabled).
- **Flagship Investigation & Review:** Persistent 4-step workflow strip, mismatch highlights, tax-term tooltips, non-blocking right-side Evidence Drawer (`E01`–`E04`), separation of verified facts vs AI/demo interpretations vs missing evidence & unverified assumptions, abstention on unsupported cases, `Request additional evidence`, editable draft proposals showing Original / Proposed / Human-edited values, separate approval vs simulated revalidation, and chronological audit export.
- **Guided Demo & Isolated Research Mode:** Dismissible/replayable Guided Demo isolated from research mode; supervised Usability Research mode with anonymous participant IDs, sensitive-pattern rejection, consent disclosure, counterbalanced A/B tasks, abandonment tracking, 5-point post-task feedback, CSV/JSON export, validated multi-file import with duplicate prevention, and grounded feedback themes.
- **Analytics & Governance:** Three separated views (`Current demo session`, `Actual usability research`, `Illustrative dashboard preview`), proposed pilot OKRs, and 32-case deterministic fixture evaluation.

## Environment Configuration (Optional Live AI)

Copy `.env.example` to `.env.local` and set server-only variables:

- `OPENAI_API_KEY`: server-side API key (never prefix with `NEXT_PUBLIC_`).
- `OPENAI_MODEL`: compatible structured-output model (defaults to `gpt-4.1-mini`).
- `LIVE_AI_ENABLED=true`: enables live calls on `POST /api/investigate`.

If disabled or unavailable, `POST /api/investigate` returns HTTP `503` so reviewers can fall back cleanly to deterministic demo or manual workflows. Live integration is implemented and unit-tested with mocks, and has not been verified against real OpenAI credentials in this local session.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run scan:secrets
```

## Pilot Readiness & Production Requirements

Before using real enterprise taxpayer data, a production rollout would require authentication, RBAC, tenant isolation, approved data handling and retention policies, secure ERP integration, formal tax specialist evaluation, enterprise security review, approved AI provider configuration with spending controls, and operational monitoring with rollback.

## Documentation

- [Product brief](docs/product-brief.md)
- [Pilot & customer validation guide](docs/pilot-guide.md)
- [Usability research protocol](docs/research-protocol.md)
- [AI prompts & guardrails](docs/ai-prompts.md)
- [Evaluation & test coverage](docs/evaluation.md)
- [Experiment & measurement plan](docs/experiment-plan.md)
- [Build log](docs/build-log.md)
- [Screenshots](docs/screenshots/README.md)
