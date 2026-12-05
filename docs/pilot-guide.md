# Pilot & Customer Validation Guide

## Purpose

This guide explains how Masters India's product team can use **autoTax — Exception Resolution** (an independent concept prototype on synthetic data) to run supervised customer validation sessions with GST executives, tax professionals, accounts receivable executives, and enterprise finance operations reviewers.

## 1. Recruiting Relevant Participants

Target roles for formative usability sessions (5–8 sessions per workflow iteration):

- **GST Executives & Tax Analysts:** daily users reconciling blocked IRNs, e-invoice rejection codes, and customer GSTIN/HSN discrepancies.
- **Accounts Receivable Executives:** owners of billing master updates and duplicate-document escalations.
- **Tax Professionals / Chartered Accountants:** reviewers validating classification, place-of-supply, and statutory tax treatment.
- **Finance Operations Leads:** managers overseeing SLA prioritization, escalation routing, and audit compliance.

Screen out confidential customer workflows: confirm upfront that sessions use fictional `SYN-2026-*` invoices and `27SYNTH*` identifiers only.

## 2. Running a Supervised Usability Session

1. Open the application (`User testing` in the sidebar). Do **not** start from the Guided Demonstration if you are testing discoverability with a research participant; active research sessions automatically hide guided-demo prompts.
2. Under **Participant session & consent**:
   - Choose `Participant research session` (use `Internal QA / dry run` for team dry runs so QA data stays separated).
   - Enter an anonymous identifier (e.g., `P-001` — emails, phone numbers, and GSTINs are rejected).
   - Optionally select Role category, Experience range, and E-invoicing familiarity.
   - Have the participant review and check the synthetic-data consent disclosure, then click **Start research session**.
3. Click **Start next task**:
   - The app assigns a counterbalanced variant (`Variant A` manual investigation or `Variant B` assisted investigation) on comparable `Recipient GSTIN discrepancy` fixtures.
   - Read only the neutral prompt: *"Resolve the exception using the available records, or escalate if the records do not support a safe correction."* Do not reveal the expected GSTIN or the study hypothesis.
   - Allow the participant to work independently. If they ask for facilitator guidance, check **Facilitator assistance requested** on the Research tab. If they cannot finish, use **End incomplete task** with an optional note so abandoned tasks are preserved in reporting.
4. Repeat **Start next task** for at least two tasks per participant (one Variant A, one Variant B).
5. After each task, ask the participant to complete the optional 5-point post-task questionnaire.
6. Click **Export anonymous JSON** (and optionally **Export CSV**) to save the participant's session bundle locally.

## 3. Aggregating and Comparing Outcomes

1. Open **User testing → Research reporting** (or **Resolution analytics → Actual usability research**).
2. Set scope to **Participant sessions only** so Internal QA runs and Guided Demos are excluded.
3. Click **Import research JSON** and select one or more exported `research-P-*.json` files. The importer validates schemas, rejects sensitive identifiers, and deduplicates session and task IDs.
4. Compare:
   - **Completion & correctness:** Variant A (manual) vs Variant B (assisted) completion rates and abandoned tasks.
   - **Median completion time:** reported separately for Manual, Simulated assistance, and Live AI (if configured).
   - **Behavioural signals:** evidence inspections per task, recommendation acceptance vs human edits, escalations, and failed validation attempts.
   - **Feedback themes:** verbatim participant comments grouped into grounded themes with `[Participant · Invoice]` citations.
5. Download the **Research summary (.md)** for product review.

## 4. Prioritizing Improvements

- **High priority:** friction that caused abandoned tasks, failed revalidations, or missed evidence checks (e.g., unclear mismatch deltas or hidden customer master records).
- **Medium priority:** terminology confusion, sorting/filtering gaps in the inbox, or slow navigation between evidence and review.
- **Low priority:** cosmetic preferences that do not affect task correctness or reviewer confidence.

## 5. Prerequisites Before Any Live Enterprise Data Pilot

This prototype runs exclusively on synthetic browser-local data. Before piloting with real taxpayer records:

1. **Identity & Access Control:** enterprise SSO authentication, role-based access control (RBAC), and multi-tenant isolation.
2. **Data Governance:** approved data handling, retention, encryption-at-rest, and PII/taxpayer confidentiality policies.
3. **Immutable Audit & Persistence:** shared server-side database with tamper-evident audit logs instead of browser `localStorage`.
4. **Secure ERP & Registry Integration:** authenticated ERP connectors and authorized GSTN/NIC/IRP validation pipelines.
5. **Tax Specialist Evaluation:** blinded expert review of AI outputs across real regulatory edge cases (including HSN/SAC classification and duplicate filings).
6. **Provider & Edge Controls:** enterprise-approved AI provider agreement (zero-data-retention), distributed edge rate limits, spending caps, and monitoring with instant manual-mode rollback.

## Known Limitations

- All 32 invoices and customer masters are synthetic JSON fixtures; revalidation is simulated locally and never submits to a government portal.
- Live OpenAI integration is implemented behind `InvestigationProvider` but disabled without server credentials and has not been verified against live API calls in this local environment.
- Small-sample usability sessions provide descriptive directional insight only and must not be reported as statistically significant proof.
