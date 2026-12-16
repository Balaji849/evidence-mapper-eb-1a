import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCriteriaData, getCriterionById } from "./criteria";
import {
  AiAnalysisResultSchema,
  AnalyzeRequestSchema,
  ACHIEVEMENT_MAX_LENGTH,
  ACHIEVEMENT_MIN_LENGTH,
} from "./schemas";

describe("data/criteria.json", () => {
  it("contains all 10 EB-1A criteria marked as USCIS summaries", () => {
    const data = getCriteriaData();
    assert.equal(data.isSummaryOnly, true);
    assert.match(data.disclaimer, /USCIS/i);
    assert.equal(data.criteria.length, 10);
    assert.deepEqual(
      data.criteria.map((c) => c.id),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    );
  });

  it("looks up criteria by ID and returns null for unmatched IDs", () => {
    const c4 = getCriterionById(4);
    assert.equal(c4?.title, "Judging the work of others");
    assert.equal(getCriterionById(null), null);
  });
});

describe("Zod validation schemas", () => {
  it("enforces 20 to 2000 character bounds on achievements", () => {
    assert.equal(
      AnalyzeRequestSchema.safeParse({ achievementText: "Too short" }).success,
      false
    );
    assert.equal(
      AnalyzeRequestSchema.safeParse({
        achievementText: "a".repeat(ACHIEVEMENT_MIN_LENGTH),
      }).success,
      true
    );
    assert.equal(
      AnalyzeRequestSchema.safeParse({
        achievementText: "a".repeat(ACHIEVEMENT_MAX_LENGTH + 1),
      }).success,
      false
    );
  });

  it("accepts criterionId: null when nothing matches", () => {
    const parsed = AiAnalysisResultSchema.safeParse({
      criterionId: null,
      reason: "The description does not relate to any EB-1A criterion.",
      missingEvidence: [],
      confidenceScore: 0,
    });
    assert.equal(parsed.success, true);
  });
});
