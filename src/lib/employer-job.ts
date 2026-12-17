import { privateJson, reserveAnalysis } from "./access";
import { audit, day, digest, requests } from "./verification";
import { enabled, invitation, sendMail } from "./employer-mail";

export async function employerJob(preview: boolean) {
  if (!preview && !enabled())
    return privateJson({ error: "Employer mail is disabled or unconfigured." }, 503);
  const db = await requests();
  const now = new Date();
  const due = {
    status: { $in: ["queued", "pending"] as ("queued" | "pending")[] },
    approvedAt: { $exists: true },
    consentAt: { $exists: true },
    due: { $lte: now },
    expiresAt: { $gt: now },
    sequence: { $lt: 3 },
  };
  const rows = await db.find(due).sort({ due: 1 }).limit(10).toArray();
  let accepted = 0,
    failed = 0;
  if (!preview)
    for (const row of rows) {
      const { _id, revision, sequence } = row;
      const key = { _id, revision, sequence, status: row.status };
      const firstAttempt = row.firstAttempt || new Date();
      // Never retry an uncertain delivery beyond the provider's idempotency window.
      if (Date.now() - Number(firstAttempt) >= 23 * 3600000) {
        await db.updateOne(key, {
          $set: { status: "blocked" },
          $push: { history: audit("Delivery needs reconciliation", revision) },
        });
        failed++;
        continue;
      }
      const lease = await db.updateOne(
        { ...due, ...key },
        { $set: { firstAttempt, due: new Date(Date.now() + 300000) } },
      );
      if (!lease.matchedCount) continue;
      try {
        if (await reserveAnalysis("outbound:" + digest(row.recipient.toLowerCase()))) continue;
        const url = process.env.APP_ORIGIN + "/verify#" + invitation(_id, revision);
        const subject = sequence
          ? "Reminder to review a contribution"
          : "Please verify a professional contribution";
        const text =
          "A case manager has approved a request for you to review one professional statement. Open the private link to confirm, correct or decline. We will send a code to this address. Please do not forward this message.\n\n" +
          url +
          "\n\nThis link expires " +
          row.expiresAt.toISOString() +
          ".";
        if (!(await db.findOne({ ...key, expiresAt: { $gt: new Date() } }))) continue;
        const id = await sendMail(row.recipient, "verification-" + revision + "-" + sequence, subject, text);
        const sent = new Date();
        await db.updateOne(key, {
          $inc: { sequence: 1 },
          $set: { status: "pending", due: new Date(+sent + 3 * day) },
          $unset: { firstAttempt: "" },
          $push: {
            deliveries: { id, sequence, at: sent },
            history: audit(
              sequence ? "Reminder accepted by provider" : "Invitation accepted by provider",
              revision,
            ),
          },
        });
        accepted++;
      } catch {
        failed++;
      }
    }
  return privateJson({ preview, eligible: rows.length, accepted, failed });
}
