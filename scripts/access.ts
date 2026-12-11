import { createHash, randomBytes, randomUUID } from "node:crypto";
import { connectDatabase } from "../src/lib/db";

const roleIsValid = (role: string) => role === "client" || role === "manager";
const workspaceIsValid = (workspace: string) => /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(workspace);

async function main() {
  const [action, value = "", role = ""] = process.argv.slice(2);
  if (action !== "create" && !(action === "issue" && workspaceIsValid(value) && roleIsValid(role))
    && !(action === "revoke" && /^[0-9a-f]{64}$/.test(value))) {
    console.error("Usage: npm run access -- create | issue <workspace-id> <client|manager> | revoke <grant-id>");
    process.exitCode = 1;
    return;
  }

  const mongoose = await connectDatabase();
  try {
    const grants = mongoose.connection.db!.collection<{ _id: string; workspaceId: string; role: string; createdAt: Date }>("workspace_access");
    if (action === "revoke") {
      const result = await grants.deleteOne({ _id: value });
      console.log(result.deletedCount ? "Access revoked." : "Grant not found.");
      return;
    }

    const workspaceId = action === "create" ? randomUUID() : value;
    const issued = (action === "create" ? ["client", "manager"] : [role]).map((targetRole) => {
      const code = randomBytes(32).toString("hex");
      const id = createHash("sha256").update(code).digest("hex");
      return { code, grant: { _id: id, workspaceId, role: targetRole, createdAt: new Date() } };
    });
    await grants.insertMany(issued.map(({ grant }) => grant));
    console.log(`Workspace ${workspaceId}`);
    for (const { code, grant } of issued) {
      console.log(`${grant.role} access code: ${code}\nGrant ID: ${grant._id}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(() => {
  console.error("Could not update workspace access. Check the MongoDB connection and retry.");
  process.exitCode = 1;
});
