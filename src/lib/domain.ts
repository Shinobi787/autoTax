import { z } from "zod";
export const categories = [
  "Recipient GSTIN discrepancy",
  "Duplicate document reference",
  "Invoice amount inconsistency",
  "Missing required information",
  "Uncertain classification",
  "Conflicting customer records",
  "Insufficient evidence",
  "Unclassified validation failure",
] as const;
export const fields = [
  "gstin",
  "legalName",
  "placeOfSupply",
  "classification",
  "totalPaise",
  "documentReference",
] as const;
export type Field = (typeof fields)[number];
export type Values = Record<Field, string>;
export type Evidence = {
  id: string;
  title: string;
  source: string;
  values: Partial<Values>;
  note: string;
};
export type Invoice = {
  id: string;
  customer: string;
  date: string;
  amountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  submitted: Values;
  masters: Evidence[];
  validationResponse: { code: string; message: string };
  category: (typeof categories)[number];
  owner: string;
  status: string;
  evidence: Evidence[];
  auditHistory: Event[];
};
export type Event = {
  id: string;
  timestamp: string;
  invoiceId: string;
  actor: "Human reviewer" | "Demo rules" | "AI provider" | "System";
  action: string;
  metadata: Record<string, unknown>;
};
export const investigationSchema = z
  .object({
    summary: z.string().min(1).max(1500),
    discrepancies: z
      .array(
        z
          .object({
            description: z.string().max(500),
            evidenceIds: z.array(z.string()).min(1).max(6),
          })
          .strict(),
      )
      .max(12),
    evidenceIds: z.array(z.string()).min(1).max(12),
    recommendedAction: z.string().min(1).max(1000),
    corrections: z
      .array(
        z
          .object({
            field: z.enum(fields),
            value: z.string().min(1).max(120),
            evidenceIds: z.array(z.string()).min(1).max(6),
          })
          .strict(),
      )
      .max(6),
    limitations: z.array(z.string().max(500)).max(8),
    verificationRequirements: z.array(z.string().max(500)).min(1).max(8),
    escalationReason: z.string().max(500).nullable(),
    status: z.enum(["ready_for_review", "escalate"]),
  })
  .strict();
export type Investigation = z.infer<typeof investigationSchema>;
export type Result = {
  investigation: Investigation;
  mode: "demo" | "live" | "manual";
  provider: string;
  latencyMs: number;
};
export type CaseState = {
  status: string;
  result?: Result;
  draft?: Values;
  events: Event[];
  reviewedEvidence: string[];
};
export type Session = {
  version: 1;
  cases: Record<string, CaseState>;
  trials: Trial[];
};
export type Trial = {
  id: string;
  variant: "A" | "B";
  invoiceId: string;
  startedAt: string;
  completedAt?: string;
  actions: number;
  correct?: boolean;
  assistance: boolean;
  feedback?: Record<string, string>;
};
export const initialSession = (): Session => ({
  version: 1,
  cases: {},
  trials: [],
});
export function event(
  invoiceId: string,
  action: string,
  actor: Event["actor"] = "Human reviewer",
  metadata: Record<string, unknown> = {},
): Event {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    invoiceId,
    action,
    actor,
    metadata,
  };
}
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
export const fieldLabel: Record<Field, string> = {
  gstin: "Recipient GSTIN",
  legalName: "Legal name",
  placeOfSupply: "Place of supply",
  classification: "Classification reference",
  totalPaise: "Invoice total (paise)",
  documentReference: "Document reference",
};
