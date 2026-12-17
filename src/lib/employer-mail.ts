import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function enabled() {
  return (
    process.env.EMPLOYER_MAIL_ENABLED === "true" &&
    !!process.env.RESEND_API_KEY &&
    /^whsec_.+/.test(process.env.EMPLOYER_WEBHOOK_SECRET ?? "") &&
    z.email().safeParse(process.env.EMPLOYER_FROM_EMAIL).success &&
    (process.env.EMPLOYER_SIGNING_SECRET?.length ?? 0) >= 32 &&
    /^https:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(process.env.APP_ORIGIN ?? "")
  );
}

export function mac(value: string) {
  const secret = process.env.EMPLOYER_SIGNING_SECRET;
  if (!secret || secret.length < 32) throw Error("Missing signing key");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function invitation(id: string, revision: string) {
  return id + "." + revision + "." + mac("invite:" + id + ":" + revision);
}

export function validLink(link: string) {
  const [id, revision] = link.split(".");
  return (
    /^[a-f0-9]{24}\.[a-f0-9]{64}\.[a-f0-9]{64}$/.test(link) &&
    timingSafeEqual(Buffer.from(link), Buffer.from(invitation(id, revision)))
  );
}

export async function sendMail(to: string, key: string, subject: string, text: string) {
  if (!enabled()) throw Error("Employer email is paused");
  const result = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(5000),
    redirect: "error",
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: process.env.EMPLOYER_FROM_EMAIL, to: [to], subject, text }),
  });
  if (!result.ok) throw Error("Email unavailable");
  return z.object({ id: z.string().min(1) }).parse(await result.json()).id;
}
