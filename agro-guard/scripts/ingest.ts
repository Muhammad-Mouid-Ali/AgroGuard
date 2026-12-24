/**
 * Loads library/docs/*.md into MongoDB with embeddings: npm run ingest
 * Needs MONGODB_URI and GEMINI_API_KEY in .env.local. Safe to run again: unchanged
 * passages are kept, and passages that left the library are deleted.
 */
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import AdviceCache from "../src/models/adviceCache";
import LibraryPassage from "../src/models/libraryPassage";
import { embedInBatches, passageText, readLibrary } from "./library-files";

async function main() {
  const passages = readLibrary();
  await connectDB();
  const known = new Set((await LibraryPassage.distinct("_id")).map(String));
  const fresh = passages.filter((p) => !known.has(p._id));

  await embedInBatches(fresh.map(passageText), "document", async (start, vectors) => {
    await LibraryPassage.insertMany(
      vectors.map((embedding, i) => ({ ...fresh[start + i], embedding }))
    );
    console.log(`Embedded ${start + vectors.length} of ${fresh.length}`);
  });

  const { deletedCount } = await LibraryPassage.deleteMany({
    _id: { $nin: passages.map((p) => p._id) },
  });
  // Saved advice may rest on documents or instructions that have changed.
  await AdviceCache.deleteMany({});
  console.log(`Library: ${passages.length} passages, ${fresh.length} new, ${deletedCount} removed`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
