"use client";
import Image from "next/image";
import { ArrowRight, CheckCircle2, Eye, HelpCircle, X } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { CaseState } from "@/lib/domain";

const TAX_TERM_HELP: Record<string, string> = {
  GSTIN:
    "15-character Goods and Services Tax Identification Number. In this prototype, identifiers use fictional 27SYNTH... fixtures.",
  "Place of supply":
    "2-digit state/UT code that must match the first two digits of the recipient GSTIN for intra-state/inter-state determination.",
  "Classification reference":
    "HSN/SAC goods or services classification code. Uncertain codes require tax-specialist verification.",
  "Invoice total (INR)":
    "Computed deterministically in integer paise (taxable amount + CGST + SGST) to avoid floating-point rounding drift.",
  "Document reference":
    "Unique ERP invoice reference. Duplicate references cannot be auto-renumbered without authorized credit/sequence verification.",
};

export function TermHelp({ term }: { term: string }) {
  const tip = TAX_TERM_HELP[term];
  if (!tip) return null;
  return (
    <span className="term-help" title={tip}>
      <HelpCircle size={13} strokeWidth={1.85} aria-hidden="true" />
      <span className="sr-only">{tip}</span>
    </span>
  );
}

export function WorkflowIndicator({ state }: { state: CaseState }) {
  const investigated = Boolean(state.result);
  const required =
    state.result?.investigation.corrections.flatMap((c) => c.evidenceIds) ?? [];
  const evidenceVerified =
    investigated &&
    (state.result?.investigation.status === "escalate"
      ? state.reviewedEvidence.length > 0
      : required.length > 0 &&
        required.every((id) => state.reviewedEvidence.includes(id)));
  const approved = state.events.some(
    (e) => e.action === "Human approval recorded",
  );
  const revalidated = state.status === "Resolved";

  const steps = [
    { label: "Investigate", done: investigated },
    { label: "Verify evidence", done: evidenceVerified },
    { label: "Approve correction", done: approved },
    { label: "Revalidate", done: revalidated },
  ];

  return (
    <nav className="workflow-strip" aria-label="Resolution workflow progress">
      {steps.map((step, i) => (
        <div
          key={step.label}
          className={`workflow-step ${step.done ? "done" : ""}`}
        >
          <span className="workflow-badge">
            {step.done ? (
              <CheckCircle2 size={14} strokeWidth={2} />
            ) : (
              i + 1
            )}
          </span>
          <span>{step.label}</span>
          {i < steps.length - 1 && (
            <ArrowRight
              size={13}
              strokeWidth={1.85}
              className="workflow-sep"
              aria-hidden="true"
            />
          )}
        </div>
      ))}
    </nav>
  );
}

export function GuidedOverview({
  start,
  dismiss,
}: {
  start: () => void;
  dismiss: () => void;
}) {
  return (
    <section className="guide-panel" aria-label="Guided demo">
      <div>
        <div className="row wrap">
          <span className="label">Guided demonstration</span>
          <small>Excluded from usability research metrics</small>
        </div>
        <h2>From blocked invoice to a verified draft</h2>
        <p>
          Walk through a representative GSTIN mismatch: inspect evidence, review
          the editable proposal, confirm approval, run simulated revalidation,
          and inspect the final audit trail.
        </p>
      </div>
      <div className="actions">
        <button className="primary" onClick={start}>
          Start guided demo <ArrowRight size={15} strokeWidth={1.85} />
        </button>
        <button
          className="icon-button"
          aria-label="Dismiss guided demo"
          onClick={dismiss}
        >
          <X size={16} strokeWidth={1.85} />
        </button>
      </div>
    </section>
  );
}

export function GuideSteps({
  state,
  onExit,
  onResume,
  onOpenAudit,
  isSelected,
}: {
  state: CaseState;
  onExit: () => void;
  onResume: () => void;
  onOpenAudit?: () => void;
  isSelected: boolean;
}) {
  const required =
    state.result?.investigation.corrections.flatMap((c) => c.evidenceIds) ?? [];
  const evidence =
    required.length > 0 &&
    required.every((id) => state.reviewedEvidence.includes(id));
  const approved = state.events.some(
    (e) => e.action === "Human approval recorded",
  );
  const resolved = state.status === "Resolved";
  const steps = [!!state.result, evidence, approved, resolved];
  const instruction = resolved
    ? "Step 5 (Complete): the local draft passed simulated validation. Open the audit history to inspect every attributed action."
    : state.status === "Validation failed"
      ? "Validation failed: the exception remains open. Edit the draft correction, re-verify evidence, and retry."
      : !state.result
        ? "Step 1: Keep Demo investigation selected and click Investigate exception."
        : state.result.investigation.status === "escalate"
          ? "This case requires escalation because evidence is incomplete or conflicting. Escalate or return to the example invoice."
          : !evidence
            ? "Step 2: Click E01 and E02 in the Findings or Source tabs to inspect the original invoice and customer master in the evidence drawer."
            : "Step 3–4: Click Review correction, confirm the values, add comments, check verification, and approve to run simulated revalidation.";
  return (
    <section className="guide-progress" aria-label="Guided workflow">
      <div className="row between wrap">
        <div className="row wrap">
          <h3>Guided demo · every change requires your verification</h3>
          <span className="label label-neutral">Excluded from research</span>
        </div>
        <div className="actions">
          {resolved && onOpenAudit && (
            <button className="table-action action-primary" onClick={onOpenAudit}>
              <Eye size={15} strokeWidth={1.85} />
              Inspect audit trail
            </button>
          )}
          {!isSelected && (
            <button className="text-link" onClick={onResume}>
              Resume walkthrough
            </button>
          )}
          <button className="text-link" onClick={onExit}>
            Exit guided demo
          </button>
        </div>
      </div>
      <ol>
        {[
          "1. Investigate",
          "2. Verify evidence",
          "3. Approve correction",
          "4. Simulated revalidation",
        ].map((label, i) => (
          <li className={steps[i] ? "done" : ""} key={label}>
            {steps[i] ? (
              <CheckCircle2 size={15} strokeWidth={1.85} />
            ) : (
              <span>{i + 1}</span>
            )}
            {label}
          </li>
        ))}
      </ol>
      <p>{instruction}</p>
    </section>
  );
}

export function AboutPrototype() {
  return (
    <div className="about-content">
      <div className="about-brand">
        <Image
          src="/masters-india-mark.png"
          alt="Masters India circular logo"
          width={36}
          height={36}
          className="brand-logo"
        />
        <div>
          <strong>autoTax — Exception Resolution</strong>
          <small>Proposed feature extension concept for Masters India</small>
        </div>
      </div>
      <div className="banner">
        Independent product concept for Masters India · Synthetic data. Not an
        official, endorsed, or released Masters India product.
      </div>
      <h3>Problem hypothesis</h3>
      <p>
        Connecting technical rejection messages to source records and editable
        corrections may reduce investigation time while preserving human
        accountability. This has not been validated in a field pilot.
      </p>
      <h3>Intended users</h3>
      <p>
        GST executives, tax professionals, accounts receivable executives, and
        enterprise finance operations reviewers.
      </p>
      <h3>Product architecture</h3>
      <p>
        One Next.js App Router application with React, TypeScript, Tailwind,
        Recharts, Zod, a server-side investigation endpoint, immutable synthetic
        JSON fixtures, and browser-local drafts, audit events, and anonymous
        usability research logs.
      </p>
      <h3>Model & integration</h3>
      <p>
        OpenAI Chat Completions behind a provider abstraction (default{" "}
        <code>gpt-4.1-mini</code>). Responses are schema-checked, citations are
        verified, and corrections must match deterministic source-backed
        candidates. The endpoint accepts only synthetic fixture IDs and never
        accepts taxpayer record uploads.
      </p>
      <p>
        <strong>Live AI:</strong> calls the configured provider.{" "}
        <strong>Simulated investigation:</strong> deterministic examples without
        a model call. <strong>Manual:</strong> reviewer-entered proposals. No
        mode applies corrections without human verification.
      </p>
      <h3>Future production pilot requirements (not yet built)</h3>
      <p>
        Before any production pilot with real taxpayer data, the following are
        required: enterprise authentication, role-based access control (RBAC),
        tenant isolation, approved data handling and retention policies, secure
        ERP integration, formal tax specialist evaluation, enterprise security
        review, approved AI provider configuration with spending controls, and
        operational monitoring with rollback.
      </p>
      <h3>Data & limitations</h3>
      <p>
        All invoices, businesses, identifiers, and validation responses are
        fictional. Revalidation is simulated; no government submission occurs.
        Browser storage and local audit logs are not tamper-proof compliance
        records.
      </p>
      <h3>Source repository</h3>
      {process.env.NEXT_PUBLIC_GITHUB_URL?.startsWith("https://github.com/") ? (
        <a
          href={process.env.NEXT_PUBLIC_GITHUB_URL}
          target="_blank"
          rel="noreferrer"
        >
          View GitHub repository
        </a>
      ) : (
        <p>
          Local Git repository ready; GitHub publication and hosted deployment
          are pending account configuration.
        </p>
      )}
    </div>
  );
}

const ILLUSTRATIVE_RESOLUTION_DATA = [
  { method: "Manual", minutes: 28, fill: "#667085" },
  { method: "Assisted", minutes: 12, fill: "#1B2883" },
];

export function IllustrativeDashboard() {
  return (
    <div aria-label="Illustrative analytics">
      <div className="banner">
        <div>
          <h3>Illustrative dashboard · synthetic sample metrics</h3>
          <p>
            These numbers demonstrate a possible reporting view. They are not
            your session, usability research results, expert reviews, or
            achieved pilot outcomes.
          </p>
        </div>
      </div>
      <section className="stats">
        {[
          [
            "Example median assisted time",
            "12m",
            "Synthetic sample, not measured",
          ],
          [
            "Example labelled quality",
            "46 / 50",
            "Hypothetical correct recommendations",
          ],
          ["Example acceptance", "85%", "68 approvals / 80 decisions"],
          ["Example escalations", "18", "Out of 120 sample exceptions"],
        ].map(([label, value, hint]) => (
          <div className="stat" key={label}>
            <p>{label}</p>
            <strong>{value}</strong>
            <small>{hint}</small>
          </div>
        ))}
      </section>
      <div className="two-columns">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Manual versus assisted resolution</h2>
              <p>Illustrative medians in minutes · no measured reduction claim</p>
            </div>
          </div>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={ILLUSTRATIVE_RESOLUTION_DATA}>
                <CartesianGrid vertical={false} stroke="#E2E6ED" />
                <XAxis
                  dataKey="method"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#667085", fontSize: 12 }}
                />
                <YAxis
                  unit="m"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "#667085", fontSize: 12 }}
                />
                <Tooltip
                  formatter={(v) => [`${v} min (illustrative)`, "Median"]}
                />
                <Bar dataKey="minutes" maxBarSize={46} radius={[4, 4, 0, 0]}>
                  {ILLUSTRATIVE_RESOLUTION_DATA.map((entry) => (
                    <Cell key={entry.method} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Illustrative resolution funnel</h2>
              <p>Synthetic sample counts · unique invoices</p>
            </div>
          </div>
          <div className="panel-body funnel">
            {[
              ["Detected", 120, "#667085"],
              ["Investigated", 92, "#498BE6"],
              ["Reviewed", 80, "#1890FF"],
              ["Resolved after approval", 62, "#1B2883"],
            ].map(([name, n, color]) => (
              <div key={String(name)}>
                <span>
                  {name}
                  <b>{n}</b>
                </span>
                <div className="track">
                  <i
                    style={{
                      width: `${(Number(n) / 120) * 100}%`,
                      background: String(color),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>Illustrative quality & reliability</h2>
        </div>
        <div className="panel-body sample-grid">
          <div>
            <h3>Recommendation quality</h3>
            <p>
              46 / 50 hypothetical labels match (92%). This is an example of a
              labelled evaluation, not acceptance or real expert-reviewed
              accuracy.
            </p>
          </div>
          <div>
            <h3>Acceptance & escalation</h3>
            <p>
              68 approvals and 12 rejections yield 85% sample acceptance. 18 of
              120 exceptions escalate. These are separate outcomes.
            </p>
          </div>
          <div>
            <h3>Provider latency & cost</h3>
            <p>
              Illustrative median latency: 2.4s. Illustrative cost: ₹0.80 per
              investigation. Neither value is measured or a pricing quote.
            </p>
          </div>
          <div>
            <h3>Human approval</h3>
            <p>
              Sample compliance: 62 / 62 resolved drafts have prior approval.
              Real session compliance appears only in Current demo session.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
