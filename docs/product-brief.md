# Product brief

## Users and job to be done

Enterprise tax analysts, accounts-receivable operations, tax managers, and reviewers need to diagnose rejected invoices, reconcile available records, make defensible corrections, and retain a clear decision history.

When an invoice is blocked, help an analyst identify the actual discrepancy, locate its supporting records, and route a verified draft correction or escalation without losing the original submission.

## Hypothesis

Evidence-backed explanations and editable proposals may reduce median resolution time without reducing expert-reviewed correctness or human approval compliance. No customer interviews or field validation have been conducted in this implementation.

## Scope and stories

| Story                                      | Acceptance criterion                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| As an analyst, I can prioritize exceptions | Search, category, owner, status filters, pagination and CSV export operate on 32 synthetic records      |
| I can investigate a discrepancy            | Submitted values, customer masters, original simulated response, and deterministic findings are visible |
| I can trace recommendations                | Evidence IDs open the corresponding source and create review events                                     |
| I can use AI transparently                 | Live and deterministic demo provenance are explicit; unavailable service never silently becomes demo    |
| I can continue without a model             | Manual proposals and specialist escalation work without API credentials                                 |
| As a reviewer, I control changes           | Evidence must be opened, comments entered, and verification confirmed before approval                   |
| I can challenge a proposal                 | Values are editable; rejection and escalation generate attributed events                                |
| I can trust the resolution state           | Original data is preserved; only local drafts change; failed checks leave the exception open            |
| As a manager, I can inspect outcomes       | Local event metrics, funnel, audit history, JSON export and anonymous task summaries are functional     |

## Non-goals

No government submission, taxpayer registry access, real financial uploads, authentication, shared production database, immutable audit storage, legal determination of HSN/tax treatment, or statistically significant pilot claims. Deployment account setup is deferred by the user.

## Design reconciliation

The six HTML exports share the same design system. The implementation preserves their navigation structure, financial table density, source comparison, review form and audit view. Export-only state switches are replaced with actual workflow states. Illustrative fixed counts and accuracy figures are replaced with real local metrics or “Not measured.” Synthetic response codes use `SIM-*` rather than impersonating NIC/IRP responses. The original 60%/40% grid plus a gap could overflow; fractional columns account for the gap. The header's non-functional organization/profile selectors are static context. Referenced component HTML files were not supplied; reusable shell, panel, status, metric, table and evidence controls were built from the available exports.

Company overview and job description were not present in the supplied workspace. No content from them is claimed or published.
