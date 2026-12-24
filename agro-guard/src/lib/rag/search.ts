/** Ranking of library passages: meaning (embeddings) combined with exact words (BM25). */

export type Passage = {
  id: string;
  title: string;
  url: string;
  publisher: string;
  licence: string;
  section: string;
  text: string;
  /** Place of the passage within its document. */
  position: number;
  embedding: number[];
};

export type Hit = { passage: Passage; similarity: number };

/**
 * Below this cosine similarity a passage does not count as relevant. In `npm run eval`
 * the closest passage scored 0.69 or more for every question the library can answer, and
 * 0.67 or less for every question it cannot.
 */
export const MIN_SIMILARITY = Number(process.env.RAG_MIN_SIMILARITY ?? 0.68);
const RRF_K = 60;

const STOP_WORDS = new Set(
  "a an and are as at be by can do does for from how i in is it my of on or should that the this to what when which with you".split(
    " "
  )
);

export function tokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((w) => !STOP_WORDS.has(w))
    .map((w) => (w.length > 3 ? w.replace(/(ies|es|s)$/, (e) => (e === "ies" ? "y" : "")) : w));
}

function bm25(queryTokens: string[], docs: string[][]): number[] {
  const k1 = 1.2;
  const b = 0.75;
  const avg = docs.reduce((n, d) => n + d.length, 0) / Math.max(docs.length, 1);
  const scores = docs.map(() => 0);
  for (const term of new Set(queryTokens)) {
    const counts = docs.map((d) => d.filter((t) => t === term).length);
    const df = counts.filter(Boolean).length;
    if (!df) continue;
    const idf = Math.log(1 + (docs.length - df + 0.5) / (df + 0.5));
    counts.forEach((tf, i) => {
      scores[i] +=
        (idf * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * docs[i].length) / avg));
    });
  }
  return scores;
}

/** How well the exact words of a question match each passage. */
export function wordScores(
  query: string,
  passages: Pick<Passage, "title" | "section" | "text">[]
): number[] {
  return bm25(
    tokens(query),
    passages.map((p) => tokens(`${p.title} ${p.section} ${p.text}`))
  );
}

/** Similarity of two unit-length vectors. */
export function cosine(a: number[], b: number[]): number {
  return a.reduce((sum, x, i) => sum + x * b[i], 0);
}

/** 1-based rank per item; items scoring 0 or less get none. */
function ranks(scores: number[]): Map<number, number> {
  const order = scores
    .map((s, i) => [s, i] as const)
    .filter(([s]) => s > 0)
    .sort((x, y) => y[0] - x[0]);
  return new Map(order.map(([, i], r) => [i, r + 1]));
}

/**
 * Best passages for a question. Returns nothing when no passage is close enough in
 * meaning, which is how the assistant knows to say it has no answer.
 */
export function rankPassages(
  query: string,
  queryEmbedding: number[],
  passages: Passage[],
  limit = 5,
  minSimilarity = MIN_SIMILARITY
): Hit[] {
  const similarity = passages.map((p) => cosine(p.embedding, queryEmbedding));
  if (!passages.length || Math.max(...similarity) < minSimilarity) return [];

  const byMeaning = ranks(similarity);
  const byWords = ranks(wordScores(query, passages));
  const fused = (i: number) =>
    [byMeaning.get(i), byWords.get(i)].reduce<number>(
      (sum, r) => sum + (r ? 1 / (RRF_K + r) : 0),
      0
    );

  return passages
    .map((passage, i) => ({ passage, similarity: similarity[i], score: fused(i) }))
    .filter((h) => h.similarity >= minSimilarity * 0.9)
    .sort((x, y) => y.score - x.score)
    .slice(0, limit)
    .map(({ passage, similarity }) => ({ passage, similarity }));
}

/**
 * The documents behind the best passages, each as one hit with its full text. The factsheets
 * are about 350 words, and a passage that describes a pest is no use without the part of the
 * same sheet that says how to control it.
 */
export function wholeDocuments(hits: Hit[], passages: Passage[], limit: number): Hit[] {
  const urls = [...new Set(hits.map((h) => h.passage.url))].slice(0, limit);
  return urls.map((url) => {
    const parts = passages.filter((p) => p.url === url).sort((a, b) => a.position - b.position);
    const text = parts
      .map((p, i) =>
        p.section && p.section !== parts[i - 1]?.section ? `${p.section}\n${p.text}` : p.text
      )
      .join("\n\n");
    const best = hits.find((h) => h.passage.url === url)!;
    return { similarity: best.similarity, passage: { ...best.passage, section: "", text } };
  });
}

const PASSAGES_RANKED = 10;
export const DOCUMENTS_USED = 4;

/** The documents to answer a question from. Empty when nothing is close enough. */
export function findDocuments(query: string, queryEmbedding: number[], passages: Passage[]): Hit[] {
  const hits = rankPassages(query, queryEmbedding, passages, PASSAGES_RANKED);
  return wholeDocuments(hits, passages, DOCUMENTS_USED);
}
