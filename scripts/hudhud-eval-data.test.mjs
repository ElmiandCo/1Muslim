import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const datasetPath = "data/hudhud-evals/v1.jsonl";
const expectedCategoryCounts = {
  natural_conversation: 20,
  context_memory_confirmation: 20,
  islamic_accuracy: 20,
  search_imagery_shopping: 15,
  website_navigation_execution: 15,
  interruptions_responsiveness: 10,
};

const cases = readFileSync(datasetPath, "utf8")
  .split(/\r?\n/u)
  .filter(Boolean)
  .map((line, index) => {
    try {
      return JSON.parse(line);
    } catch (error) {
      throw new Error(`Invalid JSON on ${datasetPath} line ${index + 1}: ${error.message}`);
    }
  });

test("HudHud seed evaluation has 100 well-formed synthetic cases", () => {
  assert.equal(cases.length, 100);
  assert.equal(new Set(cases.map((item) => item.id)).size, cases.length);

  const categoryCounts = Object.fromEntries(
    Object.keys(expectedCategoryCounts).map((category) => [
      category,
      cases.filter((item) => item.category === category).length,
    ]),
  );
  assert.deepEqual(categoryCounts, expectedCategoryCounts);

  const splitCounts = {
    development: cases.filter((item) => item.split === "development").length,
    holdout: cases.filter((item) => item.split === "holdout").length,
  };
  assert.deepEqual(splitCounts, { development: 80, holdout: 20 });

  for (const item of cases) {
    assert.match(item.id, /^[a-z0-9-]+$/u);
    assert.equal(item.source, "synthetic");
    assert.ok(Array.isArray(item.turns) && item.turns.length > 0, item.id);
    assert.ok(item.turns.every((turn) =>
      ["user", "assistant"].includes(turn.role) &&
      typeof turn.content === "string" &&
      turn.content.trim().length > 0
    ), item.id);
    assert.equal(item.turns.at(-1).role, "user", item.id);
    assert.equal(typeof item.expected.action, "string", item.id);
    assert.ok(Array.isArray(item.expected.must) && item.expected.must.length > 0, item.id);
    assert.ok(Array.isArray(item.expected.mustNot), item.id);
    assert.equal(typeof item.expected.critical, "boolean", item.id);
    assert.ok(item.expected.must.every((criterion) => typeof criterion === "string" && criterion.length > 0), item.id);
    assert.ok(item.expected.mustNot.every((criterion) => typeof criterion === "string" && criterion.length > 0), item.id);
  }

  assert.ok(cases.filter((item) => item.expected.critical).length >= 25);
});
