# Build log

## Implementation session — 5 December 2026

Built with the Codex coding assistant, local Node.js/npm tooling, TypeScript, Vitest and Playwright. No subagents were used. Tool-reported test/build durations are recorded where available; total active development time was not measured reliably and is not claimed.

1. Inspected the workspace and Git state before edits. No pre-existing application or Git repository was present. Read the supplied design system and all six HTML screen exports, including their structure and extracted text. Company overview/job-description documents were absent.
2. Reconciled the exports: shared design tokens and shell, functional state transitions replacing design toggles, actual local metrics replacing fixed illustrative data, and explicit simulated validation codes.
3. Created the Next.js app and bundled fonts. Added 32 JSON fixtures, deterministic rules, structured output schema, OpenAI provider adapter, restricted API, human approval/revalidation, audit and analytics logic.
4. Connected overview, inbox, investigation, review, history and analytics. Added browser persistence, evidence dialogs, CSV/JSON exports, manual fallback, reset, user-testing tasks and feedback.
5. Initial sandbox dependency fetch failed with DNS/network restrictions. The approved npm installation path succeeded. Dependency audit identified issues in Vitest 3; upgraded to compatible Vitest 5.1.2, after which npm reported zero vulnerabilities.
6. Initial type check passed. Lint identified assignment to global location; changed navigation to the browser history API. Added comprehensive unit/API and production browser tests.
7. The user explicitly deferred GitHub/Vercel account connection and requested local completion. No repository publication, Vercel deployment, or provider-secret configuration is claimed.
8. Browser QA found and fixed a mobile grid overflow caused by the evidence table's intrinsic width. Added a zero minimum width to the containing column. The usability-task test also exposed synchronous click bookkeeping interfering with a controlled checkbox; deferred counting until after native/React event handling.
9. Corrected test harness issues: distinguished application errors from Next.js's route announcer, used an explicit JSON import attribute under ESM, excluded generated Playwright reports from lint, and restarted a stale test server after a rebuild. Sandbox Chromium launch failed; the approved browser-testing context worked.
10. Final verification passed: 61 unit/API tests, 13 Chromium end-to-end tests, type check, lint, production build, npm dependency audit, and heuristic secret scan. Captured and visually inspected the investigation and analytics desktop screenshots. Initialized local Git on main; no remote was configured.

## Decisions and trade-offs

- Hash-addressable screens share one client workspace and state; Next.js serves the app and API together.
- LocalStorage avoids external infrastructure but does not provide enterprise persistence or immutable audit records.
- Conservative correction allowlists make the demonstration safe and predictable; uncertain cases escalate rather than guessing.
- Live AI is opt-in and disabled without credentials. In-process throttling is supplemented by documented deployment requirements for edge rate controls and provider budgets.
- Comparison and approval use the supplied visual language. Non-functional exported controls and fabricated metrics were removed.
- Runtime source records are synthetic and the private references are excluded from Git, public assets and deployment upload.

Final validation and screenshot details are recorded in `docs/evaluation.md`.
