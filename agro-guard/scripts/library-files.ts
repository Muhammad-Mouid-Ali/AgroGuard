/** Library passages from disk, and embedding within the free Gemini limits. */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { embed, EMBEDDING_MODEL } from "../src/lib/gemini";
import { parseDocument, splitIntoPassages } from "../src/lib/rag/documents";

const DIR = "library/docs";
const BATCH = 20;
const MINUTE = 61_000;
const MAX_WAITS = 5;

export function readLibrary() {
  const passages = readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .flatMap((file) => {
      const { title, url, publisher, licence, body } = parseDocument(
        readFileSync(`${DIR}/${file}`, "utf8"),
        file
      );
      const source = { title, url, publisher, licence };
      return splitIntoPassages(body).map((p, position) => {
        const row = { ...source, ...p, position, embeddingModel: EMBEDDING_MODEL };
        const _id = createHash("sha256").update(JSON.stringify(row)).digest("hex").slice(0, 24);
        return { _id, file: file.replace(/\.md$/, ""), ...row };
      });
    });
  if (!passages.length) throw new Error(`No documents in ${DIR}`);
  return [...new Map(passages.map((p) => [p._id, p])).values()];
}

export const passageText = (p: { title: string; section: string; text: string }) =>
  `${p.title}. ${p.section}\n${p.text}`;

/** Runs a Gemini call, waiting a minute whenever the per-minute limit is reached. */
export async function patiently<T>(call: () => Promise<T>): Promise<T> {
  for (let waits = 0; ; waits++) {
    try {
      return await call();
    } catch (err) {
      if ((err as { status?: number }).status !== 429 || waits === MAX_WAITS) throw err;
      console.log("Gemini limit reached, waiting a minute");
      await sleep(MINUTE);
    }
  }
}

/** Embeds texts in batches and hands over each batch as soon as it is ready. */
export async function embedInBatches(
  texts: string[],
  kind: "document" | "query",
  onBatch: (start: number, vectors: number[][]) => void | Promise<void>
) {
  for (let i = 0; i < texts.length; i += BATCH) {
    const batch = texts.slice(i, i + BATCH);
    await onBatch(i, await patiently(() => embed(batch, kind)));
  }
}
