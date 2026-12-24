import { GoogleGenAI, type Content } from "@google/genai";

export const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_SIZE = 768;
const DEFAULT_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

let client: GoogleGenAI | null = null;

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function gemini(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

/** Models to try in order. GEMINI_MODEL, when set, goes first. */
function models(): string[] {
  return [...new Set([process.env.GEMINI_MODEL?.trim() || "", ...DEFAULT_MODELS])].filter(
    Boolean
  );
}

function statusOf(err: unknown): number | undefined {
  return (err as { status?: number } | null)?.status;
}

/** A message that is safe to show. The full error only goes to the server log. */
export function geminiErrorMessage(err: unknown): string {
  return statusOf(err) === 429
    ? "The AI service has reached its usage limit. Please try again later."
    : "The AI service did not answer. Please try again.";
}

type Request = { system: string; contents: Content[]; jsonSchema?: unknown };

function config(req: Request) {
  return {
    systemInstruction: req.system,
    temperature: 0.2,
    ...(req.jsonSchema
      ? { responseMimeType: "application/json", responseJsonSchema: req.jsonSchema }
      : {}),
  };
}

/** Full reply as one string. Falls back to the next model on failure. */
export async function generateText(req: Request): Promise<string> {
  let lastErr: unknown = new Error("Empty reply");
  for (const model of models()) {
    try {
      const res = await gemini().models.generateContent({
        model,
        contents: req.contents,
        config: config(req),
      });
      const text = res.text?.trim();
      if (text) return text;
    } catch (err) {
      console.error(`[gemini] ${model} failed:`, statusOf(err) ?? err);
      lastErr = err;
    }
  }
  throw lastErr;
}

/** Reply in pieces. Falls back only while nothing has been sent yet. */
export async function* streamText(req: Request): AsyncGenerator<string> {
  let lastErr: unknown = new Error("Empty reply");
  for (const model of models()) {
    let sent = false;
    try {
      const stream = await gemini().models.generateContentStream({
        model,
        contents: req.contents,
        config: config(req),
      });
      for await (const chunk of stream) {
        if (!chunk.text) continue;
        sent = true;
        yield chunk.text;
      }
      if (sent) return;
    } catch (err) {
      console.error(`[gemini] ${model} failed:`, statusOf(err) ?? err);
      if (sent) throw err;
      lastErr = err;
    }
  }
  throw lastErr;
}

function normalise(v: number[]): number[] {
  const length = Math.hypot(...v);
  if (!length) throw new Error("Empty embedding");
  return v.map((x) => x / length);
}

/** Unit-length embeddings, so a dot product is the cosine similarity. */
export async function embed(
  texts: string[],
  kind: "document" | "query"
): Promise<number[][]> {
  const res = await gemini().models.embedContent({
    model: EMBEDDING_MODEL,
    contents: texts,
    config: {
      taskType: kind === "document" ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY",
      outputDimensionality: EMBEDDING_SIZE,
    },
  });
  const vectors = res.embeddings?.map((e) => normalise(e.values ?? [])) ?? [];
  if (vectors.length !== texts.length) throw new Error("Missing embeddings");
  return vectors;
}
