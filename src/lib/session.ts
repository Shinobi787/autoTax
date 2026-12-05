import {
  type Session,
  type Invoice,
  type CaseState,
  type Values,
  event,
} from "./domain";
import { validate } from "./rules";
export function caseFor(s: Session, id: string): CaseState {
  return s.cases[id] ?? { status: "Open", events: [], reviewedEvidence: [] };
}
export function approve(
  s: Session,
  invoice: Invoice,
  changes: Partial<Values>,
  comment: string,
  verified: boolean,
): Session {
  const c = caseFor(s, invoice.id);
  if (
    c.status !== "Ready for review" ||
    !c.result?.investigation.corrections.length
  )
    throw new Error("A current recommendation is required.");
  const required = c.result.investigation.corrections.flatMap(
    (x) => x.evidenceIds,
  );
  if (
    !verified ||
    !comment.trim() ||
    required.some((id) => !c.reviewedEvidence.includes(id))
  )
    throw new Error(
      "Open all supporting evidence, add comments, and confirm verification.",
    );
  const permitted = c.result.investigation.corrections.map((x) => x.field);
  if (Object.keys(changes).some((f) => !permitted.includes(f as keyof Values)))
    throw new Error("Unsupported draft field.");
  const draft = { ...invoice.submitted, ...changes };
  const events = [...c.events];
  if (
    c.result.investigation.corrections.some((x) => changes[x.field] !== x.value)
  )
    events.push(
      event(invoice.id, "Recommendation edited", "Human reviewer", { changes }),
    );
  events.push(
    event(invoice.id, "Human approval recorded", "Human reviewer", {
      comment,
      verified,
      changes,
    }),
    event(invoice.id, "Draft updated", "System", { draft }),
  );
  const findings = validate(invoice, draft);
  events.push(
    event(invoice.id, "Simulated validation completed", "System", {
      passed: !findings.length,
      findings,
    }),
  );
  if (!findings.length)
    events.push(
      event(invoice.id, "Exception resolved", "System", {
        method: c.result.mode,
      }),
    );
  return {
    ...s,
    cases: {
      ...s.cases,
      [invoice.id]: {
        ...c,
        draft,
        status: findings.length ? "Validation failed" : "Resolved",
        events,
      },
    },
  };
}
export const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b),
    m = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
};
export function metrics(s: Session) {
  const cases = Object.values(s.cases),
    events = cases.flatMap((c) => c.events),
    count = (a: string) => events.filter((e) => e.action === a).length;
  const times = cases.flatMap((c) => {
    const start = c.events.find((e) => e.action === "Investigation started"),
      end = c.events.find((e) => e.action === "Exception resolved");
    return start && end
      ? [Date.parse(end.timestamp) - Date.parse(start.timestamp)]
      : [];
  });
  const resolved = cases.filter((c) => c.status === "Resolved");
  const compliant = resolved.filter((c) => {
    const r = c.events.findIndex((e) => e.action === "Exception resolved");
    return c.events
      .slice(0, r)
      .some((e) => e.action === "Human approval recorded");
  }).length;
  const accepted = count("Human approval recorded"),
    rejected = count("Recommendation rejected");
  return {
    started: count("Investigation started"),
    completed: count("Investigation completed"),
    reviewed: count("Recommendation reviewed"),
    accepted,
    rejected,
    escalated: count("Exception escalated"),
    resolved: resolved.length,
    medianMs: median(times),
    latencyMs: median(
      events
        .filter(
          (e) =>
            e.action === "Investigation completed" &&
            e.metadata.mode === "live",
        )
        .map((e) => Number(e.metadata.latencyMs)),
    ),
    acceptance:
      accepted + rejected ? (accepted / (accepted + rejected)) * 100 : null,
    compliance: resolved.length ? (compliant / resolved.length) * 100 : null,
  };
}
