"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  FileCheck2,
  FileText,
  FlaskConical,
  History,
  Inbox,
  LayoutDashboard,
  Menu,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
  AlertCircle,
  BookOpen,
} from "lucide-react";
import {
  BarChart,
  Bar,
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
} from "@/lib/domain";
import { caseFor, approve, metrics, median } from "@/lib/session";
import { demoInvestigate, validate, validateInvestigation } from "@/lib/rules";

const STORAGE = "taxresolve.session.v1";
type View =
  | "overview"
  | "inbox"
  | "investigation"
  | "review"
  | "history"
  | "analytics"
  | "testing";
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
function Status({ value }: { value: string }) {
  return (
    <span
      className={`status ${value === "Resolved" ? "success" : value === "Escalated" || value === "Validation failed" ? "warning" : ""}`}
    >
      <i />
      {value}
    </span>
  );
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
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("All"),
    [owner, setOwner] = useState("All"),
    [status, setStatus] = useState("All"),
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
    [manualValue, setManualValue] = useState("");
  const ref = useRef(session),
    dialog = useRef<HTMLDialogElement>(null),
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
      }
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    if (source || audit || reset) dialog.current?.showModal();
    else dialog.current?.close();
  }, [source, audit, reset]);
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
    // Let native checkbox and React change handlers finish before updating session state.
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
    setTab("invoice");
    window.history.pushState(null, "", `#${v}/${id}`);
  };
  const invoice = invoices.find((i) => i.id === selected)!,
    current = caseFor(session, selected),
    result = current.result,
    stats = metrics(session),
    activeTrial = session.trials.findLast((t) => !t.completedAt);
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
  };
  const evidenceLinks = (ids: string[]) =>
    ids.map((id) => (
      <button
        className="evidence-link"
        key={id}
        onClick={() => {
          const e = invoice.evidence.find((e) => e.id === id);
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
  }
  function review() {
    if (!result) return;
    setChanges(
      Object.fromEntries(
        result.investigation.corrections.map((c) => [c.field, c.value]),
      ),
    );
    setComments("");
    setVerified(false);
    update(selected, (c) => ({
      ...c,
      events: [...c.events, event(selected, "Recommendation reviewed")],
    }));
    go("review");
  }
  function decide(action: "Recommendation rejected" | "Exception escalated") {
    update(selected, (c) => ({
      ...c,
      status: action === "Recommendation rejected" ? "Rejected" : "Escalated",
      events: [
        ...c.events,
        event(selected, action, "Human reviewer", {
          comment:
            comments || "Decision recorded from investigation workspace.",
        }),
      ],
    }));
    setNotice(
      action === "Recommendation rejected"
        ? "Recommendation rejected. The original record is unchanged."
        : "Exception escalated for specialist review.",
    );
  }
  function apply() {
    try {
      const s = approve(
        ref.current,
        invoice,
        {
          ...Object.fromEntries(
            result?.investigation.corrections.map((c) => [c.field, c.value]) ||
              [],
          ),
          ...changes,
        },
        comments,
        verified,
      );
      const success = caseFor(s, selected).status === "Resolved";
      const t = s.trials.findLast(
        (t) => !t.completedAt && t.invoiceId === selected,
      );
      if (t && success)
        s.trials = s.trials.map((x) =>
          x.id === t.id
            ? {
                ...x,
                completedAt: new Date().toISOString(),
                correct:
                  evaluation.find((e) => e.invoiceId === selected)
                    ?.expectedStatus === "ready_for_review",
                assistance:
                  x.assistance ||
                  (x.variant === "A" && result?.mode !== "manual"),
              }
            : x,
        );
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
  const filtered = invoices.filter(
    (i) =>
      `${i.id} ${i.customer} ${i.submitted.gstin}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (category === "All" || i.category === category) &&
      (owner === "All" || i.owner === owner) &&
      (status === "All" || caseFor(session, i.id).status === status),
  );
  const rows = (items: Invoice[]) => (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Invoice number / customer</th>
            <th>Invoice amount</th>
            <th>Exception category</th>
            <th>Resolution status</th>
            <th>Owner</th>
            <th>
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>
                <button
                  className="text-link strong"
                  onClick={() => go("investigation", i.id)}
                >
                  {i.id}
                </button>
                <small>{i.customer}</small>
              </td>
              <td className="numeric">{money(i.amountPaise)}</td>
              <td>{i.category}</td>
              <td>
                <Status value={caseFor(session, i.id).status} />
              </td>
              <td>{i.owner}</td>
              <td>
                <button
                  className="text-link"
                  onClick={() => go("investigation", i.id)}
                >
                  Investigate <ArrowRight size={14} />
                </button>
              </td>
            </tr>
          ))}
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
    setSource(null);
    setAudit(null);
    setReset(false);
  };
  if (!loaded) return <div className="boot">Loading exception workspace…</div>;
  return (
    <div className="app" onClickCapture={trackAction}>
      <a className="skip-link" href="#main">
        Skip to workspace
      </a>
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <div className="brand">
          <span className="brand-mark">
            <FileCheck2 size={20} />
          </span>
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
                <n.icon size={17} />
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
          <ShieldCheck size={17} />
          <p>
            Human decisions. Traceable actions.
            <small>Concept prototype · Synthetic data</small>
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
              <Menu size={19} />
            </button>
            <span className="organization">
              Fable Enterprises <span className="muted">/</span>{" "}
              <span className="muted">Demo workspace</span>
            </span>
          </div>
          <div className="row">
            <span className="environment">
              <i />
              {mode === "demo" ? "Demo environment" : "Live AI selected"}
            </span>
            <button className="text-link reset" onClick={() => setReset(true)}>
              <RotateCcw size={14} />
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
              Testing task {activeTrial.variant}:{" "}
              {activeTrial.variant === "A"
                ? "manual investigation"
                : "assisted investigation"}{" "}
              · {activeTrial.invoiceId}{" "}
              <button className="text-link" onClick={() => go("testing")}>
                View task
              </button>
            </div>
          )}
          {error && (
            <div role="alert" className="banner danger">
              <AlertCircle size={17} />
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
              <CheckCircle2 size={17} />
              {notice}
            </div>
          )}
          {!["investigation", "review"].includes(view) && (
            <div className="page-heading">
              <div>
                <h1>{title}</h1>
                <p>
                  {view === "overview"
                    ? "Triage, investigate, and resolve blocked e-invoices across your organization."
                    : view === "inbox"
                      ? "Review failed e-invoices and prioritize evidence-backed resolutions."
                      : view === "analytics"
                        ? "Operational outcomes from your local session, with transparent measurement."
                        : view === "history"
                          ? "A traceable record of investigations, human decisions, and validation outcomes."
                          : "Compare manual and assisted workflows using comparable synthetic tasks."}
                </p>
              </div>
              {view === "overview" ? (
                <button className="primary" onClick={() => go("inbox")}>
                  Open exception inbox <ArrowRight size={16} />
                </button>
              ) : view === "history" ? (
                <button
                  onClick={() =>
                    download(
                      "taxresolve-audit.json",
                      Object.values(session.cases).flatMap((c) => c.events),
                    )
                  }
                >
                  <Download size={15} />
                  Export audit log
                </button>
              ) : view === "inbox" ? (
                <button
                  onClick={() => {
                    const csv = [
                      "Invoice,Customer,Amount INR,Category,Status",
                      ...filtered.map((i) =>
                        [
                          i.id,
                          i.customer,
                          i.amountPaise / 100,
                          i.category,
                          caseFor(session, i.id).status,
                        ]
                          .map((v) => `"${String(v).replaceAll('"', '""')}"`)
                          .join(","),
                      ),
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
                  <Download size={15} />
                  Export CSV
                </button>
              ) : (
                <span className="label">Local session · Synthetic records</span>
              )}
            </div>
          )}
          {view === "overview" && (
            <>
              <section className="stats">
                <Stat
                  label="Open exceptions"
                  value={invoices.length - stats.resolved}
                  hint="Synthetic invoice queue"
                />
                <Stat
                  label="Awaiting review"
                  value={
                    Object.values(session.cases).filter(
                      (c) => c.status === "Ready for review",
                    ).length
                  }
                  hint="Findings ready for sign-off"
                />
                <Stat
                  label="Resolved this session"
                  value={stats.resolved}
                  hint="Simulated revalidation passed"
                />
                <Stat
                  label="Median resolution time"
                  value={duration(stats.medianMs)}
                  hint="From local session events"
                />
              </section>
              <Panel
                title="Needs your attention"
                subtitle="Blocked invoices, prioritized for investigation"
                action={
                  <button className="text-link" onClick={() => go("inbox")}>
                    View all exceptions <ArrowRight size={14} />
                  </button>
                }
              >
                {rows(
                  invoices
                    .filter((i) => caseFor(session, i.id).status !== "Resolved")
                    .slice(0, 5),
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
                          { name: "Investigated", count: stats.completed },
                          { name: "Reviewed", count: stats.reviewed },
                          { name: "Resolved", count: stats.resolved },
                        ]}
                      >
                        <CartesianGrid vertical={false} stroke="#e2e8f0" />
                        <XAxis
                          dataKey="name"
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="count"
                          fill="#087EAA"
                          maxBarSize={42}
                          radius={[3, 3, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Panel>
                <Panel
                  title="Exception breakdown"
                  subtitle="Open synthetic queue by root cause"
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
              <section className="filters" aria-label="Filter exceptions">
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
                    "Validation failed",
                    "Service unavailable",
                    "Manual investigation",
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </section>
              <section className="panel">
                {rows(filtered.slice(page * 8, page * 8 + 8))}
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
                      onClick={() => setPage((p) => p - 1)}
                    >
                      <ChevronLeft size={14} />
                      Previous
                    </button>
                    <button
                      disabled={(page + 1) * 8 >= filtered.length}
                      onClick={() => setPage((p) => p + 1)}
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
              <div className="queue-nav">
                <button className="text-link" onClick={() => go("inbox")}>
                  <Inbox size={15} />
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
                <Status value={current.status} />
              </section>
              <div className="investigation-grid">
                <div className="stack">
                  <Panel
                    title="Evidence comparison"
                    subtitle="Submitted fields against available source records"
                    action={<span className="label">Read-only original</span>}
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
                            .map((f) => (
                              <tr
                                key={f}
                                className={
                                  invoice.submitted[f] !==
                                  invoice.masters[0]?.values[f]
                                    ? "mismatch"
                                    : ""
                                }
                              >
                                <td>
                                  {f === "totalPaise"
                                    ? "Invoice total (INR)"
                                    : fieldLabel[f]}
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
                            ))}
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
                              <dt>Document reference</dt>
                              <dd>{invoice.submitted.documentReference}</dd>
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
                            No customer master is available. Escalate for
                            supporting evidence.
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
                            Simulated business rule. Not a government validation
                            response.
                          </small>
                        </>
                      )}
                    </div>
                  </Panel>
                  <Panel
                    title="Deterministic validation"
                    subtitle="Simulated rules · monetary calculations use integer paise"
                  >
                    <div className="panel-body finding-list">
                      {validate(
                        invoice,
                        current.draft || invoice.submitted,
                      ).map((f, i) => (
                        <div key={i}>
                          <AlertCircle size={15} />
                          <p>{f.message}</p>
                        </div>
                      ))}
                      {validate(invoice, current.draft || invoice.submitted)
                        .length === 0 && (
                        <p className="success">
                          All simulated checks passed on the local draft.
                        </p>
                      )}
                    </div>
                  </Panel>
                </div>
                <Panel
                  title="Investigation findings"
                  action={
                    <span className="label">
                      {result?.mode === "live"
                        ? "Live AI"
                        : result?.mode === "manual"
                          ? "Manual"
                          : "Demo"}
                    </span>
                  }
                >
                  {busy ? (
                    <div role="status" className="panel-body progress">
                      <Clock3 size={24} />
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
                          Identified discrepancy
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
                          </div>
                        ))}
                      </div>
                      <div className="panel-body bordered">
                        <h3>Verification & limitations</h3>
                        {[
                          ...result.investigation.verificationRequirements,
                          ...result.investigation.limitations,
                        ].map((t) => (
                          <p className="check-line" key={t}>
                            <ShieldCheck size={14} />
                            {t}
                          </p>
                        ))}
                        {result.investigation.escalationReason && (
                          <p className="warning">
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
                              Review correction <ArrowRight size={15} />
                            </button>
                          )}
                        {current.status !== "Resolved" && (
                          <>
                            <button
                              onClick={() => decide("Exception escalated")}
                            >
                              Escalate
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
                          View audit history
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="panel-body">
                      <div className="investigation-intro">
                        <FileCheck2 size={30} />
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
                        Investigate exception <ArrowRight size={15} />
                      </button>
                      <p className="muted small">
                        {mode === "demo"
                          ? "A clearly labelled example investigation. No model or external service is used."
                          : "Uses only this synthetic record. Availability depends on server configuration."}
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
                          <button
                            onClick={saveManual}
                            disabled={!manualValue.trim()}
                          >
                            Save manual proposal
                          </button>
                        </>
                      ) : (
                        <button className="text-link" onClick={startManual}>
                          Continue manually
                        </button>
                      )}
                      {!result && (
                        <button
                          className="text-link space-left"
                          onClick={() => decide("Exception escalated")}
                        >
                          Escalate
                        </button>
                      )}
                    </div>
                  )}
                </Panel>
              </div>
            </>
          )}
          {view === "review" && (
            <div className="review-container">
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
                      <ShieldCheck size={18} />
                      Approval updates a local draft only. No government
                      submission occurs.
                    </div>
                    {result.investigation.corrections.map((c) => (
                      <div className="review-field" key={c.field}>
                        <div>
                          <small>Original {fieldLabel[c.field]}</small>
                          <p className="old-value">
                            {invoice.submitted[c.field] || "Missing"}
                          </p>
                          <small>Preserved in original invoice</small>
                        </div>
                        <div>
                          <label>
                            {fieldLabel[c.field]} — corrected value
                            <input
                              aria-label={`Corrected ${fieldLabel[c.field]}`}
                              value={changes[c.field] ?? c.value}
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
                          <small>
                            Supporting evidence {evidenceLinks(c.evidenceIds)}
                          </small>
                        </div>
                      </div>
                    ))}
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
                    {current.status === "Validation failed" && (
                      <div className="banner danger">
                        <div>
                          <h3>Simulated validation failed</h3>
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
                      <div className="banner">
                        <CheckCircle2 size={20} />
                        Exception resolved · simulated validation passed.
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
                          Approve & revalidate draft
                        </button>
                      </>
                    )}
                    <button onClick={() => setAudit(selected)}>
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
              subtitle="Includes open investigations, rejected recommendations, escalations, and resolved drafts"
            >
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Resolution method</th>
                      <th>Current outcome</th>
                      <th>Events</th>
                      <th>Audit record</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(session.cases)
                      .filter(([, c]) => c.events.length)
                      .map(([id, c]) => (
                        <tr key={id}>
                          <td>
                            <button
                              className="text-link"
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
                          <td>{c.events.length}</td>
                          <td>
                            <button
                              className="text-link"
                              onClick={() => setAudit(id)}
                            >
                              View audit <ArrowRight size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {!Object.values(session.cases).some((c) => c.events.length) && (
                <Empty>
                  Your audit trail will appear when you investigate an
                  exception.
                </Empty>
              )}
            </Panel>
          )}
          {view === "analytics" && (
            <>
              <section className="stats">
                <Stat
                  label="Median resolution time"
                  value={duration(stats.medianMs)}
                  hint="Pilot target: 60% reduction"
                />
                <Stat
                  label="Expert-reviewed accuracy"
                  value="Not measured"
                  hint="Pilot target: at least 95%"
                />
                <Stat
                  label="Recommendation acceptance"
                  value={
                    stats.acceptance === null
                      ? "Not measured"
                      : `${stats.acceptance.toFixed(0)}%`
                  }
                  hint="Pilot target: at least 70%"
                />
                <Stat
                  label="Human approval compliance"
                  value={
                    stats.compliance === null
                      ? "Not measured"
                      : `${stats.compliance.toFixed(0)}%`
                  }
                  hint="Pilot target: 100%"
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
                  hint="Live provider calls only"
                />
                <Stat
                  label="Cost per investigation"
                  value="Not measured"
                  hint="No provider billing data"
                />
              </section>
              <div className="two-columns">
                <Panel
                  title="Manual versus assisted workflow"
                  subtitle="Completed local testing tasks · descriptive results only"
                >
                  <div className="panel-body">
                    {(["A", "B"] as const).map((v) => {
                      const trials = session.trials.filter(
                        (t) => t.variant === v && t.completedAt,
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
                      ["Detected (synthetic baseline)", invoices.length],
                      [
                        "Investigated",
                        Object.values(session.cases).filter((c) =>
                          c.events.some(
                            (e) => e.action === "Investigation completed",
                          ),
                        ).length,
                      ],
                      [
                        "Human reviewed",
                        Object.values(session.cases).filter((c) =>
                          c.events.some(
                            (e) => e.action === "Recommendation reviewed",
                          ),
                        ).length,
                      ],
                      ["Resolution confirmed", stats.resolved],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <span>
                          {label}
                          <b>{value}</b>
                        </span>
                        <div className="track">
                          <i
                            style={{
                              width: `${(Number(value) / invoices.length) * 100}%`,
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
                subtitle="Labelled synthetic outcomes · independent of recommendation acceptance"
              >
                <Evaluation />
              </Panel>
              <Panel title="Metric definitions & pilot experiments">
                <div className="panel-body">
                  <details>
                    <summary>How these metrics are calculated</summary>
                    <p>
                      Acceptance = approval events ÷ (approval + rejection
                      events). It is not accuracy. Resolution time = first
                      investigation start to first resolution per invoice; the
                      median uses resolved invoices only. Compliance = resolved
                      invoices with an earlier human approval ÷ resolved
                      invoices. Live latency excludes manual and demo responses.
                      Counts reflect local audit events and reset with this
                      browser session.
                    </p>
                  </details>
                  <p>
                    <strong>Proposed experiment 1:</strong> technical validation
                    + manual investigation versus evidence-backed assistance.
                    Measure time, correctness, actions, and assistance required.
                  </p>
                  <p>
                    <strong>Proposed experiment 2:</strong> explanations alone
                    versus explanations with editable correction proposals.
                    Measure time to correct resolution with mandatory human
                    sign-off.
                  </p>
                  <small>
                    No pilot outcomes, expert accuracy, customer interviews, or
                    statistical significance are claimed.
                  </small>
                </div>
              </Panel>
            </>
          )}
          {view === "testing" && (
            <Testing session={session} commit={commit} go={go} />
          )}
          <footer className="disclosure">
            Independent concept prototype for Masters India · Synthetic data.
          </footer>
        </main>
      </div>
      <dialog
        ref={dialog}
        onCancel={closeDialog}
        onClick={(e) => {
          if (e.target === dialog.current) closeDialog();
        }}
      >
        <div className="dialog-head">
          <h2>
            {reset
              ? "Reset demo session"
              : source
                ? `${source.id} · ${source.title}`
                : `Audit history · ${audit}`}
          </h2>
          <button aria-label="Close dialog" onClick={closeDialog}>
            <X size={18} />
          </button>
        </div>
        <div className="dialog-body">
          {reset ? (
            <>
              <p>
                This clears local investigations, draft changes, audit events,
                and testing feedback. Synthetic original invoices stay
                available.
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
          ) : source ? (
            <>
              <span className="label">
                Synthetic source · not a real enterprise record
              </span>
              <p>{source.source}</p>
              <p>{source.note}</p>
              <dl className="source-values">
                {Object.entries(source.values).map(([k, v]) => (
                  <div key={k}>
                    <dt>{fieldLabel[k as Field] || k}</dt>
                    <dd>{v || "Missing"}</dd>
                  </div>
                ))}
              </dl>
              <p className="muted small">
                Opening this source records an evidence-review event. Verify its
                contents before confirming approval.
              </p>
            </>
          ) : audit ? (
            <>
              <button
                onClick={() =>
                  download(
                    `${audit}-audit.json`,
                    caseFor(session, audit).events,
                  )
                }
              >
                <Download size={15} />
                Export JSON
              </button>
              <ol className="timeline">
                {caseFor(session, audit).events.map((e) => (
                  <li key={e.id}>
                    <span className="timeline-dot" />
                    <h3>{e.action}</h3>
                    <small>
                      {e.actor} · {new Date(e.timestamp).toLocaleString()}
                    </small>
                    {Object.keys(e.metadata).length > 0 && (
                      <details>
                        <summary>Event details</summary>
                        <pre>{JSON.stringify(e.metadata, null, 2)}</pre>
                      </details>
                    )}
                  </li>
                ))}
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
        <h3>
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
            ? `Run at ${outcome.at}. This does not measure live model or expert-reviewed accuracy.`
            : "Run the evaluation to compare actual demo outputs with the labelled dataset."}
        </small>
      </div>
      <button
        onClick={() => {
          let passed = 0;
          for (const e of evaluation) {
            const i = invoices.find((i) => i.id === e.invoiceId)!;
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
function Testing({
  session,
  commit,
  go,
}: {
  session: Session;
  commit: (s: Session) => void;
  go: (v: View, id?: string) => void;
}) {
  const [feedback, setFeedback] = useState<Record<string, string>>({}),
    [saved, setSaved] = useState(false);
  const active = session.trials.findLast((t) => !t.completedAt),
    last = session.trials.at(-1);
  function start() {
    const first =
      session.trials.length === 0
        ? crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 0
          ? "A"
          : "B"
        : session.trials.at(-1)!.variant === "A"
          ? "B"
          : "A";
    const candidate = invoices.filter(
      (i) =>
        i.category === "Recipient GSTIN discrepancy" &&
        !session.trials.some((t) => t.invoiceId === i.id) &&
        !session.cases[i.id]?.events.length,
    )[0];
    if (!candidate) return;
    commit({
      ...session,
      trials: [
        ...session.trials,
        {
          id: crypto.randomUUID(),
          variant: first,
          invoiceId: candidate.id,
          startedAt: new Date().toISOString(),
          actions: 0,
          assistance: false,
        },
      ],
    });
    go("investigation", candidate.id);
  }
  return (
    <>
      <div className="two-columns">
        <Panel
          title="A · Traditional manual workflow"
          subtitle="Technical validation message and source records"
        >
          <div className="panel-body">
            <p>
              Find the recipient identifier discrepancy, inspect the customer
              record, enter a manual correction, and complete human approval.
            </p>
          </div>
        </Panel>
        <Panel
          title="B · Evidence-backed assistance"
          subtitle="The same issue on a different synthetic invoice"
        >
          <div className="panel-body">
            <p>
              Run a labelled demo or live investigation, inspect the cited
              evidence, review the proposal, and complete human approval.
            </p>
          </div>
        </Panel>
      </div>
      <Panel
        title="Task session"
        subtitle="Randomized first variant, then alternating order"
      >
        <div className="panel-body">
          <p>
            Use the customer master to correct the recipient identifier. Stop
            when simulated validation confirms resolution. No personal
            information is collected.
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
                  I required assistance
                </label>
                <button
                  onClick={() =>
                    commit({
                      ...session,
                      trials: session.trials.map((t) =>
                        t.id === active.id
                          ? {
                              ...t,
                              completedAt: new Date().toISOString(),
                              correct: false,
                            }
                          : t,
                      ),
                    })
                  }
                >
                  End incomplete task
                </button>
              </>
            ) : (
              <button
                className="primary"
                onClick={start}
                disabled={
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
            <button
              onClick={() =>
                download("anonymous-testing-summary.json", {
                  disclosure:
                    "Local descriptive demo sessions, not a statistically significant A/B experiment.",
                  trials: session.trials,
                })
              }
            >
              <Download size={15} />
              Export anonymous summary
            </button>
          </div>
          <p className="muted small">
            Four comparable recipient-identifier tasks are available per reset.
            Start time, completion time, click actions, deterministic
            correctness, and assistance are recorded. Keyboard text entry is not
            counted as an action.
          </p>
        </div>
      </Panel>
      <Panel title="Recorded tasks">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Variant</th>
                <th>Invoice</th>
                <th>Time</th>
                <th>Actions</th>
                <th>Correct</th>
                <th>Assistance</th>
              </tr>
            </thead>
            <tbody>
              {session.trials.map((t) => (
                <tr key={t.id}>
                  <td>{t.variant}</td>
                  <td>{t.invoiceId}</td>
                  <td>
                    {t.completedAt
                      ? duration(
                          Date.parse(t.completedAt) - Date.parse(t.startedAt),
                        )
                      : "In progress"}
                  </td>
                  <td>{t.actions}</td>
                  <td>
                    {t.correct === undefined
                      ? "Not measured"
                      : t.correct
                        ? "Yes"
                        : "No"}
                  </td>
                  <td>{t.assistance ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!session.trials.length && (
          <Empty>No testing tasks have been recorded.</Empty>
        )}
      </Panel>
      {last?.completedAt && (
        <Panel title="Optional anonymous feedback">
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
            {[
              "Was the issue understandable?",
              "Was the evidence sufficient?",
              "Did you trust the recommendation?",
            ].map((q) => (
              <label key={q}>
                {q}
                <select
                  value={feedback[q] || ""}
                  onChange={(e) => {
                    setSaved(false);
                    setFeedback({ ...feedback, [q]: e.target.value });
                  }}
                >
                  <option value="">Prefer not to answer</option>
                  <option>Yes</option>
                  <option>Partly</option>
                  <option>No</option>
                </select>
              </label>
            ))}
            {["What was difficult?", "What would improve the experience?"].map(
              (q) => (
                <label key={q}>
                  {q}
                  <textarea
                    maxLength={1000}
                    value={feedback[q] || ""}
                    onChange={(e) => {
                      setSaved(false);
                      setFeedback({ ...feedback, [q]: e.target.value });
                    }}
                  />
                </label>
              ),
            )}
            <small>
              Please do not enter personal or financial information.
            </small>
            <button type="submit">Save feedback</button>
            {saved && <p role="status">Feedback saved locally.</p>}
          </form>
        </Panel>
      )}
    </>
  );
}
