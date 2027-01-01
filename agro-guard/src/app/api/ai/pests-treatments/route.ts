import { guard, jsonError, LIMITS } from "@/lib/api-guard";
import { TREATMENT_SCHEMA, TREATMENT_SYSTEM_PROMPT } from "@/lib/agro-prompts";
import { geminiConfigured, geminiErrorMessage, generateText } from "@/lib/gemini";
import { citedSources, cleanCitations, passagesBlock, toSources, type Source } from "@/lib/rag/answer";
import { searchLibrary } from "@/lib/rag/library";
import { speciesInfo, type SpeciesInfo } from "@/lib/species";
import AdviceCache from "@/models/adviceCache";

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
const CACHE_DAYS = 14;
const NOT_COVERED =
  "The library has no trusted document on this pest yet. Please ask your local agricultural extension office.";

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
  const cacheKey = label.toLowerCase();
  const cached = await AdviceCache.findById(cacheKey).lean<{ advice: PestTreatment }>();
  if (cached) return { ...cached.advice, label };

  const advice = await writeAdvice(label, info);
  await AdviceCache.updateOne(
    { _id: cacheKey },
    { $set: { advice, expiresAt: new Date(Date.now() + CACHE_DAYS * 86_400_000) } },
    { upsert: true }
  );
  return advice;
}

async function writeAdvice(label: string, { name, covers }: SpeciesInfo): Promise<PestTreatment> {
  const pest = covers ? `${name} (a group: ${covers})` : `${name} (${label})`;
  const hits = await searchLibrary(`How to control ${pest} on crops`);
  if (!hits.length) {
    return empty(label, "no-source", NOT_COVERED);
  }
  const raw = JSON.parse(
    await generateText({
      system: TREATMENT_SYSTEM_PROMPT,
      jsonSchema: TREATMENT_SCHEMA,
      contents: [
        {
          role: "user",
          parts: [{ text: `${passagesBlock(hits)}\n\nPest: ${pest}` }],
        },
      ],
    })
  );
  const all = toSources(hits);
  const text = Object.fromEntries(
    FIELDS.map((f) => [f, cleanCitations(String(raw[f] ?? ""), all.length)])
  ) as Record<(typeof FIELDS)[number], string>;
  const sources = citedSources(Object.values(text).join("\n"), all);
  // Close matches in meaning can still be about other pests, and then nothing is cited.
  if (!sources.length) return empty(label, "no-source", NOT_COVERED);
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
