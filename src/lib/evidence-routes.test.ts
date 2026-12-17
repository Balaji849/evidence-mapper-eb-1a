import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { after, before, test, type TestContext } from "node:test";
import mongoose, { type Query } from "mongoose";
import { NextRequest } from "next/server";
import { GET as listEntries, POST as createEntry } from "@/app/api/entries/route";
import { PATCH as updateEntry } from "@/app/api/entries/[id]/route";
import { GET as getSession, POST as signIn } from "@/app/api/session/route";
import { GET as loadProfile, PUT as saveProfile } from "@/app/api/profile/route";
import type { WorkspaceRole } from "./schemas";

const host = "127.0.0.1:3000";
const origin = `http://${host}`;
const workspaceId = "fictional-workspace";
const entryId = "507f1f77bcf86cd799439011";
const review = { action: "update_review", status: "Ready for review", managerNote: "Fictional review" };
const attachment = { action: "attach_file", proofItemId: "fictional-proof", fileName: "fictional.pdf", fileType: "application/pdf" };
const submission = {
  achievementText: "I reviewed two fictional conference papers.",
  consent: true,
  requestId: "507f1f77bcf86cd799439012",
};

const savedEnv = process.env.NODE_ENV;
before(() => { Object.assign(process.env, { NODE_ENV: "test" }); });
after(() => {
  if (savedEnv === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
  else Object.assign(process.env, { NODE_ENV: savedEnv });
});

function request(method: string, path: string, body?: unknown, cookie?: string, requestOrigin = origin) {
  const headers = new Headers({ host, origin: requestOrigin });
  if (cookie) headers.set("cookie", cookie);
  if (body !== undefined) headers.set("content-type", "application/json");
  return new NextRequest(`${origin}${path}`, { method, headers, body: JSON.stringify(body) });
}

function updateRequest(body: unknown, cookie: string) {
  return updateEntry(request("PATCH", `/api/entries/${entryId}`, body, cookie), {
    params: Promise.resolve({ id: entryId }),
  });
}

// Leave the route, session checks and query construction intact. Replace only the Mongo connection.
function fakeAccessDatabase(t: TestContext, role: WorkspaceRole, options: { expired?: boolean; unavailable?: boolean } = {}) {
  const token = randomBytes(32).toString("hex");
  const session = {
    _id: createHash("sha256").update(token).digest("hex"),
    grantId: "fixture-grant",
    expiresAt: new Date(Date.now() + (options.expired ? -60_000 : 60_000)),
  };
  const sessions = {
    findOne: async (filter: { _id: string; expiresAt?: { $gt: Date } }) => {
      if (options.unavailable) throw new Error("Simulated MongoDB outage");
      const matchesExpiry = !filter.expiresAt || session.expiresAt > filter.expiresAt.$gt;
      return filter._id === session._id && matchesExpiry ? session : null;
    },
  };
  const grants = {
    findOne: async (filter: { _id: string }) =>
      filter._id === session.grantId ? { _id: session.grantId, role, workspaceId } : null,
  };
  let profile = { name: "", field: "" };
  const db = {
    collection(name: string) {
      if (name === "workspace_sessions") return sessions;
      if (name === "workspace_access") return grants;
      if (name === "applicant_profiles") return {
        findOne: async ({ _id }: { _id: string }) => _id === workspaceId ? profile : null,
        updateOne: async ({ _id }: { _id: string }, { $set }: { $set: typeof profile }) => {
          assert.equal(_id, workspaceId);
          profile = $set;
        },
      };
      if (name === "workspace_analysis_usage") return { createIndex: async () => {}, updateOne: async () => {} };
      throw new Error(`Unexpected fixture collection: ${name}`);
    },
  };

  const connectionCache = globalThis as typeof globalThis & { evidenceMapperConnection?: Promise<unknown> };
  const previous = connectionCache.evidenceMapperConnection;
  connectionCache.evidenceMapperConnection = Promise.resolve({ connection: { db } });
  t.after(() => {
    if (previous === undefined) delete connectionCache.evidenceMapperConnection;
    else connectionCache.evidenceMapperConnection = previous;
  });
  return `evidence_session=${token}`;
}

test("applicant profile writes stay in the signed-in workspace", async t => {
  const cookie = fakeAccessDatabase(t, "client");
  const body = { name: "Example", field: "Robotics" };
  assert.equal((await saveProfile(request("PUT", "/api/profile", { ...body, workspaceId: "other" }, cookie))).status, 400);
  assert.equal((await saveProfile(request("PUT", "/api/profile", body, cookie, "https://example.invalid"))).status, 403);
  assert.equal((await saveProfile(request("PUT", "/api/profile", body, cookie))).status, 200);
  assert.deepEqual(await (await loadProfile(request("GET", "/api/profile", undefined, cookie))).json(), body);
});

test("manager and anonymous sessions cannot open or edit a client profile", async t => {
  const cookie = fakeAccessDatabase(t, "manager");
  for (const session of [cookie, undefined]) {
    assert.equal((await loadProfile(request("GET", "/api/profile", undefined, session))).status, 403);
    assert.equal((await saveProfile(request("PUT", "/api/profile", {}, session))).status, 403);
  }
});

test("invalid and unknown access codes cannot establish a session", async (t) => {
  fakeAccessDatabase(t, "client");
  for (const code of ["invalid", randomBytes(32).toString("hex")]) {
    const response = await signIn(request("POST", "/api/session", { code }));
    assert.equal(response.status, 401);
    assert.equal(response.headers.get("set-cookie"), null);
  }
});

test("public intake creates isolated clients and uses only the configured review workspace", async (t) => {
  const saved = process.env.PUBLIC_REVIEW_WORKSPACE_ID;
  process.env.PUBLIC_REVIEW_WORKSPACE_ID = workspaceId;
  const cache = globalThis as typeof globalThis & { evidenceMapperConnection?: Promise<unknown> };
  const previous = cache.evidenceMapperConnection;
  t.after(() => {
    if (saved === undefined) delete process.env.PUBLIC_REVIEW_WORKSPACE_ID;
    else process.env.PUBLIC_REVIEW_WORKSPACE_ID = saved;
    cache.evidenceMapperConnection = previous;
  });
  type Grant = { _id: string; role: string; workspaceId: string; reviewWorkspaceId?: string };
  const clients: Grant[] = [];
  const collections = {
    workspace_access: {
      findOne: async (filter: Partial<Grant>) => filter.workspaceId === workspaceId && filter.role === "manager"
        ? { role: "manager", workspaceId } : clients.find(client => client._id === filter._id),
      insertOne: async (client: Grant) => { clients.push(client); },
    },
    workspace_sessions: { createIndex: async () => {}, insertOne: async () => {} },
    workspace_analysis_usage: { createIndex: async () => {}, updateOne: async () => {} },
  };
  const db = { collection: (name: keyof typeof collections) => collections[name] };
  cache.evidenceMapperConnection = Promise.resolve({ connection: { db } });
  const start = (consent: boolean) => signIn(request("POST", "/api/session", {
    action: "start", consent, role: "manager", reviewWorkspaceId: "other",
  }));
  assert.equal((await start(false)).status, 400);
  for (let i = 0; i < 2; i++) {
    const response = await start(true);
    const { role, returnCode } = await response.json();
    assert.equal(role, "client");
    assert.match(response.headers.get("set-cookie") ?? "", /HttpOnly/);
    assert.equal(clients[i]._id, createHash("sha256").update(returnCode).digest("hex"));
    assert.equal(clients[i].reviewWorkspaceId, workspaceId);
    assert.notEqual(clients[i].workspaceId, workspaceId);
    assert.equal(clients[i].role, "client");
    const wrongRole = await signIn(request("POST", "/api/session", { code: returnCode, expectedRole: "manager" }));
    assert.equal(wrongRole.status, 403);
    assert.equal(wrongRole.headers.get("set-cookie"), null);
  }
  assert.notEqual(clients[0].workspaceId, clients[1].workspaceId);
});

for (const [score, outcome] of [
  [0.699, "accepted"], [0.70, undefined], [0.85, undefined], [0.4, "failed"], [0.3, "unconfigured"],
] as const) {
  test(`submission at ${score} has manager alert ${outcome ?? "disabled"}`, async (t) => {
    const cookie = fakeAccessDatabase(t, "client");
    const settings = {
      GEMINI_API_KEY: "fictional", GEMINI_MODEL: "gemini-test",
      RESEND_API_KEY: "fictional", ALERT_FROM_EMAIL: "alerts@example.com",
      MANAGER_EMAILS_JSON: JSON.stringify({
        other: "other@example.com",
        ...(outcome !== "unconfigured" && { [workspaceId]: "manager@example.com" }),
      }),
    };
    for (const [key, value] of Object.entries(settings)) {
      const old = process.env[key];
      process.env[key] = value;
      t.after(() => { if (old === undefined) delete process.env[key]; else process.env[key] = old; });
    }
    const emails: RequestInit[] = [];
    t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
      if (String(url) === "https://api.resend.com/emails") {
        emails.push(options);
        return Response.json({ id: "fixture" }, { status: outcome === "failed" ? 503 : 200 });
      }
      const text = JSON.stringify({ confidenceScore: score, criterionId: 4, reason: "Peer review", missingEvidence: [] });
      return Response.json({ candidates: [{ content: { role: "model", parts: [{ text }] } }] });
    });

    let saved: Record<string, unknown> | undefined;
    t.mock.method(mongoose.Query.prototype, "exec", async function (this: Query<unknown, unknown>) {
      const update = this.getUpdate() as { $setOnInsert?: object; $set?: object };
      if (!update) return saved ?? null;
      if (update.$setOnInsert) {
        saved = { ...this.getFilter(), ...update.$setOnInsert };
        return { value: saved, lastErrorObject: { upserted: true } };
      }
      saved = { ...saved, ...update.$set };
      return saved;
    });
    const response = await createEntry(request("POST", "/api/entries", submission, cookie));
    const body = await response.json();
    assert.equal(response.status, 201, JSON.stringify(body));
    assert.equal(body.confidenceScore, score);
    assert.ok(body.proofItems.length > 0);
    assert.equal(body.managerAlert, outcome);
    assert.equal(saved?.managerAlert, outcome);
    const replay = await createEntry(request("POST", "/api/entries", submission, cookie));
    assert.equal(replay.status, 200);
    assert.equal(emails.length, outcome === "accepted" || outcome === "failed" ? 1 : 0);
    if (emails.length) {
      assert.deepEqual(JSON.parse(String(emails[0].body)).to, ["manager@example.com"]);
      const message = JSON.parse(String(emails[0].body));
      assert.ok(message.subject.includes(body.id.slice(-8)));
      assert.ok(message.text.includes(`Match confidence: ${score} (review threshold: 0.70)`));
      assert.ok(message.text.includes("Criterion 4"));
      assert.ok(!message.subject.includes("[Test]"));
      assert.ok(!String(emails[0].body).includes(submission.achievementText));
      assert.equal(new Headers(emails[0].headers).get("Idempotency-Key"), `manager-review/${body.id}`);
    }
  });
}

test("session status and protected entries reject an expired session", async (t) => {
  const cookie = fakeAccessDatabase(t, "client", { expired: true });
  const session = await getSession(request("GET", "/api/session", undefined, cookie));
  assert.deepEqual(await session.json(), { role: null });
  const entries = await listEntries(request("GET", "/api/entries", undefined, cookie));
  assert.equal(entries.status, 401);
});

test("unauthenticated evidence requests and foreign-origin writes are denied", async () => {
  const entries = await listEntries(request("GET", "/api/entries"));
  assert.equal(entries.status, 401);
  const save = await createEntry(request("POST", "/api/entries", submission));
  assert.equal(save.status, 401);
  const foreignWrite = await createEntry(request("POST", "/api/entries", submission, undefined, "https://example.invalid"));
  assert.equal(foreignWrite.status, 403);
});

test("clients cannot submit a case manager review", async (t) => {
  const cookie = fakeAccessDatabase(t, "client");
  assert.equal((await updateRequest(review, cookie)).status, 403);
});

test("case managers cannot create achievements or add proof file details", async (t) => {
  const cookie = fakeAccessDatabase(t, "manager");
  const save = await createEntry(request("POST", "/api/entries", submission, cookie));
  assert.equal(save.status, 403);
  assert.equal((await updateRequest(attachment, cookie)).status, 403);
});

test("authenticated submissions still require valid text and affirmative consent", async (t) => {
  const cookie = fakeAccessDatabase(t, "client");
  for (const body of [
    { ...submission, achievementText: " ".repeat(25) },
    { ...submission, achievementText: "a".repeat(2001) },
    { ...submission, consent: undefined },
    { ...submission, consent: false },
  ]) {
    const response = await createEntry(request("POST", "/api/entries", body, cookie));
    assert.equal(response.status, 400);
  }
});

test("proof metadata over the filename limit is rejected", async (t) => {
  const cookie = fakeAccessDatabase(t, "client");
  const response = await updateRequest({ ...attachment, fileName: "a".repeat(252) + ".pdf" }, cookie);
  assert.equal(response.status, 400);
});

test("list and review queries use the signed-in workspace", async (t) => {
  const cookie = fakeAccessDatabase(t, "manager");
  const read = t.mock.method(mongoose.Query.prototype, "exec", async function () { return []; });
  const entries = await listEntries(request("GET", "/api/entries", undefined, cookie));
  assert.equal(entries.status, 200);
  assert.equal(read.mock.calls.length, 1);
  const scope = { $or: [{ workspaceId }, { reviewWorkspaceId: workspaceId }] };
  assert.deepEqual((read.mock.calls[0].this as Query<unknown, unknown>).getFilter(), scope);
  read.mock.restore();

  const write = t.mock.method(mongoose.Query.prototype, "exec", async function () { return null; });
  assert.equal((await updateRequest(review, cookie)).status, 404);
  assert.equal(write.mock.calls.length, 1);
  assert.deepEqual((write.mock.calls[0].this as Query<unknown, unknown>).getFilter(), { _id: entryId, ...scope });
});

test("a MongoDB lookup failure returns a private 503 instead of an empty workspace", async (t) => {
  const cookie = fakeAccessDatabase(t, "client", { unavailable: true });
  const entries = await listEntries(request("GET", "/api/entries", undefined, cookie));
  assert.equal(entries.status, 503);
  assert.equal(entries.headers.get("cache-control"), "no-store");
  assert.deepEqual(await entries.json(), { error: "Could not load evidence entries. Try again." });
});
