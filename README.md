# TaxResolve

**autoTax — Exception Resolution** is an independent concept prototype for Masters India. It demonstrates evidence-backed investigation and human-controlled correction of synthetic e-invoice exceptions. It opens directly into an operational workspace.

## Problem hypothesis

Financial operations analysts spend time reconciling technical validation messages with invoice and customer records. Traceable explanations and editable proposals may reduce resolution time while preserving human accountability. This is a hypothesis, not a finding from customer research.

## Run locally

Requires Node.js 22.12+ and npm. The lockfile fixes the tested dependency versions.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. No login, database, or API credentials are required for demo mode.

For the verified production workflow:

```sh
npm run build
npm start
```

### Try the complete workflow

1. Open Exception inbox → `SYN-2026-2048`.
2. Keep **Demo investigation — deterministic** selected and investigate.
3. Open evidence E01 and E02, inspect their source values, and close each dialog.
4. Review correction. Add reviewer comments and confirm evidence verification.
5. Approve & revalidate draft. Inspect the audit history and analytics.
6. Try `SYN-2026-2054` to see insufficient-evidence abstention, or edit a proposed value to `bad` to see failed revalidation.

Demo responses never claim to be live AI. Manual investigation lets a reviewer enter a proposal from the same source records. Original invoices remain unchanged. Nothing is submitted to a government service.

## Environment configuration and live AI

Copy `.env.example` to `.env.local`. Set `OPENAI_API_KEY` privately, `OPENAI_MODEL` to an available compatible model (default `gpt-4.1-mini`), and `LIVE_AI_ENABLED=true` only after configuring appropriate provider project usage controls. Never prefix credentials with `NEXT_PUBLIC_`.

The OpenAI adapter uses server-side Chat Completions with strict structured JSON, a 20-second request timeout, and a 2,200-token output cap. `InvestigationProvider` is the provider abstraction. Zod validates all output; additional checks reject missing or invented evidence, unsupported fields/values, conflicting corrections, and non-abstaining responses where evidence is insufficient. No model performs monetary arithmetic. See [AI prompts](docs/ai-prompts.md).

The endpoint accepts only `{invoiceId, mode}` for the bundled synthetic dataset, rejects extra fields, and caps streamed request bodies at 512 bytes. It never accepts financial uploads. Live failure is explicit; users choose demo or manual fallback.

**Live integration is implemented but has not been verified against a real provider in this build session. No credentials were supplied.**

## Architecture

- Next.js App Router, React, TypeScript, Tailwind CSS, Lucide, Recharts.
- One application route with hash-addressable workspace screens and a server-side `/api/investigate` route; deployable as one Vercel project.
- `src/data`: 32 synthetic JSON invoices and labelled expected outcomes.
- `src/lib/rules.ts`: required fields, identifier shape, integer-paise arithmetic, customer comparison, duplicate detection across fixtures, evidence checks.
- `src/lib/ai.ts`: prompt, provider adapter, validated structured result.
- `src/lib/session.ts`: approval, draft revalidation, audit events, metrics.
- `src/components/workspace.tsx`: shared shell and six product screens, plus user testing.
- Browser localStorage holds drafts, events, and anonymous test sessions. It persists across refreshes and is isolated to the browser/origin. Reset deletes local progress.

The implementation follows the supplied Stitch design system: white working surfaces, `#F5F7FA` canvas, `#087EAA` actions, Inter and Source Code Pro, compact tables, restrained radii, 208px sidebar, and a 52px header. Fonts are bundled locally.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run build
npm run test:e2e
```

Playwright runs against the production server and captures `docs/screenshots/slide-4-investigation.png` and `slide-5-analytics.png`. See [evaluation](docs/evaluation.md) for actual results and limitations.

## Deployment to GitHub and Vercel

Publishing was deferred at the user's request. There is no verified public repository or production URL yet.

1. Authenticate GitHub CLI (`gh auth login`) and create a **new**, unrelated-to-existing-projects repository: `gh repo create taxresolve --public --source=. --remote=origin --push`. Check `git remote -v` first; do not overwrite an existing unrelated remote.
2. In Vercel, import that GitHub repository. Select Next.js, root directory `.`, install `npm ci`, build `npm run build`. No environment variables are needed for demo mode.
3. Deploy production and disable deployment authentication for the public demonstration as appropriate. Verify the URL in a signed-out browser and run the documented workflow.
4. For live AI, privately configure the three environment variables in Vercel and redeploy. Use a dedicated provider project with constrained credits/usage; verify actual enforcement in the provider account. Configure Vercel Firewall rate limiting for `POST /api/investigate` before exposing live mode broadly.
5. Verify Vercel's Git integration and automatic deployments from main, then test a real live response, latency display, and fallback. Do not claim these steps are completed until verified.

## Security and limitations

- Application rate limits are **per process**: 5 live requests/client/minute and 50/process/hour. Serverless instances and cold starts do not share this state. They are not a distributed quota. Vercel edge controls and provider spending controls remain deployment requirements; live mode is disabled by default.
- Synthetic identifier checks and tax rules are deliberately limited business simulations, not legal guidance, government validation, or GSTIN checksum/registry validation.
- Local audit events are inspectable/exportable, but are not tamper-proof or production compliance records. Browser storage is user-editable; there is no authentication or shared multi-user synchronization.
- Accepted recommendations are not a measure of accuracy. Expert-reviewed and live-model accuracy have not been measured. Automated evaluation covers the deterministic demo, not production model quality.
- Free-text model explanations are schema- and citation-checked, not proven factually correct. Human source verification remains mandatory.
- Manual-vs-assisted tasks are small descriptive usability exercises, not statistically significant A/B tests. Clicks are counted; individual keystrokes are not. Idle browser time is included.
- All businesses and identifiers are fictional. No actual invoice, customer record, recruitment material, or company document is published. Private Stitch references are ignored by Git and are not served by Next.js.

Further documents: [Product brief](docs/product-brief.md), [experiment plan](docs/experiment-plan.md), [build log](docs/build-log.md).
