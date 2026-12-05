import {
  type Invoice,
  type Values,
  type Field,
  type Investigation,
  investigationSchema,
} from "./domain";
import { invoices } from "./fixtures";
export type Finding = {
  code: string;
  field?: Field;
  message: string;
  evidenceIds: string[];
};
export function validate(
  invoice: Invoice,
  values: Values = invoice.submitted,
): Finding[] {
  const findings: Finding[] = [];
  const add = (
    code: string,
    message: string,
    field?: Field,
    evidenceIds = ["E01", "E03"],
  ) => findings.push({ code, message, field, evidenceIds });
  for (const field of [
    "gstin",
    "legalName",
    "placeOfSupply",
    "classification",
    "documentReference",
  ] as Field[])
    if (!values[field].trim()) add("REQUIRED", `${field} is required.`, field);
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[A-Z0-9]$/.test(values.gstin))
    add(
      "FORMAT",
      "Recipient identifier does not match the simulated format.",
      "gstin",
    );
  if (values.gstin.slice(0, 2) !== values.placeOfSupply)
    add(
      "STATE",
      "Identifier prefix and place of supply differ.",
      "placeOfSupply",
    );
  const total =
    BigInt(invoice.taxablePaise) +
    BigInt(invoice.cgstPaise) +
    BigInt(invoice.sgstPaise);
  if (
    !/^\d{1,14}$/.test(values.totalPaise) ||
    BigInt(values.totalPaise) !== total
  )
    add(
      "TOTAL",
      "Total must equal taxable amount plus CGST and SGST.",
      "totalPaise",
    );
  if (!invoice.masters.length)
    add("EVIDENCE", "No customer master evidence is available.");
  if (invoice.masters.length > 1)
    add(
      "CONFLICT",
      "Customer master records conflict; a specialist must verify the authoritative record.",
      undefined,
      ["E02", "E04"],
    );
  if (invoice.masters.length === 1) {
    for (const field of ["gstin", "legalName", "placeOfSupply"] as Field[])
      if (invoice.masters[0].values[field] !== values[field])
        add("MASTER", `${field} differs from the customer master.`, field, [
          "E01",
          "E02",
        ]);
  }
  if (
    invoices.some(
      (other) =>
        other.id !== invoice.id &&
        other.submitted.documentReference === values.documentReference,
    )
  )
    add(
      "DUPLICATE",
      "This document reference occurs on another invoice in the synthetic dataset.",
      "documentReference",
    );
  if (
    values.classification === "UNKNOWN" ||
    !/^\d{4,8}$/.test(values.classification)
  )
    add(
      "CLASSIFICATION",
      "Classification requires specialist verification.",
      "classification",
    );
  if (invoice.category === "Unclassified validation failure")
    add(
      "UNCLASSIFIED",
      "The simulated upstream failure cannot be explained by available evidence.",
    );
  return findings;
}
export function allowedCorrections(invoice: Invoice): Partial<Values> {
  if (
    invoice.masters.length !== 1 ||
    [
      "Duplicate document reference",
      "Uncertain classification",
      "Unclassified validation failure",
    ].includes(invoice.category)
  )
    return {};
  const allowed: Partial<Values> = {};
  for (const f of validate(invoice)) {
    if (
      f.field &&
      ["gstin", "legalName", "placeOfSupply", "totalPaise"].includes(f.field)
    )
      allowed[f.field] =
        f.field === "totalPaise"
          ? String(
              BigInt(invoice.taxablePaise) +
                BigInt(invoice.cgstPaise) +
                BigInt(invoice.sgstPaise),
            )
          : invoice.masters[0].values[f.field];
  }
  return allowed;
}
export function scenarioInsights(invoice: Invoice, values: Values = invoice.submitted) {
  const findings = validate(invoice, values);
  const verifiedFacts: string[] = [];
  const missingOrConflicting: string[] = [];
  const unverifiedAssumptions: string[] = [
    "No live GSTN taxpayer registry or NIC/IRP portal lookup was performed; validation is simulated locally.",
    "Assumes customer master fixtures represent current billing registration unless disputed by a conflicting record.",
  ];

  const expectedTotal =
    BigInt(invoice.taxablePaise) +
    BigInt(invoice.cgstPaise) +
    BigInt(invoice.sgstPaise);
  if (!/^\d{1,14}$/.test(values.totalPaise)) {
    verifiedFacts.push("The submitted total is not a valid whole-paise amount.");
  } else if (BigInt(values.totalPaise) === expectedTotal) {
    verifiedFacts.push(
      `Integer-paise check passed: taxable + CGST + SGST equals ${expectedTotal.toString()} paise.`,
    );
  } else {
    verifiedFacts.push(
      `Integer-paise arithmetic mismatch: submitted ${values.totalPaise} paise vs computed ${expectedTotal.toString()} paise.`,
    );
  }

  if (invoice.masters.length === 1) {
    verifiedFacts.push(
      `Single customer master (${invoice.masters[0].id}) is available for deterministic field comparison.`,
    );
  } else if (invoice.masters.length > 1) {
    missingOrConflicting.push(
      `Conflicting customer master records (${invoice.masters.map((m) => m.id).join(" vs ")}) disagree on recipient details.`,
    );
  } else {
    missingOrConflicting.push(
      "Missing customer master record: no authoritative reference is available in the synthetic directory.",
    );
  }

  for (const f of findings) {
    if (f.code === "DUPLICATE") {
      verifiedFacts.push(
        `Cross-fixture duplicate detected: document reference ${values.documentReference} already exists on another invoice.`,
      );
    } else if (f.code === "CLASSIFICATION") {
      missingOrConflicting.push(
        `Classification "${values.classification || "Missing"}" cannot be verified without regulatory HSN/SAC tax treatment review.`,
      );
    } else if (f.code === "UNCLASSIFIED") {
      missingOrConflicting.push(
        "Validation response code is unclassified; root cause cannot be derived from current evidence.",
      );
    } else if (f.code === "REQUIRED" || f.code === "FORMAT") {
      verifiedFacts.push(f.message);
    }
  }

  const fieldExplanations: Partial<Record<Field, string>> = {};
  if (invoice.masters.length === 1) {
    const m = invoice.masters[0];
    if (invoice.submitted.gstin !== m.values.gstin) {
      fieldExplanations.gstin = `Submitted GSTIN (${invoice.submitted.gstin || "Missing"}) differs from ${m.title} (${m.id}: ${m.values.gstin}).`;
    }
    if (invoice.submitted.legalName !== m.values.legalName) {
      fieldExplanations.legalName = `Legal name is ${invoice.submitted.legalName ? `"${invoice.submitted.legalName}"` : "missing"}; ${m.title} (${m.id}) records "${m.values.legalName}".`;
    }
    if (invoice.submitted.placeOfSupply !== m.values.placeOfSupply) {
      fieldExplanations.placeOfSupply = `Submitted place of supply (${invoice.submitted.placeOfSupply}) differs from ${m.id} (${m.values.placeOfSupply}).`;
    }
  }
  if (invoice.submitted.totalPaise !== expectedTotal.toString()) {
    fieldExplanations.totalPaise = `Submitted total (${invoice.submitted.totalPaise} paise) differs from exact integer-paise sum of taxable (${invoice.taxablePaise}) + CGST (${invoice.cgstPaise}) + SGST (${invoice.sgstPaise}) = ${expectedTotal.toString()} paise (E01).`;
  }

  return {
    verifiedFacts,
    missingOrConflicting,
    unverifiedAssumptions,
    fieldExplanations,
  };
}

export function demoInvestigate(invoice: Invoice): Investigation {
  const findings = validate(invoice),
    allowed = allowedCorrections(invoice);
  const corrections = Object.entries(allowed).map(([field, value]) => ({
    field: field as Field,
    value: value!,
    evidenceIds: field === "totalPaise" ? ["E01"] : ["E01", "E02"],
  }));
  const escalate = corrections.length === 0;
  let summary = escalate
    ? "Available records do not support a safe correction. A specialist review is required."
    : "The submitted invoice differs from the available source records. A local draft correction is available for human verification.";
  let recommendedAction = escalate
    ? "Escalate and obtain authoritative supporting evidence."
    : "Verify the cited source records, review the proposed values, then revalidate the local draft.";

  if (invoice.category === "Recipient GSTIN discrepancy" && !escalate) {
    summary =
      "Submitted recipient GSTIN does not match the customer master record (E02). Updating the local draft GSTIN resolves the format/master mismatch.";
    recommendedAction =
      "Compare E01 and E02 recipient GSTIN values, confirm the customer master record, and approve the local draft correction.";
  } else if (invoice.category === "Invoice amount inconsistency" && !escalate) {
    summary =
      "Submitted invoice total disagrees with the deterministic integer-paise sum of taxable value, CGST, and SGST on E01.";
    recommendedAction =
      "Verify the invoice line totals in E01 and approve the recomputed total in the local draft.";
  } else if (invoice.category === "Missing required information" && !escalate) {
    summary =
      "A mandatory recipient field (legal name) is blank on the submitted invoice (E01) and is present in customer master E02.";
    recommendedAction =
      "Inspect customer master E02 to verify the legal name before approving the local draft update.";
  } else if (invoice.category === "Duplicate document reference") {
    summary =
      "Document reference collides with another registered invoice in the dataset. Automatic renumbering or blind resubmission is unsafe.";
    recommendedAction =
      "Escalate to operations to confirm whether this is a true duplicate filing or requires an authorized ERP credit/new document sequence.";
  } else if (invoice.category === "Uncertain classification") {
    summary =
      "Classification code is marked UNKNOWN. Automated tools must not infer HSN/SAC tax treatment without specialist review.";
    recommendedAction =
      "Escalate to a tax specialist to confirm the authoritative HSN/SAC classification.";
  } else if (invoice.category === "Conflicting customer records") {
    summary =
      "Multiple customer master records (E02 and E04) contain conflicting recipient GSTINs. Selecting one without verification risks misreporting.";
    recommendedAction =
      "Escalate or request additional evidence to confirm which customer registration is authoritative.";
  } else if (invoice.category === "Insufficient evidence") {
    summary =
      "Required recipient GSTIN is missing and no customer master record is available to corroborate the correct registration.";
    recommendedAction =
      "Request additional customer registration evidence or escalate before any draft edit.";
  } else if (invoice.category === "Unclassified validation failure") {
    summary =
      "The simulated upstream failure does not match a verified rule or available master discrepancy.";
    recommendedAction =
      "Escalate to a tax specialist with original validation payload E03 attached.";
  }

  return {
    summary,
    discrepancies: findings.map((f) => ({
      description: f.message,
      evidenceIds: f.evidenceIds,
    })),
    evidenceIds: [...new Set(findings.flatMap((f) => f.evidenceIds))],
    recommendedAction,
    corrections,
    limitations: [
      "Synthetic records only. No government registry or live tax validation was consulted.",
    ],
    verificationRequirements: [
      "Open and verify every correction evidence reference before approval.",
      "Confirm the corrected field and record reviewer comments.",
    ],
    escalationReason: escalate
      ? findings.map((f) => f.message).join(" ")
      : null,
    status: escalate ? "escalate" : "ready_for_review",
  };
}
export function validateInvestigation(
  input: unknown,
  invoice: Invoice,
): Investigation {
  const parsed = investigationSchema.parse(input),
    known = new Set(invoice.evidence.map((e) => e.id));
  const refs = [
    ...parsed.evidenceIds,
    ...parsed.discrepancies.flatMap((d) => d.evidenceIds),
    ...parsed.corrections.flatMap((c) => c.evidenceIds),
  ];
  if (refs.some((id) => !known.has(id)))
    throw new Error("Unknown evidence reference.");
  const allowed = allowedCorrections(invoice);
  if (
    new Set(parsed.corrections.map((c) => c.field)).size !==
    parsed.corrections.length
  )
    throw new Error("Duplicate correction field.");
  for (const c of parsed.corrections) {
    if (allowed[c.field] !== c.value)
      throw new Error("Unsupported correction field or value.");
    if (!c.evidenceIds.includes(c.field === "totalPaise" ? "E01" : "E02"))
      throw new Error("Correction lacks supporting source.");
  }
  if (
    !Object.keys(allowed).length &&
    (parsed.status !== "escalate" || parsed.corrections.length)
  )
    throw new Error("Insufficient evidence requires abstention.");
  if (
    parsed.status === "escalate" &&
    (!parsed.escalationReason || parsed.corrections.length)
  )
    throw new Error("Escalation must explain why and propose no correction.");
  if (
    parsed.status === "ready_for_review" &&
    (!parsed.corrections.length ||
      validate(invoice, {
        ...invoice.submitted,
        ...Object.fromEntries(
          parsed.corrections.map((c) => [c.field, c.value]),
        ),
      }).length)
  )
    throw new Error("Incomplete correction cannot proceed to review.");
  return parsed;
}
