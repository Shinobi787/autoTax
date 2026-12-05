import { describe, it, expect } from "vitest";
import { invoices } from "../src/lib/fixtures";
import labels from "../src/data/evaluation.json";
import {
  demoInvestigate,
  validate,
  validateInvestigation,
} from "../src/lib/rules";
import { approve, metrics, median } from "../src/lib/session";
import { event, initialSession, type Session } from "../src/lib/domain";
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
