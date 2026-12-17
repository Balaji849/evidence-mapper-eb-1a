import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { connectDatabase } from "./db";
import { screenDraft } from "./screening";
import { digest, requests, token } from "./verification";
import { employerJob } from "./employer-job";
import { POST as employer } from "@/app/api/employer/route";
import { POST as manage } from "@/app/api/verifications/route";
import { EvidenceEntryModel } from "@/models/EvidenceEntry";
import { createHmac } from "node:crypto";
import { POST as webhook } from "@/app/api/employer/events/route";

test("screening removes identifying data without rewriting the contribution", () => {
  const review = screenDraft("I built Project Orion for test@example.org and cut errors by 47%.");
  assert.equal(review?.summary, "I built [internal name] for [email] and cut errors by [metric].");
  assert.deepEqual(screenDraft(review!.summary)?.flags, []);
});

test("employer delivery defaults to off", async () => {
  delete process.env.EMPLOYER_MAIL_ENABLED;
  assert.equal((await employerJob(false)).status, 503);
});

const uri = process.env.TEST_LOCAL_MONGODB_URI;
test("applicant to manager to employer on disposable MongoDB", { skip: !uri }, async (t) => {
  assert.match(uri!, /^mongodb:\/\/127\.0\.0\.1:\d+\/$/);
  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGODB_URI: uri + "verification_" + token().slice(0, 10),
    APP_ORIGIN: "https://example.org",
    EMPLOYER_FROM_EMAIL: "demo@example.org",
    EMPLOYER_MAIL_ENABLED: "true",
    RESEND_API_KEY: "mock",
    EMPLOYER_SIGNING_SECRET: token(),
    EMPLOYER_WEBHOOK_SECRET: "whsec_mock",
  });
  const outbox: string[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, options: RequestInit) => {
    outbox.push(JSON.parse(String(options?.body)).text);
    return Response.json({ id: token() });
  });
  const mongo = await connectDatabase();
  const db = mongo.connection.db!;
  t.after(async () => {
    await db.dropDatabase();
    await mongo.disconnect();
  });
  const id = "1234567890abcdef12345678";
  const claim = "I designed the payment retry process.";
  await EvidenceEntryModel.collection.insertOne({
    _id: new mongo.Types.ObjectId(id),
    workspaceId: "client",
    reviewWorkspaceId: "manager",
    achievementText: claim,
  });
  const auth: Record<string, string> = {};
  for (const actor of ["client", "manager", "other"]) {
    const grantId = token();
    auth[actor] = token();
    await db
      .collection<{ _id: string; workspaceId: string; role: string }>("workspace_access")
      .insertOne({ _id: grantId, workspaceId: actor, role: actor === "client" ? "client" : "manager" });
    await db
      .collection<{ _id: string; grantId: string; expiresAt: Date }>("workspace_sessions")
      .insertOne({ _id: digest(auth[actor]), grantId, expiresAt: new Date(Date.now() + 60000) });
  }
  const origin = "http://localhost:3000";
  const call = (data: object, actor = "") =>
    (actor ? manage : employer)(
      new NextRequest(origin, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin,
          host: "localhost:3000",
          cookie: "evidence_session=" + auth[actor],
        },
        body: JSON.stringify(data),
      }),
    );
  const consent = { action: "consent", recipient: "employer@example.org", consent: true, id, claim };
  const { revision } = await (await call(consent, "client")).json();
  const approve = { action: "approve", id, revision };
  assert.equal((await call(approve, "other")).status, 404);
  assert.equal((await call(approve, "client")).status, 403);
  await employerJob(false);
  assert.equal(outbox.length, 0);
  assert.equal((await call(approve, "manager")).status, 200);
  assert.equal((await call(approve, "manager")).status, 409);
  await employerJob(true);
  assert.equal(outbox.length, 0);
  await Promise.all([employerJob(false), employerJob(false)]);
  assert.equal(outbox.length, 1);
  assert.ok(!outbox[0].includes(claim));
  const link = outbox[0].split("#")[1].split("\n")[0];
  assert.equal((await call({ link: link + "0", action: "request" })).status, 403);
  assert.equal((await call({ link, action: "request" })).status, 200);
  assert.equal((await call({ link, action: "request" })).status, 429);
  const code = outbox[1].match(/\d{6}/)![0];
  assert.equal((await call({ link, action: "verify", code: "000000" })).status, 403);
  const verified = await (await call({ link, action: "verify", code })).json();
  assert.equal(verified.claim, claim);
  assert.equal((await call({ link, action: "verify", code })).status, 403);
  const reply = { link, session: verified.session, action: "respond", decision: "confirmed" };
  const results = await Promise.all([call(reply), call(reply)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 403]);
  assert.equal((await (await requests()).findOne({ _id: id }))?.status, "confirmed");
  await employerJob(false);
  assert.equal(outbox.length, 2);
  const collection = await requests();
  const current = await collection.findOne({ _id: id });
  const delivery = current!.deliveries[0].id;
  const payload = JSON.stringify({ type: "email.bounced", data: { email_id: delivery } });
  const stamp = String(Math.floor(Date.now() / 1000));
  const signature = createHmac("sha256", Buffer.from("mock", "base64"))
    .update(["event", stamp, payload].join("."))
    .digest("base64");
  const event = (value: string) =>
    webhook(
      new Request(origin, {
        method: "POST",
        body: payload,
        headers: { "svix-id": "event", "svix-timestamp": stamp, "svix-signature": "v1," + value },
      }),
    );
  assert.equal((await event("bad")).status, 401);
  // Simulate a pending request with a delivery failure and repeat notification.
  await collection.updateOne({ _id: id }, { $set: { status: "pending", due: new Date(0) } });
  await event(signature);
  await event(signature);
  const blocked = await collection.findOne({ _id: id });
  assert.equal(blocked?.status, "blocked");
  assert.equal(blocked?.history.filter((h) => h.event.startsWith("email.bounced")).length, 1);
  await employerJob(false);
  assert.equal(outbox.length, 2);
  await collection.updateOne({ _id: id }, { $set: { status: "pending", due: new Date(0) } });
  await employerJob(false);
  assert.equal(outbox.length, 3);
  assert.equal((await call({ action: "revoke", id, revision }, "client")).status, 200);
  assert.equal((await call({ link, action: "request" })).status, 403);
  const revised = await (
    await call({ ...consent, previous: revision, claim: "I tested the retry process." }, "client")
  ).json();
  assert.notEqual(revised.revision, revision);
  assert.equal((await call(approve, "manager")).status, 409);
  assert.equal((await call({ ...approve, revision: revised.revision }, "manager")).status, 200);
  await collection.updateOne({ _id: id }, { $set: { expiresAt: new Date(0) } });
  await employerJob(false);
  assert.equal(outbox.length, 3);
});
