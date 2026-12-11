import type { NextRequest } from "next/server";
import { getAccess, mutationOriginIsAllowed, privateJson, signIn, signOut } from "@/lib/access";
import { readJson } from "@/lib/request-json";

export async function GET(request: NextRequest) {
  try {
    return privateJson({ role: (await getAccess(request))?.role ?? null });
  } catch {
    return privateJson({ error: "Could not verify workspace access. Try again." }, 503);
  }
}

export async function POST(request: NextRequest) {
  if (!mutationOriginIsAllowed(request)) return privateJson({ error: "Open Evidence Mapper directly to sign in." }, 403);
  const input = await readJson(request);
  if (!input || typeof input !== "object" || !("code" in input) || typeof input.code !== "string") {
    return privateJson({ error: "Enter your workspace access code." }, 400);
  }

  try {
    return await signIn(input.code.trim());
  } catch {
    return privateJson({ error: "Could not sign in. Try again." }, 503);
  }
}

export async function DELETE(request: NextRequest) {
  if (!mutationOriginIsAllowed(request)) return privateJson({ error: "Open Evidence Mapper directly to sign out." }, 403);
  try {
    return await signOut(request);
  } catch {
    return privateJson({ error: "Could not sign out. Try again." }, 503);
  }
}
