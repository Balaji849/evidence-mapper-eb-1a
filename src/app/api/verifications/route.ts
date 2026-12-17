import type { NextRequest } from "next/server";
import { z } from "zod";
import { getAccess, mutationOriginIsAllowed, privateJson, reserveAnalysis, scopeEntries } from "@/lib/access";
import { readJson } from "@/lib/request-json";
import { audit, day, token, requests, view, type Verification } from "@/lib/verification";
import { EvidenceEntryModel } from "@/models/EvidenceEntry";
import { screenDraft } from "@/lib/screening";

const id = z.string().regex(/^[a-f0-9]{24}$/);
const revision = z.string().regex(/^[a-f0-9]{64}$/);
const body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("consent"),
    id,
    recipient: z.email().max(254),
    claim: z.string().trim().min(10).max(2000),
    consent: z.literal(true),
    previous: revision.optional(),
  }),
  z.object({ action: z.enum(["approve", "revoke"]), id, revision }),
]);
const conflict = () =>
  privateJson({ error: "Request changed or expired. Refresh and review it again." }, 409);

export async function GET(request: NextRequest) {
  try {
    const access = await getAccess(request);
    if (!access) return privateJson({ error: "Sign in again." }, 401);
    const filter =
      access.role === "manager" ? { manager: access.workspaceId } : { workspaceId: access.workspaceId };
    return privateJson((await (await requests()).find(filter).toArray()).map(view));
  } catch {
    return privateJson({ error: "Could not load verification requests." }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (!mutationOriginIsAllowed(request)) return privateJson({ error: "Invalid origin." }, 403);
  try {
    const access = await getAccess(request);
    if (!access) return privateJson({ error: "Sign in again." }, 401);
    const parsed = body.safeParse(await readJson(request));
    if (!parsed.success) return privateJson({ error: "Check the recipient and statement." }, 400);
    const input = parsed.data;
    const entry = await EvidenceEntryModel.findOne({ _id: input.id, ...scopeEntries(access) })
      .lean()
      .exec();
    if (!entry?.workspaceId || entry.demoEntry) return privateJson({ error: "Entry unavailable." }, 404);
    const manager = entry.reviewWorkspaceId || entry.workspaceId;
    const isManager = access.role === "manager";
    if (
      (isManager && manager !== access.workspaceId) ||
      (input.action !== "revoke" && isManager !== (input.action === "approve"))
    )
      return privateJson({ error: "This role cannot perform that action." }, 403);
    const collection = await requests();
    const key = { _id: input.id, workspaceId: entry.workspaceId, manager };
    const now = new Date();
    if (input.action === "consent") {
      const screened = screenDraft(input.claim);
      if (!screened || screened.flags.length)
        return privateJson({ error: "Remove sensitive details from the statement." }, 400);
      const limit = await reserveAnalysis("verification:" + access.workspaceId);
      if (limit) return limit;
      const revision = token();
      const row: Verification = {
        ...key,
        revision,
        recipient: input.recipient,
        claim: input.claim,
        status: "review",
        consentAt: now,
        expiresAt: new Date(+now + 14 * day),
        sequence: 0,
        deliveries: [],
        history: [audit("Applicant consented", revision, access.workspaceId)],
      };
      if (input.previous) {
        const old = await collection.findOne({ ...key, revision: input.previous });
        if (!old || !(old.status === "revoked" || view(old).status === "expired")) return conflict();
        row.history = [...old.history, ...row.history];
        if (
          !(await collection.replaceOne({ ...key, revision: old.revision, status: old.status }, row))
            .matchedCount
        )
          return conflict();
      } else await collection.insertOne(row);
      return privateJson(view(row), 201);
    }
    const approve = input.action === "approve";
    const row = await collection.findOneAndUpdate(
      {
        ...key,
        revision: input.revision,
        status: { $in: approve ? ["review"] : ["review", "queued", "pending"] },
        expiresAt: { $gt: now },
      },
      {
        $set: approve ? { status: "queued", approvedAt: now, due: now } : { status: "revoked" },
        ...(!approve && { $unset: { challenge: "" as const, session: "" as const, due: "" as const } }),
        $push: {
          history: audit(
            approve ? "Manager approved" : isManager ? "Manager revoked" : "Applicant withdrew",
            input.revision,
            access.workspaceId,
          ),
        },
      },
      { returnDocument: "after" },
    );
    return row ? privateJson(view(row)) : conflict();
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) return conflict();
    return privateJson({ error: "Unable to update verification." }, 503);
  }
}
