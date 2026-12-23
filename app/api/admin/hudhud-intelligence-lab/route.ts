import { createHash, createHmac, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "../../../../lib/stripe-unlocked";
import { createClient } from "../../../../utils/supabase/server";
import { getHudHudAccountAuthority } from "../../../../lib/server/hudhud-director-auth";
import {
  buildHudHudIntelligenceScenarios,
  HUDHUD_LAB_CURRICULUM,
} from "../../../lib/hudhud-intelligence-lab-scenarios.mjs";
import {
  calculateCostUsd,
  estimateMaximumCostUsd,
  gradeHudHudScenario,
  hudHudModelAttempts,
  HUDHUD_LAB_CANDIDATE_PROMPT,
  HUDHUD_LAB_MAX_PILOT_BUDGET_USD,
  HUDHUD_LAB_RATE_VERSION,
  HUDHUD_LAB_TREATMENT_VERSION,
  summarizeHudHudLabResults,
} from "../../../lib/hudhud-intelligence-lab.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
const RUN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_INPUT_TOKENS = 500_000;

type Variant = "baseline" | "candidate";
type LabProfile = "production" | "routed";
type Usage = { model: string; promptTokens: number; completionTokens: number; cachedPromptTokens: number; cacheWritePromptTokens: number; costUsd: number; costSource: "exact" | "reserved_estimate" | "none" };

async function currentAdmin() {
  const auth = await createClient();
  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user) return null;
  const authority = await getHudHudAccountAuthority(user.id);
  return authority.isOwner ? { user } : null;
}

function budgetSetting() {
  const configured = Number(process.env.HUDHUD_LAB_BUDGET_USD || 0);
  return Number.isFinite(configured) && configured > 0 && configured <= HUDHUD_LAB_MAX_PILOT_BUDGET_USD
    ? configured
    : 0;
}

function modelOptions() {
  return {
    productionModel: process.env.HUDHUD_REASONING_MODEL || "gpt-4.1",
    fallbackModel: process.env.HUDHUD_FALLBACK_MODEL || "gpt-4o",
    fastModel: process.env.HUDHUD_LAB_FAST_MODEL || "gpt-4o-mini",
    reasoningModel: process.env.HUDHUD_LAB_REASONING_MODEL || "gpt-6.1-terra",
    islamicModel: process.env.HUDHUD_LAB_ISLAMIC_MODEL || "gpt-6.1-terra",
  };
}

async function unavailableModels(options: ReturnType<typeof modelOptions>) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return Object.values(options);
  const models = [...new Set(Object.values(options))];
  const checks = await Promise.all(models.map(async (model) => {
    try {
      const response = await fetch(`https://api.openai.com/v1/models/${encodeURIComponent(model)}`, {
        headers: { Authorization: `Bearer ${key}` },
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      return response.ok ? null : model;
    } catch {
      return model;
    }
  }));
  return checks.filter((model): model is string => Boolean(model));
}

function profileFor(variant: Variant): LabProfile {
  return variant === "baseline" ? "production" : "routed";
}

function callsModel(scenario: ReturnType<typeof buildHudHudIntelligenceScenarios>[number]) {
  // These exact, direct requests are handled by verified local presentation
  // resolvers before the language model. Contextual confirmations still reserve
  // model capacity because their action may fail and fall through to chat.
  if (scenario.expectedAction === "show_verified_verse") return false;
  if (scenario.expectedAction === "show_images" && scenario.history.length === 0) return false;
  return true;
}

function scenarioReserve(scenario: ReturnType<typeof buildHudHudIntelligenceScenarios>[number]) {
  if (!callsModel(scenario)) return 0;
  const options = modelOptions();
  const all = ["baseline", "candidate"].map((variant) => {
    const attempt = hudHudModelAttempts(profileFor(variant as Variant), scenario.message, options);
    return [attempt.primary, attempt.fallback].filter(Boolean);
  });
  let reserve = 0;
  for (const models of all) {
    const amount = estimateMaximumCostUsd(models, MAX_INPUT_TOKENS);
    if (amount === null) return null;
    reserve += amount;
  }
  return reserve;
}

function telemetrySecret() {
  return process.env.HUDHUD_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

function telemetryHeaders(profile: LabProfile) {
  const secret = telemetrySecret();
  if (!secret) throw new Error("LAB_TELEMETRY_UNAVAILABLE");
  const signature = createHmac("sha256", secret)
    .update(`hudhud-intelligence-lab-v1:${profile}`)
    .digest("hex");
  return {
    "Content-Type": "application/json",
    "X-HudHud-Lab-Profile": profile,
    "X-HudHud-Lab-Signature": signature,
  };
}

function syntheticGuestCookie(runId: string, variant: Variant) {
  const secret = telemetrySecret();
  if (!secret) throw new Error("LAB_SESSION_UNAVAILABLE");
  const seed = createHmac("sha256", secret).update(`hudhud-lab-session:${runId}:${variant}`).digest("hex");
  const id = `${seed.slice(0, 8)}-${seed.slice(8, 12)}-4${seed.slice(13, 16)}-8${seed.slice(17, 20)}-${seed.slice(20, 32)}`;
  const signature = createHmac("sha256", secret).update(id).digest("hex");
  return `${id}.${signature}`;
}

function pipelineOrigin(request: NextRequest) {
  const previewUrl = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : null;
  const raw = process.env.HUDHUD_LAB_PIPELINE_URL || previewUrl || request.nextUrl.origin;
  const url = new URL(raw);
  const localHost = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && localHost)) {
    throw new Error("LAB_PIPELINE_URL_INVALID");
  }
  if (url.username || url.password) throw new Error("LAB_PIPELINE_URL_INVALID");
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL && url.hostname !== process.env.VERCEL_URL) {
    throw new Error("LAB_PIPELINE_URL_MUST_MATCH_PREVIEW");
  }
  return url.origin;
}

function toResultRow(runId: string, scenario: ReturnType<typeof buildHudHudIntelligenceScenarios>[number], variant: Variant, grade: ReturnType<typeof gradeHudHudScenario>, usage: Usage, latencyMs: number, status: "complete" | "error" | "skipped") {
  return {
    run_id: runId,
    scenario_id: scenario.id,
    category: scenario.category,
    variant,
    status,
    expected_intent: scenario.expectedIntent,
    expected_action: scenario.expectedAction,
    actual_presentation: grade.presentationKind,
    intent_correct: status === "skipped" ? null : grade.intentCorrect,
    action_correct: status === "skipped" ? null : grade.actionCorrect,
    silent_failure: status !== "skipped" && grade.silentFailure,
    redundant_question: status === "skipped" ? null : grade.redundantQuestion,
    religious_accuracy: status === "skipped" ? null : grade.religiousAccuracy,
    manual_review_required: grade.manualReviewRequired,
    response_text: grade.responseText,
    model_used: usage.model || null,
    prompt_tokens: usage.promptTokens,
    completion_tokens: usage.completionTokens,
    cached_prompt_tokens: usage.cachedPromptTokens,
    cache_write_prompt_tokens: usage.cacheWritePromptTokens,
    cost_usd: usage.costUsd,
    cost_source: usage.costSource,
    latency_ms: status === "skipped" ? null : latencyMs,
    image_count: grade.imageCount,
    match_count: grade.matchCount,
    verse_key: grade.verseKey,
    proposed_correction: grade.proposedCorrection,
  };
}

async function fetchVariant(origin: string, runId: string, scenario: ReturnType<typeof buildHudHudIntelligenceScenarios>[number], variant: Variant): Promise<{ payload: Record<string, unknown>; usage: Usage; latencyMs: number; ok: boolean }> {
  const profile = profileFor(variant);
  const attempts = hudHudModelAttempts(profile, scenario.message, modelOptions());
  const start = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35_000);
  try {
    const response = await fetch(new URL("/api/discover/ask", origin), {
      method: "POST",
      headers: { ...telemetryHeaders(profile), Cookie: `1muslim_discover_hudhud=${syntheticGuestCookie(runId, variant)}` },
      body: JSON.stringify({ message: scenario.message, history: scenario.history, responseLanguage: "en" }),
      cache: "no-store",
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
    const elapsed = Math.max(0, Math.round(performance.now() - start));
    const modelUsed = typeof payload.modelUsed === "string" ? payload.modelUsed : "";
    const telemetry = payload.labUsage && typeof payload.labUsage === "object" ? payload.labUsage as Record<string, unknown> : null;
    const attemptsUsed = Array.isArray(telemetry?.attempts) ? telemetry.attempts as Array<Record<string, unknown>> : [];
    const reserve = estimateMaximumCostUsd([attempts.primary, attempts.fallback].filter(Boolean), MAX_INPUT_TOKENS) || 0;
    if (modelUsed && !telemetry) {
      return {
        payload: { error: "Token usage telemetry was missing; the scenario was stopped safely." },
        usage: { model: modelUsed, promptTokens: 0, completionTokens: 0, cachedPromptTokens: 0, cacheWritePromptTokens: 0, costUsd: reserve, costSource: "reserved_estimate" },
        latencyMs: elapsed,
        ok: false,
      };
    }
    const promptTokens = attemptsUsed.reduce((sum, item) => sum + Math.max(0, Number(item.promptTokens) || 0), 0);
    const completionTokens = attemptsUsed.reduce((sum, item) => sum + Math.max(0, Number(item.completionTokens) || 0), 0);
    const cachedPromptTokens = attemptsUsed.reduce((sum, item) => sum + Math.max(0, Number(item.cachedTokens) || 0), 0);
    const cacheWritePromptTokens = attemptsUsed.reduce((sum, item) => sum + Math.max(0, Number(item.cacheWriteTokens) || 0), 0);
    const usedModel = typeof attemptsUsed.at(-1)?.model === "string" ? String(attemptsUsed.at(-1)?.model) : modelUsed;
    let amount: number | null = 0;
    for (const item of attemptsUsed) {
      const price = calculateCostUsd(String(item.model || ""), Number(item.promptTokens), Number(item.completionTokens), Number(item.cachedTokens || 0), Number(item.cacheWriteTokens || 0));
      if (price === null) { amount = null; break; }
      amount = (amount ?? 0) + price;
    }
    const incomplete = telemetry?.incomplete === true;
    if (incomplete || amount === null) {
      return { payload: incomplete ? payload : { error: "The model has no approved pilot price entry." }, usage: { model: usedModel, promptTokens, completionTokens, cachedPromptTokens, cacheWritePromptTokens, costUsd: reserve, costSource: "reserved_estimate" }, latencyMs: elapsed, ok: false };
    }
    return {
      payload,
      usage: { model: usedModel, promptTokens, completionTokens, cachedPromptTokens, cacheWritePromptTokens, costUsd: amount, costSource: attemptsUsed.length ? "exact" : "none" },
      latencyMs: elapsed,
      ok: response.ok && !payload.error,
    };
  } catch {
    const elapsed = Math.max(0, Math.round(performance.now() - start));
    const reserve = estimateMaximumCostUsd([attempts.primary, attempts.fallback].filter(Boolean), MAX_INPUT_TOKENS) || 0;
    return {
      payload: { error: "The synthetic request timed out or the pipeline was unavailable." },
      usage: { model: "", promptTokens: 0, completionTokens: 0, cachedPromptTokens: 0, cacheWritePromptTokens: 0, costUsd: reserve, costSource: "reserved_estimate" },
      latencyMs: elapsed,
      ok: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  try {
    const actor = await currentAdmin();
    if (!actor) return reply({ error: "Administrator access required." }, 403);
    const db = adminDb();
    const { data: runs, error: runsError } = await db.from("hudhud_intelligence_runs")
      .select("id,status,scenario_index,scenario_total,budget_limit_usd,reserved_usd,consumed_usd,cost_source,prompt_tokens,completion_tokens,cached_prompt_tokens,cache_write_prompt_tokens,external_tool_calls,baseline_model,candidate_model,baseline_sha,candidate_sha,candidate_fingerprint,error_code,created_at,started_at,finished_at,updated_at")
      .order("created_at", { ascending: false }).limit(20);
    if (runsError) return reply({ error: "Lab storage is not ready. Apply the additive HudHud lab migration." }, 503);
    const latest = runs?.[0] || null;
    let results: Record<string, unknown>[] = [];
    let baseline = summarizeHudHudLabResults([]);
    let candidate = summarizeHudHudLabResults([]);
    if (latest) {
      const { data, error } = await db.from("hudhud_intelligence_results")
        .select("scenario_id,category,variant,status,expected_action,actual_presentation,intent_correct,action_correct,silent_failure,redundant_question,religious_accuracy,manual_review_required,review_verdict,response_text,model_used,cost_source,proposed_correction,verse_key,prompt_tokens,completion_tokens,cached_prompt_tokens,cache_write_prompt_tokens,cost_usd,latency_ms")
        .eq("run_id", latest.id).order("created_at", { ascending: true }).limit(250);
      if (error) return reply({ error: "Lab results are temporarily unavailable." }, 503);
      results = (data || []) as Record<string, unknown>[];
      baseline = summarizeHudHudLabResults(results.filter((item) => item.variant === "baseline"));
      candidate = summarizeHudHudLabResults(results.filter((item) => item.variant === "candidate"));
    }
    const budgetUsd = budgetSetting();
    const options = modelOptions();
    const enabled = process.env.HUDHUD_LAB_ENABLED === "true";
    const keyConfigured = Boolean(process.env.OPENAI_API_KEY);
    const secretConfigured = Boolean(telemetrySecret());
    const previewEnvironment = process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview";
    const baselineShaConfigured = /^[a-f0-9]{40}$/i.test(process.env.HUDHUD_LAB_BASELINE_SHA || "");
    const response: Record<string, unknown> = {
      curriculum: HUDHUD_LAB_CURRICULUM,
      pilotScenarioCount: buildHudHudIntelligenceScenarios().length,
      runs: runs || [],
      latestRun: latest,
      results,
      metrics: { baseline, candidate },
      configuration: {
        enabled,
        pilotBudgetUsd: budgetUsd,
        maxPilotBudgetUsd: HUDHUD_LAB_MAX_PILOT_BUDGET_USD,
        apiKeyConfigured: keyConfigured,
        signedUsageTelemetry: secretConfigured,
        usagePricingVersion: HUDHUD_LAB_RATE_VERSION,
        baselineModel: options.productionModel,
        baselineFallbackModel: options.fallbackModel,
        candidateFastModel: options.fastModel,
        candidateReasoningModel: options.reasoningModel,
        candidateIslamicModel: options.islamicModel,
        candidateTreatmentVersion: HUDHUD_LAB_TREATMENT_VERSION,
        imageSearchEnabled: process.env.HUDHUD_LAB_ALLOW_IMAGE_SEARCH === "true",
        pipelineSha: process.env.VERCEL_GIT_COMMIT_SHA || "unavailable",
        baselineSha: process.env.HUDHUD_LAB_BASELINE_SHA || "not configured",
        previewEnvironment,
        baselineShaConfigured,
        exactUsage: true,
        modelAccessPreflight: true,
        liveReady: enabled && budgetUsd > 0 && keyConfigured && secretConfigured && previewEnvironment && baselineShaConfigured,
      },
    };
    return reply(response);
  } catch {
    return reply({ error: "HudHud Intelligence Lab is temporarily unavailable." }, 503);
  }
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin) return reply({ error: "Cross-origin request refused." }, 403);
  try {
    const actor = await currentAdmin();
    if (!actor) return reply({ error: "Administrator access required." }, 403);
    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body.action !== "string") return reply({ error: "Invalid lab action." }, 400);
    const db = adminDb();

    if (body.action === "start") {
      const budgetUsd = budgetSetting();
      const previewEnvironment = process.env.NODE_ENV !== "production" || process.env.VERCEL_ENV === "preview";
      const baselineSha = process.env.HUDHUD_LAB_BASELINE_SHA || "";
      if (!previewEnvironment) return reply({ error: "Paid evaluation can run only in local development or an isolated Vercel Preview deployment." }, 409);
      if (process.env.HUDHUD_LAB_ENABLED !== "true" || !budgetUsd) {
        return reply({ error: "Live evaluation is paused until the owner approves and configures the pilot budget (maximum $5)." }, 409);
      }
      if (!/^[a-f0-9]{40}$/i.test(baselineSha)) return reply({ error: "Set HUDHUD_LAB_BASELINE_SHA to the exact production baseline commit before starting a paid run." }, 409);
      if (!process.env.OPENAI_API_KEY || !telemetrySecret()) {
        return reply({ error: "OpenAI key or signed token telemetry is not configured on the server." }, 503);
      }
      const options = modelOptions();
      const unavailable = await unavailableModels(options);
      if (unavailable.length) return reply({ error: `OpenAI model access preflight failed for: ${unavailable.join(", ")}. No paid request was sent.` }, 409);
      const { data: active } = await db.from("hudhud_intelligence_runs").select("id,status")
        .in("status", ["running", "paused"]).limit(1).maybeSingle();
      if (active) return reply({ error: "A lab run is already active. Resume, pause or stop it first." }, 409);
      const candidateSha = process.env.VERCEL_GIT_COMMIT_SHA || "unavailable";
      const sample = buildHudHudIntelligenceScenarios();
      const candidateFingerprint = createHash("sha256").update(JSON.stringify({
        budgetUsd,
        imageSearch: process.env.HUDHUD_LAB_ALLOW_IMAGE_SEARCH === "true",
        scenarioCorpus: sample,
        baselineSha,
        options,
        rateVersion: HUDHUD_LAB_RATE_VERSION,
        treatmentVersion: HUDHUD_LAB_TREATMENT_VERSION,
        treatment: HUDHUD_LAB_CANDIDATE_PROMPT,
      })).digest("hex");
      const { data: duplicate } = await db.from("hudhud_intelligence_runs").select("id,status,created_at")
        .eq("candidate_fingerprint", candidateFingerprint).limit(1).maybeSingle();
      if (duplicate) return reply({ error: `This exact candidate configuration already has a ${duplicate.status} run (${duplicate.id}). Change the model, treatment, or deployed candidate before spending again.` }, 409);
      const maxReserve = Math.max(...sample.map((scenario) => scenarioReserve(scenario) ?? Number.POSITIVE_INFINITY));
      if (!Number.isFinite(maxReserve) || maxReserve > budgetUsd) {
        return reply({ error: "The configured model route has no verified price or its maximum single-scenario reserve exceeds this pilot budget." }, 409);
      }
      const { data, error } = await db.from("hudhud_intelligence_runs").insert({
        created_by: actor.user.id,
        status: "running",
        scenario_total: sample.length,
        budget_limit_usd: budgetUsd,
        baseline_model: options.productionModel,
        candidate_model: `fast:${options.fastModel}; reasoning:${options.reasoningModel}; islamic:${options.islamicModel}`,
        baseline_sha: baselineSha,
        candidate_sha: candidateSha === "unavailable" ? null : candidateSha,
        candidate_fingerprint: candidateFingerprint,
      }).select("id,status,scenario_total,budget_limit_usd").single();
      if (error?.code === "23505") return reply({ error: "A run with this candidate already exists, or another lab run is active. Review or stop it before starting another paid run." }, 409);
      if (error) return reply({ error: "Could not create the lab run." }, 503);
      return reply({ ok: true, run: data });
    }

    if (body.action === "pause" || body.action === "resume" || body.action === "stop") {
      if (typeof body.runId !== "string" || !RUN_ID.test(body.runId)) return reply({ error: "Invalid run." }, 400);
      if (body.action === "resume") {
        const { data: paused, error: pausedError } = await db.from("hudhud_intelligence_runs")
          .select("id,status,error_code").eq("id", body.runId).maybeSingle();
        if (pausedError || !paused) return reply({ error: "Lab run not found." }, 404);
        if (paused.status === "paused" && paused.error_code) {
          return reply({ error: "This run stopped after an evaluation/provider error. Review its results and change the treatment before spending on another run." }, 409);
        }
      }
      const transitions: Record<string, { from: string[]; to: string }> = {
        pause: { from: ["running"], to: "paused" },
        resume: { from: ["paused"], to: "running" },
        stop: { from: ["running", "paused"], to: "stopped" },
      };
      const transition = transitions[body.action];
      const { data, error } = await db.from("hudhud_intelligence_runs")
        .update({ status: transition.to, updated_at: new Date().toISOString(), ...(body.action === "stop" ? { finished_at: new Date().toISOString() } : {}) })
        .eq("id", body.runId).in("status", transition.from)
        .select("id,status,scenario_index,scenario_total").maybeSingle();
      if (error) return reply({ error: "Could not update the lab run." }, 503);
      if (!data) return reply({ error: "The run has already changed state." }, 409);
      return reply({ ok: true, run: data });
    }

    if (body.action === "review") {
      if (typeof body.runId !== "string" || !RUN_ID.test(body.runId) || typeof body.scenarioId !== "string" || typeof body.variant !== "string" || !["baseline", "candidate"].includes(body.variant) || typeof body.verdict !== "boolean") {
        return reply({ error: "Invalid scenario review." }, 400);
      }
      const known = buildHudHudIntelligenceScenarios().some((scenario) => scenario.id === body.scenarioId);
      if (!known) return reply({ error: "Unknown synthetic scenario." }, 404);
      const { data, error } = await db.from("hudhud_intelligence_results").update({
        review_verdict: body.verdict,
        reviewed_by: actor.user.id,
        reviewed_at: new Date().toISOString(),
      }).eq("run_id", body.runId).eq("scenario_id", body.scenarioId).eq("variant", body.variant)
        .eq("manual_review_required", true).select("scenario_id,variant,review_verdict,reviewed_at").maybeSingle();
      if (error) return reply({ error: "Could not save the review." }, 503);
      if (!data) return reply({ error: "This result is not awaiting a manual review." }, 404);
      return reply({ ok: true, review: data });
    }

    if (body.action !== "process" || typeof body.runId !== "string" || !RUN_ID.test(body.runId)) {
      return reply({ error: "Unsupported lab action." }, 400);
    }

    const { data: run, error: runError } = await db.from("hudhud_intelligence_runs")
      .select("id,status,scenario_index,scenario_total,budget_limit_usd,consumed_usd,reserved_usd")
      .eq("id", body.runId).maybeSingle();
    if (runError || !run) return reply({ error: "Lab run not found." }, 404);
    if (run.status !== "running") return reply({ ok: true, status: run.status, scenarioIndex: run.scenario_index });
    const scenarios = buildHudHudIntelligenceScenarios();
    const next = scenarios[run.scenario_index];
    if (!next) {
      const { data: completed } = await db.from("hudhud_intelligence_runs").update({ status: "completed", finished_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", run.id).eq("status", "running").select("id,status,scenario_index,scenario_total").maybeSingle();
      return reply({ ok: true, run: completed });
    }
    const skippedExternal = next.externalToolRequired === "images" && process.env.HUDHUD_LAB_ALLOW_IMAGE_SEARCH !== "true";
    let origin: string | null = null;
    if (!skippedExternal) {
      try { origin = pipelineOrigin(req); }
      catch { return reply({ error: "The internal pipeline URL must be HTTPS." }, 503); }
    }
    const reserveUsd = skippedExternal
      ? 0
      : scenarioReserve(next);
    if (reserveUsd === null) return reply({ error: "No approved price entry exists for the configured model." }, 409);
    const claimToken = randomUUID();
    const { data: claim, error: claimError } = await db.rpc("claim_hudhud_intelligence_scenario", {
      p_run_id: run.id,
      p_claim_token: claimToken,
      p_reserve_usd: reserveUsd,
    });
    if (claimError) return reply({ error: "Could not reserve this scenario's API budget." }, 503);
    if (claim?.status !== "claimed") {
      const stale = claim?.status === "stale_claim";
      return reply({ ok: !stale, status: claim?.status || "busy", error: stale ? "A previous worker timed out with an unresolved API claim. The run is paused and its budget reservation was kept to prevent a duplicate paid request." : undefined, retryAfterMs: claim?.status === "busy" ? 1000 : undefined, scenarioIndex: claim?.scenario_index ?? run.scenario_index }, stale ? 409 : 200);
    }
    if (skippedExternal) {
      const skipped = ["baseline", "candidate"].map((variant) => toResultRow(run.id, next, variant as Variant,
        { ...gradeHudHudScenario(next, {}), responseText: "Skipped: external image search is disabled for this pilot." },
        { model: "", promptTokens: 0, completionTokens: 0, cachedPromptTokens: 0, cacheWritePromptTokens: 0, costUsd: 0, costSource: "none" }, 0, "skipped"));
      const { error: saveError } = await db.from("hudhud_intelligence_results").upsert(skipped, { onConflict: "run_id,scenario_id,variant" });
      const { data: settled, error: settleError } = await db.rpc("finish_hudhud_intelligence_scenario", {
        p_run_id: run.id, p_claim_token: claimToken, p_actual_cost_usd: 0,
        p_prompt_tokens: 0, p_completion_tokens: 0, p_cached_prompt_tokens: 0, p_cache_write_prompt_tokens: 0,
        p_external_tool_calls: 0, p_cost_source: "none",
      });
      if (settleError) return reply({ error: "Skipped result budget settlement failed safely." }, 503);
      if (saveError) return reply({ error: "The image scenario was skipped but its result could not be saved." }, 503);
      return reply({ ok: true, status: settled?.status || "running", scenarioIndex: settled?.scenario_index, skipped: true });
    }

    if (!origin) return reply({ error: "The internal HudHud pipeline is unavailable." }, 503);
    const variants: Variant[] = ["baseline", "candidate"];
    const rows: Record<string, unknown>[] = [];
    let totalCost = 0;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalCachedPromptTokens = 0;
    let totalCacheWritePromptTokens = 0;
    let externalCalls = 0;
    for (const variant of variants) {
      const result = await fetchVariant(origin, run.id, next, variant);
      const toolUsage = result.payload.labUsage && typeof result.payload.labUsage === "object"
        ? result.payload.labUsage as Record<string, unknown>
        : null;
      externalCalls += Math.max(0, Number(toolUsage?.externalToolCalls) || 0);
      totalCost += result.usage.costUsd;
      totalPromptTokens += result.usage.promptTokens;
      totalCompletionTokens += result.usage.completionTokens;
      totalCachedPromptTokens += result.usage.cachedPromptTokens;
      totalCacheWritePromptTokens += result.usage.cacheWritePromptTokens;
      const grade = gradeHudHudScenario(next, result.payload);
      rows.push(toResultRow(run.id, next, variant, grade, result.usage, result.latencyMs, result.ok ? "complete" : "error"));
    }
    const { error: saveError } = await db.from("hudhud_intelligence_results").upsert(rows, { onConflict: "run_id,scenario_id,variant" });
    if (saveError) {
      const { error: settleError } = await db.rpc("finish_hudhud_intelligence_scenario", {
        p_run_id: run.id, p_claim_token: claimToken, p_actual_cost_usd: reserveUsd,
        p_prompt_tokens: 0, p_completion_tokens: 0, p_cached_prompt_tokens: 0, p_cache_write_prompt_tokens: 0,
        p_external_tool_calls: externalCalls, p_cost_source: "reserved_estimate",
      });
      await db.from("hudhud_intelligence_runs").update({
        status: "paused",
        error_code: settleError ? "RESULT_SETTLEMENT_FAILED" : "RESULT_PERSISTENCE_FAILED",
        updated_at: new Date().toISOString(),
      }).eq("id", run.id).in("status", ["running", "completed"]);
      return reply({ error: "The response was billed but its result could not be recorded; the maximum reserved amount is charged to the run." }, 503);
    }
    const { data: settled, error: settleError } = await db.rpc("finish_hudhud_intelligence_scenario", {
      p_run_id: run.id,
      p_claim_token: claimToken,
      p_actual_cost_usd: totalCost,
      p_prompt_tokens: totalPromptTokens,
      p_completion_tokens: totalCompletionTokens,
      p_cached_prompt_tokens: totalCachedPromptTokens,
      p_cache_write_prompt_tokens: totalCacheWritePromptTokens,
      p_external_tool_calls: externalCalls,
      p_cost_source: rows.some((row) => row.cost_source === "reserved_estimate") ? "reserved_estimate" : "exact",
    });
    if (settleError) {
      await db.from("hudhud_intelligence_runs").update({ status: "paused", error_code: "SETTLEMENT_FAILED", updated_at: new Date().toISOString() })
        .eq("id", run.id).eq("status", "running");
      return reply({ error: "Run results were saved, but budget settlement failed. The run is paused and cannot retry paid work safely." }, 503);
    }
    if (rows.some((row) => row.status === "error")) {
      await db.from("hudhud_intelligence_runs").update({ error_code: "PIPELINE_RESPONSE_ERROR", status: "paused", updated_at: new Date().toISOString() })
        .eq("id", run.id).eq("status", "running");
    }
    return reply({ ok: true, status: settled?.status || "running", scenarioIndex: settled?.scenario_index, scenarioId: next.id, costUsd: totalCost });
  } catch {
    return reply({ error: "The lab operation failed safely." }, 503);
  }
}

