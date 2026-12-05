import {
  containsSensitiveIdentifier,
  researchExportSchema,
  type ImportedResearchBundle,
  type Invoice,
  type ResearchSession,
  type Session,
  type Trial,
} from "./domain";
import { invoices } from "./fixtures";
import { caseFor, median } from "./session";

export const DEMO_SNAPSHOT = "2026-12-05T08:30:00.000Z";
export type SortOrder = "default" | "priority" | "oldest" | "newest" | "amount";
export type EvidenceAvailability =
  | "Complete"
  | "Conflicting"
  | "Missing master";

export function evidenceAvailability(invoice: Invoice): EvidenceAvailability {
  if (invoice.masters.length === 0) return "Missing master";
  if (invoice.masters.length > 1) return "Conflicting";
  return "Complete";
}

/** Fixed synthetic exception detection times and transparent priority rules, independent of AI. */
export function triage(invoice: Invoice) {
  const index = invoices.findIndex((i) => i.id === invoice.id);
  const ageHours =
    [2, 18, 7, 31, 48, 74, 26, 6][Math.max(0, index) % 8] +
    Math.floor(Math.max(0, index) / 8) * 5;
  const factors: { label: string; detail: string }[] = [];
  if (
    ["Duplicate document reference", "Conflicting customer records"].includes(
      invoice.category,
    )
  ) {
    factors.push({
      label: "Operational urgency",
      detail: "duplicate or conflicting source records",
    });
  }
  if (ageHours >= 48) {
    factors.push({
      label: "Age SLA (>= 48h)",
      detail: `open for ${ageHours} demo hours`,
    });
  }
  if (invoice.amountPaise >= 20000000) {
    factors.push({
      label: "High invoice value",
      detail: "invoice value at least ₹2,00,000",
    });
  }
  if (invoice.masters.length === 0 && ageHours >= 24) {
    factors.push({
      label: "Missing reference",
      detail: "no customer master available",
    });
  }
  const rank = factors.length > 0 ? 2 : ageHours >= 24 ? 1 : 0;
  const priority: "High" | "Medium" | "Standard" =
    rank === 2 ? "High" : rank === 1 ? "Medium" : "Standard";
  const reason =
    factors.map((f) => f.detail).join("; ") ||
    (rank === 1
      ? "open for at least 24 demo hours"
      : "below the 24h age and ₹2,00,000 value thresholds");
  return {
    ageHours,
    detectedAt: new Date(
      Date.parse(DEMO_SNAPSHOT) - ageHours * 3600000,
    ).toISOString(),
    priority,
    rank,
    factors,
    reason,
    evidenceStatus: evidenceAvailability(invoice),
  };
}

export function sortInvoices(items: Invoice[], order: SortOrder) {
  if (order === "default") return [...items];
  return [...items].sort((a, b) => {
    const x = triage(a),
      y = triage(b);
    return (
      (order === "priority"
        ? y.rank - x.rank || y.ageHours - x.ageHours || b.amountPaise - a.amountPaise
        : order === "oldest"
          ? y.ageHours - x.ageHours
          : order === "newest"
            ? x.ageHours - y.ageHours
            : b.amountPaise - a.amountPaise) || a.id.localeCompare(b.id)
    );
  });
}

export function nextRecommendedAction(session: Session, items: Invoice[]) {
  const ready = items.find(
    (i) =>
      caseFor(session, i.id).status === "Ready for review" &&
      Boolean(caseFor(session, i.id).result?.investigation.corrections.length),
  );
  if (ready) {
    return {
      kind: "review" as const,
      invoice: ready,
      title: `Review proposed correction for ${ready.id}`,
      detail: `${ready.customer} · findings ready for human verification and simulated revalidation.`,
      cta: "Review correction",
    };
  }
  const validationFailed = items.find(
    (i) => caseFor(session, i.id).status === "Validation failed",
  );
  if (validationFailed) {
    return {
      kind: "review" as const,
      invoice: validationFailed,
      title: `Resolve failed validation on ${validationFailed.id}`,
      detail: `${validationFailed.customer} · edit the local draft and re-verify evidence.`,
      cta: "Edit draft",
    };
  }
  const prioritizedOpen = sortInvoices(
    items.filter((i) =>
      ["Open", "Awaiting evidence", "Needs escalation"].includes(
        caseFor(session, i.id).status,
      ),
    ),
    "priority",
  )[0];
  if (prioritizedOpen) {
    const info = triage(prioritizedOpen);
    return {
      kind: "investigate" as const,
      invoice: prioritizedOpen,
      title: `Investigate ${info.priority.toLowerCase()}-priority exception ${prioritizedOpen.id}`,
      detail: `${prioritizedOpen.category} · ${info.reason}.`,
      cta: "Investigate exception",
    };
  }
  return {
    kind: "history" as const,
    invoice: null,
    title: "All queued synthetic exceptions have a recorded decision",
    detail:
      "Inspect the session audit register or export the session audit log.",
    cta: "View resolution history",
  };
}

export function trialMode(trial: Trial, session: Session) {
  if (trial.assistanceMode) {
    return trial.assistanceMode === "live"
      ? "Live AI-assisted"
      : trial.assistanceMode === "demo"
        ? "Simulated assistance"
        : "Manual";
  }
  const modes =
    trial.modes ?? [
      ...new Set(
        (session.cases[trial.invoiceId]?.events ?? [])
          .filter(
            (e) =>
              e.action === "Investigation completed" &&
              Date.parse(e.timestamp) >= Date.parse(trial.startedAt),
          )
          .map((e) => String(e.metadata.mode)),
      ),
    ];
  if (!modes.length) return "Not completed";
  if (modes.length > 1) return "Mixed methods";
  return modes[0] === "live"
    ? "Live AI-assisted"
    : modes[0] === "demo"
      ? "Simulated assistance"
      : "Manual";
}

export function getAllResearchTasks(session: Session): {
  sessions: ResearchSession[];
  tasks: Trial[];
} {
  const localSessions = session.researchSessions ?? [];
  const importedBundles = session.importedResearch ?? [];
  const sessionMap = new Map<string, ResearchSession>();
  for (const s of localSessions) sessionMap.set(s.id, s);
  for (const b of importedBundles) {
    if (!sessionMap.has(b.session.id)) sessionMap.set(b.session.id, b.session);
  }
  const taskMap = new Map<string, Trial>();
  for (const t of session.trials) taskMap.set(t.id, t);
  for (const b of importedBundles) {
    for (const t of b.trials) {
      if (!taskMap.has(t.id)) {
        taskMap.set(t.id, {
          ...t,
          sessionId: t.sessionId ?? b.session.id,
          participantId: t.participantId ?? b.session.participantId,
          sessionKind: t.sessionKind ?? b.session.sessionKind,
        });
      }
    }
  }
  return {
    sessions: [...sessionMap.values()],
    tasks: [...taskMap.values()],
  };
}

export type GroundedTheme = {
  theme: string;
  count: number;
  citations: { participantId: string; invoiceId: string; quote: string }[];
};

const THEME_KEYWORDS: { theme: string; terms: string[] }[] = [
  {
    theme: "Evidence clarity and source matching",
    terms: ["evidence", "master", "source", "compare", "comparison", "gstin", "record"],
  },
  {
    theme: "Workflow speed and navigation",
    terms: ["fast", "quick", "easy", "navigate", "button", "tab", "click", "scroll"],
  },
  {
    theme: "Validation and tax domain terminology",
    terms: ["validation", "error", "message", "code", "gst", "hsn", "tax", "paise", "technical"],
  },
  {
    theme: "Manual data entry and editing effort",
    terms: ["manual", "type", "typing", "copy", "edit", "input", "form"],
  },
  {
    theme: "Escalation and uncertainty handling",
    terms: ["escalate", "uncertain", "conflict", "missing", "trust", "verify", "confirm"],
  },
];

export function extractGroundedThemes(tasks: Trial[]): GroundedTheme[] {
  const entries = tasks.flatMap((t) => {
    const pid = t.participantId || "Anonymous";
    const out: { participantId: string; invoiceId: string; quote: string }[] = [];
    const diff = t.feedback?.mostDifficult;
    const imp = t.feedback?.easierImprovement;
    const legacyDiff = t.feedback?.["What was difficult?"];
    const legacyImp = t.feedback?.["What would improve the experience?"];
    for (const raw of [diff, imp, legacyDiff, legacyImp]) {
      if (typeof raw === "string" && raw.trim()) {
        out.push({ participantId: pid, invoiceId: t.invoiceId, quote: raw.trim() });
      }
    }
    return out;
  });

  if (!entries.length) return [];

  const matched = new Set<number>();
  const themes: GroundedTheme[] = [];

  for (const bucket of THEME_KEYWORDS) {
    const cites: { participantId: string; invoiceId: string; quote: string }[] = [];
    entries.forEach((entry, idx) => {
      const lower = entry.quote.toLowerCase();
      if (bucket.terms.some((term) => lower.includes(term))) {
        matched.add(idx);
        cites.push(entry);
      }
    });
    if (cites.length) {
      themes.push({ theme: bucket.theme, count: cites.length, citations: cites });
    }
  }

  const other = entries.filter((_, idx) => !matched.has(idx));
  if (other.length) {
    themes.push({
      theme: "Other participant observations",
      count: other.length,
      citations: other,
    });
  }

  return themes.sort((a, b) => b.count - a.count);
}

export function computeResearchMetrics(
  tasks: Trial[],
  sessions: ResearchSession[],
  kindFilter: "all" | "participant" | "internal_qa" = "participant",
) {
  const scopedSessions =
    kindFilter === "all"
      ? sessions
      : sessions.filter((s) => s.sessionKind === kindFilter);
  const scopedSessionIds = new Set(scopedSessions.map((s) => s.id));
  const scopedTasks = tasks.filter((t) => {
    if (kindFilter === "all") return true;
    if (t.sessionKind) return t.sessionKind === kindFilter;
    if (t.sessionId && scopedSessionIds.has(t.sessionId)) return true;
    return kindFilter === "participant" && !t.sessionKind;
  });

  const completed = scopedTasks.filter(
    (t) => t.completedAt && t.completionStatus !== "abandoned",
  );
  const abandoned = scopedTasks.filter(
    (t) => t.completionStatus === "abandoned" || (t.completedAt && t.correct === false && t.recommendationOutcome === "none"),
  );
  const inProgress = scopedTasks.filter((t) => !t.completedAt);

  const durations = (items: Trial[]) =>
    items
      .filter((t) => t.completedAt)
      .map((t) => Math.max(0, Date.parse(t.completedAt!) - Date.parse(t.startedAt)));

  const manualCompleted = completed.filter((t) => t.variant === "A");
  const assistedCompleted = completed.filter((t) => t.variant === "B");
  const liveAssisted = assistedCompleted.filter(
    (t) => t.assistanceMode === "live" || t.modes?.includes("live"),
  );
  const simulatedAssisted = assistedCompleted.filter(
    (t) =>
      t.assistanceMode === "demo" ||
      (!t.modes?.includes("live") && t.modes?.includes("demo")),
  );

  const avg = (nums: number[]) =>
    nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;

  const easeRatings = scopedTasks
    .map((t) => t.feedback?.easeIdentify)
    .filter((v): v is number => typeof v === "number");
  const clarityRatings = scopedTasks
    .map((t) => t.feedback?.evidenceClarity)
    .filter((v): v is number => typeof v === "number");
  const comfortRatings = scopedTasks
    .map((t) => t.feedback?.correctionComfort)
    .filter((v): v is number => typeof v === "number");

  const withDecision = scopedTasks.filter(
    (t) =>
      t.recommendationOutcome &&
      ["accepted", "edited", "rejected"].includes(t.recommendationOutcome),
  );
  const acceptedCount = withDecision.filter(
    (t) =>
      t.recommendationOutcome === "accepted" ||
      t.recommendationOutcome === "edited",
  ).length;
  const escalatedCount = scopedTasks.filter(
    (t) => t.escalated || t.recommendationOutcome === "escalated",
  ).length;
  const correctCount = completed.filter((t) => t.correct === true).length;

  const uniqueSessionCount = new Set([
    ...scopedSessions.map((s) => s.id),
    ...scopedTasks.map((t) => t.sessionId || "local-default"),
  ]).size;

  return {
    sessionCount: scopedTasks.length || scopedSessions.length ? uniqueSessionCount : 0,
    totalTasks: scopedTasks.length,
    completedCount: completed.length,
    abandonedCount: abandoned.length,
    inProgressCount: inProgress.length,
    correctRate: completed.length ? (correctCount / completed.length) * 100 : null,
    manualMedianMs: median(durations(manualCompleted)),
    manualCount: manualCompleted.length,
    assistedMedianMs: median(durations(assistedCompleted)),
    assistedCount: assistedCompleted.length,
    liveMedianMs: median(durations(liveAssisted)),
    liveCount: liveAssisted.length,
    simulatedMedianMs: median(durations(simulatedAssisted)),
    simulatedCount: simulatedAssisted.length,
    avgEase: avg(easeRatings),
    avgClarity: avg(clarityRatings),
    avgComfort: avg(comfortRatings),
    ratingSampleSize: Math.max(
      easeRatings.length,
      clarityRatings.length,
      comfortRatings.length,
    ),
    acceptanceRate: withDecision.length
      ? (acceptedCount / withDecision.length) * 100
      : null,
    decisionSampleSize: withDecision.length,
    escalationFrequency: scopedTasks.length
      ? (escalatedCount / scopedTasks.length) * 100
      : null,
    escalatedCount,
    themes: extractGroundedThemes(scopedTasks),
    scopedTasks,
  };
}

export function validateAndMergeResearchImport(
  rawJson: string,
  existingSessions: ResearchSession[],
  existingTasks: Trial[],
  existingBundles: ImportedResearchBundle[],
): {
  bundle: ImportedResearchBundle;
  addedTasks: number;
  skippedDuplicateSession: boolean;
  skippedDuplicateTasks: number;
} {
  if (rawJson.length > 200000) {
    throw new Error("Research export file exceeds 200 KB size limit.");
  }
  if (containsSensitiveIdentifier(rawJson)) {
    throw new Error(
      "Import rejected: potential email, phone number, or real GSTIN pattern detected outside synthetic SYN-2026 fixtures.",
    );
  }
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    throw new Error("Invalid JSON file.");
  }
  const bundle = researchExportSchema.parse(parsedJson) as ImportedResearchBundle;
  const knownSessions = new Set([
    ...existingSessions.map((s) => s.id),
    ...existingBundles.map((b) => b.session.id),
  ]);
  const knownTasks = new Set(existingTasks.map((t) => t.id));
  const skippedDuplicateSession = knownSessions.has(bundle.session.id);
  let addedTasks = 0;
  let skippedDuplicateTasks = 0;
  for (const t of bundle.trials) {
    if (knownTasks.has(t.id)) skippedDuplicateTasks++;
    else addedTasks++;
  }
  return {
    bundle,
    addedTasks,
    skippedDuplicateSession,
    skippedDuplicateTasks,
  };
}

export function buildResearchCsv(tasks: Trial[], sessions: ResearchSession[]) {
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const headers = [
    "SessionID",
    "ParticipantID",
    "SessionKind",
    "Role",
    "Experience",
    "Familiarity",
    "TaskID",
    "Variant",
    "InvoiceID",
    "Status",
    "AssistanceMode",
    "DurationSeconds",
    "Correct",
    "Actions",
    "EvidenceInspected",
    "RecommendationOutcome",
    "HumanEdited",
    "Escalated",
    "FailedValidations",
    "AssistanceRequested",
    "EaseIdentify_1to5",
    "EvidenceClarity_1to5",
    "CorrectionComfort_1to5",
    "MostDifficult",
    "EasierImprovement",
  ];
  const rows = tasks.map((t) => {
    const s = t.sessionId ? sessionMap.get(t.sessionId) : undefined;
    const durationSec = t.completedAt
      ? ((Date.parse(t.completedAt) - Date.parse(t.startedAt)) / 1000).toFixed(1)
      : "";
    const vals = [
      t.sessionId ?? "",
      t.participantId ?? s?.participantId ?? "",
      t.sessionKind ?? s?.sessionKind ?? "participant",
      s?.context.role ?? "",
      s?.context.experience ?? "",
      s?.context.familiarity ?? "",
      t.id,
      t.variant,
      t.invoiceId,
      t.completionStatus ?? (t.completedAt ? "completed" : "in_progress"),
      t.assistanceMode ?? "",
      durationSec,
      t.correct === undefined ? "" : String(t.correct),
      String(t.actions),
      (t.evidenceInspected ?? []).join(";"),
      t.recommendationOutcome ?? "",
      String(Boolean(t.humanEdited)),
      String(Boolean(t.escalated)),
      String(t.failedValidations ?? 0),
      String(t.assistance),
      t.feedback?.easeIdentify ?? "",
      t.feedback?.evidenceClarity ?? "",
      t.feedback?.correctionComfort ?? "",
      t.feedback?.mostDifficult ?? t.feedback?.["What was difficult?"] ?? "",
      t.feedback?.easierImprovement ??
        t.feedback?.["What would improve the experience?"] ??
        "",
    ];
    return vals
      .map((v) => `"${String(v).replaceAll('"', '""')}"`)
      .join(",");
  });
  return [headers.join(","), ...rows].join("\r\n");
}

export const illustrativeAudit = [
  { time: "10:00", actor: "Illustrative analyst", action: "Investigation started" },
  { time: "10:01", actor: "Simulated investigation", action: "Recommendation generated" },
  { time: "10:04", actor: "Illustrative reviewer", action: "Evidence E01 and E02 inspected" },
  { time: "10:08", actor: "Illustrative reviewer", action: "Human approval recorded" },
  { time: "10:08", actor: "Simulation", action: "Local draft updated; simulated validation passed" },
  { time: "10:08", actor: "Simulation", action: "Exception resolved" },
];
