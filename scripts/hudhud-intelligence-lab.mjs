#!/usr/bin/env node
import { buildHudHudIntelligenceScenarios, HUDHUD_LAB_CURRICULUM } from "../app/lib/hudhud-intelligence-lab-scenarios.mjs";

const scenarios = buildHudHudIntelligenceScenarios();
const counts = Object.fromEntries(HUDHUD_LAB_CURRICULUM.map(({ category }) => [category, scenarios.filter((item) => item.category === category).length]));
if (scenarios.length !== 100 || Object.values(counts).reduce((sum, count) => sum + count, 0) !== 100) {
  throw new Error("HudHud Intelligence Lab pilot must contain exactly 100 scenarios.");
}
const mode = process.argv.includes("--dry-run") ? "dry-run" : "preflight";
process.stdout.write(JSON.stringify({
  lab: "HudHud Intelligence Training Lab 1.0",
  mode,
  scenarioCount: scenarios.length,
  categoryCounts: counts,
  paidRequests: 0,
  estimatedSpendUsd: 0,
  note: mode === "dry-run"
    ? "Synthetic dataset validated locally; no model or external search was called."
    : "Use --dry-run to validate the pilot without network or API credits.",
}, null, 2) + "\n");

