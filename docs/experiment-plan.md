# Experiment and measurement plan

## Proposed future pilot OKRs

| Proposed target                                      | Measurement                                                                 |
| ---------------------------------------------------- | --------------------------------------------------------------------------- |
| 60% reduction in median resolution time              | Relative change against a prospectively measured comparable manual baseline |
| At least 95% expert-reviewed recommendation accuracy | Blinded expert correctness labels on a representative held-out set          |
| At least 70% recommendation acceptance               | Human approvals / (approvals + rejections)                                  |
| 100% human approval compliance                       | Resolutions preceded by an explicit human approval / all resolutions        |

These are future targets, not achieved outcomes. The app has no fabricated manual baseline or expert-review results.

## Metric definitions

Investigations initiated/completed, recommendations reviewed, approvals, rejections, and escalations are counts of corresponding local audit events. Retries count as events. Resolved count is the number of current resolved cases. The funnel instead uses unique invoices that reached each stage. Its initial detected stage is the 32-record synthetic baseline.

Median resolution duration runs from the first investigation-start event to the first resolved event for each resolved invoice. Median live latency uses only successful live provider calls; demo and manual durations do not enter this metric. Acceptance is not accuracy. Unavailable denominators, billing data, expert accuracy, and baseline comparisons display “Not measured.”

## Experiment 1: technical message versus evidence-backed assistance

The local testing screen randomizes the first A/B variant using browser cryptographic randomness, alternates subsequent variants, and selects unused comparable GSTIN discrepancy records. Variant A disables automated investigation and uses manual entry; variant B permits labelled assistance. Tasks share a problem category but have distinct source values. Four comparable records are available per reset.

Record start/completion timestamps, click actions, assistance required, and correctness after deterministic successful revalidation against the synthetic expected outcome. Record an incomplete task as incorrect when explicitly ended. Time includes idle browser time. Accuracy here is task correctness on synthetic cases, not expert-reviewed model accuracy. Testing is anonymous and local, with JSON export. Optional feedback asks understandability, evidence sufficiency, trust, difficulties, and improvements; users are asked not to enter personal information.

These small sessions are formative usability tests. Alternation limits but does not eliminate learning effects. No sample-size claim, random controlled field trial, significance, or causal improvement is reported.

## Experiment 2: explanations versus editable correction proposals

Proposed only: randomize eligible analysts to explanations alone or explanations plus editable proposals, retaining evidence access and human approval in both. Primary outcome: time to correct validated resolution. Guardrails: expert-labelled correctness, unsupported corrections, escalation appropriateness, and 100% approval compliance. Measure editing frequency and reasons to understand automation bias. This second experiment is not implemented as a live randomized trial.

## Rollout

1. Internal synthetic walkthroughs; repair comprehension and accessibility issues.
2. Expert-labelled offline model evaluation, including adversarial instructions, stale/conflicting records, and unknown exceptions.
3. Limited shadow-mode pilot with no automatic updates, recorded baseline, provider budget limits, and independent review.
4. Human-approved draft-only pilot with monitoring and rollback to manual workflow.

Before any real-data pilot, implement identity, authorization, retention controls, shared durable state, tamper-evident audits, distributed rate limits, and appropriate enterprise data-handling review. Those capabilities are outside this synthetic MVP.
