import { connectDatabase } from "./db";
import type { ApplicantProfile } from "./schemas";

export async function profiles() {
  const mongoose = await connectDatabase();
  return mongoose.connection.db!.collection<ApplicantProfile & { _id: string }>("applicant_profiles");
}
