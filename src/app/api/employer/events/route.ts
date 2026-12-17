import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { requests, audit } from "@/lib/verification";
import { privateJson } from "@/lib/access";

export async function POST(request: Request) {
  const secret = process.env.EMPLOYER_WEBHOOK_SECRET;
  const id = request.headers.get("svix-id");
  const stamp = request.headers.get("svix-timestamp");
  const denied = () => privateJson({ error: "Invalid signature." }, 401);
  if (
    !secret?.startsWith("whsec_") ||
    secret.length <= 6 ||
    !id ||
    !stamp ||
    !/^\d+$/.test(stamp) ||
    Math.abs(Date.now() / 1000 - Number(stamp)) > 300
  )
    return denied();
  const payload = await request.text();
  const expected = createHmac("sha256", Buffer.from(secret.slice(6), "base64"))
    .update([id, stamp, payload].join("."))
    .digest();
  const valid = request.headers
    .get("svix-signature")
    ?.split(" ")
    .some((part) => {
      const [v, s] = part.split(",");
      const bytes = Buffer.from(s || "", "base64");
      return v === "v1" && bytes.length === expected.length && timingSafeEqual(expected, bytes);
    });
  if (!valid) return denied();
  try {
    const event = z
      .object({ type: z.string(), data: z.object({ email_id: z.string() }) })
      .parse(JSON.parse(payload));
    const stop = ["email.bounced", "email.complained", "email.failed", "email.suppressed"].includes(
      event.type,
    );
    if (stop || event.type === "email.delivered") {
      const db = await requests();
      const filter = { "deliveries.id": event.data.email_id };
      const row = await db.findOne(filter);
      if (row) {
        const label = event.type + " · " + id;
        await db.updateOne(
          { ...filter, revision: row.revision, status: row.status, "history.event": { $ne: label } },
          {
            ...(stop && row.status === "pending" && { $set: { status: "blocked" as const } }),
            $push: { history: audit(label, row.revision, "provider") },
          },
        );
      }
    }
    return privateJson({ received: true });
  } catch {
    return privateJson({ error: "Event unavailable." }, 503);
  }
}
