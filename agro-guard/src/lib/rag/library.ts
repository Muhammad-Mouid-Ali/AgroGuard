import { connectDB } from "@/lib/db";
import { embed, EMBEDDING_MODEL } from "@/lib/gemini";
import LibraryPassage from "@/models/libraryPassage";
import { rankPassages, type Hit, type Passage } from "./search";

const CACHE_MS = 10 * 60 * 1000;
let cache: { at: number; passages: Passage[] } | null = null;

/**
 * The whole library, kept in memory for ten minutes. It holds a few hundred passages,
 * so comparing against all of them is exact and quick, and needs no vector index.
 */
async function loadPassages(): Promise<Passage[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.passages;
  await connectDB();
  const rows = await LibraryPassage.find({ embeddingModel: EMBEDDING_MODEL }).lean();
  const passages = rows.map((r) => ({ ...r, id: String(r._id) }) as unknown as Passage);
  // An empty library is not cached, so documents show up as soon as they are loaded.
  if (passages.length) cache = { at: Date.now(), passages };
  return passages;
}

/** Finds the passages that best answer a question. Empty when nothing fits. */
export async function searchLibrary(query: string, limit = 5): Promise<Hit[]> {
  const passages = await loadPassages();
  if (!passages.length) return [];
  const [vector] = await embed([query], "query");
  return rankPassages(query, vector, passages, limit);
}
