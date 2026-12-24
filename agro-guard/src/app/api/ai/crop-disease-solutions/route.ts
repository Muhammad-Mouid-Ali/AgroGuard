import { guard, jsonError, LIMITS } from "@/lib/api-guard";
import { DISEASE_SYSTEM_PROMPT } from "@/lib/agro-prompts";
import { geminiConfigured, geminiErrorMessage, generateText } from "@/lib/gemini";
import {
  citedSources,
  cleanCitations,
  NO_ANSWER,
  passagesBlock,
  toSources,
} from "@/lib/rag/answer";
import { searchLibrary } from "@/lib/rag/library";

function names(list: unknown, max: number): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((x) => (typeof x?.name === "string" ? x.name.trim().slice(0, 80) : ""))
    .filter(Boolean)
    .slice(0, max);
}

/** Advice for the crop and disease names that the image check returned. */
export async function POST(req: Request) {
  const auth = await guard(req, LIMITS.advice);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const crops = names(body?.crops, 2);
  const diseases = names(body?.diseases, 3);
  if (!crops.length && !diseases.length) {
    return jsonError("Provide at least one crop or disease name.", 400);
  }
  if (!geminiConfigured()) return jsonError("Disease advice is not set up yet.", 503);

  const subject = `Crop: ${crops.join(" or ") || "unknown"}. Disease: ${diseases.join(" or ") || "none found"}.`;
  try {
    const hits = await searchLibrary(`Managing disease. ${subject}`, 6);
    if (!hits.length) return Response.json({ markdown: NO_ANSWER, sources: [] });
    const all = toSources(hits);
    const markdown = cleanCitations(
      await generateText({
        system: DISEASE_SYSTEM_PROMPT,
        contents: [
          { role: "user", parts: [{ text: `${passagesBlock(hits)}\n\n${subject}` }] },
        ],
      }),
      all.length
    );
    return Response.json({ markdown, sources: citedSources(markdown, all) });
  } catch (err) {
    console.error("[disease-advice]", err);
    return jsonError(geminiErrorMessage(err), 502);
  }
}
