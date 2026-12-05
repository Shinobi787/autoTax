# Local MVP acceptance report

Verified 5 December 2026. Product identity: **autoTax — Exception Resolution**. Project: **TaxResolve**.

## Delivered

- Six connected product screens following the supplied Stitch design system, plus user testing.
- 32 fictional invoices spanning all eight requested exception categories.
- Separate deterministic validation engine, integer-paise calculations, actual cross-fixture duplicate detection, and evidence availability checks.
- Demo investigation, manual proposal workflow, and an actual server-side OpenAI adapter with structured response validation and restricted synthetic inputs.
- Clickable evidence, editable proposals, mandatory comments and verification, rejection, escalation, local draft updates, and simulated revalidation before resolution.
- Dynamic attributed audit events, JSON audit export, searchable/filterable inbox and CSV export, local persistence and reset.
- Session analytics, unique-invoice resolution funnel, labelled deterministic evaluation, manual/assisted task comparison when data exists, and clearly separated proposed targets.
- Randomized first task variant, alternating comparable tasks, timing/action/correctness/assistance records, optional anonymous feedback and JSON export.
- README, product brief, prompt documentation, evaluation results, experiment plan, build log, deployment instructions, Git ignore rules, environment-variable template and CI workflow.

## Simulated and unverified features

All invoices, source records, identifiers and validation responses are synthetic. Revalidation is a local rules simulation. Demo investigations use deterministic examples, not a live model. Draft approvals never submit to a government service. Local audit history is not tamper-proof.

The OpenAI integration is implemented but a real credentialed provider call has not been tested. Live mode stays unavailable unless enabled and configured server-side. Expert-reviewed accuracy, real user outcomes, provider cost and public production behavior are not measured.

## Verification

**61/61 unit/API tests and 13/13 Chromium end-to-end tests passed.** Type check, lint, production build and secret-pattern scan passed. npm reported zero known vulnerabilities. Desktop: 1280×720, 1440×900, 1920×1080. Mobile/tablet: 390×844 and 768×1024. Tests include full resolution, audit, persistence, rejection, escalation, live failure fallback, invalid edited corrections, manual workflow, reset, filters/export and usability tasks.

## Screenshots

- [Slide 4 — investigation workspace](screenshots/slide-4-investigation.png)
- [Slide 5 — resolution analytics](screenshots/slide-5-analytics.png)

Screenshots reflect actual automated QA actions. Their resolution duration is not human performance data.

## Publication status and user actions

**GitHub URL: not created. Vercel production URL: not deployed.** The user explicitly requested local completion and will connect accounts later. Local Git is initialized on main; no unrelated remote was overwritten.

When ready: authenticate GitHub, create `taxresolve`, import it into Vercel, deploy without credentials for public demo mode, and verify signed-out access. For live mode, add server-side OpenAI credentials and model configuration, configure provider spending controls and Vercel edge rate limits, then verify an actual live investigation. In-memory request limits do not constitute a distributed production quota.

Remaining limitations and exact setup steps are in the README. No recruitment or private reference materials are tracked or served.
