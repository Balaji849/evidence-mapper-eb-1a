import type { NextRequest } from "next/server";
import { getAccess, mutationOriginIsAllowed, privateJson } from "@/lib/access";
import { profiles } from "@/lib/profiles";
import { ProfileSchema } from "@/lib/schemas";
import { readJson } from "@/lib/request-json";
import { storageError } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const access = await getAccess(request);
    if (access?.role !== "client") return privateJson({ error: "Sign in as an applicant." }, 403);
    const profile = await (await profiles()).findOne({ _id: access.workspaceId });
    return privateJson({ name: profile?.name ?? "", field: profile?.field ?? "" });
  } catch (error) {
    return storageError(error, "Could not load your profile.");
  }
}

export async function PUT(request: NextRequest) {
  if (!mutationOriginIsAllowed(request)) return privateJson({ error: "Open Evidence Mapper directly." }, 403);
  try {
    const access = await getAccess(request);
    if (access?.role !== "client") return privateJson({ error: "Sign in as an applicant." }, 403);
    const input = ProfileSchema.strict().safeParse(await readJson(request));
    if (!input.success) return privateJson({ error: "Check your name and field." }, 400);
    await (await profiles()).updateOne({ _id: access.workspaceId }, { $set: input.data }, { upsert: true });
    return privateJson(input.data);
  } catch (error) {
    return storageError(error, "Could not save your profile.");
  }
}
