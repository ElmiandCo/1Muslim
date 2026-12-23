import type { HudHudLabScenario } from "./hudhud-intelligence-lab-scenarios.mjs";

export { buildHudHudIntelligenceScenarios, HUDHUD_LAB_CURRICULUM } from "./hudhud-intelligence-lab-scenarios.mjs";
export const HUDHUD_LAB_RATE_VERSION: string;
export const HUDHUD_LAB_TREATMENT_VERSION: string;
export const HUDHUD_LAB_MAX_PILOT_BUDGET_USD: number;
export const HUDHUD_LAB_CANDIDATE_PROMPT: string;

export function getModelRate(model: unknown): { prefix: string; input: number; cachedInput: number; cacheWriteInput?: number; output: number; reserveInput?: number; reserveOutput?: number } | null;
export function routeHudHudModel(message: string, options?: Record<string, string>): { model: string; reason: string };
export function resolveHudHudLabOfferedAction(message: string, history?: Array<{ role: "user" | "assistant"; content: string }>): { kind: "image" | "results"; query: string } | null;
export function hudHudModelAttempts(profile: "production" | "routed", message: string, options?: Record<string, string>): { primary: string; fallback: string | null; reason: string };
export function maxOutputTokensForModel(model: string): number;
export function estimateMaximumCostUsd(models: Array<string | null | undefined>, maxInputTokens?: number): number | null;
export function calculateCostUsd(model: string, promptTokens: number, completionTokens: number, cachedPromptTokens?: number, cacheWritePromptTokens?: number): number | null;
export function gradeHudHudScenario(scenario: HudHudLabScenario, payload: Record<string, unknown>): {
  intentCorrect: boolean | null;
  actionCorrect: boolean | null;
  silentFailure: boolean;
  redundantQuestion: boolean;
  religiousAccuracy: boolean | null;
  manualReviewRequired: boolean;
  responseText: string;
  presentationKind: string;
  imageCount: number;
  matchCount: number;
  verseKey: string | null;
  proposedCorrection: string | null;
};
export function summarizeHudHudLabResults(results?: Array<Record<string, any>>): {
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
