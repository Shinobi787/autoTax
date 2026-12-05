"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Download,
  Eye,
  FileCheck2,
  FileSearch,
  FileText,
  FlaskConical,
  HelpCircle,
  History,
  Inbox,
  LayoutDashboard,
  Menu,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  BarChart,
  Bar,
  Cell,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { invoices } from "@/lib/fixtures";
import evaluation from "@/data/evaluation.json";
import {
  categories,
  fieldLabel,
  fields,
  initialSession,
  money,
  event,
  type Session,
  type Invoice,
  type Field,
  type Values,
  type Result,
  type Evidence,
  type Event as AuditEvent,
} from "@/lib/domain";
import { caseFor, approve, metrics, median } from "@/lib/session";
import {
  demoInvestigate,
  scenarioInsights,
  validate,
  validateInvestigation,
} from "@/lib/rules";
import {
  evidenceAvailability,
  illustrativeAudit,
  nextRecommendedAction,
  sortInvoices,
  triage,
  type SortOrder,
} from "@/lib/readiness";
import {
  AboutPrototype,
  GuidedOverview,
  GuideSteps,
  IllustrativeDashboard,
  TermHelp,
  WorkflowIndicator,
} from "./refinements";
import { ResearchReportingPanel, TestingWorkspace } from "./research";

const STORAGE = "taxresolve.session.v1";
type View =
  | "overview"
  | "inbox"
  | "investigation"
  | "review"
  | "history"
  | "analytics"
  | "testing";

type InboxTab =
  | "all"
  | "ready"
  | "missing_evidence"
  | "high_priority"
  | "escalated"
  | "resolved";

const nav = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "inbox", label: "Exception inbox", icon: Inbox },
  { id: "history", label: "Resolution history", icon: History },
  { id: "analytics", label: "Resolution analytics", icon: BarChart3 },
  { id: "testing", label: "User testing", icon: FlaskConical },
] as const;

function download(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    }),
    url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function statusTone(value: string) {
  if (value === "Resolved") return "status-resolved";
  if (value === "Ready for review") return "status-review";
  if (value === "Investigating" || value === "Manual investigation")
    return "status-progress";
  if (
    value === "Rejected" ||
    value === "Validation failed" ||
    value === "Service unavailable"
  )
    return "status-rejected";
  if (
    value === "Escalated" ||
    value === "Needs escalation" ||
    value === "Awaiting evidence"
  )
    return "status-escalated";
  return "status-open";
}

function Status({ value }: { value: string }) {
  return (
    <span className={`status ${statusTone(value)}`}>
      <i />
      {value}
    </span>
  );
}

function PriorityBadge({ priority, reason }: { priority: string; reason: string }) {
  const cls =
    priority === "High"
      ? "status-rejected"
      : priority === "Medium"
        ? "status-review"
        : "status-open";
  return (
    <span className={`status ${cls}`} title={reason}>
      <i />
      {priority}
    </span>
  );
}

function summarizeAuditEvent(e: AuditEvent): string | null {
  const m = e.metadata;
  if (!m || !Object.keys(m).length) return null;
  if (e.action === "Evidence reviewed" && m.evidenceId) {
    return `Inspected source record ${String(m.evidenceId)}`;
  }
  if (e.action === "Investigation started" && m.mode) {
    return `Mode: ${String(m.mode)}`;
  }
  if (e.action === "Investigation completed") {
    return `Mode: ${String(m.mode || "demo")}${typeof m.latencyMs === "number" ? ` · Latency: ${m.latencyMs}ms` : ""}`;
  }
  if (e.action === "Recommendation generated" && m.status) {
    return `Outcome: ${String(m.status).replaceAll("_", " ")}`;
  }
  if (e.action === "Recommendation edited" && m.changes) {
    const entries = Object.entries(m.changes as Record<string, string>);
    return entries.map(([k, v]) => `${k} → ${v}`).join(", ");
  }
  if (e.action === "Human approval recorded") {
    const parts: string[] = [];
    if (m.changes) {
      parts.push(
        Object.entries(m.changes as Record<string, string>)
          .map(([k, v]) => `${k} → ${v}`)
          .join(", "),
      );
    }
    if (m.comment) parts.push(`Comment: "${String(m.comment)}"`);
    return parts.join(" · ");
  }
  if (e.action === "Simulated validation completed") {
    return m.passed
      ? "All deterministic checks passed on local draft"
      : "Validation failed; exception remains open";
  }
  if (m.comment) return String(m.comment);
  if (m.note) return String(m.note);
  return null;
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint: string;
}) {
  return (
    <div className="stat">
      <p>{label}</p>
      <strong>{value}</strong>
      <small>{hint}</small>
    </div>
  );
}

function Panel({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="empty">
      <FileText size={26} />
      <p>{children}</p>
    </div>
  );
}

const duration = (ms: number | null) =>
  ms === null
    ? "Not measured"
    : ms < 60000
      ? `${(ms / 1000).toFixed(1)}s`
      : `${(ms / 60000).toFixed(1)}m`;

export default function Workspace() {
  const [session, setSession] = useState<Session>(initialSession),
    [loaded, setLoaded] = useState(false),
    [view, setView] = useState<View>("overview"),
    [selected, setSelected] = useState(invoices[0].id),
    [menu, setMenu] = useState(false),
    [inboxTab, setInboxTab] = useState<InboxTab>("all"),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("All"),
    [priorityFilter, setPriorityFilter] = useState("All"),
    [evidenceFilter, setEvidenceFilter] = useState("All"),
    [owner, setOwner] = useState("All"),
    [status, setStatus] = useState("All"),
    [sort, setSort] = useState<SortOrder>("default"),
    [selectedIds, setSelectedIds] = useState<string[]>([]),
    [analyticsView, setAnalyticsView] = useState<
      "session" | "research" | "illustrative"
    >("session"),
    [about, setAbout] = useState(false),
    [sampleAudit, setSampleAudit] = useState(false),
    [page, setPage] = useState(0),
    [mode, setMode] = useState<"demo" | "live">("demo"),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [source, setSource] = useState<Evidence | null>(null),
    [audit, setAudit] = useState<string | null>(null),
    [reset, setReset] = useState(false),
    [tab, setTab] = useState("invoice"),
    [changes, setChanges] = useState<Partial<Values>>({}),
    [comments, setComments] = useState(""),
    [verified, setVerified] = useState(false),
    [manual, setManual] = useState(false),
    [manualField, setManualField] = useState<Field>("gstin"),
    [manualValue, setManualValue] = useState(""),
    [requestEvidenceOpen, setRequestEvidenceOpen] = useState(false),
    [evidenceRequestNote, setEvidenceRequestNote] = useState("");

  const ref = useRef(session),
    dialog = useRef<HTMLDialogElement>(null),
    drawerRef = useRef<HTMLElement>(null),
    pending = useRef(false);

  useEffect(() => {
    let s = initialSession();
    try {
      const saved = localStorage.getItem(STORAGE);
      if (saved) {
        const p = JSON.parse(saved);
        if (p.version === 1 && p.cases && Array.isArray(p.trials)) s = p;
      }
    } catch {
      /* Use a clean session if storage is unavailable. */
    }
    ref.current = s;
    // Hydrate browser-only persistence after the initial server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession(s);
    setLoaded(true);
    const onHash = () => {
      const [v, id] = location.hash.slice(1).split("/");
      if (
        [
          "overview",
          "inbox",
          "investigation",
          "review",
          "history",
          "analytics",
          "testing",
        ].includes(v)
      ) {
        setView(v as View);
        if (invoices.some((i) => i.id === id)) setSelected(id);
        window.scrollTo(0, 0);
      }
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (audit || reset || about || sampleAudit) {
      dialog.current?.showModal();
      if (dialog.current) dialog.current.scrollTop = 0;
    } else {
      dialog.current?.close();
    }
  }, [audit, reset, about, sampleAudit]);

  useEffect(() => {
    if (source && drawerRef.current) drawerRef.current.scrollTop = 0;
  }, [source]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view, selected, page]);

  const commit = (s: Session) => {
    // Click capture updates counters before child handlers; retain that newest count.
    const next = {
      ...s,
      trials: s.trials.map((t) => ({
        ...t,
        actions: Math.max(
          t.actions,
          ref.current.trials.find((current) => current.id === t.id)?.actions ??
            0,
        ),
      })),
    };
    ref.current = next;
    setSession(next);
    try {
      localStorage.setItem(STORAGE, JSON.stringify(next));
    } catch {
      setNotice(
        "Browser storage is unavailable. This session will not persist after refresh.",
      );
    }
  };

  const update = (
    id: string,
    fn: (c: ReturnType<typeof caseFor>) => ReturnType<typeof caseFor>,
  ) => {
    const s = ref.current;
    commit({ ...s, cases: { ...s.cases, [id]: fn(caseFor(s, id)) } });
  };

  const trackAction = () => {
    const active = ref.current.trials.findLast((t) => !t.completedAt);
    if (!active) return;
    setTimeout(() => {
      const s = ref.current;
      commit({
        ...s,
        trials: s.trials.map((t) =>
          t.id === active.id ? { ...t, actions: t.actions + 1 } : t,
        ),
      });
    }, 0);
  };

  const go = (v: View, id = selected) => {
    setView(v);
    setSelected(id);
    setMenu(false);
    setError("");
    setNotice("");
    setManual(false);
    setRequestEvidenceOpen(false);
    setEvidenceRequestNote("");
    setSource(null);
    setTab("invoice");
    window.history.pushState(null, "", `#${v}/${id}`);
    window.scrollTo(0, 0);
  };

  const invoice = invoices.find((i) => i.id === selected)!,
    current = caseFor(session, selected),
    result = current.result,
    stats = metrics(session),
    activeTrial = session.trials.findLast((t) => !t.completedAt),
    activeResearchSession = session.researchSessions?.find(
      (rs) => rs.id === session.activeResearchSessionId,
    ),
    inResearchMode = Boolean(activeTrial || activeResearchSession);

  function startGuide() {
    if (inResearchMode) return;
    const representative = invoices.find(
      (i) =>
        i.category === "Recipient GSTIN discrepancy" &&
        caseFor(ref.current, i.id).status === "Open",
    );
    if (!representative) {
      setNotice(
        "All walkthrough examples have been explored. Reset the demo for a fresh walkthrough, or continue with your existing cases.",
      );
      return;
    }
    commit({
      ...ref.current,
      guide: { dismissed: false, invoiceId: representative.id },
    });
    go("investigation", representative.id);
  }

  const openEvidence = (e: Evidence) => {
    setSource(e);
    update(selected, (c) => ({
      ...c,
      reviewedEvidence: [...new Set([...c.reviewedEvidence, e.id])],
      events: [
        ...c.events,
        event(selected, "Evidence reviewed", "Human reviewer", {
          evidenceId: e.id,
        }),
      ],
    }));
    const s = ref.current;
    const active = s.trials.findLast(
      (t) => !t.completedAt && t.invoiceId === selected,
    );
    if (active) {
      commit({
        ...s,
        trials: s.trials.map((t) =>
          t.id === active.id
            ? {
                ...t,
                evidenceInspected: [
                  ...new Set([...(t.evidenceInspected ?? []), e.id]),
                ],
              }
            : t,
        ),
      });
    }
  };

  const evidenceLinks = (ids: string[]) =>
    ids.map((id) => (
      <button
        className="evidence-link"
        key={id}
        onClick={() => {
          const e = invoice.evidence.find((ev) => ev.id === id);
          if (e) openEvidence(e);
        }}
      >
        {id}
        <BookOpen size={12} />
      </button>
    ));

  async function investigate() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    const id = selected;
    update(id, (c) => ({
      ...c,
      status: "Investigating",
      events: [
        ...c.events,
        event(id, "Investigation started", "Human reviewer", { mode }),
      ],
    }));
    try {
      const response = await fetch("/api/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId: id, mode }),
        signal: AbortSignal.timeout(26000),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error || "Investigation unavailable.");
      const r = {
        ...body,
        investigation: validateInvestigation(body.investigation, invoice),
      } as Result;
      update(id, (c) => ({
        ...c,
        result: r,
        status:
          r.investigation.status === "escalate"
            ? "Needs escalation"
            : "Ready for review",
        reviewedEvidence: [],
        events: [
          ...c.events,
          event(
            id,
            "Investigation completed",
            r.mode === "live" ? "AI provider" : "Demo rules",
            { mode: r.mode, latencyMs: r.latencyMs, provider: r.provider },
          ),
          event(
            id,
            "Recommendation generated",
            r.mode === "live" ? "AI provider" : "Demo rules",
            { status: r.investigation.status },
          ),
        ],
      }));
      const s = ref.current;
      commit({
        ...s,
        trials: s.trials.map((t) =>
          !t.completedAt && t.invoiceId === id
            ? {
                ...t,
                assistanceMode: r.mode,
                modes: [...new Set([...(t.modes ?? []), r.mode])],
              }
            : t,
        ),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Investigation failed.");
      update(id, (c) => ({
        ...c,
        status: "Service unavailable",
        result: undefined,
        events: [
          ...c.events,
          event(id, "Investigation failed", "System", { mode }),
        ],
      }));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function batchInvestigateSelected() {
    const eligible = selectedIds.filter((id) => {
      const st = caseFor(ref.current, id).status;
      return st !== "Resolved" && st !== "Ready for review";
    });
    if (!eligible.length) {
      setNotice(
        "No open or pending selected exceptions require demo investigation.",
      );
      return;
    }
    let nextCases = { ...ref.current.cases };
    for (const id of eligible) {
      const inv = invoices.find((x) => x.id === id);
      if (!inv) continue;
      const investigation = validateInvestigation(demoInvestigate(inv), inv);
      const r: Result = {
        investigation,
        mode: "demo",
        provider: "Deterministic examples (batch)",
        latencyMs: 0,
      };
      const existing = caseFor({ ...ref.current, cases: nextCases }, id);
      nextCases = {
        ...nextCases,
        [id]: {
          ...existing,
          result: r,
          status:
            investigation.status === "escalate"
              ? "Needs escalation"
              : "Ready for review",
          reviewedEvidence: [],
          events: [
            ...existing.events,
            event(id, "Investigation started", "Human reviewer", {
              mode: "demo",
              batch: true,
            }),
            event(id, "Investigation completed", "Demo rules", {
              mode: "demo",
              latencyMs: 0,
              batch: true,
            }),
            event(id, "Recommendation generated", "Demo rules", {
              status: investigation.status,
            }),
          ],
        },
      };
    }
    commit({ ...ref.current, cases: nextCases });
    setSelectedIds([]);
    setNotice(
      `Batch demo investigation completed for ${eligible.length} case(s). Individual human evidence review and approval remain required.`,
    );
  }

  function startManual() {
    setManual(true);
    setManualValue("");
    setError("");
    update(selected, (c) => ({
      ...c,
      status: "Manual investigation",
      result: undefined,
      events: [
        ...c.events,
        event(selected, "Investigation started", "Human reviewer", {
          mode: "manual",
        }),
      ],
    }));
  }

  function saveManual() {
    if (!manualValue.trim()) return;
    const investigation = {
      summary:
        "A human reviewer proposed this correction after inspecting the available records.",
      discrepancies: [
        {
          description: invoice.validationResponse.message,
          evidenceIds: ["E01", "E03"],
        },
      ],
      evidenceIds: invoice.evidence.map((e) => e.id),
      recommendedAction:
        "Verify the proposed value against source evidence before approving the local draft.",
      corrections: [
        {
          field: manualField,
          value: manualValue,
          evidenceIds:
            manualField === "totalPaise"
              ? ["E01"]
              : ["E01", ...(invoice.masters.length ? ["E02"] : [])],
        },
      ],
      limitations: [
        "Manual proposal; correctness will be checked by simulated validation.",
      ],
      verificationRequirements: [
        "Verify supporting evidence and record approval.",
      ],
      escalationReason: null,
      status: "ready_for_review" as const,
    };
    update(selected, (c) => ({
      ...c,
      status: "Ready for review",
      result: {
        investigation,
        mode: "manual",
        provider: "Human reviewer",
        latencyMs: 0,
      },
      events: [
        ...c.events,
        event(selected, "Investigation completed", "Human reviewer", {
          mode: "manual",
        }),
        event(selected, "Recommendation generated", "Human reviewer"),
      ],
    }));
    setManual(false);
    const s = ref.current;
    commit({
      ...s,
      trials: s.trials.map((t) =>
        !t.completedAt && t.invoiceId === selected
          ? {
              ...t,
              assistanceMode: t.assistanceMode ?? "manual",
              modes: [...new Set([...(t.modes ?? []), "manual" as const])],
            }
          : t,
      ),
    });
  }

  function openReview(id = selected) {
    const targetCase = caseFor(ref.current, id);
    if (!targetCase.result) return;
    setChanges(
      Object.fromEntries(
        targetCase.result.investigation.corrections.map((c) => [
          c.field,
          c.value,
        ]),
      ),
    );
    setComments("");
    setVerified(false);
    update(id, (c) => ({
      ...c,
      events: [...c.events, event(id, "Recommendation reviewed")],
    }));
    go("review", id);
  }

  function review() {
    openReview(selected);
  }

  function requestEvidence(note: string) {
    update(selected, (c) => ({
      ...c,
      status: "Awaiting evidence",
      events: [
        ...c.events,
        event(selected, "Additional evidence requested", "Human reviewer", {
          note:
            note.trim() ||
            "Requested authoritative customer master / supporting tax record.",
        }),
      ],
    }));
    setRequestEvidenceOpen(false);
    setEvidenceRequestNote("");
    setNotice(
      "Additional evidence requested. Status updated to Awaiting evidence.",
    );
  }

  function decide(
    action: "Recommendation rejected" | "Exception escalated",
    targetId = selected,
  ) {
    update(targetId, (c) => ({
      ...c,
      status: action === "Recommendation rejected" ? "Rejected" : "Escalated",
      events: [
        ...c.events,
        event(targetId, action, "Human reviewer", {
          comment:
            comments || "Decision recorded from investigation workspace.",
        }),
      ],
    }));
    const s = ref.current;
    const active = s.trials.findLast(
      (t) => !t.completedAt && t.invoiceId === targetId,
    );
    if (active) {
      commit({
        ...s,
        trials: s.trials.map((t) =>
          t.id === active.id
            ? {
                ...t,
                escalated:
                  t.escalated || action === "Exception escalated",
                recommendationOutcome:
                  action === "Exception escalated" ? "escalated" : "rejected",
              }
            : t,
        ),
      });
    }
    setNotice(
      action === "Recommendation rejected"
        ? "Recommendation rejected. The original record is unchanged."
        : "Exception escalated for specialist review.",
    );
  }

  function apply() {
    try {
      const mergedChanges = {
        ...Object.fromEntries(
          result?.investigation.corrections.map((c) => [c.field, c.value]) ||
            [],
        ),
        ...changes,
      };
      const edited =
        result?.investigation.corrections.some(
          (c) => mergedChanges[c.field] !== c.value,
        ) ?? false;
      const s = approve(ref.current, invoice, mergedChanges, comments, verified);
      const success = caseFor(s, selected).status === "Resolved";
      const t = s.trials.findLast(
        (tr) => !tr.completedAt && tr.invoiceId === selected,
      );
      if (t) {
        s.trials = s.trials.map((x) => {
          if (x.id !== t.id) return x;
          if (success) {
            return {
              ...x,
              completedAt: new Date().toISOString(),
              completionStatus: "completed",
              correct:
                evaluation.find((e) => e.invoiceId === selected)
                  ?.expectedStatus === "ready_for_review",
              humanEdited: x.humanEdited || edited,
              recommendationOutcome: edited ? "edited" : "accepted",
              assistance:
                x.assistance ||
                (x.variant === "A" && result?.mode !== "manual"),
            };
          }
          return {
            ...x,
            humanEdited: x.humanEdited || edited,
            failedValidations: (x.failedValidations ?? 0) + 1,
          };
        });
      }
      commit(s);
      setNotice(
        success
          ? "Draft revalidated successfully. Exception resolved. No government submission occurred."
          : "Simulated validation failed. Review the findings below and correct the draft.",
      );
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const matchesInboxTab = (i: Invoice, tabKey: InboxTab) => {
    const st = caseFor(session, i.id).status;
    if (tabKey === "ready") return st === "Ready for review";
    if (tabKey === "missing_evidence")
      return evidenceAvailability(i) !== "Complete";
    if (tabKey === "high_priority")
      return st !== "Resolved" && triage(i).priority === "High";
    if (tabKey === "escalated")
      return ["Escalated", "Needs escalation", "Awaiting evidence"].includes(st);
    if (tabKey === "resolved") return st === "Resolved";
    return true;
  };

  const filtered = sortInvoices(
    invoices.filter((i) => {
      const c = caseFor(session, i.id);
      const info = triage(i);
      return (
        matchesInboxTab(i, inboxTab) &&
        `${i.id} ${i.customer} ${i.submitted.gstin}`
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (category === "All" || i.category === category) &&
        (priorityFilter === "All" || info.priority === priorityFilter) &&
        (evidenceFilter === "All" || info.evidenceStatus === evidenceFilter) &&
        (owner === "All" || i.owner === owner) &&
        (status === "All" || c.status === status)
      );
    }),
    sort,
  );

  const activeFilterCount =
    (inboxTab !== "all" ? 1 : 0) +
    (query.trim() ? 1 : 0) +
    (category !== "All" ? 1 : 0) +
    (priorityFilter !== "All" ? 1 : 0) +
    (evidenceFilter !== "All" ? 1 : 0) +
    (owner !== "All" ? 1 : 0) +
    (status !== "All" ? 1 : 0) +
    (sort !== "default" ? 1 : 0);

  const resetInboxFilters = () => {
    setInboxTab("all");
    setQuery("");
    setCategory("All");
    setPriorityFilter("All");
    setEvidenceFilter("All");
    setOwner("All");
    setStatus("All");
    setSort("default");
    setPage(0);
  };

  const readyCases = Object.entries(session.cases).filter(
    ([, c]) =>
      c.status === "Ready for review" &&
      Boolean(c.result?.investigation.corrections.length),
  );
  const auditedCount = Object.values(session.cases).filter(
    (c) => c.events.length > 0,
  ).length;
  const highPriorityOpenCount = invoices.filter(
    (i) =>
      caseFor(session, i.id).status !== "Resolved" &&
      triage(i).priority === "High",
  ).length;
  const nextAction = nextRecommendedAction(session, invoices);

  const pageItems =
    view === "inbox" ? filtered.slice(page * 8, page * 8 + 8) : [];

  const rows = (items: Invoice[], showCheckboxes = false) => (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {showCheckboxes && (
              <th style={{ width: 38 }}>
                <input
                  type="checkbox"
                  aria-label="Select all visible exceptions"
                  checked={
                    items.length > 0 &&
                    items.every((i) => selectedIds.includes(i.id))
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds((prev) => [
                        ...new Set([...prev, ...items.map((i) => i.id)]),
                      ]);
                    } else {
                      const pageSet = new Set(items.map((i) => i.id));
                      setSelectedIds((prev) =>
                        prev.filter((id) => !pageSet.has(id)),
                      );
                    }
                  }}
                />
              </th>
            )}
            <th>Invoice number / customer</th>
            <th
              className="numeric"
              aria-sort={
                view === "inbox" && sort === "amount" ? "descending" : undefined
              }
            >
              {view === "inbox" ? (
                <button
                  type="button"
                  className={`th-sort ${sort === "amount" ? "active" : ""}`}
                  onClick={() => {
                    setSort(sort === "amount" ? "default" : "amount");
                    setPage(0);
                  }}
                >
                  Invoice amount
                  {sort === "amount" ? (
                    <ArrowDown size={13} strokeWidth={2} />
                  ) : (
                    <ArrowUpDown size={13} strokeWidth={1.85} />
                  )}
                </button>
              ) : (
                "Invoice amount"
              )}
            </th>
            <th>Exception category</th>
            <th
              aria-sort={
                view === "inbox"
                  ? sort === "oldest"
                    ? "descending"
                    : sort === "newest"
                      ? "ascending"
                      : undefined
                  : undefined
              }
            >
              {view === "inbox" ? (
                <button
                  type="button"
                  className={`th-sort ${["priority", "oldest", "newest"].includes(sort) ? "active" : ""}`}
                  onClick={() => {
                    setSort(
                      sort === "default"
                        ? "priority"
                        : sort === "priority"
                          ? "oldest"
                          : sort === "oldest"
                            ? "newest"
                            : "default",
                    );
                    setPage(0);
                  }}
                >
                  Age / priority
                  {sort === "newest" ? (
                    <ArrowUp size={13} strokeWidth={2} />
                  ) : sort === "oldest" ? (
                    <ArrowDown size={13} strokeWidth={2} />
                  ) : (
                    <ArrowUpDown size={13} strokeWidth={1.85} />
                  )}
                </button>
              ) : (
                "Age / priority"
              )}
            </th>
            {view === "inbox" && <th>Evidence</th>}
            <th>Resolution status</th>
            <th>Owner</th>
            <th className="actions-col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const c = caseFor(session, i.id);
            const info = triage(i);
            const canReview =
              c.status === "Ready for review" &&
              Boolean(c.result?.investigation.corrections.length);
            return (
              <tr
                key={i.id}
                className={i.id === selected ? "selected-row" : undefined}
              >
                {showCheckboxes && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${i.id}`}
                      checked={selectedIds.includes(i.id)}
                      onChange={(e) => {
                        setSelectedIds((prev) =>
                          e.target.checked
                            ? [...new Set([...prev, i.id])]
                            : prev.filter((id) => id !== i.id),
                        );
                      }}
                    />
                  </td>
                )}
                <td>
                  <button
                    className="text-link invoice-id-link"
                    onClick={() => go("investigation", i.id)}
                  >
                    {i.id}
                  </button>
                  <small>{i.customer}</small>
                </td>
                <td className="numeric strong">{money(i.amountPaise)}</td>
                <td>
                  {i.category}
                  {view === "overview" && <small>{info.reason}</small>}
                </td>
                <td>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <span>{info.ageHours}h</span>
                    <PriorityBadge
                      priority={info.priority}
                      reason={info.reason}
                    />
                  </div>
                </td>
                {view === "inbox" && (
                  <td>
                    <span
                      className={
                        info.evidenceStatus === "Complete"
                          ? "muted"
                          : "warning strong"
                      }
                    >
                      {info.evidenceStatus}
                    </span>
                  </td>
                )}
                <td>
                  <Status value={c.status} />
                </td>
                <td>{i.owner}</td>
                <td className="actions-col">
                  <div className="table-actions">
                    <button
                      className="table-action action-primary"
                      onClick={() => go("investigation", i.id)}
                    >
                      <FileSearch size={16} strokeWidth={1.85} />
                      Investigate
                    </button>
                    {canReview && (
                      <button
                        className="table-action"
                        onClick={() => openReview(i.id)}
                      >
                        <ClipboardCheck size={16} strokeWidth={1.85} />
                        Review
                      </button>
                    )}
                    {c.events.length > 0 && (
                      <button
                        className="table-action action-icon"
                        aria-label={`View audit for ${i.id}`}
                        title="View audit history"
                        onClick={() => setAudit(i.id)}
                      >
                        <Eye size={16} strokeWidth={1.85} />
                      </button>
                    )}
                    {view === "inbox" &&
                      ["Open", "Needs escalation", "Awaiting evidence"].includes(
                        c.status,
                      ) && (
                        <button
                          className="table-action action-icon"
                          aria-label={`Escalate ${i.id}`}
                          title="Escalate for specialist review"
                          onClick={() => decide("Exception escalated", i.id)}
                        >
                          <AlertTriangle size={16} strokeWidth={1.85} />
                        </button>
                      )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!items.length && <Empty>No exceptions match these filters.</Empty>}
    </div>
  );

  const title =
    view === "overview"
      ? "E-invoice exceptions"
      : view === "inbox"
        ? "Exception inbox"
        : view === "analytics"
          ? "Resolution analytics"
          : view === "history"
            ? "Resolution history"
            : view === "testing"
              ? "User testing"
              : view === "review"
                ? "Review proposed correction"
                : "Invoice investigation";

  const closeDialog = () => {
    setAbout(false);
    setSampleAudit(false);
    setAudit(null);
    setReset(false);
  };

  if (!loaded) return <div className="boot">Loading exception workspace…</div>;

  const insights = scenarioInsights(
    invoice,
    current.draft || invoice.submitted,
  );
  const mismatchCount = fields
    .filter((f) => f !== "documentReference")
    .filter(
      (f) =>
        invoice.submitted[f] !==
        (f === "totalPaise"
          ? String(invoice.taxablePaise + invoice.cgstPaise + invoice.sgstPaise)
          : invoice.masters[0]?.values[f]),
    ).length;

  return (
    <div className="app" onClickCapture={trackAction}>
      <a className="skip-link" href="#main">
        Skip to workspace
      </a>
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <div className="brand">
          <Image
            src="/masters-india-mark.png"
            alt="Masters India circular logo"
            width={34}
            height={34}
            className="brand-logo"
            priority
          />
          <div>
            <strong>autoTax</strong>
            <small>Exception Resolution</small>
          </div>
        </div>
        <nav aria-label="Primary navigation">
          <p className="nav-label">E-Invoicing</p>
          {nav.map((n, index) => (
            <div key={n.id}>
              {index === 3 && (
                <p className="nav-label reports">Reports & evaluation</p>
              )}
              <button
                aria-current={view === n.id ? "page" : undefined}
                className={
                  view === n.id ||
                  (n.id === "inbox" &&
                    ["investigation", "review"].includes(view))
                    ? "active"
                    : ""
                }
                onClick={() => go(n.id)}
              >
                <span className={`nav-icon nav-icon-${n.id}`}>
                  <n.icon size={18} strokeWidth={1.85} />
                </span>
                {n.label}
                {n.id === "inbox" && (
                  <span className="count">
                    {invoices.length - stats.resolved}
                  </span>
                )}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <ShieldCheck size={18} strokeWidth={1.85} />
          <p>
            Human decisions. Traceable actions.
            <small>
              Independent product concept for Masters India · Synthetic data.
            </small>
          </p>
        </div>
      </aside>
      <div className="main-column">
        <header className="global-header">
          <div className="row">
            <button
              className="icon-button mobile-menu"
              aria-label="Toggle navigation"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Menu size={19} strokeWidth={1.85} />
            </button>
            <span className="organization">
              Fable Enterprises <span className="muted">/</span>{" "}
              <span className="muted">Demo workspace</span>
              <span className="proto-chip">Concept prototype</span>
            </span>
          </div>
          <div className="row">
            <span className="environment">
              <i />
              {mode === "demo" ? "Demo environment" : "Live AI selected"}
            </span>
            <button className="text-link reset" onClick={() => setReset(true)}>
              <RotateCcw size={15} strokeWidth={1.85} />
              Reset demo
            </button>
            <span className="avatar" title="Demo reviewer">
              DR
            </span>
          </div>
        </header>
        <main id="main">
          <div className="breadcrumb">
            {["analytics", "testing"].includes(view)
              ? "Reports"
              : "E-Invoicing"}{" "}
            <span>/</span>{" "}
            {["investigation", "review"].includes(view) ? (
              <>
                <button className="text-link" onClick={() => go("inbox")}>
                  Exceptions
                </button>
                <span>/</span>
                {selected}
                {view === "review" && " / Review"}
              </>
            ) : (
              title
            )}
          </div>
          {activeTrial && (
            <div className="banner">
              <FlaskConical size={16} strokeWidth={1.85} />
              <div>
                <strong>
                  Research task ({activeTrial.participantId || "Participant"} ·
                  Variant {activeTrial.variant})
                </strong>{" "}
                —{" "}
                {activeTrial.variant === "A"
                  ? "Manual investigation"
                  : "Assisted investigation"}{" "}
                · <span className="mono">{activeTrial.invoiceId}</span>{" "}
                <button className="text-link" onClick={() => go("testing")}>
                  Return to research session
                </button>
              </div>
            </div>
          )}
          {error && (
            <div role="alert" className="banner danger">
              <AlertCircle size={17} strokeWidth={1.85} />
              <div>
                {error}
                <p>
                  Original records remain available. Select Demo investigation
                  or Continue manually to proceed.
                </p>
              </div>
            </div>
          )}
          {notice && (
            <div role="status" className="banner">
              <CheckCircle2 size={17} strokeWidth={1.85} />
              {notice}
            </div>
          )}
          {!["investigation", "review"].includes(view) && (
            <div className="page-heading">
              <div>
                <h1>{title}</h1>
                <p>
                  {view === "overview"
                    ? "Prioritize, investigate, and resolve blocked e-invoices with traceable human sign-off."
                    : view === "inbox"
                      ? "Triage failed e-invoices by deterministic age, value, priority, and evidence availability."
                      : view === "analytics"
                        ? "Operational metrics, usability research findings, and proposed pilot targets."
                        : view === "history"
                          ? "Chronological audit trail of investigations, human edits, approvals, and validations."
                          : "Supervised usability research session, participant feedback, and aggregated reporting."}
                </p>
              </div>
              {view === "overview" ? (
                <div className="actions">
                  {session.guide?.dismissed && !inResearchMode && (
                    <button className="secondary" onClick={startGuide}>
                      <Play size={15} strokeWidth={1.85} />
                      Replay guided demo
                    </button>
                  )}
                  <button className="primary" onClick={() => go("inbox")}>
                    Open exception inbox{" "}
                    <ArrowRight size={16} strokeWidth={1.85} />
                  </button>
                </div>
              ) : view === "history" ? (
                <div className="actions">
                  <button
                    className="secondary"
                    onClick={() => setSampleAudit(true)}
                  >
                    <Eye size={16} strokeWidth={1.85} />
                    View illustrative audit example
                  </button>
                  <button
                    className="secondary"
                    onClick={() =>
                      download(
                        "taxresolve-audit.json",
                        Object.values(session.cases).flatMap((c) => c.events),
                      )
                    }
                  >
                    <Download size={16} strokeWidth={1.85} />
                    Export audit log
                  </button>
                </div>
              ) : view === "inbox" ? (
                <button
                  className="secondary"
                  onClick={() => {
                    const csv = [
                      "Invoice,Customer,Amount INR,Category,Priority,AgeHours,Evidence,Status",
                      ...filtered.map((i) => {
                        const info = triage(i);
                        return [
                          i.id,
                          i.customer,
                          i.amountPaise / 100,
                          i.category,
                          info.priority,
                          info.ageHours,
                          info.evidenceStatus,
                          caseFor(session, i.id).status,
                        ]
                          .map((v) => `"${String(v).replaceAll('"', '""')}"`)
                          .join(",");
                      }),
                    ].join("\r\n");
                    const a = document.createElement("a"),
                      url = URL.createObjectURL(
                        new Blob([csv], { type: "text/csv" }),
                      );
                    a.href = url;
                    a.download = "synthetic-exceptions.csv";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  <Download size={16} strokeWidth={1.85} />
                  Export CSV
                </button>
              ) : (
                <span className="label label-neutral">
                  Local session · Synthetic records
                </span>
              )}
            </div>
          )}

          {view === "overview" && (
            <>
              {!session.guide?.dismissed && !inResearchMode && (
                <GuidedOverview
                  start={startGuide}
                  dismiss={() =>
                    commit({ ...ref.current, guide: { dismissed: true } })
                  }
                />
              )}
              <section className="stats">
                <Stat
                  label="Open exceptions"
                  value={invoices.length - stats.resolved}
                  hint="Unresolved synthetic queue"
                />
                <Stat
                  label="High-priority exceptions"
                  value={highPriorityOpenCount}
                  hint="Age ≥ 48h, value ≥ ₹2L, or conflict"
                />
                <Stat
                  label="Awaiting human review"
                  value={readyCases.length}
                  hint="Proposals ready for verification"
                />
                <Stat
                  label="Resolved this session"
                  value={stats.resolved}
                  hint={`Median time: ${duration(stats.medianMs)}`}
                />
              </section>

              <section className="next-action-bar" aria-label="Recommended next action">
                <div>
                  <span className="label">Recommended next action</span>
                  <h3>{nextAction.title}</h3>
                  <p>{nextAction.detail}</p>
                </div>
                <button
                  className="primary"
                  onClick={() => {
                    if (nextAction.kind === "review" && nextAction.invoice) {
                      openReview(nextAction.invoice.id);
                    } else if (
                      nextAction.kind === "investigate" &&
                      nextAction.invoice
                    ) {
                      go("investigation", nextAction.invoice.id);
                    } else {
                      go("history");
                    }
                  }}
                >
                  {nextAction.cta} <ArrowRight size={15} strokeWidth={1.85} />
                </button>
              </section>

              <section
                className="shortcuts-grid"
                aria-label="Operational shortcuts"
              >
                <button
                  className="shortcut-tile"
                  onClick={() => go("inbox")}
                >
                  <span className="shortcut-icon shortcut-icon-inbox">
                    <FileSearch size={22} strokeWidth={1.85} />
                  </span>
                  <span className="shortcut-copy">
                    <strong>Investigate exceptions</strong>
                    <small>
                      {invoices.length - stats.resolved} open in queue
                    </small>
                  </span>
                  <ArrowRight
                    size={16}
                    strokeWidth={1.85}
                    className="shortcut-arrow"
                  />
                </button>
                <button
                  className="shortcut-tile"
                  onClick={() => {
                    if (readyCases.length > 0) {
                      openReview(readyCases[0][0]);
                    } else {
                      go("inbox");
                      setNotice(
                        "No corrections are awaiting review yet. Select an exception to investigate.",
                      );
                    }
                  }}
                >
                  <span className="shortcut-icon shortcut-icon-review">
                    <ClipboardCheck size={22} strokeWidth={1.85} />
                  </span>
                  <span className="shortcut-copy">
                    <strong>Review pending corrections</strong>
                    <small>{readyCases.length} ready for sign-off</small>
                  </span>
                  <ArrowRight
                    size={16}
                    strokeWidth={1.85}
                    className="shortcut-arrow"
                  />
                </button>
                <button
                  className="shortcut-tile"
                  onClick={() => go("history")}
                >
                  <span className="shortcut-icon shortcut-icon-history">
                    <History size={22} strokeWidth={1.85} />
                  </span>
                  <span className="shortcut-copy">
                    <strong>View resolution history</strong>
                    <small>{auditedCount} cases logged</small>
                  </span>
                  <ArrowRight
                    size={16}
                    strokeWidth={1.85}
                    className="shortcut-arrow"
                  />
                </button>
                <button
                  className="shortcut-tile"
                  onClick={() => go("testing")}
                >
                  <span className="shortcut-icon shortcut-icon-testing">
                    <FlaskConical size={22} strokeWidth={1.85} />
                  </span>
                  <span className="shortcut-copy">
                    <strong>Start user testing</strong>
                    <small>{session.trials.length} / 4 tasks recorded</small>
                  </span>
                  <ArrowRight
                    size={16}
                    strokeWidth={1.85}
                    className="shortcut-arrow"
                  />
                </button>
              </section>

              <Panel
                title="Prioritized exception worklist"
                subtitle="Deterministic triage by age (≥ 48h), value (≥ ₹2,00,000), and record conflicts — no AI risk scores"
                action={
                  <button className="text-link" onClick={() => go("inbox")}>
                    View all exceptions{" "}
                    <ArrowRight size={14} strokeWidth={1.85} />
                  </button>
                }
              >
                {rows(
                  sortInvoices(
                    invoices.filter(
                      (i) => caseFor(session, i.id).status !== "Resolved",
                    ),
                    "priority",
                  ).slice(0, 5),
                )}
              </Panel>

              <div className="two-columns">
                <Panel
                  title="Session activity"
                  subtitle="Actual local events · no pre-populated performance claims"
                >
                  <div className="chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          {
                            name: "Investigated",
                            count: stats.completed,
                            fill: "#498BE6",
                          },
                          {
                            name: "Reviewed",
                            count: stats.reviewed,
                            fill: "#1890FF",
                          },
                          {
                            name: "Resolved",
                            count: stats.resolved,
                            fill: "#1B2883",
                          },
                        ]}
                      >
                        <CartesianGrid vertical={false} stroke="#E2E6ED" />
                        <XAxis
                          dataKey="name"
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: "#667085", fontSize: 12 }}
                        />
                        <YAxis
                          allowDecimals={false}
                          tickLine={false}
                          axisLine={false}
                          tick={{ fill: "#667085", fontSize: 12 }}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="count"
                          maxBarSize={44}
                          radius={[4, 4, 0, 0]}
                        >
                          {["#498BE6", "#1890FF", "#1B2883"].map(
                            (fill, idx) => (
                              <Cell key={idx} fill={fill} />
                            ),
                          )}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>
                <Panel
                  title="Exception category distribution"
                  subtitle="Open synthetic queue by root cause · click to filter inbox"
                >
                  <div className="panel-body breakdown">
                    {categories.map((cat) => {
                      const n = invoices.filter(
                        (i) =>
                          i.category === cat &&
                          caseFor(session, i.id).status !== "Resolved",
                      ).length;
                      return (
                        <button
                          key={cat}
                          onClick={() => {
                            setInboxTab("all");
                            setCategory(cat);
                            setPage(0);
                            go("inbox");
                          }}
                        >
                          <span>
                            {cat}
                            <b>{n}</b>
                          </span>
                          <div className="track">
                            <i style={{ width: `${(n / 4) * 100}%` }} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </Panel>
              </div>
            </>
          )}

          {view === "inbox" && (
            <>
              <div
                className="inbox-views"
                role="tablist"
                aria-label="Exception views"
              >
                {(
                  [
                    ["all", "All exceptions"],
                    ["ready", "Ready for review"],
                    ["missing_evidence", "Missing evidence"],
                    ["high_priority", "High priority"],
                    ["escalated", "Escalated"],
                    ["resolved", "Resolved"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    role="tab"
                    aria-selected={inboxTab === key}
                    className={inboxTab === key ? "active" : ""}
                    onClick={() => {
                      setInboxTab(key);
                      setPage(0);
                    }}
                  >
                    {label}
                    <span className="tab-count">
                      {invoices.filter((i) => matchesInboxTab(i, key)).length}
                    </span>
                  </button>
                ))}
              </div>

              <section className="filters" aria-label="Filter exceptions">
                <select
                  aria-label="Sort exceptions"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as SortOrder);
                    setPage(0);
                  }}
                >
                  <option value="default">Sort: Queue order</option>
                  <option value="priority">Priority, then oldest</option>
                  <option value="oldest">Oldest first</option>
                  <option value="newest">Newest first</option>
                  <option value="amount">Highest amount first</option>
                </select>
                <label className="search">
                  <Search size={16} />
                  <input
                    aria-label="Search invoices"
                    placeholder="Search invoice, customer, identifier…"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPage(0);
                    }}
                  />
                </label>
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="All">Category: All</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select
                  aria-label="Priority"
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="All">Priority: All</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Standard">Standard</option>
                </select>
                <select
                  aria-label="Evidence availability"
                  value={evidenceFilter}
                  onChange={(e) => {
                    setEvidenceFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="All">Evidence: All</option>
                  <option value="Complete">Complete</option>
                  <option value="Conflicting">Conflicting</option>
                  <option value="Missing master">Missing master</option>
                </select>
                <select
                  aria-label="Owner"
                  value={owner}
                  onChange={(e) => {
                    setOwner(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="All">Owner: All</option>
                  {[...new Set(invoices.map((i) => i.owner))].map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
                <select
                  aria-label="Status"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="All">Status: All</option>
                  {[
                    "Open",
                    "Ready for review",
                    "Resolved",
                    "Escalated",
                    "Rejected",
                    "Needs escalation",
                    "Awaiting evidence",
                    "Validation failed",
                    "Service unavailable",
                    "Manual investigation",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                {activeFilterCount > 0 && (
                  <button
                    className="secondary"
                    onClick={resetInboxFilters}
                  >
                    <RotateCcw size={14} strokeWidth={1.85} />
                    Reset filters ({activeFilterCount})
                  </button>
                )}
              </section>

              {selectedIds.length > 0 && (
                <div className="batch-bar" role="region" aria-label="Batch selection actions">
                  <div className="row wrap">
                    <span className="strong">
                      {selectedIds.length} selected
                    </span>
                    <button
                      className="primary"
                      onClick={batchInvestigateSelected}
                    >
                      <FileSearch size={15} strokeWidth={1.85} />
                      Investigate selected (demo)
                    </button>
                    <button
                      className="secondary"
                      onClick={() => setSelectedIds([])}
                    >
                      Clear selection
                    </button>
                  </div>
                  <small>
                    Human approval is required individually per invoice (bulk
                    approval disabled).
                  </small>
                </div>
              )}

              <section className="panel">
                {rows(pageItems, true)}
                <div className="pagination">
                  <small>
                    {filtered.length
                      ? `${page * 8 + 1}–${Math.min(page * 8 + 8, filtered.length)}`
                      : "0"}{" "}
                    of {filtered.length} exceptions
                  </small>
                  <div className="row">
                    <button
                      disabled={page === 0}
                      onClick={() => {
                        setPage((p) => p - 1);
                        window.scrollTo(0, 0);
                      }}
                    >
                      <ChevronLeft size={14} />
                      Previous
                    </button>
                    <button
                      disabled={(page + 1) * 8 >= filtered.length}
                      onClick={() => {
                        setPage((p) => p + 1);
                        window.scrollTo(0, 0);
                      }}
                    >
                      Next
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}

          {view === "investigation" && (
            <>
              {session.guide?.invoiceId &&
                !session.guide.dismissed &&
                !inResearchMode && (
                  <GuideSteps
                    state={current}
                    isSelected={selected === session.guide.invoiceId}
                    onResume={() =>
                      go("investigation", session.guide!.invoiceId)
                    }
                    onOpenAudit={() => setAudit(selected)}
                    onExit={() =>
                      commit({ ...ref.current, guide: { dismissed: true } })
                    }
                  />
                )}
              <WorkflowIndicator state={current} />
              <div className="queue-nav">
                <button className="text-link" onClick={() => go("inbox")}>
                  <Inbox size={15} strokeWidth={1.85} />
                  Back to exception inbox
                </button>
                <div className="row">
                  <small>
                    Invoice {invoices.indexOf(invoice) + 1} of {invoices.length}
                  </small>
                  <button
                    aria-label="Previous invoice"
                    disabled={busy || invoices.indexOf(invoice) === 0}
                    onClick={() =>
                      go(
                        "investigation",
                        invoices[invoices.indexOf(invoice) - 1].id,
                      )
                    }
                  >
                    <ChevronLeft size={15} />
                  </button>
                  <button
                    aria-label="Next invoice"
                    disabled={
                      busy || invoices.indexOf(invoice) === invoices.length - 1
                    }
                    onClick={() =>
                      go(
                        "investigation",
                        invoices[invoices.indexOf(invoice) + 1].id,
                      )
                    }
                  >
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
              <section className="invoice-strip">
                <div>
                  <small>Invoice number</small>
                  <h1>{invoice.id}</h1>
                </div>
                <div>
                  <small>Customer name</small>
                  <strong>{invoice.customer}</strong>
                </div>
                <div>
                  <small>Invoice amount</small>
                  <strong>{money(invoice.amountPaise)}</strong>
                </div>
                <div>
                  <small>Exception category</small>
                  <strong>{invoice.category}</strong>
                </div>
                <div>
                  <small>Priority</small>
                  <PriorityBadge
                    priority={triage(invoice).priority}
                    reason={triage(invoice).reason}
                  />
                </div>
                <Status value={current.status} />
              </section>

              <div className="investigation-grid">
                <div className="stack">
                  <Panel
                    title="Evidence comparison"
                    subtitle="Verified facts from synthetic records · deterministic field comparison"
                    action={
                      <span className="label label-neutral">
                        {mismatchCount
                          ? `${mismatchCount} field mismatch${mismatchCount > 1 ? "es" : ""}`
                          : "Read-only original"}
                      </span>
                    }
                  >
                    <div className="table-scroll">
                      <table className="comparison">
                        <thead>
                          <tr>
                            <th>Field</th>
                            <th>Submitted value</th>
                            <th>Reference value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {fields
                            .filter((f) => f !== "documentReference")
                            .map((f) => {
                              const expectedRef =
                                invoice.masters.length > 1
                                  ? null
                                  : f === "totalPaise"
                                    ? String(
                                        invoice.taxablePaise +
                                          invoice.cgstPaise +
                                          invoice.sgstPaise,
                                      )
                                    : invoice.masters[0]?.values[f];
                              const differs =
                                invoice.masters.length > 1 ||
                                invoice.submitted[f] !== expectedRef;
                              const label =
                                f === "totalPaise"
                                  ? "Invoice total (INR)"
                                  : fieldLabel[f];
                              return (
                                <tr
                                  key={f}
                                  className={differs ? "mismatch" : ""}
                                >
                                  <td>
                                    <span className="row" style={{ gap: 5 }}>
                                      {label}
                                      <TermHelp
                                        term={
                                          f === "gstin"
                                            ? "GSTIN"
                                            : label
                                        }
                                      />
                                    </span>
                                  </td>
                                  <td
                                    className={
                                      ["gstin", "classification"].includes(f)
                                        ? "mono"
                                        : ""
                                    }
                                  >
                                    {f === "totalPaise"
                                      ? money(Number(invoice.submitted[f]))
                                      : invoice.submitted[f] || "Missing"}
                                    {differs && (
                                      <small className="danger-text strong">
                                        Differs from reference
                                      </small>
                                    )}
                                  </td>
                                  <td className={f === "gstin" ? "mono" : ""}>
                                    {invoice.masters.length > 1
                                      ? "Conflicting records"
                                      : f === "totalPaise"
                                        ? money(
                                            invoice.taxablePaise +
                                              invoice.cgstPaise +
                                              invoice.sgstPaise,
                                          )
                                        : invoice.masters[0]?.values[f] ||
                                          "Unavailable"}
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                    <div
                      className="tabs"
                      role="tablist"
                      aria-label="Source records"
                    >
                      {[
                        ["invoice", "Invoice details"],
                        ["master", "Customer master"],
                        ["validation", "Validation response"],
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          role="tab"
                          aria-selected={tab === id}
                          onClick={() => setTab(id)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="panel-body" role="tabpanel">
                      {tab === "invoice" ? (
                        <>
                          <div className="row between">
                            <h3>Original invoice</h3>
                            {evidenceLinks(["E01"])}
                          </div>
                          <p className="muted">
                            Synthetic ERP fixture · {invoice.date}
                          </p>
                          <dl className="detail-grid">
                            <div>
                              <dt>Taxable amount</dt>
                              <dd>{money(invoice.taxablePaise)}</dd>
                            </div>
                            <div>
                              <dt>CGST</dt>
                              <dd>{money(invoice.cgstPaise)}</dd>
                            </div>
                            <div>
                              <dt>SGST</dt>
                              <dd>{money(invoice.sgstPaise)}</dd>
                            </div>
                            <div>
                              <dt>
                                Document reference{" "}
                                <TermHelp term="Document reference" />
                              </dt>
                              <dd className="mono">
                                {invoice.submitted.documentReference}
                              </dd>
                            </div>
                          </dl>
                        </>
                      ) : tab === "master" ? (
                        invoice.masters.length ? (
                          invoice.masters.map((m) => (
                            <div className="source-summary" key={m.id}>
                              <div className="row between">
                                <h3>{m.title}</h3>
                                {evidenceLinks([m.id])}
                              </div>
                              <p className="mono">{m.values.gstin}</p>
                              <p>{m.values.legalName}</p>
                              <small>{m.note}</small>
                            </div>
                          ))
                        ) : (
                          <Empty>
                            No customer master is available. Request additional
                            evidence or escalate.
                          </Empty>
                        )
                      ) : (
                        <>
                          <div className="row between">
                            <h3>Original simulated response</h3>
                            {evidenceLinks(["E03"])}
                          </div>
                          <pre>
                            {JSON.stringify(
                              invoice.validationResponse,
                              null,
                              2,
                            )}
                          </pre>
                          <small>
                            Simulated business validation rule. Not a government
                            NIC/IRP validation response.
                          </small>
                        </>
                      )}
                    </div>
                  </Panel>

                  <Panel
                    title="Deterministically verified facts & validation"
                    subtitle="Simulated business rules · monetary calculations use integer paise"
                  >
                    <div className="panel-body">
                      <ul className="fact-list">
                        {insights.verifiedFacts.map((fact) => (
                          <li key={fact}>{fact}</li>
                        ))}
                      </ul>
                      <div className="finding-list" style={{ marginTop: 12 }}>
                        {validate(
                          invoice,
                          current.draft || invoice.submitted,
                        ).map((f, i) => (
                          <div key={i}>
                            <AlertCircle size={16} strokeWidth={1.85} />
                            <p>{f.message}</p>
                          </div>
                        ))}
                        {validate(invoice, current.draft || invoice.submitted)
                          .length === 0 && (
                          <p className="success">
                            <CheckCircle2 size={16} strokeWidth={1.85} />
                            All simulated checks passed on the local draft.
                          </p>
                        )}
                      </div>
                    </div>
                  </Panel>
                </div>

                <Panel
                  title="Investigation findings"
                  action={
                    <span className="label label-neutral">
                      {result?.mode === "live"
                        ? "Live AI (unverified)"
                        : result?.mode === "manual"
                          ? "Manual proposal"
                          : result
                            ? "Simulated demo"
                            : "Ready to investigate"}
                    </span>
                  }
                >
                  {busy ? (
                    <div role="status" className="panel-body progress">
                      <Clock3 size={24} strokeWidth={1.85} />
                      <h3>Investigating {invoice.id}</h3>
                      <p>
                        Reading synthetic records and deterministic findings.
                      </p>
                      <p>
                        Waiting for a validated{" "}
                        {mode === "live" ? "provider" : "demo"} response…
                      </p>
                      <small>No changes will be applied automatically.</small>
                    </div>
                  ) : result ? (
                    <>
                      <div className="panel-body">
                        <Status value={current.status} />
                        <h3 className="section-title">
                          {result.mode === "live"
                            ? "AI interpretation (requires verification)"
                            : result.mode === "manual"
                              ? "Reviewer interpretation"
                              : "Simulated interpretation"}
                        </h3>
                        <p>{result.investigation.summary}</p>
                        {result.investigation.discrepancies.map((d, i) => (
                          <p className="discrepancy" key={i}>
                            {d.description}
                            <span>{evidenceLinks(d.evidenceIds)}</span>
                          </p>
                        ))}
                      </div>
                      <div className="panel-body bordered">
                        <h3>Recommended action</h3>
                        <p>{result.investigation.recommendedAction}</p>
                        <div>
                          {evidenceLinks(result.investigation.evidenceIds)}
                        </div>
                        {result.investigation.corrections.map((c) => (
                          <div className="proposed" key={c.field}>
                            <small>{fieldLabel[c.field]}</small>
                            <div>
                              <span className="old">
                                {invoice.submitted[c.field] || "Missing"}
                              </span>
                              <ArrowRight size={14} />
                              <strong>{c.value}</strong>
                            </div>
                            {insights.fieldExplanations[c.field] && (
                              <small style={{ display: "block", marginTop: 6 }}>
                                Why recommended:{" "}
                                {insights.fieldExplanations[c.field]}
                              </small>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="panel-body bordered">
                        <h3>
                          Missing evidence, assumptions & verification
                        </h3>
                        {insights.missingOrConflicting.map((m) => (
                          <p className="check-line warning" key={m}>
                            <AlertTriangle size={14} strokeWidth={1.85} />
                            {m}
                          </p>
                        ))}
                        {[
                          ...result.investigation.verificationRequirements,
                          ...result.investigation.limitations,
                          ...insights.unverifiedAssumptions,
                        ].map((t) => (
                          <p className="check-line" key={t}>
                            <HelpCircle size={14} strokeWidth={1.85} />
                            {t}
                          </p>
                        ))}
                        {result.investigation.escalationReason && (
                          <p className="warning" style={{ marginTop: 8 }}>
                            Abstention reason:{" "}
                            {result.investigation.escalationReason}
                          </p>
                        )}
                        <details>
                          <summary>Technical details</summary>
                          <p>
                            Mode: {result.mode} · Provider: {result.provider}
                          </p>
                          <p>
                            {result.mode === "live"
                              ? `Response latency: ${result.latencyMs} ms`
                              : "No live AI call was made."}
                          </p>
                        </details>
                      </div>
                      <div className="panel-body bordered actions">
                        {current.status === "Ready for review" &&
                          result.investigation.corrections.length > 0 && (
                            <button className="primary wide" onClick={review}>
                              <ClipboardCheck size={16} strokeWidth={1.85} />
                              Review correction{" "}
                              <ArrowRight size={15} strokeWidth={1.85} />
                            </button>
                          )}
                        {current.status !== "Resolved" && (
                          <>
                            <button
                              className="secondary"
                              onClick={() => decide("Exception escalated")}
                            >
                              <AlertTriangle size={16} strokeWidth={1.85} />
                              Escalate
                            </button>
                            <button
                              onClick={() =>
                                setRequestEvidenceOpen((v) => !v)
                              }
                            >
                              Request additional evidence
                            </button>
                            <button
                              onClick={() => decide("Recommendation rejected")}
                            >
                              Reject recommendation
                            </button>
                          </>
                        )}
                        <button
                          className="text-link"
                          onClick={() => setAudit(selected)}
                        >
                          <Eye size={16} strokeWidth={1.85} />
                          View audit history
                        </button>
                      </div>
                      {requestEvidenceOpen && current.status !== "Resolved" && (
                        <div className="panel-body bordered">
                          <label>
                            Additional evidence requested
                            <input
                              value={evidenceRequestNote}
                              onChange={(e) =>
                                setEvidenceRequestNote(e.target.value)
                              }
                              placeholder="Specify which registration or invoice record is needed…"
                              maxLength={240}
                            />
                          </label>
                          <div className="actions">
                            <button
                              className="primary"
                              onClick={() =>
                                requestEvidence(evidenceRequestNote)
                              }
                            >
                              Record evidence request
                            </button>
                            <button
                              onClick={() => setRequestEvidenceOpen(false)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="panel-body">
                      <div className="investigation-intro">
                        <FileCheck2 size={30} strokeWidth={1.85} />
                        <h3>Start with the evidence</h3>
                        <p>
                          Compare the submitted invoice, source records, and
                          validation findings before making a decision.
                        </p>
                      </div>
                      <label>
                        Investigation mode
                        <select
                          value={mode}
                          onChange={(e) =>
                            setMode(e.target.value as "demo" | "live")
                          }
                          disabled={activeTrial?.variant === "A"}
                        >
                          <option value="demo">
                            Demo investigation — deterministic
                          </option>
                          <option value="live">
                            Live AI — server-side provider
                          </option>
                        </select>
                      </label>
                      <button
                        className="primary wide"
                        disabled={activeTrial?.variant === "A"}
                        onClick={investigate}
                      >
                        Investigate exception{" "}
                        <ArrowRight size={15} strokeWidth={1.85} />
                      </button>
                      <p className="muted small">
                        {activeTrial?.variant === "A"
                          ? "Variant A requires manual investigation using the source records on the left."
                          : mode === "demo"
                            ? "Deterministic synthetic example. No external model call is made."
                            : "Uses only this synthetic record. Falls back cleanly if unavailable."}
                      </p>
                    </div>
                  )}
                  {current.status !== "Resolved" && !busy && (
                    <div className="panel-body bordered">
                      {manual ? (
                        <>
                          <h3>Manual correction proposal</h3>
                          <label>
                            Field
                            <select
                              value={manualField}
                              onChange={(e) =>
                                setManualField(e.target.value as Field)
                              }
                            >
                              {fields.map((f) => (
                                <option value={f} key={f}>
                                  {fieldLabel[f]}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Proposed value
                            <input
                              value={manualValue}
                              onChange={(e) => setManualValue(e.target.value)}
                              maxLength={120}
                            />
                          </label>
                          <div className="actions">
                            <button
                              className="primary"
                              onClick={saveManual}
                              disabled={!manualValue.trim()}
                            >
                              Save manual proposal
                            </button>
                            <button onClick={() => setManual(false)}>
                              Cancel
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="actions">
                          <button className="text-link" onClick={startManual}>
                            Continue manually
                          </button>
                          {!result && (
                            <>
                              <button
                                className="text-link space-left"
                                onClick={() => decide("Exception escalated")}
                              >
                                Escalate
                              </button>
                              <button
                                className="text-link space-left"
                                onClick={() =>
                                  requestEvidence(
                                    "Requested missing supporting evidence prior to investigation.",
                                  )
                                }
                              >
                                Request additional evidence
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </Panel>
              </div>
            </>
          )}

          {view === "review" && (
            <div className="review-container">
              {session.guide?.invoiceId &&
                !session.guide.dismissed &&
                !inResearchMode && (
                  <GuideSteps
                    state={current}
                    isSelected={selected === session.guide.invoiceId}
                    onResume={() =>
                      go("investigation", session.guide!.invoiceId)
                    }
                    onOpenAudit={() => setAudit(selected)}
                    onExit={() =>
                      commit({ ...ref.current, guide: { dismissed: true } })
                    }
                  />
                )}
              <WorkflowIndicator state={current} />
              <div className="page-heading">
                <div>
                  <h1>Review proposed correction</h1>
                  <p>
                    {invoice.id} · {invoice.customer}
                  </p>
                </div>
                <Status value={current.status} />
              </div>
              {!result ? (
                <Empty>
                  Open an invoice and complete an investigation before reviewing
                  a correction.
                </Empty>
              ) : (
                <section className="panel">
                  <div className="panel-body">
                    <div className="banner">
                      <ShieldCheck size={18} strokeWidth={1.85} />
                      Approval updates a local draft only. Original invoice
                      records are preserved unchanged and no government
                      submission occurs.
                    </div>
                    {result.investigation.corrections.map((c) => {
                      const draftVal = changes[c.field] ?? c.value;
                      const isEdited = draftVal !== c.value;
                      return (
                        <div className="review-field" key={c.field}>
                          <div>
                            <small>Original {fieldLabel[c.field]}</small>
                            <p className="old-value">
                              {invoice.submitted[c.field] || "Missing"}
                            </p>
                            <small>Preserved in original invoice</small>
                            <div style={{ marginTop: 10 }}>
                              <small>
                                {result.mode === "live"
                                  ? "AI-proposed value"
                                  : result.mode === "manual"
                                    ? "Reviewer-entered value"
                                    : "Proposed value (demo)"}
                              </small>
                              <p className="mono" style={{ marginTop: 3 }}>
                                {c.value}
                              </p>
                            </div>
                          </div>
                          <div>
                            <label>
                              <span className="row between">
                                <span>
                                  {fieldLabel[c.field]} — corrected value
                                </span>
                                {isEdited && (
                                  <span className="label">
                                    Human-edited value
                                  </span>
                                )}
                              </span>
                              <input
                                aria-label={`Corrected ${fieldLabel[c.field]}`}
                                value={draftVal}
                                maxLength={120}
                                disabled={current.status === "Resolved"}
                                onChange={(e) => {
                                  setChanges((v) => ({
                                    ...v,
                                    [c.field]: e.target.value,
                                  }));
                                  setVerified(false);
                                }}
                              />
                            </label>
                            {insights.fieldExplanations[c.field] && (
                              <small style={{ display: "block", marginTop: 6 }}>
                                {insights.fieldExplanations[c.field]}
                              </small>
                            )}
                            <small style={{ display: "block", marginTop: 6 }}>
                              Supporting evidence{" "}
                              {evidenceLinks(c.evidenceIds)}
                            </small>
                          </div>
                        </div>
                      );
                    })}
                    <label>
                      Reviewer comments
                      <textarea
                        value={comments}
                        onChange={(e) => setComments(e.target.value)}
                        placeholder="Record what you verified and why this change is appropriate."
                        maxLength={2000}
                      />
                    </label>
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={verified}
                        onChange={(e) => setVerified(e.target.checked)}
                      />
                      I have opened the cited evidence and verified the
                      corrected values.
                    </label>
                    {current.status === "Ready for review" &&
                      (!verified ||
                        !comments.trim() ||
                        result.investigation.corrections.some((c) =>
                          c.evidenceIds.some(
                            (id) => !current.reviewedEvidence.includes(id),
                          ),
                        )) && (
                        <small>
                          Required before approval: inspect cited evidence (
                          {result.investigation.corrections
                            .flatMap((c) => c.evidenceIds)
                            .join(", ")}
                          ), enter comments, and confirm verification.
                        </small>
                      )}
                    {current.status === "Validation failed" && (
                      <div className="banner danger">
                        <AlertCircle size={18} strokeWidth={1.85} />
                        <div>
                          <h3>Simulated validation failed</h3>
                          <p>
                            Human approval was recorded, but the edited draft
                            failed simulated revalidation. The exception remains
                            open.
                          </p>
                          {validate(invoice, current.draft).map((f, i) => (
                            <p key={i}>{f.message}</p>
                          ))}
                          <button
                            onClick={() => {
                              update(selected, (c) => ({
                                ...c,
                                status: "Ready for review",
                              }));
                              setVerified(false);
                            }}
                          >
                            Edit correction
                          </button>
                        </div>
                      </div>
                    )}
                    {current.status === "Resolved" && (
                      <div className="banner success-banner">
                        <CheckCircle2 size={20} strokeWidth={1.85} />
                        <div>
                          <strong>
                            Exception resolved · simulated validation passed.
                          </strong>
                          <p>
                            1. Human approval recorded → 2. Local draft updated
                            → 3. Simulated revalidation passed (no government
                            submission).
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="panel-body bordered actions">
                    <button onClick={() => go("investigation")}>
                      Return to investigation
                    </button>
                    {current.status === "Ready for review" && (
                      <>
                        <button
                          onClick={() => decide("Recommendation rejected")}
                        >
                          Reject recommendation
                        </button>
                        <button
                          className="primary"
                          disabled={
                            !verified ||
                            !comments.trim() ||
                            result.investigation.corrections.some((c) =>
                              c.evidenceIds.some(
                                (id) => !current.reviewedEvidence.includes(id),
                              ),
                            )
                          }
                          onClick={apply}
                        >
                          <ClipboardCheck size={16} strokeWidth={1.85} />
                          Approve & revalidate draft
                        </button>
                      </>
                    )}
                    <button
                      className="secondary"
                      onClick={() => setAudit(selected)}
                    >
                      <Eye size={16} strokeWidth={1.85} />
                      View audit history
                    </button>
                  </div>
                </section>
              )}
            </div>
          )}

          {view === "history" && (
            <Panel
              title="Session audit register"
              subtitle="Includes open investigations, evidence requests, rejections, escalations, and resolved drafts"
            >
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Resolution method</th>
                      <th>Current outcome</th>
                      <th>Latest action & initiator</th>
                      <th className="numeric">Events</th>
                      <th className="actions-col">Audit record</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(session.cases)
                      .filter(([, c]) => c.events.length)
                      .map(([id, c]) => {
                        const lastEvt = c.events.at(-1);
                        const detail = lastEvt
                          ? summarizeAuditEvent(lastEvt)
                          : null;
                        return (
                          <tr
                            key={id}
                            className={
                              id === selected ? "selected-row" : undefined
                            }
                          >
                            <td>
                              <button
                                className="text-link invoice-id-link"
                                onClick={() => go("investigation", id)}
                              >
                                {id}
                              </button>
                            </td>
                            <td>
                              {c.result?.mode === "live"
                                ? "Live AI-assisted"
                                : c.result?.mode === "manual"
                                  ? "Manual"
                                  : c.result
                                    ? "Demo-assisted"
                                    : "Not completed"}
                            </td>
                            <td>
                              <Status value={c.status} />
                            </td>
                            <td>
                              {lastEvt ? (
                                <>
                                  <span>
                                    {lastEvt.action} ({lastEvt.actor})
                                  </span>
                                  {detail && <small>{detail}</small>}
                                </>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="numeric">{c.events.length}</td>
                            <td className="actions-col">
                              <div className="table-actions">
                                <button
                                  className="table-action action-primary"
                                  onClick={() => setAudit(id)}
                                >
                                  <Eye size={16} strokeWidth={1.85} />
                                  View
                                </button>
                                <button
                                  className="table-action"
                                  onClick={() =>
                                    download(`${id}-audit.json`, c.events)
                                  }
                                >
                                  <Download size={16} strokeWidth={1.85} />
                                  Export
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              {!Object.values(session.cases).some((c) => c.events.length) && (
                <div className="empty">
                  <FileText size={26} />
                  <p>
                    Your session audit trail is empty. Actual events will appear
                    here once you investigate an exception.
                  </p>
                  <div
                    className="actions"
                    style={{ justifyContent: "center", marginTop: 14 }}
                  >
                    <button
                      className="primary"
                      onClick={() => go("investigation", invoices[0].id)}
                    >
                      <FileSearch size={15} strokeWidth={1.85} />
                      Investigate first exception
                    </button>
                    <button
                      className="secondary"
                      onClick={() => setSampleAudit(true)}
                    >
                      <Eye size={15} strokeWidth={1.85} />
                      View illustrative audit example
                    </button>
                  </div>
                </div>
              )}
            </Panel>
          )}

          {view === "analytics" && (
            <>
              <div
                className="segmented"
                role="tablist"
                aria-label="Analytics view"
              >
                <button
                  role="tab"
                  aria-selected={analyticsView === "session"}
                  className={analyticsView === "session" ? "active" : ""}
                  onClick={() => setAnalyticsView("session")}
                >
                  Current demo session
                </button>
                <button
                  role="tab"
                  aria-selected={analyticsView === "research"}
                  className={analyticsView === "research" ? "active" : ""}
                  onClick={() => setAnalyticsView("research")}
                >
                  Actual usability research
                </button>
                <button
                  role="tab"
                  aria-selected={analyticsView === "illustrative"}
                  className={analyticsView === "illustrative" ? "active" : ""}
                  onClick={() => setAnalyticsView("illustrative")}
                >
                  Illustrative dashboard preview
                </button>
              </div>
              {analyticsView === "illustrative" ? (
                <IllustrativeDashboard />
              ) : analyticsView === "research" ? (
                <ResearchReportingPanel session={session} commit={commit} />
              ) : (
                <>
                  <section className="stats">
                    <Stat
                      label="Median resolution time"
                      value={duration(stats.medianMs)}
                      hint="Proposed pilot target: 60% reduction"
                    />
                    <Stat
                      label="Expert-reviewed accuracy"
                      value="Not measured"
                      hint="Proposed pilot target: at least 95%"
                    />
                    <Stat
                      label="Recommendation acceptance"
                      value={
                        stats.acceptance === null
                          ? "Not measured"
                          : `${stats.acceptance.toFixed(0)}%`
                      }
                      hint="Proposed pilot target: at least 70%"
                    />
                    <Stat
                      label="Human approval compliance"
                      value={
                        stats.compliance === null
                          ? "Not measured"
                          : `${stats.compliance.toFixed(0)}%`
                      }
                      hint="Proposed pilot target: 100%"
                    />
                  </section>
                  <section className="stats secondary">
                    <Stat
                      label="Investigations initiated / completed"
                      value={`${stats.started} / ${stats.completed}`}
                      hint="Local event counts"
                    />
                    <Stat
                      label="Rejected / escalated"
                      value={`${stats.rejected} / ${stats.escalated}`}
                      hint="Human decisions recorded"
                    />
                    <Stat
                      label="Median live AI latency"
                      value={duration(stats.latencyMs)}
                      hint="Measured live provider calls only"
                    />
                    <Stat
                      label="Model cost per investigation"
                      value="Not measured"
                      hint="No provider billing data connected"
                    />
                  </section>
                  <div className="two-columns">
                    <Panel
                      title="Manual versus assisted workflow"
                      subtitle="Completed local research tasks · descriptive results only"
                    >
                      <div className="panel-body">
                        {(["A", "B"] as const).map((v) => {
                          const trials = session.trials.filter(
                            (t) =>
                              t.variant === v &&
                              t.completedAt &&
                              t.completionStatus !== "abandoned",
                          );
                          return (
                            <div className="comparison-metric" key={v}>
                              <span>
                                {v === "A"
                                  ? "Manual investigation"
                                  : "Assisted investigation"}
                                <small>{trials.length} completed tasks</small>
                              </span>
                              <strong>
                                {duration(
                                  median(
                                    trials.map(
                                      (t) =>
                                        Date.parse(t.completedAt!) -
                                        Date.parse(t.startedAt),
                                    ),
                                  ),
                                )}
                              </strong>
                            </div>
                          );
                        })}
                        <p className="muted small">
                          Timing begins at task start and ends after successful
                          revalidation. Browser idle time is included.
                        </p>
                      </div>
                    </Panel>
                    <Panel
                      title="Exception resolution funnel"
                      subtitle="Unique invoices reaching each stage in this browser session"
                    >
                      <div className="panel-body funnel">
                        {[
                          [
                            "Detected (synthetic baseline)",
                            invoices.length,
                            "#667085",
                          ],
                          [
                            "Investigated",
                            Object.values(session.cases).filter((c) =>
                              c.events.some(
                                (e) => e.action === "Investigation completed",
                              ),
                            ).length,
                            "#498BE6",
                          ],
                          [
                            "Human reviewed",
                            Object.values(session.cases).filter((c) =>
                              c.events.some(
                                (e) => e.action === "Recommendation reviewed",
                              ),
                            ).length,
                            "#1890FF",
                          ],
                          ["Resolution confirmed", stats.resolved, "#1B2883"],
                        ].map(([label, value, color]) => (
                          <div key={String(label)}>
                            <span>
                              {label}
                              <b>{value}</b>
                            </span>
                            <div className="track">
                              <i
                                style={{
                                  width: `${(Number(value) / invoices.length) * 100}%`,
                                  background: String(color),
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </Panel>
                  </div>
                  <Panel
                    title="Automated fixture evaluation"
                    subtitle="Labelled synthetic outcomes · distinct from expert-reviewed AI accuracy"
                  >
                    <Evaluation />
                  </Panel>
                  <Panel
                    title="Metric definitions, pilot experiments & production prerequisites"
                    subtitle="Transparent governance for supervised evaluation"
                  >
                    <div className="panel-body">
                      <details>
                        <summary>How these metrics are calculated</summary>
                        <p>
                          Acceptance = approval events ÷ (approval + rejection
                          events). It is not accuracy. Resolution time = first
                          investigation start to first resolution per invoice;
                          the median uses resolved invoices only. Compliance =
                          resolved invoices with an earlier human approval ÷
                          resolved invoices. Live latency excludes manual and
                          demo responses. Counts reflect local audit events and
                          reset with this browser session.
                        </p>
                      </details>
                      <p>
                        <strong>Proposed experiment 1:</strong> technical
                        validation + manual investigation versus evidence-backed
                        assistance. Measure time, correctness, actions, and
                        assistance required.
                      </p>
                      <p>
                        <strong>Proposed experiment 2:</strong> explanations
                        alone versus explanations with editable correction
                        proposals. Measure time to correct resolution with
                        mandatory human sign-off.
                      </p>
                      <p>
                        <strong>
                          Future enterprise pilot requirements (not implemented
                          in synthetic prototype):
                        </strong>{" "}
                        authentication, RBAC, tenant isolation, approved data
                        handling & retention policies, secure ERP integration,
                        tax specialist evaluation, enterprise security review,
                        approved AI provider configuration, and operational
                        monitoring with rollback.
                      </p>
                      <small>
                        No pilot outcomes, expert accuracy, customer interviews,
                        or statistical significance are claimed.
                      </small>
                    </div>
                  </Panel>
                </>
              )}
            </>
          )}

          {view === "testing" && (
            <TestingWorkspace session={session} commit={commit} go={go} />
          )}

          <footer className="disclosure">
            Independent concept prototype for Masters India · Synthetic data.
            <button
              className="text-link about-trigger"
              onClick={() => setAbout(true)}
            >
              About this prototype
            </button>
          </footer>
        </main>
      </div>

      {source && (
        <aside
          ref={drawerRef}
          role="dialog"
          aria-modal="false"
          aria-label={`${source.id} · ${source.title}`}
          className="evidence-drawer"
        >
          <div className="dialog-head">
            <div>
              <h2>
                {source.id} · {source.title}
              </h2>
              <small>{source.source}</small>
            </div>
            <button aria-label="Close dialog" onClick={() => setSource(null)}>
              <X size={18} strokeWidth={1.85} />
            </button>
          </div>
          <div className="dialog-body">
            <span className="label label-neutral">
              Synthetic source · not a real enterprise record
            </span>
            <p>{source.note}</p>
            <dl className="source-values">
              {Object.entries(source.values).map(([k, v]) => (
                <div key={k}>
                  <dt>{fieldLabel[k as Field] || k}</dt>
                  <dd>{v || "Missing"}</dd>
                </div>
              ))}
            </dl>
            <p className="muted small" style={{ marginTop: 14 }}>
              Opening this source recorded an evidence-review audit event. Keep
              comparing against the left panel or close this drawer when done.
            </p>
          </div>
        </aside>
      )}

      <dialog
        ref={dialog}
        onCancel={closeDialog}
        onClick={(e) => {
          if (e.target === dialog.current) closeDialog();
        }}
      >
        <div className="dialog-head">
          <h2>
            {about
              ? "About this prototype"
              : sampleAudit
                ? "Illustrative audit example · synthetic sample"
                : reset
                  ? "Reset demo session"
                  : `Audit history · ${audit}`}
          </h2>
          <button aria-label="Close dialog" onClick={closeDialog}>
            <X size={18} strokeWidth={1.85} />
          </button>
        </div>
        <div className="dialog-body">
          {about ? (
            <AboutPrototype />
          ) : sampleAudit ? (
            <>
              <div className="banner">
                Illustrative sample only — never mixed with your genuine local
                session audit events.
              </div>
              <ol className="timeline">
                {illustrativeAudit.map((item, idx) => (
                  <li key={idx}>
                    <span className="timeline-dot" />
                    <h3>{item.action}</h3>
                    <small>
                      {item.actor} · Illustrative time {item.time}
                    </small>
                  </li>
                ))}
              </ol>
            </>
          ) : reset ? (
            <>
              <p>
                This clears local investigations, draft changes, audit events,
                and research tasks. Synthetic original invoices stay available.
              </p>
              <div className="actions">
                <button onClick={closeDialog}>Cancel</button>
                <button
                  className="destructive"
                  onClick={() => {
                    commit(initialSession());
                    closeDialog();
                    go("overview");
                    setNotice("Demo session reset.");
                  }}
                >
                  Reset local session
                </button>
              </div>
            </>
          ) : audit ? (
            <>
              <button
                className="secondary"
                onClick={() =>
                  download(
                    `${audit}-audit.json`,
                    caseFor(session, audit).events,
                  )
                }
              >
                <Download size={15} strokeWidth={1.85} />
                Export JSON
              </button>
              <ol className="timeline">
                {caseFor(session, audit).events.map((e) => {
                  const summary = summarizeAuditEvent(e);
                  return (
                    <li key={e.id}>
                      <span className="timeline-dot" />
                      <h3>{e.action}</h3>
                      <small>
                        {e.actor} · {new Date(e.timestamp).toLocaleString()}
                      </small>
                      {summary && (
                        <p className="muted" style={{ marginTop: 4 }}>
                          {summary}
                        </p>
                      )}
                      {Object.keys(e.metadata).length > 0 && (
                        <details>
                          <summary>Event details</summary>
                          <pre>{JSON.stringify(e.metadata, null, 2)}</pre>
                        </details>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          ) : null}
        </div>
      </dialog>
    </div>
  );
}

function Evaluation() {
  const [outcome, setOutcome] = useState<{
    passed: number;
    total: number;
    at: string;
  } | null>(null);
  return (
    <div className="panel-body row between wrap">
      <div>
        <h3
          className={
            outcome && outcome.passed === outcome.total ? "success" : undefined
          }
        >
          {outcome
            ? `${outcome.passed} / ${outcome.total} expected outcomes matched`
            : "Evaluation not run in this session"}
        </h3>
        <p className="muted">
          32 labelled cases · checks abstention and correction fields ·
          deterministic demo only
        </p>
        <small>
          {outcome
            ? `Run at ${outcome.at}. This checks fixture consistency, not live model or expert-reviewed accuracy.`
            : "Run the evaluation to compare actual demo outputs with the labelled dataset."}
        </small>
      </div>
      <button
        className="secondary"
        onClick={() => {
          let passed = 0;
          for (const e of evaluation) {
            const i = invoices.find((inv) => inv.id === e.invoiceId)!;
            try {
              const r = validateInvestigation(demoInvestigate(i), i);
              if (
                r.status === e.expectedStatus &&
                JSON.stringify(r.corrections.map((c) => c.field).sort()) ===
                  JSON.stringify([...e.expectedFields].sort())
              )
                passed++;
            } catch {
              /* A rejected output fails this case. */
            }
          }
          setOutcome({
            passed,
            total: evaluation.length,
            at: new Date().toLocaleTimeString(),
          });
        }}
      >
        Run fixture evaluation
      </button>
    </div>
  );
}
