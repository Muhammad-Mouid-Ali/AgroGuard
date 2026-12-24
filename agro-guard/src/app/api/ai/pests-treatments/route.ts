import { guard, jsonError, LIMITS } from "@/lib/api-guard";
import { TREATMENT_SCHEMA, TREATMENT_SYSTEM_PROMPT } from "@/lib/agro-prompts";
import { geminiConfigured, geminiErrorMessage, generateText } from "@/lib/gemini";
import { cleanCitations, passagesBlock, toSources, type Source } from "@/lib/rag/answer";
import { searchLibrary } from "@/lib/rag/library";
import { speciesInfo } from "@/lib/species";

const FIELDS = [
  "description",
  "safestOption",
  "moderateOption",
  "strongerOption",
] as const;

export type PestTreatment = Record<(typeof FIELDS)[number], string> & {
  label: string;
  /** "helpful" insects get no treatment; "no-source" means the library has nothing. */
  status: "ok" | "helpful" | "no-source";
  sources: Source[];
};

const MAX_PESTS = 6;

function empty(label: string, status: PestTreatment["status"], description: string) {
  return {
    label,
    status,
    description,
    safestOption: "",
    moderateOption: "",
    strongerOption: "",
    sources: [],
  };
}

async function treatmentFor(label: string): Promise<PestTreatment> {
  const info = speciesInfo(label);
  if (info.role === "helpful") {
    return empty(label, "helpful", `${info.name} is helpful: ${info.note} Do not treat it.`);
  }
  const hits = await searchLibrary(`How to control ${info.name} (${label}) on crops`, 6);
  if (!hits.length) {
    return empty(
      label,
      "no-source",
      "The library has no trusted document on this pest yet. Please ask your local agricultural extension office."
    );
  }
  const raw = JSON.parse(
    await generateText({
      system: TREATMENT_SYSTEM_PROMPT,
      jsonSchema: TREATMENT_SCHEMA,
      contents: [
        {
          role: "user",
          parts: [{ text: `${passagesBlock(hits)}\n\nPest: ${info.name} (${label})` }],
        },
      ],
    })
  );
  const sources = toSources(hits);
  const text = Object.fromEntries(
    FIELDS.map((f) => [f, cleanCitations(String(raw[f] ?? ""), sources.length)])
  ) as Record<(typeof FIELDS)[number], string>;
  return { label, status: "ok", ...text, sources };
}

/** Treatment advice per pest, written only from library documents. */
export async function POST(req: Request) {
  const auth = await guard(req, LIMITS.advice);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.pests)) return jsonError("pests must be an array", 400);
  const labels = [
    ...new Set<string>(
      body.pests
        .map((p: { label?: unknown } | null) =>
          typeof p?.label === "string" ? p.label.trim().slice(0, 80) : ""
        )
        .filter(Boolean)
    ),
  ].slice(0, MAX_PESTS);
  if (!labels.length) return jsonError("No valid pest labels", 400);
  if (!geminiConfigured()) return jsonError("Treatment advice is not set up yet.", 503);

  const settled = await Promise.allSettled(labels.map(treatmentFor));
  const results = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
  const failed = settled.flatMap((s) => (s.status === "rejected" ? [s.reason] : []));
  failed.forEach((err) => console.error("[treatments]", err));
  if (!results.length) return jsonError(geminiErrorMessage(failed[0]), 502);
  return Response.json({
    results,
    failedLabels: labels.filter((_, i) => settled[i].status === "rejected"),
  });
}
