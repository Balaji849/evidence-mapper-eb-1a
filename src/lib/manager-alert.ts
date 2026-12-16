import { z } from "zod";
import { EvidenceEntryModel } from "@/models/EvidenceEntry";
import { REVIEW_THRESHOLD, type EvidenceEntryDTO } from "./schemas";

const retryDelay = 5 * 60_000;
// Stop uncertain retries before Resend's 24-hour deduplication window expires.
const retryWindow = 23 * 60 * 60_000;

function settings(workspaceId: string) {
  try {
    const recipients = JSON.parse(process.env.MANAGER_EMAILS_JSON ?? "{}");
    const to = z.email().parse(recipients[workspaceId]);
    const from = z.email().parse(process.env.ALERT_FROM_EMAIL);
    const key = process.env.RESEND_API_KEY?.trim();
    if (!key) return;
    const origin = process.env.APP_ORIGIN;
    const link = origin && new URL(origin).protocol === "https:" ? new URL(origin).origin + "/#workspace" : "";
    return { to, from, key, link };
  } catch {
    return;
  }
}

export async function dispatchAlert(id: string, workspaceId: string): Promise<NonNullable<EvidenceEntryDTO["managerAlert"]>> {
  const config = settings(workspaceId);
  const now = new Date();
  const filter = { _id: id, workspaceId, confidenceScore: { $lt: REVIEW_THRESHOLD } };
  const lease = new Date(now.getTime() + retryDelay);
  try {
    const entry = await EvidenceEntryModel.findOneAndUpdate({
      ...filter, managerAlert: { $in: ["queued", "failed", "unconfigured"] }, retryAt: { $lte: now },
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
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          signal: AbortSignal.timeout(5000),
          redirect: "error",
          headers: {
            Authorization: `Bearer ${config.key}`,
            "Content-Type": "application/json",
            "Idempotency-Key": `manager-review/${id}`,
          },
          body: JSON.stringify({
            from: config.from,
            to: [config.to],
            subject: "Evidence Mapper review requested",
            text: `Entry ${id.slice(-8)} scored below ${REVIEW_THRESHOLD} for match confidence. Sign in to the manager workspace to review the evidence. ${config.link}`.trim(),
          }),
        });
        if (response.ok && z.object({ id: z.string().min(1) }).safeParse(await response.json()).success) {
          status = "accepted";
        }
      } catch {
        // A timeout can occur after acceptance. Reuse the same provider key on retry.
      }
    }
    await EvidenceEntryModel.updateOne({ ...filter, retryAt: lease }, {
      $set: { managerAlert: status },
      ...((status === "accepted" || expired) && { $unset: { retryAt: 1 } }),
    }, { timestamps: false }).exec();
    return status;
  } catch {
    console.warn("Manager alert pending after a database error.");
    return "queued";
  }
}
