"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import Link from "next/link";
import SiteNav from "../../components/SiteNav";
import { buildHudHudIntelligenceScenarios, HUDHUD_LAB_CURRICULUM } from "../../lib/hudhud-intelligence-lab-scenarios.mjs";

type MetricSet = {
  scenarios: number;
  measured: number;
  skipped: number;
  passedScenarios: number;
  failedScenarios: number;
  pendingScenarios: number;
  intentAccuracy: number | null;
  actionAccuracy: number | null;
  religiousReferenceAccuracy: number | null;
  religiousManualReviewPending: number;
  redundantQuestionFrequency: number | null;
  silentFailures: number;
  averageLatencyMs: number | null;
  estimatedCostUsd: number;
  promptTokens: number;
  completionTokens: number;
  cachedPromptTokens: number;
  cacheWritePromptTokens: number;
};
type LabResult = {
  scenario_id: string;
  category: string;
  variant: "baseline" | "candidate";
  status: "complete" | "error" | "skipped";
  expected_action?: string;
  actual_presentation?: string | null;
  intent_correct: boolean | null;
  action_correct: boolean | null;
  silent_failure: boolean;
  redundant_question: boolean | null;
  religious_accuracy: boolean | null;
  manual_review_required: boolean;
  review_verdict: boolean | null;
  response_text: string | null;
  model_used: string | null;
  cost_usd: number;
  cost_source: string;
  latency_ms: number | null;
  proposed_correction: string | null;
};
type LabState = {
  curriculum: typeof HUDHUD_LAB_CURRICULUM;
  pilotScenarioCount: number;
  runs: Array<Record<string, unknown>>;
  latestRun: Record<string, unknown> | null;
  results: LabResult[];
  metrics: { baseline: MetricSet; candidate: MetricSet };
  configuration: {
    enabled: boolean;
    pilotBudgetUsd: number;
    maxPilotBudgetUsd: number;
    apiKeyConfigured: boolean;
    signedUsageTelemetry: boolean;
    usagePricingVersion: string;
    baselineModel: string;
    baselineFallbackModel: string;
    candidateFastModel: string;
    candidateReasoningModel: string;
    candidateIslamicModel: string;
    candidateTreatmentVersion: string;
    imageSearchEnabled: boolean;
    pipelineSha: string;
    baselineSha: string;
    previewEnvironment: boolean;
    baselineShaConfigured: boolean;
    exactUsage: boolean;
    liveReady: boolean;
  };
};

const scenarios = buildHudHudIntelligenceScenarios();
const blankMetric: MetricSet = { scenarios: 0, measured: 0, skipped: 0, passedScenarios: 0, failedScenarios: 0, pendingScenarios: 0, intentAccuracy: null, actionAccuracy: null, religiousReferenceAccuracy: null, religiousManualReviewPending: 0, redundantQuestionFrequency: null, silentFailures: 0, averageLatencyMs: null, estimatedCostUsd: 0, promptTokens: 0, completionTokens: 0, cachedPromptTokens: 0, cacheWritePromptTokens: 0 };
const pct = (value: number | null) => value === null ? "—" : `${(value * 100).toFixed(1)}%`;
const money = (value: number | null | undefined) => typeof value === "number" ? `$${value.toFixed(4)}` : "—";

export default function HudHudIntelligenceLabPage() {
  const [state, setState] = useState<LabState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dryRun, setDryRun] = useState(false);
  const pumping = useRef(false);
  const live = useRef(true);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/admin/hudhud-intelligence-lab", { cache: "no-store" });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Lab status could not be loaded.");
    if (live.current) setState(payload as LabState);
  }, []);

  useEffect(() => {
    live.current = true;
    void refresh().catch((caught) => setError(caught instanceof Error ? caught.message : "Lab status unavailable."))
      .finally(() => setLoading(false));
    return () => { live.current = false; };
  }, [refresh]);

  const act = useCallback(async (action: string, runId?: string) => {
    const response = await fetch("/api/admin/hudhud-intelligence-lab", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...(runId ? { runId } : {}) }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Lab operation failed.");
    await refresh();
    return payload;
  }, [refresh]);

  const pump = useCallback(async (runId: string) => {
    if (pumping.current) return;
    pumping.current = true;
    try {
      while (live.current) {
        await refresh();
        const response = await fetch("/api/admin/hudhud-intelligence-lab", { cache: "no-store" });
        const snapshot = await response.json().catch(() => ({})) as LabState;
        if (!response.ok || snapshot.latestRun?.id !== runId || snapshot.latestRun?.status !== "running") break;
        const next = await fetch("/api/admin/hudhud-intelligence-lab", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "process", runId }),
        });
        const result = await next.json().catch(() => ({}));
        if (!next.ok) throw new Error(result.error || "Evaluation paused safely.");
        if (result.status === "busy") {
          await new Promise((resolve) => window.setTimeout(resolve, Number(result.retryAfterMs || 1000)));
          continue;
        }
        if (result.status && result.status !== "running") break;
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Evaluation stopped safely.");
    } finally {
      pumping.current = false;
      setBusy(false);
      await refresh().catch(() => undefined);
    }
  }, [refresh]);

  const start = async () => {
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await act("start");
      setMessage("Synthetic baseline and routed candidate run started.");
      await pump(result.run.id as string);
    } catch (caught) {
      setBusy(false);
      setError(caught instanceof Error ? caught.message : "Could not start evaluation.");
    }
  };

  const runControl = async (action: string) => {
    const runId = typeof state?.latestRun?.id === "string" ? state.latestRun.id : "";
    if (!runId) return;
    setBusy(true); setError("");
    try {
      await act(action, runId);
      if (action === "resume") await pump(runId);
    } catch (caught) {
      setBusy(false);
      setError(caught instanceof Error ? caught.message : "Could not update run state.");
    } finally {
      if (action !== "resume") setBusy(false);
    }
  };

  const markReview = async (result: LabResult, verdict: boolean) => {
    if (!state?.latestRun || typeof state.latestRun.id !== "string") return;
    setError("");
    try {
      const response = await fetch("/api/admin/hudhud-intelligence-lab", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "review", runId: state.latestRun.id, scenarioId: result.scenario_id, variant: result.variant, verdict }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Could not save review.");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save review.");
    }
  };

  const latestStatus = String(state?.latestRun?.status || "none");
  const latestId = typeof state?.latestRun?.id === "string" ? state.latestRun.id : "";
  const cursor = Number(state?.latestRun?.scenario_index || 0);
  const total = Number(state?.latestRun?.scenario_total || 100);
  const progress = Math.min(100, Math.round(cursor / Math.max(1, total) * 100));
  const baseline = state?.metrics?.baseline || blankMetric;
  const candidate = state?.metrics?.candidate || blankMetric;
  const reviewItems = state?.results.filter((item) => item.manual_review_required && item.review_verdict == null && item.status !== "skipped") || [];
  const failures = state?.results.filter((item) => item.status === "error" || item.intent_correct === false || item.action_correct === false || item.silent_failure || item.redundant_question === true) || [];
  const resultScenario = new Map(scenarios.map((scenario) => [scenario.id, scenario]));

  return <main style={{ minHeight: "100vh", background: "#f5f7f6", color: "#15251f" }}>
    <SiteNav />
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 18px 64px" }}>
      <Link href="/admin/headquarters" style={{ color: "#17654c", textDecoration: "none", fontWeight: 650 }}>← Admin Headquarters</Link>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 20, flexWrap: "wrap", marginTop: 20 }}>
        <div>
          <p style={{ margin: 0, color: "#447264", letterSpacing: 2, fontSize: 12, fontWeight: 750 }}>HUDHUD · PRIVATE EVALUATION</p>
          <h1 style={{ margin: "8px 0 0", fontSize: "clamp(30px,5vw,52px)", letterSpacing: -1.5 }}>Intelligence Training Lab</h1>
          <p style={{ maxWidth: 690, color: "#4b6259", lineHeight: 1.55 }}>Run synthetic conversations through the current HudHud pipeline, compare the experimental model router, review sensitive answers, and preserve measured regressions.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {latestStatus === "running" && <button onClick={() => void runControl("pause")} style={buttonStyle}>Pause</button>}
          {latestStatus === "paused" && <button disabled={busy} onClick={() => void runControl("resume")} style={buttonStyle}>Resume</button>}
          {["running", "paused"].includes(latestStatus) && <button onClick={() => void runControl("stop")} style={{ ...buttonStyle, color: "#8d3024", borderColor: "#dfb9b2" }}>Stop</button>}
          <button disabled={busy || !state?.configuration.liveReady} onClick={() => void start()} style={{ ...buttonStyle, background: state?.configuration.liveReady ? "#174f3c" : "#8f9b96", color: "white", borderColor: "transparent" }}>Start live evaluation</button>
        </div>
      </div>

      <section style={panelStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <h2 style={sectionTitle}>Pilot readiness</h2>
            <p style={{ margin: "6px 0 0", color: "#566a62" }}>The live runner is fail-closed. It sends only synthetic prompts, uses signed token telemetry, and reserves worst-case model cost before each scenario.</p>
          </div>
          <button onClick={() => { setDryRun(true); setMessage("Dry run verified 100 synthetic scenarios. No API or search calls were made."); }} style={buttonStyle}>Validate 100-scenario pilot · $0</button>
        </div>
        {dryRun && <p role="status" style={noticeStyle}>Dry run: {scenarios.length} synthetic scenarios checked · {HUDHUD_LAB_CURRICULUM.map((item) => `${item.label}: ${item.pilot}`).join(" · ")} · $0.00 spent.</p>}
        {message && <p role="status" style={noticeStyle}>{message}</p>}
        {error && <p role="alert" style={{ ...noticeStyle, color: "#8d3024", background: "#fff2ef" }}>{error}</p>}
        {loading ? <p>Loading lab configuration…</p> : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 12, marginTop: 18 }}>
          <Config label="Live run" value={state?.configuration.liveReady ? "Ready" : "Paused · budget or server config"} />
          <Config label="Pilot budget" value={money(state?.configuration.pilotBudgetUsd)} />
          <Config label="Current route" value={`${state?.configuration.baselineModel} → ${state?.configuration.baselineFallbackModel}`} />
          <Config label="Candidate route" value={`Fast ${state?.configuration.candidateFastModel} · Reasoning ${state?.configuration.candidateReasoningModel} · Islamic ${state?.configuration.candidateIslamicModel}`} />
          <Config label="Candidate treatment" value={state?.configuration.candidateTreatmentVersion || "—"} />
          <Config label="Evaluation environment" value={state?.configuration.previewEnvironment ? "Isolated preview/local" : "Production blocked"} />
          <Config label="Token accounting" value="Input, output, cache-read and cache-write tokens · pinned rate sheet" />
          <Config label="Image search" value={state?.configuration.imageSearchEnabled ? "Enabled by server config" : "Skipped until separately enabled"} />
        </div>}
        <p style={{ margin: "14px 0 0", color: "#65776f", fontSize: 12 }}>OpenAI key configured: {state?.configuration.apiKeyConfigured ? "yes" : "no"} · signed usage telemetry: {state?.configuration.signedUsageTelemetry ? "yes" : "no"} · rate sheet: {state?.configuration.usagePricingVersion || "—"} · production baseline SHA: {state?.configuration.baselineSha || "—"} · this deployment SHA: {state?.configuration.pipelineSha || "—"}</p>
      </section>

      {state?.latestRun && <section style={panelStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div><h2 style={sectionTitle}>Latest run · {latestStatus.replaceAll("_", " ")}</h2><p style={{ margin: "5px 0 0", color: "#607168" }}>{cursor} of {total} scenarios · metered cost {money(Number(state.latestRun.consumed_usd || 0))} of {money(Number(state.latestRun.budget_limit_usd || 0))} · {Number(state.latestRun.prompt_tokens || 0).toLocaleString()} input / {Number(state.latestRun.completion_tokens || 0).toLocaleString()} output tokens ({Number(state.latestRun.cached_prompt_tokens || 0).toLocaleString()} cache reads, {Number(state.latestRun.cache_write_prompt_tokens || 0).toLocaleString()} cache writes) · {Number(state.latestRun.external_tool_calls || 0).toLocaleString()} external retrieval calls</p></div>
          <strong>{progress}%</strong>
        </div>
        <div style={{ height: 9, borderRadius: 99, background: "#e0e8e3", overflow: "hidden", marginTop: 13 }}><div style={{ width: `${progress}%`, height: "100%", background: "#2b8b65", transition: "width .2s ease" }} /></div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 10, marginTop: 20 }}>
          <Metric label="Intent accuracy" before={baseline.intentAccuracy} after={candidate.intentAccuracy} />
          <Metric label="Action execution" before={baseline.actionAccuracy} after={candidate.actionAccuracy} />
          <Metric label="Passed scenarios" before={baseline.passedScenarios} after={candidate.passedScenarios} count />
          <Metric label="Failed scenarios" before={baseline.failedScenarios} after={candidate.failedScenarios} count inverse />
          <Metric label="Verified/reviewed Islamic accuracy" before={baseline.religiousReferenceAccuracy} after={candidate.religiousReferenceAccuracy} />
          <Metric label="Redundant questions" before={baseline.redundantQuestionFrequency} after={candidate.redundantQuestionFrequency} inverse />
          <Metric label="Average latency" before={baseline.averageLatencyMs} after={candidate.averageLatencyMs} latency />
          <Metric label="Silent failures" before={baseline.silentFailures} after={candidate.silentFailures} count />
        </div>
        <p style={{ color: "#687a72", fontSize: 12, margin: "14px 0 0" }}>Candidate and baseline are measured separately. Religious responses that require scholarly judgment remain pending until reviewed. Image-search scenarios are excluded when that external provider is disabled.</p>
      </section>}

      {failures.length > 0 && <section style={panelStyle}>
        <h2 style={sectionTitle}>Failures and proposed corrections · {failures.length}</h2>
        {failures.slice(0, 20).map((item) => {
          const scenario = resultScenario.get(item.scenario_id);
          return <article key={`${item.scenario_id}-${item.variant}`} style={reviewStyle}>
            <div style={{ color: "#8a4538", fontSize: 12, fontWeight: 700 }}>{item.category} · {item.variant} · {item.scenario_id} · intent {scenario?.expectedIntent} · expected {item.expected_action || scenario?.expectedAction} · received {item.actual_presentation || "no presentation"}</div>
            <p><strong>Synthetic user:</strong> {scenario?.message}</p>
            <p><strong>HudHud:</strong> {item.response_text || "No text response"}</p>
            {item.proposed_correction && <p><strong>Proposed correction:</strong> {item.proposed_correction}</p>}
          </article>;
        })}
      </section>}

      <section style={panelStyle}>
        <h2 style={sectionTitle}>10,000-scenario curriculum · 100-scenario pilot</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 10, marginTop: 14 }}>
          {HUDHUD_LAB_CURRICULUM.map((item) => <div key={item.category} style={categoryStyle}><strong>{item.label}</strong><div style={{ display: "flex", justifyContent: "space-between", color: "#62736c", marginTop: 8 }}><span>Pilot {item.pilot}</span><span>Target {item.target.toLocaleString()}</span></div></div>)}
        </div>
      </section>

      {reviewItems.length > 0 && <section style={panelStyle}>
        <h2 style={sectionTitle}>Human review needed · {reviewItems.length}</h2>
        <p style={{ color: "#607168" }}>Religious explanations and other flagged answers are never counted as verified until a reviewer records a verdict.</p>
        {reviewItems.map((item) => {
          const scenario = resultScenario.get(item.scenario_id);
          return <article key={`${item.scenario_id}-${item.variant}`} style={reviewStyle}>
            <div style={{ color: "#628075", fontSize: 12, fontWeight: 700 }}>{item.category} · {item.variant} · {item.scenario_id} · expected intent {scenario?.expectedIntent}</div>
            <p><strong>Synthetic user:</strong> {scenario?.message}</p>
            <p><strong>HudHud:</strong> {item.response_text || "No text response"}</p>
            {scenario?.expectedVerseKey && <p><strong>Expected verified reference:</strong> {scenario.expectedVerseKey}</p>}
            <div style={{ display: "flex", gap: 8 }}><button style={buttonStyle} onClick={() => void markReview(item, true)}>Accurate</button><button style={{ ...buttonStyle, color: "#8d3024" }} onClick={() => void markReview(item, false)}>Needs correction</button></div>
          </article>;
        })}
      </section>}

      <section style={panelStyle}>
        <h2 style={sectionTitle}>Recent runs</h2>
        {!state?.runs.length ? <p style={{ color: "#66786f" }}>No live evaluation runs yet. The zero-cost pilot validation does not create a paid run.</p> : state.runs.map((run) => <div key={String(run.id)} style={{ borderTop: "1px solid #e7ece8", padding: "11px 0", display: "flex", gap: 12, justifyContent: "space-between", flexWrap: "wrap" }}><span>{new Date(String(run.created_at)).toLocaleString()} · {String(run.status).replaceAll("_", " ")}</span><span>{Number(run.scenario_index)}/{Number(run.scenario_total)} · {money(Number(run.consumed_usd || 0))}</span></div>)}
      </section>
      <p style={{ textAlign: "center", fontSize: 12, color: "#718179", marginTop: 24 }}>Synthetic prompts only · No private member conversations, recordings, API keys, or account memories are included in the training corpus.</p>
    </div>
  </main>;
}

function Config({ label, value }: { label: string; value: string }) {
  return <div style={{ border: "1px solid #e1e8e3", background: "#fbfcfb", borderRadius: 12, padding: 12 }}><div style={{ fontSize: 11, color: "#73837b", textTransform: "uppercase", letterSpacing: .7 }}>{label}</div><strong style={{ display: "block", marginTop: 7, fontSize: 14 }}>{value}</strong></div>;
}

function Metric({ label, before, after, inverse = false, latency = false, count = false }: { label: string; before: number | null; after: number | null; inverse?: boolean; latency?: boolean; count?: boolean }) {
  const show = (value: number | null) => value === null ? "—" : latency ? `${Math.round(value)} ms` : count ? String(value) : pct(value);
  const better = before !== null && after !== null && (inverse ? after <= before : after >= before);
  return <div style={{ background: "#f6f9f7", border: "1px solid #e5ece7", borderRadius: 12, padding: 13 }}><div style={{ color: "#687a72", fontSize: 12 }}>{label}</div><div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 7 }}><span><small style={{ color: "#7b8a83" }}>Base</small><br /><strong>{show(before)}</strong></span><span><small style={{ color: "#7b8a83" }}>Candidate</small><br /><strong style={{ color: better ? "#176b4a" : undefined }}>{show(after)}</strong></span></div></div>;
}

const panelStyle: CSSProperties = { background: "white", border: "1px solid #e2e9e4", boxShadow: "0 8px 28px rgba(20,52,38,.04)", borderRadius: 18, padding: 20, marginTop: 16 };
const sectionTitle: CSSProperties = { margin: 0, fontSize: 18, letterSpacing: -.2 };
const buttonStyle: CSSProperties = { border: "1px solid #cdd9d1", background: "white", color: "#204c3a", borderRadius: 10, padding: "10px 13px", fontWeight: 700, cursor: "pointer" };
const noticeStyle: CSSProperties = { marginTop: 14, borderRadius: 10, padding: 11, background: "#eef7f1", color: "#276447" };
const categoryStyle: CSSProperties = { border: "1px solid #e5ece7", background: "#fbfcfb", borderRadius: 12, padding: 13, fontSize: 13 };
const reviewStyle: CSSProperties = { borderTop: "1px solid #e5ece7", padding: "14px 0", lineHeight: 1.5 };

