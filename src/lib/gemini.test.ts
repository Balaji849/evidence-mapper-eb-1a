import assert from "node:assert/strict";
import { test } from "node:test";
import { analyzeAchievement, GeminiAnalysisError } from "./gemini";

const achievementText = "I reviewed two fictional conference papers.";
const analysis = {
  criterionId: 4,
  reason: "The achievement describes peer review.",
  confidenceScore: 0.65,
  missingEvidence: ["A review acknowledgment"],
};

function hasStatus(status: number) {
  return (error: unknown) => error instanceof GeminiAnalysisError && error.status === status;
}

test("a schema-invalid Gemini response is retried and never returned as analysis", async (t) => {
  const generate = t.mock.fn(async () => JSON.stringify(analysis));
  generate.mock.mockImplementationOnce(async () => JSON.stringify({ ...analysis, criterionId: 11 }));

  assert.deepEqual(await analyzeAchievement(achievementText, generate), analysis);
  assert.equal(generate.mock.callCount(), 2);
});

test("repeated malformed Gemini responses fail after two attempts", async (t) => {
  const generate = t.mock.fn(async () => "not JSON");

  await assert.rejects(() => analyzeAchievement(achievementText, generate), hasStatus(502));
  assert.equal(generate.mock.callCount(), 2);
});

test("a Gemini rate limit returns 429 without another provider call", async (t) => {
  t.mock.method(console, "warn", () => {});
  const generate = t.mock.fn(async () => { throw { status: 429 }; });

  await assert.rejects(() => analyzeAchievement(achievementText, generate), hasStatus(429));
  assert.equal(generate.mock.callCount(), 1);
});

test("a Gemini outage returns 503 after exhausting the bounded retries", async (t) => {
  t.mock.method(console, "warn", () => {});
  const generate = t.mock.fn(async () => { throw { status: 503 }; });

  await assert.rejects(() => analyzeAchievement(achievementText, generate), hasStatus(503));
  assert.equal(generate.mock.callCount(), 3);
});
