import { REVIEW_THRESHOLD, type EvidenceEntryDTO as Entry } from "./schemas";

export function lowConfidence(entry: Entry) {
  return entry.confidenceScore === undefined ? entry.confidence === "low" : entry.confidenceScore < REVIEW_THRESHOLD;
}

export function awaitingReview(entry: Entry) {
  return !entry.reviewedAt && !entry.managerNote && entry.status === "Needs proof";
}

export function overdue(entry: Entry, now: number) {
  return awaitingReview(entry) && Date.parse(entry.createdAt) <= now - 86_400_000;
}

export function missingProof(entry: Entry) {
  return entry.proofItems.filter(item => !item.files.length).length;
}

export function summarize(entries: Entry[], now: number) {
  const criteria = new Set(entries.flatMap(e => e.criterionId === null ? [] : [e.criterionId]));
  const applicants = new Set(entries.flatMap(e => e.applicantRef ? [e.applicantRef] : []));
  return {
    applicants: applicants.size,
    criteria,
    pending: entries.filter(awaitingReview).length,
    low: entries.filter(lowConfidence).length,
    overdue: entries.filter(e => overdue(e, now)).length,
    missing: entries.reduce((total, entry) => total + missingProof(entry), 0),
    feedback: entries.filter(e => e.managerNote).length,
  };
}
