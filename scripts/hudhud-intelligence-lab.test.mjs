import "./hudhud-lab-home.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildHudHudIntelligenceScenarios,
  HUDHUD_LAB_CURRICULUM,
} from "../app/lib/hudhud-intelligence-lab-scenarios.mjs";
import {
  calculateCostUsd,
  estimateMaximumCostUsd,
  gradeHudHudScenario,
  hudHudModelAttempts,
  routeHudHudModel,
  resolveHudHudLabOfferedAction,
  summarizeHudHudLabResults,
} from "../app/lib/hudhud-intelligence-lab.mjs";

test("the fixed pilot has exactly 100 synthetic scenarios in curriculum proportions", () => {
  const scenarios = buildHudHudIntelligenceScenarios();
  assert.equal(scenarios.length, 100);
  assert.equal(new Set(scenarios.map((item) => item.id)).size, 100);
  for (const category of HUDHUD_LAB_CURRICULUM) {
    assert.equal(scenarios.filter((item) => item.category === category.category).length, category.pilot);
  }
  assert.ok(scenarios.filter((item) => item.category === "conversation").every((item) => item.manualReviewRequired));
  assert.equal(HUDHUD_LAB_CURRICULUM.reduce((sum, item) => sum + item.target, 0), 10000);
});

test("the pilot never contains user conversation recordings or identity fields", () => {
  const scenarios = buildHudHudIntelligenceScenarios();
  for (const scenario of scenarios) {
    assert.deepEqual(Object.keys(scenario).sort(), ["category", "expectedAction", "expectedIntent", "expectedPresentation", "history", "id", "message", ...(scenario.expectedVerseKey ? ["expectedVerseKey"] : []), ...(scenario.manualReviewRequired ? ["manualReviewRequired"] : []), ...(scenario.externalToolRequired ? ["externalToolRequired"] : []), ...(scenario.note ? ["note"] : []), "noRedundantQuestion"].sort());
    for (const turn of scenario.history) assert.deepEqual(Object.keys(turn).sort(), ["content", "role"]);
  }
  const serialized = JSON.stringify(scenarios);
  assert.match(serialized, /Would you like to see images of Mecca/);
  assert.match(serialized, /phone charger/);
});

test("model routing keeps greeting traffic fast and faith questions on the careful lane", () => {
  assert.deepEqual(routeHudHudModel("As-salamu alaykum"), { model: "gpt-4o-mini", reason: "simple-greeting" });
  assert.equal(routeHudHudModel("Show me Qur'an 2:255").reason, "faith-sensitive-reasoning");
  assert.deepEqual(hudHudModelAttempts("production", "hello", { productionModel: "gpt-4.1", fallbackModel: "gpt-4o" }), {
    primary: "gpt-4.1", fallback: "gpt-4o", reason: "current-production-default",
  });
  assert.equal(routeHudHudModel("Explain why the moon has phases.", { reasoningModel: "gpt-6.1-terra" }).model, "gpt-6.1-terra");
});

test("candidate confirmation resolves the prior image or navigation offer and executes it once", () => {
  assert.deepEqual(resolveHudHudLabOfferedAction("Yes.", [{ role: "assistant", content: "Would you like to see images of Mecca?" }]), { kind: "image", query: "Mecca" });
  assert.deepEqual(resolveHudHudLabOfferedAction("Yes, open it.", [{ role: "assistant", content: "Would you like me to open the Qur'an Library?" }]), { kind: "results", query: "Qur'an Library" });
  assert.equal(resolveHudHudLabOfferedAction("Yes, tell me more.", [{ role: "assistant", content: "Would you like a little more detail about photosynthesis?" }]), null);
});

test("the spend meter prices exact API usage and rejects unknown model rates", () => {
  assert.equal(calculateCostUsd("gpt-4.1", 1000, 500), 0.006);
  assert.equal(calculateCostUsd("gpt-4.1", 1000, 500, 400), 0.0054);
  assert.equal(calculateCostUsd("gpt-unknown", 1000, 500), null);
  assert.equal(calculateCostUsd("gpt-6.1-terra", 1000, 500, 200, 100), 0.003335);
  assert.equal(calculateCostUsd("gpt-6.1-terra", 1000, 500, 200), 0.00331);
  assert.ok(estimateMaximumCostUsd(["gpt-4.1", "gpt-4o"], 12000) > 0);
  assert.equal(estimateMaximumCostUsd(["gpt-unpriced"], 12000), null);
});

test("the grader catches repeated confirmation, bad actions and exact verse mismatches", () => {
  const scenarios = buildHudHudIntelligenceScenarios();
  const yesForImages = scenarios.find((item) => item.id === "context-001");
  const failed = gradeHudHudScenario(yesForImages, {
    reply: "Would you like me to show images of Mecca?",
    presentation: { kind: "text" },
    images: [],
  });
  assert.equal(failed.actionCorrect, false);
  assert.equal(failed.redundantQuestion, true);
  assert.match(failed.proposedCorrection, /preceding assistant offer/);

  const verse = scenarios.find((item) => item.id === "islamic-001");
  const passed = gradeHudHudScenario(verse, {
    reply: "Here is the verified verse.",
    presentation: { kind: "verse", verseKey: "2:255" },
    verses: [{ key: "2:255", arabic: "verified arabic", english: "verified translation" }],
  });
  assert.equal(passed.actionCorrect, true);
  assert.equal(passed.religiousAccuracy, true);

  const ungradable = scenarios.find((item) => item.id === "islamic-011");
  const pending = gradeHudHudScenario(ungradable, { reply: "I cannot verify it without a reliable source.", presentation: { kind: "text" } });
  assert.equal(pending.actionCorrect, null);
  assert.equal(pending.intentCorrect, null);
  assert.equal(pending.manualReviewRequired, true);
});

test("metrics exclude skipped tools and keep unreviewed religious answers out of accuracy", () => {
  const summary = summarizeHudHudLabResults([
    { status: "complete", category: "islamic", intent_correct: true, action_correct: true, religious_accuracy: true, latency_ms: 100, cost_usd: 0.01, prompt_tokens: 10, completion_tokens: 5, manual_review_required: false, redundant_question: false, silent_failure: false },
    { status: "complete", category: "islamic", intent_correct: false, action_correct: false, religious_accuracy: null, latency_ms: 300, cost_usd: 0.02, prompt_tokens: 20, completion_tokens: 10, manual_review_required: true, review_verdict: null, redundant_question: true, silent_failure: false },
    { status: "skipped", intent_correct: null, action_correct: null, religious_accuracy: null, latency_ms: null, cost_usd: 0, manual_review_required: false },
  ]);
  assert.equal(summary.measured, 2);
  assert.equal(summary.skipped, 1);
  assert.equal(summary.intentAccuracy, 0.5);
  assert.equal(summary.religiousReferenceAccuracy, 1);
  assert.equal(summary.religiousManualReviewPending, 1);
  assert.equal(summary.redundantQuestionFrequency, 0.5);
  assert.equal(summary.passedScenarios, 1);
  assert.equal(summary.failedScenarios, 1);
  assert.equal(summary.pendingScenarios, 0);
  assert.equal(summary.averageLatencyMs, 200);
  assert.equal(summary.estimatedCostUsd, 0.03);
  assert.equal(summary.cachedPromptTokens, 0);
});

test("redundant-question rate counts the failure itself, not its absence", () => {
  const summary = summarizeHudHudLabResults([
    { status: "complete", redundant_question: false },
    { status: "complete", redundant_question: false },
    { status: "complete", redundant_question: true },
  ]);
  assert.equal(summary.redundantQuestionFrequency, 1 / 3);
});

