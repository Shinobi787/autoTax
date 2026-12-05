"use client";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Upload,
  UserCheck,
} from "lucide-react";
import {
  containsSensitiveIdentifier,
  type ImportedResearchBundle,
  type ResearchFeedback,
  type ResearchSession,
  type Session,
} from "@/lib/domain";
import { invoices } from "@/lib/fixtures";
import {
  buildResearchCsv,
  computeResearchMetrics,
  getAllResearchTasks,
  trialMode,
  validateAndMergeResearchImport,
} from "@/lib/readiness";

type View =
  | "overview"
  | "inbox"
  | "investigation"
  | "review"
  | "history"
  | "analytics"
  | "testing";

const duration = (ms: number | null) =>
  ms === null
    ? "Not measured"
    : ms < 60000
      ? `${(ms / 1000).toFixed(1)}s`
      : `${(ms / 60000).toFixed(1)}m`;

function downloadText(name: string, content: string, type: string) {
  const blob = new Blob([content], { type }),
    url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const FIVE_POINT_EASE = [
  { value: "", label: "Prefer not to answer" },
  { value: "5", label: "5 — Very easy" },
  { value: "4", label: "4 — Easy" },
  { value: "3", label: "3 — Neutral" },
  { value: "2", label: "2 — Difficult" },
  { value: "1", label: "1 — Very difficult" },
];

const FIVE_POINT_CLARITY = [
  { value: "", label: "Prefer not to answer" },
  { value: "5", label: "5 — Very clear" },
  { value: "4", label: "4 — Clear" },
  { value: "3", label: "3 — Neutral" },
  { value: "2", label: "2 — Unclear" },
  { value: "1", label: "1 — Very unclear" },
];

const FIVE_POINT_COMFORT = [
  { value: "", label: "Prefer not to answer" },
  { value: "5", label: "5 — Very comfortable" },
  { value: "4", label: "4 — Comfortable" },
  { value: "3", label: "3 — Neutral" },
  { value: "2", label: "2 — Uncomfortable" },
  { value: "1", label: "1 — Very uncomfortable" },
];

export function ResearchReportingPanel({
  session,
  commit,
}: {
  session: Session;
  commit: (s: Session) => void;
}) {
  const [scope, setScope] = useState<"participant" | "internal_qa" | "all">(
    "participant",
  );
  const [importMsg, setImportMsg] = useState("");
  const [importErr, setImportErr] = useState("");

  const { sessions, tasks } = getAllResearchTasks(session);
  const report = computeResearchMetrics(tasks, sessions, scope);

  async function handleImport(files: FileList | null) {
    if (!files?.length) return;
    setImportErr("");
    setImportMsg("");
    let currentSession = session;
    let addedSessions = 0;
    let addedTasks = 0;
    let skipped = 0;
    try {
      for (const file of Array.from(files)) {
        const text = await file.text();
        const currentAll = getAllResearchTasks(currentSession);
        const res = validateAndMergeResearchImport(
          text,
          currentAll.sessions,
          currentAll.tasks,
          currentSession.importedResearch ?? [],
        );
        if (res.skippedDuplicateSession && res.addedTasks === 0) {
          skipped++;
          continue;
        }
        const existingBundleIdx = (
          currentSession.importedResearch ?? []
        ).findIndex((b) => b.session.id === res.bundle.session.id);
        let nextImported: ImportedResearchBundle[];
        if (existingBundleIdx >= 0) {
          const existingBundle =
            currentSession.importedResearch![existingBundleIdx];
          const existingTaskIds = new Set(
            existingBundle.trials.map((t) => t.id),
          );
          const mergedTrials = [
            ...existingBundle.trials,
            ...res.bundle.trials.filter((t) => !existingTaskIds.has(t.id)),
          ];
          nextImported = currentSession.importedResearch!.map((b, idx) =>
            idx === existingBundleIdx ? { ...b, trials: mergedTrials } : b,
          );
        } else {
          addedSessions++;
          nextImported = [
            ...(currentSession.importedResearch ?? []),
            res.bundle,
          ];
        }
        addedTasks += res.addedTasks;
        currentSession = { ...currentSession, importedResearch: nextImported };
      }
      commit(currentSession);
      setImportMsg(
        `Imported ${addedTasks} task(s) across ${addedSessions} new session(s). Skipped ${skipped} duplicate file(s).`,
      );
    } catch (err) {
      setImportErr(
        err instanceof Error ? err.message : "Failed to import research JSON.",
      );
    }
  }

  function downloadSummaryMarkdown() {
    const lines = [
      "# autoTax Usability Research Summary",
      "",
      `- Scope: ${scope === "participant" ? "Participant sessions only" : scope === "internal_qa" ? "Internal QA only" : "All recorded sessions"}`,
      `- Sessions (n): ${report.sessionCount}`,
      `- Tasks recorded: ${report.totalTasks} (${report.completedCount} completed, ${report.abandonedCount} incomplete/abandoned, ${report.inProgressCount} in progress)`,
      `- Correct task completion rate: ${report.correctRate === null ? "Not measured" : `${report.correctRate.toFixed(0)}% (n=${report.completedCount})`}`,
      `- Variant A (Manual) median time: ${duration(report.manualMedianMs)} (n=${report.manualCount})`,
      `- Variant B (Assisted) median time: ${duration(report.assistedMedianMs)} (n=${report.assistedCount})`,
      `  - Simulated assistance median time: ${duration(report.simulatedMedianMs)} (n=${report.simulatedCount})`,
      `  - Live AI median time: ${duration(report.liveMedianMs)} (n=${report.liveCount})`,
      `- Average ease identifying problem (1-5): ${report.avgEase === null ? "Not measured" : report.avgEase.toFixed(2)}`,
      `- Average evidence clarity (1-5): ${report.avgClarity === null ? "Not measured" : report.avgClarity.toFixed(2)}`,
      `- Average correction comfort (1-5): ${report.avgComfort === null ? "Not measured" : report.avgComfort.toFixed(2)}`,
      `- Recommendation acceptance: ${report.acceptanceRate === null ? "Not measured" : `${report.acceptanceRate.toFixed(0)}% (n=${report.decisionSampleSize})`}`,
      `- Escalation frequency: ${report.escalationFrequency === null ? "Not measured" : `${report.escalationFrequency.toFixed(0)}% (${report.escalatedCount}/${report.totalTasks})`}`,
      "",
      "## Grounded Feedback Themes",
      report.themes.length
        ? report.themes
            .map(
              (th) =>
                `### ${th.theme} (${th.count})\n` +
                th.citations
                  .map(
                    (c) =>
                      `- [${c.participantId} · ${c.invoiceId}]: "${c.quote}"`,
                  )
                  .join("\n"),
            )
            .join("\n\n")
        : "No open-ended participant comments recorded in this scope.",
      "",
      "> Note: Descriptive small-sample findings on synthetic records only. No statistical significance or production impact is claimed.",
    ];
    downloadText("autotax-research-summary.md", lines.join("\n"), "text/markdown");
  }

  return (
    <div aria-label="Usability research reporting">
      <div className="banner">
        <FlaskConical size={17} strokeWidth={1.85} />
        <div>
          <strong>Descriptive usability research reporting</strong>
          <p>
            Calculated strictly from recorded local and imported anonymous
            research events. Guided demonstrations are excluded. No statistical
            significance is claimed from small samples.
          </p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Session scope & anonymous import</h2>
            <p>
              Aggregate validated research JSON exports without a shared
              database; duplicate session and task IDs are prevented.
            </p>
          </div>
          <div className="actions">
            <select
              aria-label="Research scope"
              value={scope}
              onChange={(e) =>
                setScope(
                  e.target.value as "participant" | "internal_qa" | "all",
                )
              }
            >
              <option value="participant">Participant sessions only</option>
              <option value="internal_qa">Internal QA only</option>
              <option value="all">All recorded sessions</option>
            </select>
            <label className="secondary file-upload-btn">
              <Upload size={15} strokeWidth={1.85} />
              Import research JSON
              <input
                type="file"
                accept=".json,application/json"
                multiple
                className="sr-only"
                onChange={(e) => {
                  handleImport(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <button className="secondary" onClick={downloadSummaryMarkdown}>
              <Download size={15} strokeWidth={1.85} />
              Download summary (.md)
            </button>
          </div>
        </div>
        {importErr && (
          <div className="panel-body">
            <div role="alert" className="banner danger">
              <AlertCircle size={16} strokeWidth={1.85} />
              {importErr}
            </div>
          </div>
        )}
        {importMsg && (
          <div className="panel-body">
            <div role="status" className="banner success-banner">
              <CheckCircle2 size={16} strokeWidth={1.85} />
              {importMsg}
            </div>
          </div>
        )}
      </section>

      <section className="stats">
        <div className="stat">
          <p>Participant sessions</p>
          <strong>{report.sessionCount}</strong>
          <small>
            {report.completedCount} completed · {report.abandonedCount}{" "}
            incomplete
          </small>
        </div>
        <div className="stat">
          <p>Correct completion rate</p>
          <strong>
            {report.correctRate === null
              ? "Not measured"
              : `${report.correctRate.toFixed(0)}%`}
          </strong>
          <small>n = {report.completedCount} completed tasks</small>
        </div>
        <div className="stat">
          <p>Recommendation acceptance</p>
          <strong>
            {report.acceptanceRate === null
              ? "Not measured"
              : `${report.acceptanceRate.toFixed(0)}%`}
          </strong>
          <small>n = {report.decisionSampleSize} tasks with decision</small>
        </div>
        <div className="stat">
          <p>Escalation frequency</p>
          <strong>
            {report.escalationFrequency === null
              ? "Not measured"
              : `${report.escalationFrequency.toFixed(0)}%`}
          </strong>
          <small>
            {report.escalatedCount} of {report.totalTasks} tasks escalated
          </small>
        </div>
      </section>

      <div className="two-columns">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Manual vs assisted completion time</h2>
              <p>
                Live AI and simulated assistance are reported separately from
                manual tasks
              </p>
            </div>
          </div>
          <div className="panel-body">
            <div className="comparison-metric">
              <span>
                Variant A · Manual investigation
                <small>n = {report.manualCount} completed</small>
              </span>
              <strong>{duration(report.manualMedianMs)}</strong>
            </div>
            <div className="comparison-metric">
              <span>
                Variant B · Assisted (all modes)
                <small>n = {report.assistedCount} completed</small>
              </span>
              <strong>{duration(report.assistedMedianMs)}</strong>
            </div>
            <div className="comparison-metric">
              <span>
                Simulated assistance only
                <small>n = {report.simulatedCount} completed</small>
              </span>
              <strong>{duration(report.simulatedMedianMs)}</strong>
            </div>
            <div className="comparison-metric">
              <span>
                Live AI assistance only
                <small>n = {report.liveCount} completed</small>
              </span>
              <strong>{duration(report.liveMedianMs)}</strong>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Average ease-of-use ratings (1–5)</h2>
              <p>Post-task participant ratings · n = {report.ratingSampleSize}</p>
            </div>
          </div>
          <div className="panel-body">
            <div className="comparison-metric">
              <span>
                Problem identification ease
                <small>How easy was it to identify the problem?</small>
              </span>
              <strong>
                {report.avgEase === null ? "Not measured" : `${report.avgEase.toFixed(1)} / 5`}
              </strong>
            </div>
            <div className="comparison-metric">
              <span>
                Evidence clarity
                <small>How clear was the available evidence?</small>
              </span>
              <strong>
                {report.avgClarity === null
                  ? "Not measured"
                  : `${report.avgClarity.toFixed(1)} / 5`}
              </strong>
            </div>
            <div className="comparison-metric">
              <span>
                Correction comfort
                <small>How comfortable were you making the correction?</small>
              </span>
              <strong>
                {report.avgComfort === null
                  ? "Not measured"
                  : `${report.avgComfort.toFixed(1)} / 5`}
              </strong>
            </div>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Feedback themes (grounded in participant records)</h2>
            <p>
              Every theme cites verbatim participant comments; no quotes are
              invented
            </p>
          </div>
        </div>
        <div className="panel-body">
          {report.themes.length === 0 ? (
            <p className="muted">
              No open-ended feedback comments have been recorded in this scope
              yet.
            </p>
          ) : (
            <div className="themes-list">
              {report.themes.map((t) => (
                <div className="theme-card" key={t.theme}>
                  <div className="row between">
                    <h3>{t.theme}</h3>
                    <span className="label label-neutral">
                      {t.count} mention{t.count > 1 ? "s" : ""}
                    </span>
                  </div>
                  <ul>
                    {t.citations.map((c, idx) => (
                      <li key={idx}>
                        <span className="mono">
                          [{c.participantId} · {c.invoiceId}]
                        </span>{" "}
                        “{c.quote}”
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function TestingWorkspace({
  session,
  commit,
  go,
}: {
  session: Session;
  commit: (s: Session) => void;
  go: (v: View, id?: string) => void;
}) {
  const [subTab, setSubTab] = useState<"session" | "reporting">("session");
  const [participantId, setParticipantId] = useState(
    () => `P-${String((session.researchSessions?.length ?? 0) + 1).padStart(3, "0")}`,
  );
  const [sessionKind, setSessionKind] = useState<"participant" | "internal_qa">(
    "participant",
  );
  const [role, setRole] = useState("GST Executive");
  const [experience, setExperience] = useState("1–3 years");
  const [familiarity, setFamiliarity] = useState("Daily user");
  const [consented, setConsented] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [abandonReason, setAbandonReason] = useState("");
  const [feedback, setFeedback] = useState<ResearchFeedback>({});
  const [saved, setSaved] = useState(false);

  const activeSession = session.researchSessions?.find(
    (s) => s.id === session.activeResearchSessionId,
  );
  const active = session.trials.findLast((t) => !t.completedAt);
  const last = session.trials.at(-1);

  function createSession() {
    setSetupError("");
    const pid = participantId.trim();
    if (!pid) {
      setSetupError("Enter an anonymous participant identifier (e.g. P-001).");
      return;
    }
    if (containsSensitiveIdentifier(pid)) {
      setSetupError(
        "Participant ID cannot contain an email address, phone number, or GSTIN.",
      );
      return;
    }
    if (!consented) {
      setSetupError(
        "Confirm the synthetic-data consent disclosure before starting a session.",
      );
      return;
    }
    const newSession: ResearchSession = {
      id: crypto.randomUUID(),
      participantId: pid,
      sessionKind,
      consentedAt: new Date().toISOString(),
      context: { role, experience, familiarity },
      createdAt: new Date().toISOString(),
    };
    commit({
      ...session,
      guide: { dismissed: true },
      researchSessions: [...(session.researchSessions ?? []), newSession],
      activeResearchSessionId: newSession.id,
    });
  }

  function startTask() {
    let targetSession = activeSession;
    let baseSession = session;
    if (!targetSession) {
      // Allow immediate task launch with clean anonymous defaults if consented
      if (!consented) {
        setSetupError(
          "Please confirm the synthetic-data consent disclosure and start the research session first.",
        );
        return;
      }
      const created: ResearchSession = {
        id: crypto.randomUUID(),
        participantId: participantId.trim() || "P-001",
        sessionKind,
        consentedAt: new Date().toISOString(),
        context: { role, experience, familiarity },
        createdAt: new Date().toISOString(),
      };
      targetSession = created;
      baseSession = {
        ...session,
        guide: { dismissed: true },
        researchSessions: [...(session.researchSessions ?? []), created],
        activeResearchSessionId: created.id,
      };
    }

    const first =
      baseSession.trials.length === 0
        ? crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 0
          ? "A"
          : "B"
        : baseSession.trials.at(-1)!.variant === "A"
          ? "B"
          : "A";
    const candidate = invoices.filter(
      (i) =>
        i.category === "Recipient GSTIN discrepancy" &&
        !baseSession.trials.some((t) => t.invoiceId === i.id) &&
        !baseSession.cases[i.id]?.events.length,
    )[0];
    if (!candidate) return;
    commit({
      ...baseSession,
      guide: { dismissed: true },
      trials: [
        ...baseSession.trials,
        {
          id: crypto.randomUUID(),
          sessionId: targetSession.id,
          participantId: targetSession.participantId,
          sessionKind: targetSession.sessionKind,
          variant: first,
          invoiceId: candidate.id,
          startedAt: new Date().toISOString(),
          completionStatus: "in_progress",
          actions: 0,
          evidenceInspected: [],
          assistance: false,
          recommendationOutcome: "none",
          humanEdited: false,
          escalated: false,
          failedValidations: 0,
        },
      ],
    });
    go("investigation", candidate.id);
  }

  function exportBundleJson() {
    const bundleSession: ResearchSession = activeSession ?? {
      id: "local-session",
      participantId: participantId || "P-001",
      sessionKind,
      consentedAt: new Date().toISOString(),
      context: { role, experience, familiarity },
      createdAt: new Date().toISOString(),
    };
    const scopedTrials = activeSession
      ? session.trials.filter((t) => t.sessionId === activeSession.id)
      : session.trials;
    downloadText(
      `research-${bundleSession.participantId}.json`,
      JSON.stringify(
        {
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          session: bundleSession,
          trials: scopedTrials,
        },
        null,
        2,
      ),
      "application/json",
    );
  }

  function exportBundleCsv() {
    const csv = buildResearchCsv(
      session.trials,
      session.researchSessions ?? [],
    );
    downloadText("research-tasks.csv", csv, "text/csv");
  }

  return (
    <>
      <div className="segmented" role="tablist" aria-label="Research tabs">
        <button
          role="tab"
          aria-selected={subTab === "session"}
          className={subTab === "session" ? "active" : ""}
          onClick={() => setSubTab("session")}
        >
          Research session & tasks
        </button>
        <button
          role="tab"
          aria-selected={subTab === "reporting"}
          className={subTab === "reporting" ? "active" : ""}
          onClick={() => setSubTab("reporting")}
        >
          Research reporting
        </button>
      </div>

      {subTab === "reporting" ? (
        <ResearchReportingPanel session={session} commit={commit} />
      ) : (
        <>
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Participant session & consent</h2>
                <p>
                  Research sessions isolate participants from guided-demo
                  prompts and keep records anonymous.
                </p>
              </div>
              {activeSession && (
                <button
                  className="secondary"
                  onClick={() => {
                    commit({ ...session, activeResearchSessionId: undefined });
                    setConsented(false);
                    setParticipantId(
                      `P-${String((session.researchSessions?.length ?? 0) + 1).padStart(3, "0")}`,
                    );
                  }}
                >
                  New participant session
                </button>
              )}
            </div>
            <div className="panel-body">
              {activeSession ? (
                <div className="banner success-banner">
                  <UserCheck size={18} strokeWidth={1.85} />
                  <div>
                    <strong>
                      Active session: {activeSession.participantId} (
                      {activeSession.sessionKind === "participant"
                        ? "Participant research"
                        : "Internal QA"}
                      )
                    </strong>
                    <p>
                      Context: {activeSession.context.role} ·{" "}
                      {activeSession.context.experience} ·{" "}
                      {activeSession.context.familiarity} · Guided demo hidden.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="banner">
                    <div>
                      <strong>Research consent disclosure</strong>
                      <p>
                        All invoices and master records are synthetic. Do not
                        enter names, emails, phone numbers, client data, or real
                        GSTINs. Tasks may be ended at any time.
                      </p>
                    </div>
                  </div>
                  <div className="two-columns">
                    <div>
                      <label>
                        Anonymous participant identifier
                        <input
                          value={participantId}
                          onChange={(e) => setParticipantId(e.target.value)}
                          placeholder="e.g. P-001"
                          maxLength={32}
                        />
                      </label>
                      <label>
                        Session classification
                        <select
                          value={sessionKind}
                          onChange={(e) =>
                            setSessionKind(
                              e.target.value as "participant" | "internal_qa",
                            )
                          }
                        >
                          <option value="participant">
                            Participant research session
                          </option>
                          <option value="internal_qa">
                            Internal QA / dry run
                          </option>
                        </select>
                      </label>
                    </div>
                    <div>
                      <label>
                        Role category (optional)
                        <select
                          value={role}
                          onChange={(e) => setRole(e.target.value)}
                        >
                          <option>GST Executive</option>
                          <option>Tax Professional / CA</option>
                          <option>Accounts Receivable Executive</option>
                          <option>Finance Operations</option>
                          <option>Prefer not to say</option>
                        </select>
                      </label>
                      <div className="two-columns">
                        <label>
                          Experience range
                          <select
                            value={experience}
                            onChange={(e) => setExperience(e.target.value)}
                          >
                            <option>&lt; 1 year</option>
                            <option>1–3 years</option>
                            <option>3–5 years</option>
                            <option>5+ years</option>
                            <option>Prefer not to say</option>
                          </select>
                        </label>
                        <label>
                          E-invoicing familiarity
                          <select
                            value={familiarity}
                            onChange={(e) => setFamiliarity(e.target.value)}
                          >
                            <option>Daily user</option>
                            <option>Occasional user</option>
                            <option>Limited exposure</option>
                            <option>Prefer not to say</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  </div>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={consented}
                      onChange={(e) => setConsented(e.target.checked)}
                    />
                    I confirm this session uses synthetic data only and no
                    personal or confidential information will be entered.
                  </label>
                  {setupError && (
                    <div role="alert" className="banner danger">
                      <AlertCircle size={16} strokeWidth={1.85} />
                      {setupError}
                    </div>
                  )}
                  <button className="primary" onClick={createSession}>
                    Start research session
                  </button>
                </>
              )}
            </div>
          </section>

          <div className="two-columns">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>A · Manual workflow</h2>
                  <p>Technical validation message and source records</p>
                </div>
              </div>
              <div className="panel-body">
                <p>
                  Inspect the submitted invoice and reference records, enter a
                  manual correction if warranted, and complete verification.
                </p>
              </div>
            </section>
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>B · Assisted workflow</h2>
                  <p>Comparable exception with investigation support</p>
                </div>
              </div>
              <div className="panel-body">
                <p>
                  Run an investigation, inspect cited source records, edit or
                  confirm any proposal, and complete verification.
                </p>
              </div>
            </section>
          </div>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2>Task session</h2>
                <p>
                  Counterbalanced variant order · neutral completion criteria
                </p>
              </div>
            </div>
            <div className="panel-body">
              <p>
                Investigate the assigned blocked invoice using available
                records. Complete validation or escalate if the records do not
                support a change.
              </p>
              <div className="actions">
                {active ? (
                  <>
                    <button
                      className="primary"
                      onClick={() => go("investigation", active.invoiceId)}
                    >
                      Resume variant {active.variant}
                    </button>
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={active.assistance}
                        onChange={(e) =>
                          commit({
                            ...session,
                            trials: session.trials.map((t) =>
                              t.id === active.id
                                ? { ...t, assistance: e.target.checked }
                                : t,
                            ),
                          })
                        }
                      />
                      Facilitator assistance requested
                    </label>
                    <input
                      aria-label="Reason for ending task early"
                      placeholder="Optional note if abandoning…"
                      value={abandonReason}
                      onChange={(e) => setAbandonReason(e.target.value)}
                      style={{ maxWidth: 240 }}
                    />
                    <button
                      onClick={() => {
                        commit({
                          ...session,
                          trials: session.trials.map((t) =>
                            t.id === active.id
                              ? {
                                  ...t,
                                  completedAt: new Date().toISOString(),
                                  completionStatus: "abandoned",
                                  correct: false,
                                  feedback: abandonReason.trim()
                                    ? {
                                        ...t.feedback,
                                        mostDifficult: abandonReason.trim(),
                                      }
                                    : t.feedback,
                                }
                              : t,
                          ),
                        });
                        setAbandonReason("");
                      }}
                    >
                      End incomplete task
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    onClick={startTask}
                    disabled={
                      (!activeSession && !consented) ||
                      !invoices.some(
                        (i) =>
                          i.category === "Recipient GSTIN discrepancy" &&
                          !session.cases[i.id]?.events.length &&
                          !session.trials.some((t) => t.invoiceId === i.id),
                      )
                    }
                  >
                    Start next task
                  </button>
                )}
                <button className="secondary" onClick={exportBundleJson}>
                  <Download size={15} strokeWidth={1.85} />
                  Export anonymous JSON
                </button>
                <button className="secondary" onClick={exportBundleCsv}>
                  <FileSpreadsheet size={15} strokeWidth={1.85} />
                  Export CSV
                </button>
              </div>
              <p className="muted small">
                Four comparable synthetic tasks are available per reset.
                Incomplete/abandoned tasks are preserved in reporting rather
                than excluded.
              </p>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Recorded tasks</h2>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Participant / Variant</th>
                    <th>Invoice</th>
                    <th>Status</th>
                    <th>Time</th>
                    <th className="numeric">Actions</th>
                    <th>Outcome</th>
                    <th>Correct</th>
                  </tr>
                </thead>
                <tbody>
                  {session.trials.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <span className="strong">
                          {t.participantId || "Anonymous"} · Variant {t.variant}
                        </span>
                        <small>
                          {trialMode(t, session)} ·{" "}
                          {t.sessionKind === "internal_qa"
                            ? "Internal QA"
                            : "Participant"}
                        </small>
                      </td>
                      <td className="mono">{t.invoiceId}</td>
                      <td>
                        <span
                          className={`status ${
                            t.completionStatus === "abandoned"
                              ? "status-rejected"
                              : t.completedAt
                                ? "status-resolved"
                                : "status-progress"
                          }`}
                        >
                          <i />
                          {t.completionStatus === "abandoned"
                            ? "Abandoned"
                            : t.completedAt
                              ? "Completed"
                              : "In progress"}
                        </span>
                      </td>
                      <td>
                        {t.completedAt
                          ? duration(
                              Date.parse(t.completedAt) -
                                Date.parse(t.startedAt),
                            )
                          : "In progress"}
                      </td>
                      <td className="numeric">
                        {t.actions}
                        <small>
                          {(t.evidenceInspected ?? []).length} evidence
                        </small>
                      </td>
                      <td>
                        {t.recommendationOutcome &&
                        t.recommendationOutcome !== "none"
                          ? t.recommendationOutcome
                          : "—"}
                        {Boolean(t.failedValidations) && (
                          <small className="danger-text">
                            {t.failedValidations} failed check(s)
                          </small>
                        )}
                      </td>
                      <td>
                        {t.correct === undefined
                          ? "Not measured"
                          : t.correct
                            ? "Yes"
                            : "No"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!session.trials.length && (
              <div className="empty">
                <FileText size={26} />
                <p>No research tasks have been recorded.</p>
              </div>
            )}
          </section>

          {last?.completedAt && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>Post-task participant feedback (optional)</h2>
                  <p>
                    Attached to {last.participantId || "Anonymous"} ·{" "}
                    {last.invoiceId} (Variant {last.variant})
                  </p>
                </div>
              </div>
              <form
                className="panel-body feedback"
                onSubmit={(e) => {
                  e.preventDefault();
                  commit({
                    ...session,
                    trials: session.trials.map((t) =>
                      t.id === last.id ? { ...t, feedback } : t,
                    ),
                  });
                  setSaved(true);
                }}
              >
                <label>
                  How easy was it to identify the problem?
                  <select
                    value={
                      feedback.easeIdentify ? String(feedback.easeIdentify) : ""
                    }
                    onChange={(e) => {
                      setSaved(false);
                      setFeedback({
                        ...feedback,
                        easeIdentify: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      });
                    }}
                  >
                    {FIVE_POINT_EASE.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  How clear was the available evidence?
                  <select
                    value={
                      feedback.evidenceClarity
                        ? String(feedback.evidenceClarity)
                        : ""
                    }
                    onChange={(e) => {
                      setSaved(false);
                      setFeedback({
                        ...feedback,
                        evidenceClarity: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      });
                    }}
                  >
                    {FIVE_POINT_CLARITY.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  How comfortable were you making the correction?
                  <select
                    value={
                      feedback.correctionComfort
                        ? String(feedback.correctionComfort)
                        : ""
                    }
                    onChange={(e) => {
                      setSaved(false);
                      setFeedback({
                        ...feedback,
                        correctionComfort: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      });
                    }}
                  >
                    {FIVE_POINT_COMFORT.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  What was the most difficult part?
                  <textarea
                    maxLength={1000}
                    value={feedback.mostDifficult || ""}
                    onChange={(e) => {
                      setSaved(false);
                      setFeedback({
                        ...feedback,
                        mostDifficult: e.target.value,
                      });
                    }}
                  />
                </label>
                <label>
                  What would have made the task easier?
                  <textarea
                    maxLength={1000}
                    value={feedback.easierImprovement || ""}
                    onChange={(e) => {
                      setSaved(false);
                      setFeedback({
                        ...feedback,
                        easierImprovement: e.target.value,
                      });
                    }}
                  />
                </label>
                <small>
                  Please do not enter personal, client, or taxpayer information.
                </small>
                <div className="actions">
                  <button className="primary" type="submit">
                    Save feedback
                  </button>
                  {saved && (
                    <span role="status" className="success">
                      Feedback saved locally.
                    </span>
                  )}
                </div>
              </form>
            </section>
          )}
        </>
      )}
    </>
  );
}
