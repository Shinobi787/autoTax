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
export type ResearchFeedback = {
  easeIdentify?: number;
  evidenceClarity?: number;
  correctionComfort?: number;
  mostDifficult?: string;
  easierImprovement?: string;
};
export type ParticipantContext = {
  role: string;
  experience: string;
  familiarity: string;
};
export type ResearchSession = {
  id: string;
  participantId: string;
  sessionKind: "participant" | "internal_qa";
  consentedAt: string;
  context: ParticipantContext;
  createdAt: string;
};
export type Trial = {
  id: string;
  sessionId?: string;
  participantId?: string;
  sessionKind?: "participant" | "internal_qa";
  variant: "A" | "B";
  invoiceId: string;
  startedAt: string;
  completedAt?: string;
  completionStatus?: "in_progress" | "completed" | "abandoned";
  actions: number;
  evidenceInspected?: string[];
  correct?: boolean;
  assistance: boolean;
  assistanceMode?: Result["mode"];
  recommendationOutcome?:
    | "accepted"
    | "edited"
    | "rejected"
    | "escalated"
    | "none";
  humanEdited?: boolean;
  escalated?: boolean;
  failedValidations?: number;
  modes?: Result["mode"][];
  feedback?: ResearchFeedback & Record<string, string | number | undefined>;
};
export type ImportedResearchBundle = {
  schemaVersion: 1;
  exportedAt: string;
  session: ResearchSession;
  trials: Trial[];
};
export const researchFeedbackSchema = z
  .object({
    easeIdentify: z.number().int().min(1).max(5).optional(),
    evidenceClarity: z.number().int().min(1).max(5).optional(),
    correctionComfort: z.number().int().min(1).max(5).optional(),
    mostDifficult: z.string().max(1000).optional(),
    easierImprovement: z.string().max(1000).optional(),
  })
  .passthrough();
export const researchExportSchema = z
  .object({
    schemaVersion: z.literal(1),
    exportedAt: z.string().min(1).max(60),
    session: z
      .object({
        id: z.string().min(1).max(100),
        participantId: z.string().min(1).max(40),
        sessionKind: z.enum(["participant", "internal_qa"]),
        consentedAt: z.string().min(1).max(60),
        context: z
          .object({
            role: z.string().max(80),
            experience: z.string().max(80),
            familiarity: z.string().max(80),
          })
          .strict(),
        createdAt: z.string().min(1).max(60),
      })
      .strict(),
    trials: z
      .array(
        z
          .object({
            id: z.string().min(1).max(100),
            sessionId: z.string().max(100).optional(),
            participantId: z.string().max(40).optional(),
            sessionKind: z.enum(["participant", "internal_qa"]).optional(),
            variant: z.enum(["A", "B"]),
            invoiceId: z.string().regex(/^SYN-2026-\d{4}$/),
            startedAt: z.string().min(1).max(60),
            completedAt: z.string().max(60).optional(),
            completionStatus: z
              .enum(["in_progress", "completed", "abandoned"])
              .optional(),
            actions: z.number().int().min(0).max(10000),
            evidenceInspected: z.array(z.string().max(20)).max(20).optional(),
            correct: z.boolean().optional(),
            assistance: z.boolean(),
            assistanceMode: z.enum(["demo", "live", "manual"]).optional(),
            recommendationOutcome: z
              .enum(["accepted", "edited", "rejected", "escalated", "none"])
              .optional(),
            humanEdited: z.boolean().optional(),
            escalated: z.boolean().optional(),
            failedValidations: z.number().int().min(0).max(100).optional(),
            modes: z.array(z.enum(["demo", "live", "manual"])).max(5).optional(),
            feedback: researchFeedbackSchema.optional(),
          })
          .strict(),
      )
      .max(50),
  })
  .strict();
export function containsSensitiveIdentifier(text: string): boolean {
  const email = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
  const phone = /(?:\+91[-\s]?)?\b[6-9]\d{9}\b/;
  const gstinMatches = text.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[A-Z0-9]\b/g) ?? [];
  const hasRealGstin = gstinMatches.some((g) => !g.slice(2, 7).startsWith("SYNTH"));
  return email.test(text) || phone.test(text) || hasRealGstin;
}
export type Session = {
  version: 1;
  cases: Record<string, CaseState>;
  trials: Trial[];
  researchSessions?: ResearchSession[];
  activeResearchSessionId?: string;
  importedResearch?: ImportedResearchBundle[];
  guide?: { dismissed: boolean; invoiceId?: string };
  evaluation?: { passed: number; total: number; at: string };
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
