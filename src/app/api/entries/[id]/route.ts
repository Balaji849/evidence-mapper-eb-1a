import { isObjectIdOrHexString } from "mongoose";
import type { NextRequest } from "next/server";
import { getAccess, mutationOriginIsAllowed, privateJson, scopeEntries } from "@/lib/access";
import { connectDatabase, storageError } from "@/lib/db";
import { readJson } from "@/lib/request-json";
import { PatchEntryRequestSchema } from "@/lib/schemas";
import { EvidenceEntryModel, toEvidenceEntryDTO } from "@/models/EvidenceEntry";

const updateOptions = { returnDocument: "after", runValidators: true } as const;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!mutationOriginIsAllowed(request)) return privateJson({ error: "Open Evidence Mapper directly to save changes." }, 403);
  const { id } = await params;
  if (!isObjectIdOrHexString(id)) {
    return Response.json({ error: "Provide a valid evidence entry ID." }, { status: 400 });
  }

  const input = PatchEntryRequestSchema.safeParse(await readJson(request));
  if (!input.success) {
    return Response.json({ error: "Provide valid proof file details or a review update." }, { status: 400 });
  }

  const patch = input.data;
  try {
    const access = await getAccess(request);
    if (!access) return privateJson({ error: "Sign in to save changes." }, 401);
    if ((patch.action === "update_review" && access.role === "client") || (patch.action === "attach_file" && access.role === "manager")) {
      return privateJson({ error: "Your role cannot make this change." }, 403);
    }
    await connectDatabase();
    const filter = { _id: id, ...scopeEntries(access) };

    if (patch.action === "update_review") {
      const entry = await EvidenceEntryModel.findOneAndUpdate(
        filter,
        { $set: { status: patch.status, managerNote: patch.managerNote, reviewedAt: new Date() }, $unset: { retryAt: 1 } },
        updateOptions,
      ).lean().exec();
      return entry
        ? privateJson(toEvidenceEntryDTO(entry))
        : Response.json({ error: "Evidence entry was not found." }, { status: 404 });
    }

    const { proofItemId, fileName, fileType } = patch;
    // Store a repeated selection once per proof item, including concurrent retries.
    const entry = await EvidenceEntryModel.findOneAndUpdate(
      {
        ...filter,
        proofItems: { $elemMatch: { id: proofItemId, files: { $not: { $elemMatch: { fileName, fileType } } } } },
      },
      { $push: { "proofItems.$.files": { fileName, fileType, uploadedAt: new Date() } } },
      updateOptions,
    ).lean().exec() ?? await EvidenceEntryModel.findOne({ ...filter, proofItems: { $elemMatch: { id: proofItemId } } }).lean().exec();

    return entry
      ? privateJson(toEvidenceEntryDTO(entry))
      : Response.json({ error: "Evidence entry or proof item was not found." }, { status: 404 });
  } catch (error) {
    return storageError(error, "Could not save the evidence update. Try again.");
  }
}
