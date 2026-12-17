import { z } from "zod";
import { EvidenceEntryModel } from "@/models/EvidenceEntry";
import { REVIEW_THRESHOLD, type EvidenceEntryDTO } from "./schemas";

const retryDelay = 5 * 60_000;
// Stop uncertain retries before Resend's 24-hour deduplication window expires.
const retryWindow = 23 * 60 * 60_000;

export function settings(workspaceId: string) {
  try {
    const recipients = JSON.parse(process.env.MANAGER_EMAILS_JSON ?? "{}");
    const to = z.email().parse(recipients[workspaceId]);
    const from = z.email().parse(process.env.ALERT_FROM_EMAIL);
    const key = process.env.RESEND_API_KEY?.trim();
    if (!key) return;
    const origin = process.env.APP_ORIGIN;
    const link = origin && new URL(origin).protocol === "https:" ? new URL(origin).origin + "/manager" : "";
    return { to, from, key, link };
  } catch {
    return;
  }
}

export async function sendManagerMessage(config: NonNullable<ReturnType<typeof settings>>, key: string, subject: string, text: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    redirect: "error",
    headers: {
      Authorization: `Bearer ${config.key}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: config.from, to: [config.to], subject, text }),
  });
  return response.ok && z.object({ id: z.string().min(1) }).safeParse(await response.json()).success;
}

export async function dispatchAlert(id: string, workspaceId: string): Promise<NonNullable<EvidenceEntryDTO["managerAlert"]>> {
  const now = new Date();
  const filter = { _id: id, workspaceId, confidenceScore: { $lt: REVIEW_THRESHOLD } };
  const lease = new Date(now.getTime() + retryDelay);
  try {
    const routing = await EvidenceEntryModel.findOne(filter).select("reviewWorkspaceId").lean().exec();
    const config = settings(routing?.reviewWorkspaceId ?? workspaceId);
    const entry = await EvidenceEntryModel.findOneAndUpdate({
      ...filter, reviewedAt: null, managerAlert: { $in: ["queued", "failed", "unconfigured"] }, retryAt: { $lte: now },
    }, {
      $set: { retryAt: lease, managerAlert: "queued" },
      ...(config && { $min: { alertStartedAt: now } }),
    }, { returnDocument: "after", timestamps: false }).lean().exec();
    if (!entry) return "queued";

    const started = entry.alertStartedAt?.getTime();
    const expired = started !== undefined && now.getTime() - started >= retryWindow;
    let status: "accepted" | "failed" | "unconfigured" = config || expired ? "failed" : "unconfigured";
    if (config && !expired) {
      try {
        const reference = id.slice(-8);
        const criterion = entry.criterionId ? `Criterion ${entry.criterionId}` : "No clear match";
        const text = [
          ...(entry.demoEntry ? ["TEST EMAIL · This fictional case uses a sample score. No client action is needed.", ""] : []),
          "Hello Case Manager,",
          "",
          "This EB-1A entry needs a closer look because its match confidence is below the review threshold.",
          "",
          `Entry reference: ${reference}`,
          `Suggested match: ${criterion}`,
          `Match confidence: ${entry.confidenceScore} (review threshold: ${REVIEW_THRESHOLD.toFixed(2)})`,
          `Evidence checklist: ${entry.proofItems.length} ${entry.proofItems.length === 1 ? "item" : "items"}`,
          "",
          `Sign in to Evidence Mapper as a case manager and select entry ${reference} in the review queue.`,
          "Check the suggested criterion, leave a note about any missing proof, and save your review status.",
          ...(config.link ? ["", config.link] : []),
          "",
          "The score reflects the strength of the criterion match only. It does not predict petition approval.",
        ].join("\n");
        const subject = `${entry.demoEntry ? "[Test] " : ""}Evidence Mapper | Review requested for entry ${reference}`;
        if (await sendManagerMessage(config, `manager-review/${id}`, subject, text)) {
          status = "accepted";
        }
      } catch {
        // A timeout can occur after acceptance. Reuse the same provider key on retry.
      }
    }
    await EvidenceEntryModel.updateOne({ ...filter, retryAt: lease }, {
      $set: { managerAlert: status, ...(status === "accepted" && { alertAcceptedAt: new Date() }) },
      ...((status === "accepted" || expired) && { $unset: { retryAt: 1 } }),
    }, { timestamps: false }).exec();
    return status;
  } catch {
    console.warn("Manager alert pending after a database error.");
    return "queued";
  }
}
