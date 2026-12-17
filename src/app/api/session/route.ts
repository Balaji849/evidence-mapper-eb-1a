import type { NextRequest } from "next/server";
import { getAccess, mutationOriginIsAllowed, privateJson, signIn, signOut, startClientWorkspace } from "@/lib/access";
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
  if (input && typeof input === "object" && "action" in input && input.action === "start" && "consent" in input && input.consent === true) {
    try {
      if (await getAccess(request)) return privateJson({ error: "A workspace is already open. Refresh to continue." }, 409);
      return await startClientWorkspace();
    } catch {
      return privateJson({ error: "Could not start a workspace. Try again." }, 503);
    }
  }
  if (!input || typeof input !== "object" || !("code" in input) || typeof input.code !== "string") {
    return privateJson({ error: "Enter your workspace access code." }, 400);
  }

  try {
    const role = "expectedRole" in input ? input.expectedRole : undefined;
    if (role !== undefined && role !== "client" && role !== "manager") return privateJson({ error: "Invalid role." }, 400);
    return await signIn(input.code.trim(), role);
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
