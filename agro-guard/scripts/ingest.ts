/**
 * Loads library/docs/*.md into MongoDB with embeddings: npm run ingest
 * Needs MONGODB_URI and GEMINI_API_KEY in .env.local. Safe to run again: unchanged
 * passages are kept, and passages that left the library are deleted.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { embed, EMBEDDING_MODEL } from "../src/lib/gemini";
import { parseDocument, splitIntoPassages } from "../src/lib/rag/documents";
import LibraryPassage from "../src/models/libraryPassage";

const DIR = "library/docs";
const BATCH = 20;

async function main() {
  const passages = readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .flatMap((file) => {
      const { body, ...source } = parseDocument(readFileSync(`${DIR}/${file}`, "utf8"), file);
      return splitIntoPassages(body).map((p) => {
        const row = { ...source, ...p, embeddingModel: EMBEDDING_MODEL };
        const _id = createHash("sha256").update(JSON.stringify(row)).digest("hex").slice(0, 24);
        return { _id, ...row };
      });
    });
  if (!passages.length) throw new Error(`No documents in ${DIR}`);

  await connectDB();
  const known = new Set((await LibraryPassage.distinct("_id")).map(String));
  const fresh = [...new Map(passages.map((p) => [p._id, p])).values()].filter(
    (p) => !known.has(p._id)
  );
  for (let i = 0; i < fresh.length; i += BATCH) {
    const batch = fresh.slice(i, i + BATCH);
    const vectors = await embed(
      batch.map((p) => `${p.title}. ${p.section}\n${p.text}`),
      "document"
    );
    await LibraryPassage.insertMany(batch.map((p, j) => ({ ...p, embedding: vectors[j] })));
    console.log(`Embedded ${i + batch.length} of ${fresh.length}`);
  }
  const { deletedCount } = await LibraryPassage.deleteMany({
    _id: { $nin: passages.map((p) => p._id) },
  });
  console.log(`Library: ${passages.length} passages, ${fresh.length} new, ${deletedCount} removed`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
