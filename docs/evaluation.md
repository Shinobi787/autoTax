# Evaluation

## Dataset and expected outcomes

`src/data/evaluation.json` contains 32 labelled cases paired with immutable synthetic invoice fixtures. Four examples cover each of eight categories. Recipient discrepancies, numerical inconsistencies, and missing legal names have supported corrections; duplicates, uncertain classifications, conflicting masters, absent supporting evidence, and unclassified failures require escalation. The labels identify expected status and correction fields. Server-side semantic validation additionally checks exact source-backed values and revalidation success.

The generated dataset is intentionally small and regular. It is suitable for a reproducible demonstration, not an estimate of enterprise accuracy or unseen-case generalization.

## Recorded automated results

Verified locally on 5 December 2026:

| Check | Actual result |
| --- | --- |
| TypeScript | Passed, no diagnostics |
| ESLint | Passed, no errors or warnings in project source |
| Vitest | 61 tests passed across 2 files; final recorded run 1.06 seconds |
| Labelled deterministic evaluation | 32/32 expected statuses and correction-field sets matched; exact proposed values also passed source validation |
| Playwright Chromium | 13 tests passed against the production build; final recorded run 19.1 seconds |
| Desktop viewports | Passed at 1280×720, 1440×900, 1920×1080 |
| Mobile/tablet viewports | Passed at 390×844 and 768×1024, including no page-level horizontal overflow |
| Next.js production build | Passed; static workspace and dynamic investigation endpoint generated |
| Dependency audit | npm reported zero known vulnerabilities after upgrading Vitest |
| Secret-pattern scan | Passed for the candidate public files; heuristic scan, not a guarantee |
| Live AI / public deployment | Not verified; credentials absent and deployment deferred by user |

No live provider evaluation or expert review has been performed. Screenshots in `docs/screenshots` were generated during actual browser tests. Analytics in those screenshots reflect automated QA interactions, not human task timing.

## Covered failure cases

Unit/API tests exercise malformed schemas, nonexistent evidence, unsupported correction values and fields, incorrect supporting sources, incomplete corrections, insufficient evidence, duplicate references, conflicting masters, arithmetic mismatch, required fields, absent verification, missing evidence review, duplicate approvals, failed revalidation, audit attribution, empty metric denominators, timeout propagation, unavailable provider, input size restrictions, arbitrary input rejection, and request limits.

Browser tests cover the entire resolution journey, persistence after refresh, audit inspection, rejection, escalation, live-service failure with explicit demo fallback, failed revalidation followed by correction, manual investigation, reset, and desktop/tablet/mobile navigation. Screenshots are generated from actual production-build interactions.

## Limitations

Automated demo evaluation is not recommendation acceptance and is not expert-reviewed AI accuracy. Live model quality, regulatory correctness, production latency/cost, real user performance and statistically significant A/B effects remain unmeasured. Provider failure tests use mocks. Browser validation currently targets Chromium; other browser engines and assistive technologies require further testing. Local state is not tamper-proof.
