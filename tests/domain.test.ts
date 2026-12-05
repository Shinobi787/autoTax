import { describe, it, expect } from "vitest";
import { invoices } from "../src/lib/fixtures";
import labels from "../src/data/evaluation.json";
import {
  demoInvestigate,
  validate,
  validateInvestigation,
} from "../src/lib/rules";
import { approve, metrics, median } from "../src/lib/session";
import {
  containsSensitiveIdentifier,
  event,
  initialSession,
  type ImportedResearchBundle,
  type ResearchSession,
  type Session,
  type Trial,
} from "../src/lib/domain";
import { scenarioInsights } from "../src/lib/rules";
import {
  buildResearchCsv,
  computeResearchMetrics,
  evidenceAvailability,
  extractGroundedThemes,
  nextRecommendedAction,
  sortInvoices,
  triage,
  validateAndMergeResearchImport,
} from "../src/lib/readiness";
const invoice = invoices[0];
function ready(): Session {
  const s = initialSession();
  s.cases[invoice.id] = {
    status: "Ready for review",
    reviewedEvidence: ["E01", "E02"],
    result: {
      investigation: demoInvestigate(invoice),
      mode: "demo",
      provider: "Example",
      latencyMs: 0,
    },
    events: [
      {
        ...event(invoice.id, "Investigation started"),
        timestamp: "2026-12-05T00:00:00.000Z",
      },
    ],
  };
  return s;
}
describe("synthetic rules and evaluation", () => {
  it.each(labels)(
    "$invoiceId matches its independently labelled expected outcome",
    (label) => {
      const i = invoices.find((i) => i.id === label.invoiceId)!;
      const result = validateInvestigation(demoInvestigate(i), i);
      expect(result.status).toBe(label.expectedStatus);
      expect(result.corrections.map((c) => c.field).sort()).toEqual(
        [...label.expectedFields].sort(),
      );
    },
  );
  it("checks required and identifier fields", () => {
    expect(validate(invoices[6]).map((f) => f.code)).toEqual(
      expect.arrayContaining(["REQUIRED", "FORMAT", "EVIDENCE"]),
    );
  });
  it("detects duplicates and conflicting masters", () => {
    expect(validate(invoices[1]).some((f) => f.code === "DUPLICATE")).toBe(
      true,
    );
    expect(validate(invoices[5]).some((f) => f.code === "CONFLICT")).toBe(true);
  });
  it("calculates totals without floating point rounding", () => {
    const i = structuredClone(invoices[2]);
    i.taxablePaise = 101;
    i.cgstPaise = 9;
    i.sgstPaise = 9;
    expect(
      validate(i, { ...i.submitted, totalPaise: "119" }).some(
        (f) => f.code === "TOTAL",
      ),
    ).toBe(false);
    expect(
      validate(i, { ...i.submitted, totalPaise: "118" }).some(
        (f) => f.code === "TOTAL",
      ),
    ).toBe(true);
    expect(
      validate(i, { ...i.submitted, totalPaise: "1e2" }).some(
        (f) => f.code === "TOTAL",
      ),
    ).toBe(true);
  });
  it("rejects invalid structured output", () =>
    expect(() =>
      validateInvestigation({ summary: "hello" }, invoice),
    ).toThrow());
  it("rejects invented evidence", () => {
    const r = demoInvestigate(invoice);
    r.evidenceIds.push("E99");
    expect(() => validateInvestigation(r, invoice)).toThrow("Unknown evidence");
  });
  it("rejects unsupported values", () => {
    const r = demoInvestigate(invoice);
    r.corrections[0].value = "27MADEU0000X1Z1";
    expect(() => validateInvestigation(r, invoice)).toThrow("Unsupported");
  });
  it("rejects unsupported fields", () => {
    const r = demoInvestigate(invoice);
    r.corrections[0].field = "classification";
    expect(() => validateInvestigation(r, invoice)).toThrow("Unsupported");
  });
  it("requires a semantically appropriate source", () => {
    const r = demoInvestigate(invoice);
    r.corrections[0].evidenceIds = ["E03"];
    expect(() => validateInvestigation(r, invoice)).toThrow(
      "supporting source",
    );
  });
  it("forces insufficient evidence to abstain", () => {
    const r = demoInvestigate(invoices[6]);
    r.status = "ready_for_review";
    expect(() => validateInvestigation(r, invoices[6])).toThrow("abstention");
  });
  it("rejects incomplete corrections", () => {
    const r = demoInvestigate(invoice);
    r.corrections = [];
    expect(() => validateInvestigation(r, invoice)).toThrow("Incomplete");
  });
});
describe("human approval and analytics", () => {
  it("requires explicit verification and comments", () => {
    expect(() =>
      approve(
        ready(),
        invoice,
        { gstin: invoice.masters[0].values.gstin },
        "checked",
        false,
      ),
    ).toThrow();
    expect(() => approve(ready(), invoice, {}, "", true)).toThrow();
  });
  it("requires opening all evidence", () => {
    const s = ready();
    s.cases[invoice.id].reviewedEvidence = [];
    expect(() => approve(s, invoice, {}, "checked", true)).toThrow();
  });
  it("preserves the original and resolves only after successful revalidation", () => {
    const before = JSON.stringify(invoice);
    const s = approve(
      ready(),
      invoice,
      { gstin: invoice.masters[0].values.gstin },
      "Checked E02",
      true,
    );
    expect(s.cases[invoice.id].status).toBe("Resolved");
    expect(JSON.stringify(invoice)).toBe(before);
    expect(s.cases[invoice.id].events.map((e) => e.action)).toEqual(
      expect.arrayContaining([
        "Human approval recorded",
        "Draft updated",
        "Simulated validation completed",
        "Exception resolved",
      ]),
    );
    expect(metrics(s).compliance).toBe(100);
  });
  it("leaves the exception open when an edited correction fails", () => {
    const s = approve(ready(), invoice, { gstin: "bad-value" }, "Edited", true);
    expect(s.cases[invoice.id].status).toBe("Validation failed");
    expect(metrics(s).resolved).toBe(0);
    expect(
      s.cases[invoice.id].events.some(
        (e) => e.action === "Recommendation edited",
      ),
    ).toBe(true);
  });
  it("does not allow duplicate approvals after resolution", () => {
    const s = approve(
      ready(),
      invoice,
      { gstin: invoice.masters[0].values.gstin },
      "Checked",
      true,
    );
    expect(() => approve(s, invoice, {}, "Again", true)).toThrow();
  });
  it("does not invent metrics for an empty session", () => {
    expect(metrics(initialSession())).toMatchObject({
      started: 0,
      resolved: 0,
      acceptance: null,
      compliance: null,
      medianMs: null,
      latencyMs: null,
    });
  });
  it("distinguishes acceptance from accuracy and excludes demo latency", () => {
    const s = ready();
    s.cases[invoice.id].events.push(
      event(invoice.id, "Human approval recorded"),
      event(invoice.id, "Recommendation rejected"),
      event(invoice.id, "Investigation completed", "Demo rules", {
        mode: "demo",
        latencyMs: 20,
      }),
      event(invoice.id, "Investigation completed", "AI provider", {
        mode: "live",
        latencyMs: 900,
      }),
    );
    expect(metrics(s)).toMatchObject({ acceptance: 50, latencyMs: 900 });
    expect(metrics(s)).not.toHaveProperty("accuracy");
  });
  it("computes medians", () => {
    expect(median([8, 2, 4, 6])).toBe(5);
    expect(median([9, 1, 3])).toBe(3);
    expect(median([])).toBeNull();
  });
  it("generates unique attributed audit events", () => {
    const a = event(invoice.id, "Evidence reviewed"),
      b = event(invoice.id, "Evidence reviewed");
    expect(a.id).not.toBe(b.id);
    expect(a.actor).toBe("Human reviewer");
    expect(Number.isFinite(Date.parse(a.timestamp))).toBe(true);
  });
});

describe("triage, prioritization, scenario insights, and research reporting", () => {
  it("computes deterministic priority factors and evidence availability", () => {
    expect(triage(invoices[0]).priority).toBe("Standard");
    expect(triage(invoices[1]).priority).toBe("High");
    expect(triage(invoices[1]).factors.some((f) => f.label === "Operational urgency")).toBe(true);
    expect(evidenceAvailability(invoices[0])).toBe("Complete");
    expect(evidenceAvailability(invoices[5])).toBe("Conflicting");
    expect(evidenceAvailability(invoices[6])).toBe("Missing master");
  });

  it("sorts invoices by default queue order, priority, age, and amount", () => {
    expect(sortInvoices(invoices, "default")[0].id).toBe(invoices[0].id);
    const byPriority = sortInvoices(invoices, "priority");
    expect(triage(byPriority[0]).priority).toBe("High");
    const byAmount = sortInvoices(invoices, "amount");
    expect(byAmount[0].amountPaise).toBeGreaterThanOrEqual(byAmount[1].amountPaise);
    const byOldest = sortInvoices(invoices, "oldest");
    expect(triage(byOldest[0]).ageHours).toBeGreaterThanOrEqual(triage(byOldest[1]).ageHours);
    const byNewest = sortInvoices(invoices, "newest");
    expect(triage(byNewest[0]).ageHours).toBeLessThanOrEqual(triage(byNewest[1]).ageHours);
  });

  it("recommends ready-for-review cases before open prioritized exceptions", () => {
    const emptyRec = nextRecommendedAction(initialSession(), invoices);
    expect(emptyRec.kind).toBe("investigate");
    expect(triage(emptyRec.invoice!).priority).toBe("High");

    const s = ready();
    const readyRec = nextRecommendedAction(s, invoices);
    expect(readyRec.kind).toBe("review");
    expect(readyRec.invoice?.id).toBe(invoice.id);
  });

  it("distinguishes verified facts, missing evidence, and field explanations per scenario", () => {
    const gstinInsights = scenarioInsights(invoices[0]);
    expect(gstinInsights.fieldExplanations.gstin).toContain("E02");
    expect(gstinInsights.unverifiedAssumptions.length).toBeGreaterThan(0);

    const missingMasterInsights = scenarioInsights(invoices[6]);
    expect(missingMasterInsights.missingOrConflicting.some((m) => m.includes("Missing customer master"))).toBe(true);

    const conflictInsights = scenarioInsights(invoices[5]);
    expect(conflictInsights.missingOrConflicting.some((m) => m.includes("Conflicting customer master"))).toBe(true);
  });

  it("detects real sensitive identifiers while allowing synthetic SYN/SYNTH fixtures", () => {
    expect(containsSensitiveIdentifier("P-001")).toBe(false);
    expect(containsSensitiveIdentifier("27SYNTH1000X1ZA")).toBe(false);
    expect(containsSensitiveIdentifier("user@example.com")).toBe(true);
    expect(containsSensitiveIdentifier("9876543210")).toBe(true);
    expect(containsSensitiveIdentifier("27ABCDE1234F1Z5")).toBe(true);
  });

  it("validates research JSON imports, prevents duplicate counting, and blocks sensitive data", () => {
    const sessionObj: ResearchSession = {
      id: "sess-1",
      participantId: "P-001",
      sessionKind: "participant",
      consentedAt: "2026-12-05T10:00:00.000Z",
      context: { role: "GST Executive", experience: "1–3 years", familiarity: "Daily user" },
      createdAt: "2026-12-05T10:00:00.000Z",
    };
    const taskObj: Trial = {
      id: "task-1",
      sessionId: "sess-1",
      participantId: "P-001",
      sessionKind: "participant",
      variant: "B",
      invoiceId: "SYN-2026-2048",
      startedAt: "2026-12-05T10:01:00.000Z",
      completedAt: "2026-12-05T10:01:30.000Z",
      completionStatus: "completed",
      actions: 6,
      evidenceInspected: ["E01", "E02"],
      correct: true,
      assistance: false,
      assistanceMode: "demo",
      recommendationOutcome: "accepted",
      feedback: {
        easeIdentify: 5,
        evidenceClarity: 5,
        correctionComfort: 4,
        mostDifficult: "Checking the customer master record took a moment.",
      },
    };
    const validBundle: ImportedResearchBundle = {
      schemaVersion: 1,
      exportedAt: "2026-12-05T10:05:00.000Z",
      session: sessionObj,
      trials: [taskObj],
    };

    const firstImport = validateAndMergeResearchImport(
      JSON.stringify(validBundle),
      [],
      [],
      [],
    );
    expect(firstImport.addedTasks).toBe(1);
    expect(firstImport.skippedDuplicateSession).toBe(false);

    const dupImport = validateAndMergeResearchImport(
      JSON.stringify(validBundle),
      [sessionObj],
      [taskObj],
      [validBundle],
    );
    expect(dupImport.skippedDuplicateSession).toBe(true);
    expect(dupImport.addedTasks).toBe(0);
    expect(dupImport.skippedDuplicateTasks).toBe(1);

    expect(() =>
      validateAndMergeResearchImport(
        JSON.stringify({
          ...validBundle,
          session: { ...sessionObj, participantId: "alice@company.com" },
        }),
        [],
        [],
        [],
      ),
    ).toThrow("Import rejected");

    expect(() =>
      validateAndMergeResearchImport(JSON.stringify({ invalid: true }), [], [], []),
    ).toThrow();
  });

  it("computes isolated research metrics, separates live vs simulated, and grounds themes", () => {
    const sessions: ResearchSession[] = [
      {
        id: "s-part",
        participantId: "P-001",
        sessionKind: "participant",
        consentedAt: "2026-12-05T10:00:00.000Z",
        context: { role: "GST Executive", experience: "1–3 years", familiarity: "Daily user" },
        createdAt: "2026-12-05T10:00:00.000Z",
      },
      {
        id: "s-qa",
        participantId: "QA-1",
        sessionKind: "internal_qa",
        consentedAt: "2026-12-05T10:00:00.000Z",
        context: { role: "Finance Operations", experience: "3–5 years", familiarity: "Daily user" },
        createdAt: "2026-12-05T10:00:00.000Z",
      },
    ];
    const tasks: Trial[] = [
      {
        id: "t1",
        sessionId: "s-part",
        participantId: "P-001",
        sessionKind: "participant",
        variant: "A",
        invoiceId: "SYN-2026-2048",
        startedAt: "2026-12-05T10:00:00.000Z",
        completedAt: "2026-12-05T10:00:40.000Z",
        completionStatus: "completed",
        actions: 8,
        correct: true,
        assistance: false,
        assistanceMode: "manual",
        recommendationOutcome: "accepted",
        feedback: { easeIdentify: 3, evidenceClarity: 4, correctionComfort: 3, mostDifficult: "Manual typing GSTIN" },
      },
      {
        id: "t2",
        sessionId: "s-part",
        participantId: "P-001",
        sessionKind: "participant",
        variant: "B",
        invoiceId: "SYN-2026-2056",
        startedAt: "2026-12-05T10:01:00.000Z",
        completedAt: "2026-12-05T10:01:15.000Z",
        completionStatus: "completed",
        actions: 5,
        correct: true,
        assistance: false,
        assistanceMode: "live",
        recommendationOutcome: "edited",
        feedback: { easeIdentify: 5, evidenceClarity: 5, correctionComfort: 5 },
      },
      {
        id: "t3",
        sessionId: "s-part",
        participantId: "P-001",
        sessionKind: "participant",
        variant: "B",
        invoiceId: "SYN-2026-2064",
        startedAt: "2026-12-05T10:02:00.000Z",
        completedAt: "2026-12-05T10:02:10.000Z",
        completionStatus: "abandoned",
        actions: 2,
        correct: false,
        assistance: true,
        escalated: true,
        recommendationOutcome: "escalated",
      },
      {
        id: "t-qa",
        sessionId: "s-qa",
        participantId: "QA-1",
        sessionKind: "internal_qa",
        variant: "B",
        invoiceId: "SYN-2026-2072",
        startedAt: "2026-12-05T10:03:00.000Z",
        completedAt: "2026-12-05T10:03:05.000Z",
        completionStatus: "completed",
        actions: 4,
        correct: true,
        assistance: false,
        assistanceMode: "demo",
      },
    ];

    const participantReport = computeResearchMetrics(tasks, sessions, "participant");
    expect(participantReport.sessionCount).toBe(1);
    expect(participantReport.completedCount).toBe(2);
    expect(participantReport.abandonedCount).toBe(1);
    expect(participantReport.manualMedianMs).toBe(40000);
    expect(participantReport.liveMedianMs).toBe(15000);
    expect(participantReport.simulatedCount).toBe(0);
    expect(participantReport.avgEase).toBe(4);
    expect(participantReport.acceptanceRate).toBe(100);
    expect(participantReport.escalationFrequency).toBeCloseTo(33.33, 1);

    const themes = extractGroundedThemes(tasks.filter((t) => t.sessionKind === "participant"));
    expect(themes.length).toBeGreaterThanOrEqual(1);
    expect(
      themes.some((th) =>
        th.citations.some((c) => c.quote === "Manual typing GSTIN"),
      ),
    ).toBe(true);

    const csv = buildResearchCsv(tasks, sessions);
    expect(csv).toContain("ParticipantID");
    expect(csv).toContain("P-001");
    expect(csv).toContain("Manual typing GSTIN");
  });
});
