/**
 * Scores the library search on library/test-questions.json.
 *
 *   npm run eval -- --words     exact-word search only, no key needed
 *   npm run eval                all search methods and the "I do not know" cutoff
 *   npm run eval -- --answers   also writes and checks real answers
 *
 * The last two need GEMINI_API_KEY in .env.local. No database is used.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { CHAT_SYSTEM_PROMPT } from "../src/lib/agro-prompts";
import { generateText } from "../src/lib/gemini";
import { cleanCitations, passagesBlock } from "../src/lib/rag/answer";
import {
  cosine,
  MIN_SIMILARITY,
  rankPassages,
  wordScores,
  type Passage,
} from "../src/lib/rag/search";
import { embedInBatches, passageText, patiently, readLibrary } from "./library-files";

type Question = { question: string; documents: string[] };
type Row = Passage & { file: string };

const CACHE = ".cache/embeddings.json";
const TOP = 5;
const questions: Question[] = JSON.parse(readFileSync("library/test-questions.json", "utf8"));
const answerable = questions.filter((q) => q.documents.length);
const passages: Row[] = readLibrary().map((p) => ({ ...p, id: p._id, embedding: [] }));

const percent = (n: number, of: number) =>
  of ? `${n}/${of} (${Math.round((100 * n) / of)}%)` : "none";

/** File names end in country and year. A question lists only the part before those. */
const isRight = (q: Question, p: Passage) =>
  q.documents.some((d) => (p as Row).file.startsWith(`${d}-`));

function reportSearch(name: string, search: (q: Question) => Passage[]) {
  const places = answerable.map((q) => search(q).findIndex((p) => isRight(q, p)));
  const first = places.filter((i) => i === 0).length;
  const top = places.filter((i) => i >= 0 && i < TOP).length;
  console.log(
    `${name.padEnd(18)} right document first: ${percent(first, places.length)}, in top ${TOP}: ${percent(top, places.length)}`
  );
  answerable.forEach((q, i) => {
    if (places[i] < 0 || places[i] >= TOP) console.log(`    missed: ${q.question}`);
  });
}

const byScore = (scores: number[]) =>
  passages
    .map((p, i) => ({ p, score: scores[i] }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);

/** Embeddings are kept on disk, so running this again costs nothing. */
async function vectorsFor(texts: string[], kind: "document" | "query") {
  const cache: Record<string, number[]> = existsSync(CACHE)
    ? JSON.parse(readFileSync(CACHE, "utf8"))
    : {};
  const key = (t: string) => `${kind}:${t}`;
  const missing = texts.filter((t) => !cache[key(t)]);
  await embedInBatches(missing, kind, (start, vectors) => {
    vectors.forEach((v, i) => (cache[key(missing[start + i])] = v));
    mkdirSync(".cache", { recursive: true });
    writeFileSync(CACHE, JSON.stringify(cache));
  });
  return texts.map((t) => cache[key(t)]);
}

type Closest = { similarity: number; answerable: boolean };

const rightCalls = (rows: Closest[], cutoff: number) =>
  rows.filter((r) => r.similarity >= cutoff === r.answerable).length;

/** Picks the cutoff on every other question and scores it on the ones left out. */
function reportCutoff(rows: Closest[]) {
  const half = (rest: number) =>
    [true, false].flatMap((a) => rows.filter((r) => r.answerable === a).filter((_, i) => i % 2 === rest));
  const tune = half(0);
  const check = half(1);
  const candidates = Array.from({ length: 81 }, (_, i) => 0.4 + i / 200);
  const best = Math.max(...candidates.map((c) => rightCalls(tune, c)));
  const good = candidates.filter((c) => rightCalls(tune, c) === best);
  const suggested = good[Math.floor(good.length / 2)];

  const range = (a: boolean) => {
    const s = rows.filter((r) => r.answerable === a).map((r) => r.similarity);
    return `${Math.min(...s).toFixed(3)} to ${Math.max(...s).toFixed(3)}`;
  };
  console.log(`\nClosest passage, questions with an answer:    ${range(true)}`);
  console.log(`Closest passage, questions without an answer: ${range(false)}`);
  console.log(`Suggested cutoff: ${suggested.toFixed(3)} (now ${MIN_SIMILARITY})`);
  console.log(
    `Right choice to answer or decline, on the half not used to pick it: ${percent(rightCalls(check, suggested), check.length)}`
  );
}

const DOSE = /\d+(?:[.,]\d+)*\s?(?:ml|millilitres?|l|litres?|g|gm|grams?|kg|%)(?![a-z])/gi;
const doses = (text: string) =>
  [...text.matchAll(DOSE)].map((m) => m[0].toLowerCase().replace(/\s/g, ""));
const PLAIN_PROMPT = "You are a farming assistant. Help farmers with pests, crop diseases and safe treatment.";

async function reportAnswers(vectors: number[][]) {
  let declined = 0;
  let cited = 0;
  let answered = 0;
  const strayDoses = { library: 0, plain: 0 };
  const log: object[] = [];

  for (const [i, q] of questions.entries()) {
    const ask = (system: string, text: string) =>
      patiently(() => generateText({ system, contents: [{ role: "user", parts: [{ text }] }] }));
    const hits = rankPassages(q.question, vectors[i], passages, TOP);
    const plain = await ask(PLAIN_PROMPT, q.question);
    let answer = "";
    if (hits.length) {
      const raw = await ask(CHAT_SYSTEM_PROMPT, `${passagesBlock(hits)}\n\nQuestion: ${q.question}`);
      answer = cleanCitations(raw, hits.length);
      answered++;
      if (/\[\d/.test(answer)) cited++;
    } else if (!q.documents.length) {
      declined++;
    }
    const supplied = hits.map((h) => h.passage.text).join(" ").toLowerCase().replace(/\s/g, "");
    const stray = (text: string) => doses(text).filter((d) => !supplied.includes(d));
    if (stray(answer).length) strayDoses.library++;
    if (stray(plain).length) strayDoses.plain++;
    log.push({ question: q.question, answer, plain, stray: stray(answer), sources: hits.map((h) => h.passage.title) });
  }
  writeFileSync(".cache/answers.json", JSON.stringify(log, null, 2));

  const without = questions.length - answerable.length;
  console.log(`\nDeclined without asking Gemini, of questions with no document: ${percent(declined, without)}`);
  console.log(`Answers with at least one citation: ${percent(cited, answered)}`);
  console.log(`Replies with a dose that is not in the passages found:`);
  console.log(`    with the library:    ${percent(strayDoses.library, answered)}`);
  console.log(`    Gemini on its own:   ${percent(strayDoses.plain, questions.length)}`);
  console.log("Every answer is in .cache/answers.json. Read them: these counts do not prove an answer is correct.");
}

async function main() {
  console.log(
    `${passages.length} passages, ${answerable.length} questions with an answer, ${questions.length - answerable.length} without\n`
  );
  reportSearch("Exact words", (q) => byScore(wordScores(q.question, passages)));
  if (process.argv.includes("--words")) return;

  (await vectorsFor(passages.map(passageText), "document")).forEach(
    (v, i) => (passages[i].embedding = v)
  );
  const vectors = await vectorsFor(questions.map((q) => q.question), "query");
  const vectorOf = (q: Question) => vectors[questions.indexOf(q)];
  const similarity = (q: Question) => passages.map((p) => cosine(p.embedding, vectorOf(q)));

  reportSearch("Meaning", (q) => byScore(similarity(q)));
  reportSearch("Both (used)", (q) =>
    rankPassages(q.question, vectorOf(q), passages, TOP, 0).map((h) => h.passage)
  );
  reportCutoff(
    questions.map((q) => ({
      similarity: Math.max(...similarity(q)),
      answerable: q.documents.length > 0,
    }))
  );
  if (process.argv.includes("--answers")) await reportAnswers(vectors);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
