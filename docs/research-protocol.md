# Usability Research Protocol

## Study Objective

Evaluate whether connecting simulated e-invoice validation errors to interactive source evidence and editable draft proposals helps target GST and finance operations users investigate and resolve exceptions accurately while retaining explicit human control.

## Participant Eligibility & Anonymity

- **Participants:** GST executives, tax professionals, accounts receivable executives, and finance operations users.
- **Identifiers:** Anonymous codes only (`P-001`, `P-002`, ...). Names, emails, phone numbers, client names, and real GSTINs are prohibited and programmatically blocked from participant IDs and research JSON imports.
- **Optional context:** Role category, years of experience range, and e-invoicing familiarity.
- **Consent:** Participants confirm awareness that all records are fictional, no government submission occurs, and participation is voluntary with the option to stop or abandon any task.

## Isolation & Counterbalancing

- **Guided demo isolation:** Starting a research session or task automatically suppresses Guided Demonstration banners and step prompts so participants navigate naturally.
- **Session separation:** Research sessions record `sessionKind` (`participant` vs `internal_qa`). Reporting defaults to `participant` only.
- **Task design:** Comparable `Recipient GSTIN discrepancy` scenarios across distinct fictional customers (`SYN-2026-2048`, `SYN-2026-2056`, `SYN-2026-2064`, `SYN-2026-2072`).
- **Counterbalancing:** First task variant (`A` or `B`) is randomized via `crypto.getRandomValues`; subsequent tasks alternate (`A → B` or `B → A`).

## Conditions

- **Variant A (Manual baseline):** Automated investigation is disabled. Participants inspect the invoice, customer master, and simulated validation response, then enter a manual correction proposal and complete human verification.
- **Variant B (Evidence-backed assistance):** Participants run either live AI (when enabled) or labelled deterministic demo investigation, inspect cited evidence (`E01`, `E02`), review or edit the proposed correction, and complete human verification. Both `assistanceMode` (`live` vs `demo` vs `manual`) and `modes` are recorded.

## Instructions Given to Participants

> *"Review the assigned blocked invoice, inspect the available source records, and propose or verify a safe correction—or escalate if the evidence does not support one. Take as long as you need; you may end the task early at any point."*

Facilitators must **not** disclose the expected GSTIN, mention the target time reduction, or prompt which evidence ID to open unless the participant explicitly requests help (in which case **Facilitator assistance requested** must be checked).

## Recorded Measures

- **Time:** `startedAt` to `completedAt` (includes browser reading/thinking time).
- **Completion status:** `completed`, `abandoned` (explicitly ended early with optional reason), or `in_progress`.
- **Correctness:** Deterministic match against the expected outcome and passing simulated revalidation.
- **Behavioural events:** Click actions, unique evidence IDs opened (`E01`, `E02`, `E03`), recommendation outcome (`accepted`, `edited`, `rejected`, `escalated`, `none`), failed revalidation count, and facilitator assistance flag.
- **Post-task 5-point questionnaire:**
  1. *How easy was it to identify the problem?* (1 = Very difficult, 5 = Very easy)
  2. *How clear was the available evidence?* (1 = Very unclear, 5 = Very clear)
  3. *How comfortable were you making the correction?* (1 = Very uncomfortable, 5 = Very comfortable)
  4. *What was the most difficult part?* (optional free text)
  5. *What would have made the task easier?* (optional free text)

## Analysis & Reporting Rules

- Report sample sizes (`n`) alongside all medians, percentages, and averages.
- Separate `Live AI` tasks from `Simulated assistance` tasks.
- Include incomplete/abandoned tasks in session totals and escalation/abandonment reporting.
- Thematic summaries must cite actual verbatim participant quotes (`[Participant · Invoice]`) and never fabricate comments.
- Treat findings from small formative samples (`n < 20`) as descriptive usability evidence only, without claiming statistical significance.
