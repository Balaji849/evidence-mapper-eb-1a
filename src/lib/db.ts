import mongoose from "mongoose";

const database = globalThis as typeof globalThis & {
  evidenceMapperConnection?: Promise<typeof mongoose>;
};

class DatabaseConfigurationError extends Error {}

export function connectDatabase() {
  if (database.evidenceMapperConnection) return database.evidenceMapperConnection;

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new DatabaseConfigurationError("Set MONGODB_URI and restart the app to save evidence entries.");

  database.evidenceMapperConnection = mongoose.connect(uri, {
    bufferCommands: false,
    serverSelectionTimeoutMS: 5000,
  }).catch((error: unknown) => {
    delete database.evidenceMapperConnection;
    throw error;
  });

  return database.evidenceMapperConnection;
}

export function storageError(error: unknown, message: string) {
  return Response.json(
    { error: error instanceof DatabaseConfigurationError ? error.message : message },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
