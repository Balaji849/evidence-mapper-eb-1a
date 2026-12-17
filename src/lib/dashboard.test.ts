import assert from "node:assert/strict";
import { test } from "node:test";
import type { EvidenceEntryDTO } from "./schemas";
import { summarize } from "./dashboard";

const now = Date.UTC(2026, 11, 16);
const submitted = new Date(now - 86_400_000).toISOString();
const entry: EvidenceEntryDTO = {
  id: "first", applicantRef: "first-applicant", criterionId: 4, criterionTitle: "Judging",
  achievementText: "I reviewed a conference paper.", reason: "Peer review",
  confidenceScore: 0.7, confidence: "high", status: "Needs proof", managerNote: "",
  proofItems: [{ id: "document", label: "Review record", files: [] }],
  createdAt: submitted, updatedAt: submitted,
};

test("dashboard counts distinguish people, entries, reviewed cases and proof requests", () => {
  const stats = summarize([entry,
    { ...entry, id: "second", managerNote: "Add the receipt.", confidenceScore: 0.699 },
    { ...entry, id: "third", applicantRef: "second-applicant", reviewedAt: submitted, criterionId: null,
      proofItems: [{ id: "doc", label: "Proof", files: [{ fileName: "a.pdf", fileType: "application/pdf", uploadedAt: submitted }] }] },
  ], now);
  assert.deepEqual(stats, { applicants: 2, pending: 1, low: 1, overdue: 1, missing: 2, feedback: 1, criteria: new Set([4]) });
  assert.equal(summarize([entry], now - 1).overdue, 0);
});
