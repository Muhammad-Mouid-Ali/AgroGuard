import mongoose from "mongoose";

/**
 * Next.js only loads `.env.local` from the project root (folder with `package.json`),
 * not from `src/`. If MONGODB_URI is undefined, check that file location.
 */
export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    console.log("📡 MongoDB already connected");
    return mongoose.connection;
  }

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    const hint =
      "MONGODB_URI is not set. Create `.env.local` in the project root (agro-guard/, next to package.json), not inside src/. Restart `npm run dev` after saving.";
    console.error("🔴 MongoDB:", hint);
    throw new Error(hint);
  }

  try {
    const conn = await mongoose.connect(uri, {
      dbName: "agroguard",
    });
    console.log("🟢 MongoDB Connected Successfully");
    return conn;
  } catch (error) {
    console.error("🔴 MongoDB Connection Error:", error);
    throw error;
  }
}
