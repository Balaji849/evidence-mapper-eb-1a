import { randomInt } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { mutationOriginIsAllowed, privateJson, reserveAnalysis } from "@/lib/access";
import { readJson } from "@/lib/request-json";
import { requests, token, audit, digest } from "@/lib/verification";
import { enabled, mac, validLink, sendMail } from "@/lib/employer-mail";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("request") }),
  z.object({ action: z.literal("verify"), code: z.string().regex(/^\d{6}$/) }),
  z.object({
    action: z.literal("respond"),
    session: z.string().regex(/^[0-9a-f]{64}$/),
    decision: z.enum(["confirmed", "corrected", "declined"]),
    correction: z.string().trim().max(1000).optional(),
  }),
]);
const denied = () => privateJson({ error: "This link or code is invalid, expired or already used." }, 403);
const limited = () => privateJson({ error: "Please wait before requesting another code." }, 429);

export async function POST(request: NextRequest) {
  if (!mutationOriginIsAllowed(request)) return denied();
  try {
    const raw = await readJson(request);
    const link = z.object({ link: z.string() }).safeParse(raw);
    const result = schema.safeParse(raw);
    if (!result.success || !link.success || !validLink(link.data.link)) return denied();
    const [_id, revision] = link.data.link.split(".");
    const input = result.data;
    const now = Date.now();
    const filter = { _id, revision, status: "pending" as const, expiresAt: { $gt: new Date(now) } };
    const db = await requests();
    if (input.action === "request") {
      if (!enabled()) return privateJson({ error: "Email delivery is paused." }, 503);
      const row = await db.findOne(filter);
      if (!row) return denied();
      const source = request.headers.get("x-real-ip");
      for (const value of [
        "request:" + revision,
        "recipient:" + row.recipient.toLowerCase(),
        ...(source ? ["source:" + source] : []),
      ]) {
        if (await reserveAnalysis("otp:" + digest(value))) return limited();
      }
      const code = String(randomInt(100000, 1000000));
      const challenge = {
        hash: mac("code:" + revision + ":" + code),
        until: new Date(now + 600000),
        attempts: 0,
        resendAt: new Date(now + 60000),
      };
      const updated = await db.updateOne(
        {
          ...filter,
          $or: [{ challenge: { $exists: false } }, { "challenge.resendAt": { $lte: new Date(now) } }],
        },
        { $set: { challenge } },
      );
      if (!updated.matchedCount) return limited();
      const id = await sendMail(
        row.recipient,
        "otp-" + token(),
        "Your Evidence Mapper code",
        "Your verification code is " +
          code +
          ". It expires in 10 minutes. Do not forward this code. If you did not request it, ignore this email.",
      );
      await db.updateOne({ _id, revision }, { $push: { deliveries: { id, sequence: -1, at: new Date() } } });
      return privateJson({ sent: true });
    }
    if (input.action === "verify") {
      const session = token();
      const active = {
        ...filter,
        "challenge.until": { $gt: new Date(now) },
        "challenge.attempts": { $lt: 5 },
      };
      const row = await db.findOneAndUpdate(
        { ...active, "challenge.hash": mac("code:" + revision + ":" + input.code) },
        {
          $unset: { challenge: "" },
          $set: { session: { hash: digest(session), until: new Date(now + 900000) } },
          $push: { history: audit("Mailbox verified", revision, "employer") },
        },
        { returnDocument: "after" },
      );
      if (!row) {
        await db.updateOne(active, { $inc: { "challenge.attempts": 1 } });
        return denied();
      }
      return privateJson({ claim: row.claim, session });
    }
    if (input.decision === "corrected" && !input.correction)
      return privateJson({ error: "Enter a correction." }, 400);
    const saved = await db.updateOne(
      { ...filter, "session.hash": digest(input.session), "session.until": { $gt: new Date(now) } },
      {
        $set: { status: input.decision, correction: input.decision === "corrected" ? input.correction : "" },
        $unset: { challenge: "", session: "", due: "" },
        $push: { history: audit("Employer " + input.decision, revision, "employer") },
      },
    );
    return saved.matchedCount ? privateJson({ saved: true }) : denied();
  } catch {
    return privateJson({ error: "Verification unavailable. Please retry in a minute." }, 503);
  }
}
