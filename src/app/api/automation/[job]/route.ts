import { timingSafeEqual } from "node:crypto";
import { employerJob } from "@/lib/employer-job";
import { privateJson, scopeEntries } from "@/lib/access";
import { connectDatabase } from "@/lib/db";
import { dispatchAlert, sendManagerMessage, settings } from "@/lib/manager-alert";
import { REVIEW_THRESHOLD } from "@/lib/schemas";
import { EvidenceEntryModel as Entries } from "@/models/EvidenceEntry";

const day = 86_400_000;
const indiaOffset = 330 * 60_000;

export async function POST(request: Request, { params }: { params: Promise<{ job: string }> }) {
  const secret = process.env.N8N_AUTOMATION_SECRET?.trim();
  const provided = Buffer.from(request.headers.get("x-evidence-automation") ?? "");
  if (!secret || secret.length < 32 || provided.length !== Buffer.byteLength(secret) ||
      !timingSafeEqual(provided, Buffer.from(secret))) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  const { job } = await params;
  if (job === "verification") {
    try { return await employerJob(new URL(request.url).searchParams.get("mode") !== "live"); }
    catch { return privateJson({error:"Verification job unavailable."},503); }
  }
  if (!["escalation", "reminder", "report"].includes(job)) return privateJson({ error: "Unknown job" }, 404);
  const preview = new URL(request.url).searchParams.get("mode") !== "live";
  const workspaceId = process.env.PUBLIC_REVIEW_WORKSPACE_ID?.trim();
  const config = workspaceId && settings(workspaceId);
  if (!workspaceId || !config) return privateJson({ error: "Manager routing unavailable" }, 503);
  try {
    const db = (await connectDatabase()).connection.db!;
    if (!await db.collection("workspace_access").findOne({ workspaceId, role: "manager" })) {
      return privateJson({ error: "Manager access unavailable" }, 503);
    }
    const now = Date.now();
    const scope = { ...scopeEntries({ role: "manager", workspaceId }), demoEntry: { $ne: true } };
    const pending = {
      ...scope, confidenceScore: { $lt: REVIEW_THRESHOLD }, reviewedAt: null,
      status: "Needs proof" as const, managerNote: "",
    };
    if (job === "escalation") {
      const due = await Entries.find({ ...pending, retryAt: { $lte: new Date(now) },
        managerAlert: { $in: ["queued", "failed", "unconfigured"] } })
        .select("_id workspaceId").sort({ retryAt: 1 }).limit(10).lean().exec();
      let accepted = 0;
      if (!preview) {
        for (const entry of due) {
          if (entry.workspaceId && await dispatchAlert(String(entry._id), entry.workspaceId) === "accepted") accepted++;
        }
      }
      return privateJson({ preview, due: due.length, accepted }, !preview && accepted < due.length ? 502 : 200);
    }

    const overdue = { ...pending, createdAt: { $lte: new Date(now - day) }, managerAlert: "accepted" as const };
    const messages = db.collection<{ _id: string; acceptedAt?: Date; startedAt: Date }>("manager_messages");
    async function deliver(key: string, subject: string, text: string) {
      // Retain a durable receipt beyond the provider's 24-hour deduplication window.
      const receipt = await messages.findOneAndUpdate({ _id: key },
        { $setOnInsert: { startedAt: new Date(now) } }, { upsert: true, returnDocument: "after" });
      if (receipt?.acceptedAt) return 0;
      if (!receipt || now - receipt.startedAt.getTime() >= 23 * 3600_000) throw new Error("Check provider log");
      if (!config || !await sendManagerMessage(config, key, subject, text)) throw new Error("Mail unavailable");
      await messages.updateOne({ _id: key }, { $set: { acceptedAt: new Date() } });
      return 1;
    }

    if (job === "reminder") {
      const filter = { ...overdue, reminderSentAt: null };
      const entries = await Entries.find(filter).sort({ createdAt: 1 }).select("_id").limit(10).lean().exec();
      let accepted = 0;
      if (!preview) {
        for (const { _id } of entries) {
          if (!await Entries.exists({ ...filter, _id })) continue;
          const ref = String(_id).slice(-8);
          accepted += await deliver(`review-reminder/${_id}`, `Evidence Mapper | Review pending for ${ref}`,
            `Entry ${ref} has been waiting for review for at least 24 hours. Please check the suggested match and save a review in your manager queue. ${config.link}`.trim());
          await Entries.updateOne({ _id }, { $set: { reminderSentAt: new Date() } }, { timestamps: false });
        }
      }
      return privateJson({ preview, due: entries.length, accepted });
    }

    const end = Math.floor((now + indiaOffset) / day) * day - indiaOffset;
    const date = new Date(end - day + indiaOffset).toISOString().slice(0, 10);
    const yesterday = { $gte: new Date(end - day), $lt: new Date(end) };
    const [submitted, lowConfidence, outstanding] = await Promise.all([
      Entries.countDocuments({ ...scope, createdAt: yesterday }),
      Entries.countDocuments({ ...scope, createdAt: yesterday, confidenceScore: { $lt: REVIEW_THRESHOLD } }),
      Entries.countDocuments(pending),
    ]);
    const accepted = preview ? 0 : await deliver(`daily-report/${workspaceId}/${date}`,
      `Evidence Mapper | Daily report for ${date} IST`,
      `Entries submitted on ${date} (IST): ${submitted}\nBelow 0.70: ${lowConfidence}\nLow-confidence entries still awaiting review across all dates: ${outstanding}\n${config.link}`.trim());
    return privateJson({ preview, date, submitted, lowConfidence, outstanding, accepted });
  } catch {
    return privateJson({ error: "Automation incomplete. Check database and email provider logs." }, 503);
  }
}
