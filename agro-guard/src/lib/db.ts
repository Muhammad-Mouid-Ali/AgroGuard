import mongoose from "mongoose";

let connecting: Promise<typeof mongoose> | null = null;

/** Opens one shared connection. Requests that arrive while it opens wait for the same one. */
export async function connectDB() {
  if (mongoose.connection.readyState === 1) return;
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Add it to .env.local, next to package.json.");
  }
  connecting ??= mongoose
    .connect(uri, { dbName: "agroguard", serverSelectionTimeoutMS: 8000 })
    .finally(() => {
      connecting = null;
    });
  await connecting;
}
