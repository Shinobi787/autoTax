# Product Brief

## Concept & Positioning

**autoTax — Exception Resolution** is an independent concept prototype for Masters India IT Solutions. It models how an intelligent exception-resolution workspace could extend an enterprise GST and e-invoicing suite without implying official Masters India ownership, endorsement, or release.

## Target Users & Job to Be Done

GST executives, tax professionals, accounts receivable executives, and finance operations reviewers need to:

1. **Triage** blocked invoices using transparent, deterministic priority rules (age, invoice value, duplicate/conflicting record urgency, and evidence availability).
2. **Investigate** technical rejection codes alongside read-only invoice details, customer masters, and deterministic arithmetic/format checks.
3. **Verify & Decide** whether to approve an evidence-backed local draft correction, edit the proposed value, request additional evidence, reject the proposal, or escalate to a tax specialist.
4. **Audit & Evaluate** every action chronologically and measure usability in supervised research sessions.

## Hypothesis

Pairing technical validation failures with interactive source evidence, clear separation between deterministic facts and unverified AI interpretations, and editable draft proposals may reduce resolution effort while maintaining 100% human approval compliance. This hypothesis remains unvalidated in a live field pilot.

## Implemented Capabilities

| Area | Implemented Behavior |
| --- | --- |
| **Operational Overview** | Dynamic KPIs (Open, High-priority, Awaiting review, Resolved), Recommended next action, operational shortcuts, prioritized top-5 worklist with rule explanations, session chart, and category distribution. |
| **Exception Inbox** | Filtered tabs (`All`, `Ready for review`, `Missing evidence`, `High priority`, `Escalated`, `Resolved`), search, multi-column/select sorting, priority/evidence/category/owner/status filters, active filter count & reset, batch demo investigation (bulk approval explicitly disabled), and CSV export. |
| **Investigation Workspace** | Persistent 4-step workflow strip (`Investigate → Verify evidence → Approve correction → Revalidate`), mismatch highlights, tax-term help tooltips, right-side non-blocking Evidence Drawer (`E01`–`E04`), explicit separation of verified facts vs AI/demo interpretations vs missing evidence & assumptions, abstention on unsafe cases, manual fallback, and evidence requests. |
| **Human Review & Audit** | Side-by-side comparison of Original value, Proposed value, and Human-edited value; mandatory evidence inspection, comments, and verification checkbox; separate approval vs simulated revalidation; chronological audit trail with human-readable change summaries and JSON export. |
| **Guided Demo & Research** | Dismissible/replayable Guided Demo isolated from research mode; separate Usability Research mode with anonymous IDs, consent disclosure, counterbalanced A/B tasks, abandonment tracking, 5-point post-task feedback, CSV/JSON export, schema-validated multi-file import with deduplication, and grounded theme reporting. |
| **Analytics & Governance** | Three isolated analytics tabs (`Current demo session`, `Actual usability research`, `Illustrative dashboard preview`), proposed pilot OKRs clearly marked as targets, deterministic 32-case fixture evaluation, and documented enterprise production prerequisites. |

## Non-Goals & Guardrails

No real taxpayer records, GSTN/NIC/IRP portal submissions, authentication, shared database, immutable compliance storage, or statistically significant field claims are part of this prototype.
