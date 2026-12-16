import { connectDatabase } from "../src/lib/db";
import { dispatchAlert } from "../src/lib/manager-alert";
import { EvidenceEntryModel } from "../src/models/EvidenceEntry";

async function main() {
  const mongoose = await connectDatabase();
  try {
    const due = await EvidenceEntryModel.find({ retryAt: { $lte: new Date() } })
      .sort({ retryAt: 1 }).limit(100).select("_id workspaceId").lean().exec();
    let accepted = 0;
    for (const entry of due) {
      if (entry.workspaceId && await dispatchAlert(entry._id.toString(), entry.workspaceId) === "accepted") accepted++;
    }
    console.log(`Manager alerts due: ${due.length}, accepted: ${accepted}`);
    if (accepted < due.length) process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(() => {
  console.error("Could not process manager alerts. Check MongoDB connectivity.");
  process.exitCode = 1;
});
