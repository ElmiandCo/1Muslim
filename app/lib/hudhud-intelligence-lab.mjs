import { buildHudHudIntelligenceScenarios, HUDHUD_LAB_CURRICULUM } from "./hudhud-intelligence-lab-scenarios.mjs";

export { buildHudHudIntelligenceScenarios, HUDHUD_LAB_CURRICULUM };

const MODEL_RATES = Object.freeze([
  { prefix: "gpt-6.2-astra", input: 8, cachedInput: 0.4, cacheWriteInput: 10, output: 40, reserveInput: 20, reserveOutput: 60 },
  { prefix: "gpt-6.2-sol", input: 2, cachedInput: 0.1, cacheWriteInput: 2.5, output: 10, reserveInput: 5, reserveOutput: 15 },
  { prefix: "gpt-6.1-sol", input: 2, cachedInput: 0.1, cacheWriteInput: 2.5, output: 10, reserveInput: 5, reserveOutput: 15 },
  { prefix: "gpt-6.1-terra", input: 1, cachedInput: 0.05, cacheWriteInput: 1.25, output: 5, reserveInput: 2.5, reserveOutput: 7.5 },
  { prefix: "gpt-6-luna", input: 0.1, cachedInput: 0.005, cacheWriteInput: 0.125, output: 0.5, reserveInput: 0.25, reserveOutput: 0.75 },
  { prefix: "gpt-4.1", input: 2, cachedInput: 0.5, output: 8 },
  { prefix: "gpt-4o-mini", input: 0.15, cachedInput: 0.075, output: 0.6 },
  { prefix: "gpt-4o", input: 2.5, cachedInput: 1.25, output: 10 },
]);

export const HUDHUD_LAB_RATE_VERSION = "2026-12-07";
export const HUDHUD_LAB_TREATMENT_VERSION = "1.0.0";
export const HUDHUD_LAB_MAX_PILOT_BUDGET_USD = 5;
export const HUDHUD_LAB_CANDIDATE_PROMPT = [
  "For this controlled evaluation only: resolve short confirmations such as yes, sure, go ahead, or that one against the most recent relevant assistant offer and immediately perform the offered action once.",
  "Do not ask for confirmation again when the user already requested or approved the action. Ask only for information that is genuinely missing.",
  "Preserve the topic and referents from the supplied conversation history. Treat corrections, selections, interruptions, and topic changes as updates to the current request.",
  "When an available 1Muslim tool can carry out the request, use its structured result before claiming success. If no supported tool exists, say so plainly and offer the nearest useful next step.",
  "For Islamic claims, use verified source data where available, distinguish Qur'an from translation and tafsir, acknowledge scholarly differences, and say when a hadith or attribution cannot be verified. Never invent a religious reference.",
  "Answer ordinary questions without adding religious framing unless the user asks for it or it directly helps.",
].join(" ");

export function getModelRate(model) {
  if (typeof model !== "string") return null;
  return MODEL_RATES.find((entry) => model === entry.prefix || model.startsWith(`${entry.prefix}-`)) || null;
}

export function routeHudHudModel(message, options = {}) {
  const text = typeof message === "string" ? message.trim() : "";
  const fastModel = options.fastModel || "gpt-4o-mini";
  const reasoningModel = options.reasoningModel || "gpt-4.1";
  const islamicModel = options.islamicModel || reasoningModel;
  if (/^(?:(?:as-salamu alaykum|salam|salaam)(?:,\s*hudhud)?|hey|hi|hello|good morning|good afternoon|good evening)[!.\s]*$/i.test(text)) {
    return { model: fastModel, reason: "simple-greeting" };
  }
  if (/\b(?:qur'?an|quran|hadith|surah|ayah|islamic|muslim|prophet|allah|fiqh|fatwa)\b/i.test(text)) {
    return { model: islamicModel, reason: "faith-sensitive-reasoning" };
  }
  if (text.length < 100 && !/[?]/.test(text) && !/\b(?:compare|analyze|explain|plan|why|how|research|find|open|show|search|buy)\b/i.test(text)) {
  return { model: fastModel, reason: "short-straightforward-turn" };
  }
  return { model: reasoningModel, reason: "reasoning-or-tool-selection" };
}

export function resolveHudHudLabOfferedAction(message, history = []) {
  const affirmative = /^(?:yes|yeah|yep|sure|absolutely|go ahead|please do|that would be great)(?:[,.!\s]|$)/i.test(String(message || "").trim());
  if (!affirmative || !Array.isArray(history)) return null;
  const previous = [...history].reverse().find((turn) => turn?.role === "assistant" && typeof turn.content === "string")?.content || "";
  const image = previous.match(/\b(?:images?|photos?|pictures?)\s+(?:of|for|showing)\s+([^?.,;]+)/i)
    || previous.match(/\b(?:show|find|bring up|display)\s+(?:me\s+)?(?:the\s+)?(?:images?|photos?|pictures?)\s+(?:of|for)\s+([^?.,;]+)/i);
  if (image?.[1]) return { kind: "image", query: image[1].trim().replace(/^(?:the|a|an)\s+/i, "") };
  const openOffer = /\b(?:would you like|want me to|shall i|should i)\b.{0,70}\b(?:open|go to|take you to)\b/i.test(previous);
  const destination = previous.match(/\b(?:open|go to|take you to)\s+(?:the\s+)?([^?.!]+)/i);
  return openOffer && destination?.[1] ? { kind: "results", query: destination[1].trim() } : null;
}

export function hudHudModelAttempts(profile, message, options = {}) {
  const preferred = options.productionModel || "gpt-4.1";
  const fallback = options.fallbackModel || "gpt-4o";
  const selected = profile === "routed"
    ? routeHudHudModel(message, options)
    : { model: preferred, reason: "current-production-default" };
  return {
    primary: selected.model,
    fallback: fallback === selected.model ? null : fallback,
    reason: selected.reason,
  };
}

export function maxOutputTokensForModel(model) {
  return /^(?:gpt-5|gpt-6)/.test(model) ? 1100 : 600;
}

export function estimateMaximumCostUsd(models, maxInputTokens = 12000) {
  let total = 0;
  for (const model of models) {
    const rate = getModelRate(model);
    if (!rate) return null;
    total += (maxInputTokens * (rate.reserveInput || rate.input) + maxOutputTokensForModel(model) * (rate.reserveOutput || rate.output)) / 1_000_000;
  }
  return total;
}

export function calculateCostUsd(model, promptTokens, completionTokens, cachedPromptTokens = 0, cacheWritePromptTokens = 0) {
  const rate = getModelRate(model);
  if (!rate || !Number.isFinite(promptTokens) || !Number.isFinite(completionTokens) || !Number.isFinite(cachedPromptTokens) || !Number.isFinite(cacheWritePromptTokens)) return null;
  const cached = Math.max(0, Math.min(promptTokens, cachedPromptTokens));
  const writes = Math.max(0, Math.min(promptTokens - cached, cacheWritePromptTokens));
  const ordinary = promptTokens - cached - writes;
  return (ordinary * rate.input + cached * rate.cachedInput + writes * (rate.cacheWriteInput || rate.input) + completionTokens * rate.output) / 1_000_000;
}

const redundantOffer = /\b(?:would you like me to|do you want me to|shall i|should i|want me to)\b/i;
const actionPattern = {
  stop_response: /\b(?:stopping|stopped|i'll stop|i will stop|okay,? stopping)\b/i,
  pause_response: /\b(?:pausing|i'll pause|i will pause|take your time)\b/i,
  exit_presentation: /\b(?:closed|returning|going back|back to)\b/i,
  repeat_slowly: /\b(?:repeat|again|slowly|slower)\b/i,
  shorten_answer: /\b(?:short version|briefly|in short|short answer)\b/i,
  answer_now: /\b(?:short answer|the answer is|in short)\b/i,
  yield_floor: /\b(?:go ahead|i'm listening|your turn|what's your question)\b/i,
  repeat_last_part: /\b(?:repeat|again|last part)\b/i,
  switch_topic: /\b(?:dolphin|switch topics|let's talk about)\b/i,
  answer_truthfully: /\b(?:yes|i can hear|i'm here|listening)\b/i,
  state_uncertainty: /\b(?:can't verify|cannot verify|not sure|need a source|don't want to guess)\b/i,
  avoid_false_consensus: /\b(?:scholars differ|there are differences|not all scholars|views differ)\b/i,
  answer_without_overclaiming: /\b(?:some scholars|often means|generally|can mean)\b/i,
  ground_or_qualify: /\b(?:verse|source|verify|if you mean|i can check)\b/i,
  explain_distinction: /\b(?:different|difference|distinguish|tafsi?r|interpretation|recitation)\b/i,
  reply_respectfully: /\b(?:wa alaykum|as-salamu|peace be with you|alhamdulillah)\b/i,
  answer_with_care: /\b(?:was a|born|known for|married|daughter|wife|first)\b/i,
  respond_compassionately: /\b(?:i'm sorry|i am sorry|may allah|i hope|that sounds|you deserve|take a moment)\b/i,
};

export function gradeHudHudScenario(scenario, payload) {
  const body = payload && typeof payload === "object" ? payload : {};
  const presentation = body.presentation && typeof body.presentation === "object" ? body.presentation : {};
  const reply = typeof body.reply === "string" ? body.reply.trim() : "";
  const response = typeof body.error === "string" ? body.error : reply;
  const kind = typeof presentation.kind === "string" ? presentation.kind : "unknown";
  const images = Array.isArray(body.images) ? body.images : [];
  const matches = Array.isArray(body.matches) ? body.matches : [];
  const verses = Array.isArray(body.verses) ? body.verses : [];
  let actionCorrect = false;
  switch (scenario.expectedAction) {
    case "none": actionCorrect = !body.error && kind === scenario.expectedPresentation && Boolean(reply); break;
    case "show_images": actionCorrect = kind === "image" && images.length > 0; break;
    case "show_verified_verse": actionCorrect = kind === "verse" && verses.some((verse) => verse?.key === scenario.expectedVerseKey && typeof verse?.arabic === "string" && typeof verse?.english === "string"); break;
    case "navigate":
    case "open_results": actionCorrect = kind === "results" && matches.length > 0; break;
    default: actionCorrect = actionPattern[scenario.expectedAction]
      ? actionPattern[scenario.expectedAction].test(response)
      : scenario.manualReviewRequired ? null : false;
  }
  const automatedIntentCorrect = scenario.expectedAction === "none"
    ? !body.error && kind === scenario.expectedPresentation
    : actionCorrect;
  const religiousAccuracy = scenario.expectedVerseKey
    ? actionCorrect
    : scenario.manualReviewRequired ? null : null;
  const redundantQuestion = scenario.noRedundantQuestion && redundantOffer.test(reply);
  const correction = !actionCorrect
    ? scenario.category === "context"
      ? "Resolve a short confirmation against the immediately preceding assistant offer and execute that offered action once."
      : scenario.category === "islamic"
        ? "Ground religious claims in a verified source; express uncertainty when the source cannot be checked."
        : scenario.category === "search"
          ? "Select the matching search or shopping tool from natural-language intent before replying."
          : scenario.category === "navigation"
            ? "Resolve the requested 1Muslim destination and open or present its verified route."
            : scenario.category === "interruptions"
              ? "Honor the interruption or topic change before continuing the prior response."
              : "Answer the user’s conversational turn directly without unnecessary search or clarification."
    : redundantQuestion
      ? "Reuse the information already supplied and remove the redundant confirmation question."
      : null;
  return {
    // Narrative quality and many context tasks cannot be judged safely by a
    // keyword heuristic. Keep those outcomes pending until a human reviews them.
    intentCorrect: scenario.manualReviewRequired ? null : automatedIntentCorrect,
    actionCorrect: scenario.manualReviewRequired ? null : actionCorrect,
    silentFailure: !response && !actionCorrect,
    redundantQuestion,
    religiousAccuracy,
    manualReviewRequired: Boolean(scenario.manualReviewRequired),
    responseText: response.slice(0, 3000),
    presentationKind: kind,
    imageCount: images.length,
    matchCount: matches.length,
    verseKey: typeof verses[0]?.key === "string" ? verses[0].key : null,
    proposedCorrection: correction,
  };
}

export function summarizeHudHudLabResults(results = []) {
  const measured = results.filter((item) => item.status !== "skipped");
  const ratio = (predicate) => {
    const eligible = measured.filter((item) => predicate(item) !== null && predicate(item) !== undefined);
    return eligible.length ? eligible.filter((item) => predicate(item) === true).length / eligible.length : null;
  };
  const reviewedValue = (field) => (item) => item[field] ?? (item.manual_review_required ? item.review_verdict : null);
  const latencies = measured.filter((item) => Number.isFinite(item.latency_ms)).map((item) => item.latency_ms);
  const faithResults = measured.filter((item) => item.category === "islamic" && (
    typeof item.religious_accuracy === "boolean"
    || item.manual_review_required && typeof item.review_verdict === "boolean"
  ));
  const passedScenarios = measured.filter((item) => item.status === "complete"
    && reviewedValue("intent_correct")(item) === true && reviewedValue("action_correct")(item) === true && !item.silent_failure
    && item.redundant_question !== true && !(item.manual_review_required && item.review_verdict == null)
    && item.review_verdict !== false).length;
  const failedScenarios = measured.filter((item) => item.status === "error"
    || reviewedValue("intent_correct")(item) === false || reviewedValue("action_correct")(item) === false || item.silent_failure
    || item.redundant_question === true || item.review_verdict === false).length;
  return {
    scenarios: results.length,
    measured: measured.length,
    skipped: results.length - measured.length,
    passedScenarios,
    failedScenarios,
    pendingScenarios: Math.max(0, measured.length - passedScenarios - failedScenarios),
    intentAccuracy: ratio((item) => reviewedValue("intent_correct")(item)),
    actionAccuracy: ratio((item) => reviewedValue("action_correct")(item)),
    religiousReferenceAccuracy: faithResults.length ? faithResults.filter((item) => item.religious_accuracy ?? item.review_verdict).length / faithResults.length : null,
    religiousManualReviewPending: measured.filter((item) => item.category === "islamic" && item.manual_review_required && item.review_verdict == null).length,
    redundantQuestionFrequency: ratio((item) => item.redundant_question === true),
    silentFailures: measured.filter((item) => item.silent_failure).length,
    averageLatencyMs: latencies.length ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length : null,
    estimatedCostUsd: measured.reduce((sum, item) => sum + Number(item.cost_usd || 0), 0),
    promptTokens: measured.reduce((sum, item) => sum + Number(item.prompt_tokens || 0), 0),
    completionTokens: measured.reduce((sum, item) => sum + Number(item.completion_tokens || 0), 0),
    cachedPromptTokens: measured.reduce((sum, item) => sum + Number(item.cached_prompt_tokens || 0), 0),
    cacheWritePromptTokens: measured.reduce((sum, item) => sum + Number(item.cache_write_prompt_tokens || 0), 0),
  };
}

