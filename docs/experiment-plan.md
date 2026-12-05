# Experiment and Measurement Plan

## Proposed Future Pilot OKRs

| Proposed target | Measurement |
| --- | --- |
| 60% reduction in median exception resolution time | Relative change against a prospectively measured comparable manual baseline |
| At least 95% expert-reviewed recommendation accuracy | Blinded expert correctness labels on a representative held-out set |
| At least 70% recommendation acceptance | Human approvals ÷ (approvals + rejections) |
| 100% recorded human approval compliance | Resolutions preceded by explicit human approval ÷ all resolutions |

These are **proposed pilot targets**, not achieved outcomes. The prototype displays `"Not measured"` wherever expert accuracy, baseline comparisons, or provider billing data are unavailable.

## Metric Definitions

- **Operational session metrics (`Current demo session`):** counts of local audit events (`Investigation started`, `Investigation completed`, `Recommendation reviewed`, `Human approval recorded`, `Recommendation rejected`, `Exception escalated`), unique-invoice funnel counts against the 32-record synthetic baseline, median resolution time across resolved invoices, and median live latency across successful live provider calls only.
- **Usability research metrics (`Actual usability research`):** isolated from Guided Demos and separated between `Participant research` and `Internal QA`. Tracks session count, completed vs abandoned tasks, manual (Variant A) vs assisted (Variant B) median duration, separate Live AI vs Simulated assistance times, deterministic task correctness, 5-point post-task ease ratings, acceptance rate, escalation frequency, and grounded feedback themes.
- **Illustrative dashboard preview:** clearly labelled synthetic example values kept completely separate from observed session and research metrics.

## Experiment 1: Technical Message vs Evidence-Backed Assistance

Implemented in **User testing** (`src/components/research.tsx`):

- Requires anonymous participant ID (rejects email/phone/GSTIN patterns) and synthetic-data consent disclosure.
- Suppresses Guided Demonstration prompts during active research sessions.
- Randomizes first task variant (`A` or `B`) via `crypto.getRandomValues` and alternates subsequent variants across four comparable `Recipient GSTIN discrepancy` fixtures.
- Tracks completion time, abandonment, click actions, evidence inspections, facilitator assistance requests, recommendation outcomes (`accepted`, `edited`, `rejected`, `escalated`), failed revalidations, and 5-point post-task ratings.
- Supports anonymous JSON/CSV export and multi-file validated JSON import with duplicate prevention.

## Experiment 2: Explanations vs Editable Correction Proposals

Proposed next-stage study (not implemented as a live randomized trial): compare evidence-backed explanations alone versus explanations paired with editable draft proposals, measuring resolution time, edit frequency, escalation appropriateness, and automation bias under mandatory human sign-off.

## Phased Rollout Prerequisites

1. Internal dry runs (`Internal QA`) and supervised formative usability sessions (`Participant research`).
2. Blinded tax-specialist offline evaluation of live AI outputs across edge cases.
3. Enterprise security & governance readiness: authentication, RBAC, tenant isolation, data retention policies, secure ERP integration, approved AI provider configuration, and monitoring with rollback.
