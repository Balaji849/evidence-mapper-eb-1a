import { createHash, randomBytes, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { connectDatabase } from "./db";

export type AccessRole = "client" | "manager";
type Access = { workspaceId: string; role: AccessRole; reviewWorkspaceId?: string };
type Grant = Access & { _id: string; createdAt?: Date };
type Session = { _id: string; grantId: string; expiresAt: Date };
type Usage = { _id: string; count: number; expiresAt: Date };

const lifetimeSeconds = 12 * 60 * 60;
const tokenPattern = /^[0-9a-f]{64}$/;

function sessionCookie() {
  return process.env.NODE_ENV === "production" ? "__Host-evidence_session" : "evidence_session";
}

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function privateJson(body: unknown, status = 200, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Cache-Control", "no-store");
  return NextResponse.json(body, { status, headers: responseHeaders });
}

function allowedLocalHost(host: string) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
}

export function mutationOriginIsAllowed(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (process.env.NODE_ENV === "production") {
    const configured = process.env.APP_ORIGIN?.trim();
    return Boolean(configured?.startsWith("https://") && origin === configured);
  }

  const host = request.headers.get("host") ?? "";
  return allowedLocalHost(host) && origin === `http://${host}`;
}

async function databaseCollections() {
  const mongoose = await connectDatabase();
  const db = mongoose.connection.db!;
  return {
    grants: db.collection<Grant>("workspace_access"),
    sessions: db.collection<Session>("workspace_sessions"),
    usage: db.collection<Usage>("workspace_analysis_usage"),
  };
}

export async function getAccess(request: NextRequest): Promise<Access | null> {

  const token = request.cookies.get(sessionCookie())?.value;
  if (!token || !tokenPattern.test(token)) return null;

  const { grants, sessions } = await databaseCollections();
  const session = await sessions.findOne({ _id: hash(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;

  const grant = await grants.findOne({ _id: session.grantId });
  return grant && { role: grant.role, workspaceId: grant.workspaceId, reviewWorkspaceId: grant.reviewWorkspaceId };
}

export async function startClientWorkspace() {
  const { grants } = await databaseCollections();
  const reviewWorkspaceId = process.env.PUBLIC_REVIEW_WORKSPACE_ID?.trim();
  if (!reviewWorkspaceId || !await grants.findOne({ workspaceId: reviewWorkspaceId, role: "manager" })) {
    return privateJson({ error: "New workspaces are temporarily unavailable. Your text is still here." }, 503);
  }
  const limit = await reserveAnalysis("public-starts");
  if (limit) return limit;
  const code = randomBytes(32).toString("hex");
  const grant: Grant = { _id: hash(code), role: "client", workspaceId: randomUUID(), reviewWorkspaceId, createdAt: new Date() };
  await grants.insertOne(grant);
  return openSession(grant, code);
}

export async function signIn(code: string, expectedRole?: AccessRole) {
  if (!tokenPattern.test(code)) return privateJson({ error: "Check the access code and try again." }, 401);

  const { grants } = await databaseCollections();
  const grant = await grants.findOne({ _id: hash(code) });
  if (!grant) return privateJson({ error: "Check the access code and try again." }, 401);
  if (expectedRole && expectedRole !== grant.role) {
    return privateJson({ error: "This code belongs to the other dashboard. Switch dashboards and try again." }, 403);
  }
  return openSession(grant);
}

async function openSession(grant: Grant, returnCode?: string) {
  const { sessions } = await databaseCollections();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + lifetimeSeconds * 1000);
  await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await sessions.insertOne({ _id: hash(token), grantId: grant._id, expiresAt });

  const response = privateJson({ role: grant.role, returnCode });
  response.cookies.set(sessionCookie(), token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", expires: expiresAt,
  });
  return response;
}

export async function signOut(request: NextRequest) {
  const token = request.cookies.get(sessionCookie())?.value;
  if (token && tokenPattern.test(token)) {
    const { sessions } = await databaseCollections();
    await sessions.deleteOne({ _id: hash(token) });
  }

  const response = privateJson({ role: null });
  response.cookies.set(sessionCookie(), "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0,
  });
  return response;
}

export function scopeEntries(access: Access) {
  if (access.role === "manager") {
    return { $or: [{ workspaceId: access.workspaceId }, { reviewWorkspaceId: access.workspaceId }] };
  }
  return { workspaceId: access.workspaceId };
}

export async function reserveAnalysis(workspaceId: string) {
  const { usage } = await databaseCollections();
  const windowMs = 10 * 60 * 1000;
  const window = Math.floor(Date.now() / windowMs);
  const _id = `${workspaceId}:${window}`;
  try {
    await usage.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await usage.updateOne({ _id, count: { $lt: 12 } }, {
      $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) },
    }, { upsert: true });
    return null;
  } catch (error) {
    if (typeof error !== "object" || !error || !("code" in error) || error.code !== 11000) throw error;
    return privateJson({ error: "This workspace has reached its analysis limit. Wait a few minutes and try again." }, 429, {
      "Retry-After": String(Math.max(1, Math.ceil(((window + 1) * windowMs - Date.now()) / 1000))),
    });
  }
}
