import { createHash, randomUUID } from "node:crypto";
import { Types } from "mongoose";
import type { NextRequest } from "next/server";
import { getAccess, mutationOriginIsAllowed, privateJson, reserveAnalysis, scopeEntries } from "@/lib/access";
import { getCriterionById } from "@/lib/criteria";
import { connectDatabase, storageError } from "@/lib/db";
import { analyzeAchievement, GeminiAnalysisError } from "@/lib/gemini";
import { readJson } from "@/lib/request-json";
import { profiles } from "@/lib/profiles";
import { dispatchAlert } from "@/lib/manager-alert";
import { CreateEntryRequestSchema, REVIEW_THRESHOLD } from "@/lib/schemas";
import { EvidenceEntryModel, toEvidenceEntryDTO } from "@/models/EvidenceEntry";

export async function GET(request: NextRequest) {
  try {
    const access = await getAccess(request);
    if (!access) return privateJson({ error: "Sign in to open your evidence entries." }, 401);
    await connectDatabase();
    const entries = await EvidenceEntryModel.find(scopeEntries(access)).sort({ createdAt: -1, _id: -1 }).lean().exec();
    const result = entries.map(toEvidenceEntryDTO);
    if (access.role === "manager" && entries.length) {
      const ids = [...new Set(entries.flatMap(entry => entry.workspaceId ? [entry.workspaceId] : []))];
      const rows = await (await profiles()).find({ _id: { $in: ids } }).toArray();
      const byId = new Map(rows.map(({ _id, name, field }) => [_id, { name, field }]));
      entries.forEach((entry, index) => { result[index].profile = byId.get(entry.workspaceId ?? ""); });
    }
    return privateJson(result);
  } catch (error) {
    return storageError(error, "Could not load evidence entries. Try again.");
  }
}

export async function POST(request: NextRequest) {
  if (!mutationOriginIsAllowed(request)) return privateJson({ error: "Open Evidence Mapper directly to save an entry." }, 403);

  try {
    const access = await getAccess(request);
    if (!access) return privateJson({ error: "Sign in to save an entry." }, 401);
    if (access.role === "manager") return privateJson({ error: "Use the client workspace to submit an achievement." }, 403);

    const input = CreateEntryRequestSchema.safeParse(await readJson(request));
    if (!input.success) return privateJson({ error: "Enter 20 to 2,000 characters and confirm how the achievement will be used." }, 400);

    const { achievementText, requestId } = input.data;
    const id = createHash("sha256").update(`${access.workspaceId}:${requestId}`).digest("hex").slice(0, 24);
    const filter = { _id: new Types.ObjectId(id), workspaceId: access.workspaceId };
    await connectDatabase();

    const existing = await EvidenceEntryModel.findOne(filter).lean().exec();
    if (existing) {
      return existing.achievementText === achievementText
        ? privateJson(toEvidenceEntryDTO(existing))
        : privateJson({ error: "Edit the achievement and submit it again." }, 409);
    }

    const limit = await reserveAnalysis(access.workspaceId);
    if (limit) return limit;
    if (access.reviewWorkspaceId) {
      const publicLimit = await reserveAnalysis("public-analysis");
      if (publicLimit) return publicLimit;
    }
    const analysisConsentAt = new Date();
    const analysis = await analyzeAchievement(achievementText);
    const now = new Date();
    const criterion = getCriterionById(analysis.criterionId);
    const score = criterion ? analysis.confidenceScore : 0;
    const evidence = analysis.missingEvidence.length ? analysis.missingEvidence :
      criterion?.typicalProof ?? ["A dated record showing your role, what you did and the outcome"];
    const entry = {
      workspaceId: access.workspaceId,
      reviewWorkspaceId: access.reviewWorkspaceId,
      analysisConsentAt,
      contribution: analysis.contribution,
      achievementText,
      criterionId: analysis.criterionId,
      criterionTitle: criterion?.title ?? null,
      reason: analysis.reason,
      confidenceScore: score,
      confidence: score < 0.4 ? "low" : score < REVIEW_THRESHOLD ? "medium" : "high",
      ...(score < REVIEW_THRESHOLD && { managerAlert: "queued", retryAt: now }),
      proofItems: evidence.map((label) => ({ id: randomUUID(), label, files: [] })),
      status: "Needs proof" as const,
      managerNote: "",
      createdAt: now,
      updatedAt: now,
    };

    const { value: saved, lastErrorObject } = await EvidenceEntryModel.findOneAndUpdate(
      filter,
      { $setOnInsert: entry },
      { upsert: true, returnDocument: "after", timestamps: false, runValidators: true, includeResultMetadata: true, lean: true },
    ).exec();

    if (!saved) throw new Error("The saved evidence entry was unavailable.");
    if (saved.achievementText !== achievementText) return privateJson({ error: "Edit the achievement and submit it again." }, 409);
    if (saved.managerAlert === "queued") {
      saved.managerAlert = await dispatchAlert(id, access.workspaceId);
    }
    return privateJson(toEvidenceEntryDTO(saved), lastErrorObject?.upserted ? 201 : 200);
  } catch (error) {
    if (error instanceof GeminiAnalysisError) return privateJson({ error: error.message }, error.status);
    return storageError(error, "Could not save the evidence entry. Your text is still in the form. Try again.");
  }
}
