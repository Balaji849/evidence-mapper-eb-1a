import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import mongoose from "mongoose";
import { POST } from "@/app/api/automation/[job]/route";

const secret = "x".repeat(64);
function run(job: string, mode = "", token = secret) {
  return POST(new Request(`https://example.org/api/automation/${job}?mode=${mode}`, {
    method: "POST", headers: { "X-Evidence-Automation": token },
  }), { params: Promise.resolve({ job }) });
}

test("n8n imports use protected routes and preview manual runs", () => {
  const jobs = readdirSync("n8n").filter(file => file.endsWith(".json")).map(file => {
    const workflow = JSON.parse(readFileSync("n8n/" + file, "utf8"));
    assert.equal(workflow.active, false);
    const http = workflow.nodes[1].parameters;
    assert.equal(http.genericAuthType, "httpTemplatedCustomAuth");
    assert.match(http.queryParameters.parameters[0].value, /production' \? 'live' : 'preview'/);
    return new URL(http.url).pathname;
  });
  assert.deepEqual(jobs.sort(), ["escalation", "reminder", "report", "verification"].map(job => "/api/automation/" + job));
});

test("automation denies unauthorized access, previews without email and deduplicates live messages", async t => {
  const env = { ...process.env };
  Object.assign(process.env, {
    N8N_AUTOMATION_SECRET: secret, PUBLIC_REVIEW_WORKSPACE_ID: "demo",
    MANAGER_EMAILS_JSON: '{"demo":"review@example.com"}',
    RESEND_API_KEY: "mock", ALERT_FROM_EMAIL: "sender@example.com",
  });
  const cache = globalThis as typeof globalThis & { evidenceMapperConnection?: Promise<unknown> };
  const old = cache.evidenceMapperConnection;
  t.after(() => { process.env = env; cache.evidenceMapperConnection = old; });
  const sent = new Set<string>();
  const db = { collection: () => ({
    findOne: async () => ({ role: "manager" }),
    findOneAndUpdate: async ({ _id }: { _id: string }) => ({
      startedAt: new Date(), acceptedAt: sent.has(_id) ? new Date() : null,
    }),
    updateOne: async ({ _id }: { _id: string }) => sent.add(_id),
  }) };
  cache.evidenceMapperConnection = Promise.resolve({ connection: { db } });
  const mail = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "accepted" }));
  t.mock.method(mongoose.Query.prototype, "exec", async function (this: { op: string }) {
    if (this.op === "countDocuments") return 1;
    if (this.op === "find") return [{ _id: "0123456789abcdef01234567", workspaceId: "demo" }];
    return { _id: "0123456789abcdef01234567" };
  });
  assert.equal((await run("report", "live", "bad")).status, 401);
  assert.equal((await run("unknown")).status, 404);
  for (const job of ["escalation", "reminder", "report"]) {
    const body = await (await run(job)).json();
    assert.equal(body.preview, true);
    assert.equal(body.accepted, 0);
  }
  assert.equal(mail.mock.callCount(), 0);
  for (const job of ["reminder", "report"]) {
    assert.equal((await (await run(job, "live")).json()).accepted, 1);
    assert.equal((await (await run(job, "live")).json()).accepted, 0);
  }
  assert.equal(mail.mock.callCount(), 2);
});
