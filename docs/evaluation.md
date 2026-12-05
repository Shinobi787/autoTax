# Evaluation

## Dataset & Operational Scenarios

[src/data/evaluation.json](file:///c:/Projects/newVersion/autoTax/src/data/evaluation.json) contains 32 labelled synthetic cases paired with [src/data/invoices.json](file:///c:/Projects/newVersion/autoTax/src/data/invoices.json) spanning all eight operational categories (4 cases per category):

- **Safe draft correction candidates (`ready_for_review`):** Recipient GSTIN discrepancy (`gstin`), Invoice amount inconsistency (`totalPaise`), Missing required information (`legalName`).
- **Mandatory escalation / abstention (`escalate`):** Duplicate document reference, Uncertain classification, Conflicting customer records, Insufficient evidence, Unclassified validation failure.

## Automated Verification Scope

The prototype distinguishes **automated deterministic fixture evaluation** (checking expected status, correction fields, source-backed values, and abstention rules across the 32 synthetic cases) from **expert-reviewed AI accuracy** (which remains `"Not measured"` until evaluated by tax specialists).

Covered unit, API, and browser checks:

- **Deterministic rules & triage (`tests/domain.test.ts`):** 32 labelled evaluation cases, integer-paise arithmetic, duplicate detection, conflicting masters, schema/citation/abstention rejection, human approval gating, failed revalidation handling, priority factors, sorting, recommended next action, scenario insights, sensitive identifier blocking, research import validation/deduplication, isolated research metrics, and grounded theme extraction.
- **Server API & fallback (`tests/api.test.ts`):** demo mode without credentials, arbitrary payload rejection, 512-byte body cap, unknown fixture ID rejection, explicit HTTP 503 fallback when live AI is disabled or fails, 20-second timeout propagation, hallucination rejection, and per-client rate limiting.
- **End-to-end Chromium suite (`e2e/workflow.spec.ts`):** full resolution journey, persistence, audit timeline, rejection and escalation, live failure fallback, invalid edited draft recovery, manual workflow, demo reset, isolated counterbalanced research session with 5-point feedback and duplicate import rejection, abandoned task tracking, inbox views/filters/batch demo investigation (verifying no bulk approval), guided demo dismiss/replay, evidence request flow, and responsive layouts across `1280×720`, `1440×900`, `1920×1080`, `390×844`, and `768×1024`.

## Limitations

- Live OpenAI API calls have not been verified against real credentials in this local build environment; live provider failure and hallucination handling are tested with mocks.
- Local `localStorage` persistence and audit trails are browser-scoped and editable, not tamper-proof enterprise compliance records.
- Small-sample usability sessions are descriptive formative checks, not statistically significant randomized controlled trials.
