import { createHash, randomBytes } from "node:crypto";
import { connectDatabase } from "./db";

export const day = 86400000;
export const token = () => randomBytes(32).toString("hex");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const audit = (event: string, revision: string, actor = "system") => ({
  event,
  revision,
  actor,
  at: new Date(),
});

export type Verification = {
  _id: string;
  workspaceId: string;
  manager: string;
  revision: string;
  recipient: string;
  claim: string;
  status: "review" | "queued" | "pending" | "revoked" | "confirmed" | "corrected" | "declined" | "blocked";
  consentAt: Date;
  approvedAt?: Date;
  expiresAt: Date;
  history: ReturnType<typeof audit>[];
  correction?: string;
  due?: Date;
  firstAttempt?: Date;
  sequence: number;
  deliveries: { id: string; sequence: number; at: Date }[];
  challenge?: { hash: string; until: Date; attempts: number; resendAt: Date };
  session?: { hash: string; until: Date };
};

export async function requests() {
  return (await connectDatabase()).connection.db!.collection<Verification>("employer_verifications");
}

export function view(v: Verification) {
  const active = ["review", "queued", "pending"].includes(v.status);
  return {
    id: v._id,
    revision: v.revision,
    approved: Boolean(v.approvedAt),
    recipient: v.recipient,
    claim: v.claim,
    status: active && +v.expiresAt <= Date.now() ? "expired" : v.status,
    expiresAt: v.expiresAt,
    correction: v.correction,
    history: v.history.map(({ event, at }) => ({ event, at })),
  };
}
