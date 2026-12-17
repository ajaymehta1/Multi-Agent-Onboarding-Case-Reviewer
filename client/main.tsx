import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  History,
  PanelsTopLeft,
  FlaskConical,
  ChevronDown,
  Play,
  UserRoundCheck,
  FileCheck2,
  ScanFace,
  ShieldCheck,
  Workflow,
  Check,
  Clock3,
  FileText,
  ChevronRight,
  CircleCheck,
  TriangleAlert,
  GitBranch,
  Users,
  ArrowUpRight,
  IdCard,
  MapPin,
  BriefcaseBusiness,
  CalendarDays,
} from "lucide-react";
import {
  agentNames,
  type Report,
  type Profile,
  type Mode,
} from "../shared/types";
import "@fontsource-variable/inter";
import "./style.css";
async function api<T>(path: string, data?: unknown): Promise<T> {
  const response = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (!response.ok)
    throw Error("Request failed. Refresh to load the latest review.");
  return response.json();
}
function App() {
  const [cases, setCases] = useState<Profile[]>([]),
    [runs, setRuns] = useState<Report[]>([]),
    [selected, select] = useState(""),
    [mode, setMode] = useState<Mode>("approval"),
    [history, showHistory] = useState(false),
    [trace, showTrace] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [runId, setRun] = useState("");
  function open(r: Report) {
    select(r.profile.id);
    setRun(r.id);
    setMode(r.mode);
    showTrace(false);
    showHistory(false);
  }
  useEffect(() => {
    api<{ cases: Profile[]; runs: Report[] }>("state")
      .then((s) => {
        setCases(s.cases);
        setRuns(s.runs);
        open(s.runs[0]);
      })
      .catch(() => setError("Cannot load cases. Please reload."));
  }, []);
  const run = runs.find((r) => r.id === runId),
    p = run?.profile ?? cases.find((c) => c.id === selected);
  async function submit(decision?: string) {
    setBusy(true);
    setError("");
    try {
      const result = await api<Report>(
        decision ? "action" : "review",
        decision ? { id: runId, decision } : { id: selected, mode },
      );
      setRuns((old) =>
        decision
          ? old.map((r) => (r.id === result.id ? result : r))
          : [result, ...old],
      );
      open(result);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  if (!p) return <main>{error || "Loading cases…"}</main>;
  const ok = run?.result.verdict === "Approve";
  return (
    <>
      <header>
        <nav>
          <strong>
            <Layers size={27} strokeWidth={2.7} />
            Relay
          </strong>
          <button
            className={!history ? "active" : ""}
            onClick={() => showHistory(false)}
          >
            <PanelsTopLeft />
            Workspace
          </button>
          <button
            className={history ? "active" : ""}
            onClick={() => showHistory(true)}
          >
            <History />
            History
          </button>
          <small className="synthetic">
            <FlaskConical />
            Synthetic data
          </small>
          <b className="avatar">JD</b>
        </nav>
      </header>
      <main>
        {error && <p role="alert">{error}</p>}
        {history ? (
          <>
            <h1>Review history</h1>
            <article>
              {runs.map((r) => (
                <button className="record" key={r.id} onClick={() => open(r)}>
                  <b>{r.profile.name}</b>
                  <span>{r.profile.id}</span>
                  {new Date(r.trace[0].at).toLocaleString()}
                  <b>{r.result.verdict}</b>
                  {r.gate}
                  <ChevronRight />
                </button>
              ))}
            </article>
          </>
        ) : (
          <>
            <section className="heading">
              <h1>Onboarding review</h1>
              <label>
                <UserRoundCheck />
                {mode === "approval"
                  ? "Human approval required"
                  : "Review only on exception"}
                <ChevronDown />
                <select
                  aria-label="Autonomy mode"
                  value={mode}
                  disabled={busy}
                  onChange={(e) => {
                    setMode(e.target.value as Mode);
                    setRun("");
                  }}
                >
                  <option value="approval">Human approval required</option>
                  <option value="exceptions">Review only on exception</option>
                </select>
              </label>
              <button
                className="primary"
                disabled={busy}
                onClick={() => submit()}
              >
                <Play fill="currentColor" size={15} />
                {busy ? "Processing…" : "Run review"}
              </button>
            </section>
            <div className="grid">
              <article className="profile">
                <div className="between">
                  <h2>Case details</h2>
                  <label className="picker">
                    {p.id}
                    <ChevronDown />
                    <select
                      aria-label="Select case"
                      value={selected}
                      disabled={busy}
                      onChange={(e) => {
                        const id = e.target.value;
                        select(id);
                        showTrace(false);
                        setRun(
                          runs.find(
                            (r) => r.profile.id === id && r.mode === mode,
                          )?.id || "",
                        );
                      }}
                    >
                      {cases.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id} · {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="person">
                  <b className="avatar">{p.name.split(" ").map((n) => n[0])}</b>
                  <div>
                    <h2>{p.name}</h2>Individual applicant
                  </div>
                </div>
                <h3>Customer profile</h3>
                {(
                  [
                    [
                      CalendarDays,
                      "Date of birth",
                      new Date(p.dob).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "UTC",
                      }),
                    ],
                    [IdCard, "Passport ID", p.documentId],
                    [MapPin, "Address", p.address],
                    [BriefcaseBusiness, "Employment", p.employment],
                    [Users, "Company", p.company],
                  ] as const
                ).map(([Icon, key, value]) => (
                  <div className="field" key={key}>
                    <Icon />
                    {key}
                    <b>{value}</b>
                  </div>
                ))}
                <hr />
                <h3>Supporting documents</h3>
                {["Passport", "Proof of address", "Payslip"].map((doc, i) => (
                  <div className="doc" key={doc}>
                    <FileText />
                    {doc}
                    {[p.documentId, p.proofAddress, p.payslip][i] ? (
                      <CircleCheck className="good" />
                    ) : (
                      <span>Missing</span>
                    )}
                  </div>
                ))}
                <hr />
                <h3>Risk indicators</h3>
                <div className="field">
                  Watchlist match<b>{p.watchlist ? "Yes" : "No"}</b>
                </div>
                <div className="field">
                  Confirmed forgery<b>{p.confirmedForgery ? "Yes" : "No"}</b>
                </div>
              </article>
              <div>
                {!run ? (
                  <article className="empty">
                    <Workflow size={42} />
                    <h2>Ready for review</h2>Run the review to see findings for{" "}
                    {p.name}.
                  </article>
                ) : (
                  <>
                    <article className={"hero " + run.result.verdict}>
                      <svg
                        className="waves"
                        viewBox="0 0 400 200"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        {Array.from({ length: 35 }, (_, i) => (
                          <path
                            key={i}
                            d={`M0 ${210 - i * 3} C180 ${240 - i * 7} 210 ${-110 + i * 10} 420 ${75 + i * 3}`}
                          />
                        ))}
                      </svg>
                      <h3>Final recommendation</h3>
                      <h1>
                        {ok ? <CircleCheck /> : <TriangleAlert />}
                        {run.result.verdict === "Refer"
                          ? "Manual review"
                          : run.result.verdict}
                      </h1>
                      <p>{run.result.summary}</p>
                      <div className="gate">
                        {run.gate === "Pending" ? (
                          <>
                            <Clock3 />
                            Awaiting human approval
                            <button
                              disabled={busy}
                              onClick={() => submit("Escalated")}
                            >
                              Escalate
                              <ArrowUpRight />
                            </button>
                            <button
                              className="primary"
                              disabled={busy}
                              onClick={() => submit("Accepted")}
                            >
                              <Check />
                              Accept recommendation
                            </button>
                          </>
                        ) : (
                          <>
                            <CircleCheck />
                            {run.gate === "Automatic"
                              ? "Automatically cleared · simulation"
                              : run.gate === "Accepted"
                                ? "Recommendation accepted"
                                : "Escalated for further review"}
                          </>
                        )}
                      </div>
                    </article>
                    <article key={run.id} className="findings">
                      <div className="tabs">
                        <button
                          className={!trace ? "active" : ""}
                          onClick={() => showTrace(false)}
                        >
                          <Workflow />
                          Agent findings <small>4</small>
                        </button>
                        <button
                          className={trace ? "active" : ""}
                          onClick={() => showTrace(true)}
                        >
                          <GitBranch />
                          Execution trace
                        </button>
                      </div>
                      {trace
                        ? run.trace.map((e, i) => (
                            <div key={i} className="event">
                              <time>{e.at.slice(11, 23)} UTC</time>
                              <div>
                                <b>{e.actor}</b>
                                <br />
                                {e.message}
                              </div>
                            </div>
                          ))
                        : [...run.checks, run.result].map((f, i) => {
                            const Icon = [
                              FileCheck2,
                              ScanFace,
                              ShieldCheck,
                              Workflow,
                            ][i];
                            return (
                              <details key={i}>
                                <summary>
                                  <span className={"icon i" + i}>
                                    <Icon size={22} />
                                  </span>
                                  <div>
                                    <b>{agentNames[i]} Agent</b>
                                    <p>
                                      {i === 3 && f.status !== "Unavailable"
                                        ? "Consolidated findings from 3 specialist agents."
                                        : f.summary}
                                    </p>
                                  </div>
                                  <small
                                    className={
                                      f.status === "Pass" ? "pass" : "flag"
                                    }
                                  >
                                    {i === 3 && f.status !== "Unavailable"
                                      ? "Complete"
                                      : f.status}
                                  </small>
                                  <ChevronDown />
                                </summary>
                                <ul>
                                  {f.evidence.map((x) => (
                                    <li key={x}>{x}</li>
                                  ))}
                                </ul>
                              </details>
                            );
                          })}
                    </article>
                    <footer>
                      <Clock3 />
                      Reviewed {new Date(run.trace[0].at).toLocaleString()} ·
                      Simulated actions only
                    </footer>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
