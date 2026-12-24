import { NextResponse } from "next/server";
import { getUserFromRequest } from "@/lib/auth-jwt";
import {
  getGeminiClient,
  geminiTreatmentModelCandidates,
  geminiErrorMessage,
  geminiExtraUserHint,
} from "@/lib/gemini";

export type PestTreatmentResult = {
  label: string;
  description: string;
  safestOption: string;
  moderateOption: string;
  strongerOption: string;
  rawText?: string;
};

const MAX_MISSING_RETRIES = 3;
const MAX_RETRY_ROUNDS = 3;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseTaggedResponse(
  text: string
): Omit<PestTreatmentResult, "label"> | null {
  const src = text.replace(/\r/g, "").trim();
  const m = src.match(
    /DESCRIPTION:\s*([\s\S]*?)\nSAFEST_OPTION:\s*([\s\S]*?)\nMODERATE_OPTION:\s*([\s\S]*?)\nSTRONGER_OPTION:\s*([\s\S]*)$/i
  );
  if (!m) return null;

  const description = m[1].trim();
  const safestOption = m[2].trim();
  const moderateOption = m[3].trim();
  const strongerOption = m[4].trim();
  if (!description || !safestOption || !moderateOption || !strongerOption) {
    return null;
  }
  return {
    description,
    safestOption,
    moderateOption,
    strongerOption,
    rawText: src,
  };
}

function parseBatchTaggedResponse(text: string): PestTreatmentResult[] {
  const src = text.replace(/\r/g, "").trim();
  const blocks = src.match(/\[PEST\][\s\S]*?(?=\n\[PEST\]|\s*$)/g) ?? [];
  const out: PestTreatmentResult[] = [];

  for (const block of blocks) {
    const lm = block.match(/\[PEST\]\s*(.+)/i);
    if (!lm) continue;
    const label = lm[1].trim();
    const parsed = parseTaggedResponse(block);
    if (!parsed) continue;
    out.push({ label, ...parsed });
  }
  return out;
}

async function generateOnePest(
  model: ReturnType<ReturnType<typeof getGeminiClient>["getGenerativeModel"]>,
  label: string
): Promise<PestTreatmentResult> {
  const prompt = `You are an agricultural advisor.
For pest "${label}", output ONLY plain text in this EXACT format:

DESCRIPTION: <2 concise sentences>
SAFEST_OPTION: <organic/eco-friendly, least-chemical first>
MODERATE_OPTION: <moderately safe alternative>
STRONGER_OPTION: <stronger chemical option only if needed, with safety warning>

No JSON. No markdown. No extra headings.`;

  // Retry once because free-tier model occasionally returns partial output.
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
    });
    const text = result.response.text() ?? "";
    const parsed = parseTaggedResponse(text);
    if (parsed) {
      return {
        label,
        ...parsed,
      };
    }
    if (attempt === 1) {
      throw new Error(`Unparseable AI output for "${label}": ${text.slice(0, 300)}`);
    }
  }
  throw new Error(`Failed to generate treatment for "${label}"`);
}

async function generateBatchPests(
  model: ReturnType<ReturnType<typeof getGeminiClient>["getGenerativeModel"]>,
  labels: string[]
): Promise<PestTreatmentResult[]> {
  const list = labels.map((x, i) => `${i + 1}. ${x}`).join("\n");
  const prompt = `You are an agricultural advisor.
Generate treatment guidance for ALL pests in this list:
${list}

Return ONLY plain text. For each pest, use EXACTLY this block:
[PEST] <label exactly as provided>
DESCRIPTION: <2 concise sentences>
SAFEST_OPTION: <organic/eco-friendly, least-chemical first>
MODERATE_OPTION: <moderately safe alternative>
STRONGER_OPTION: <stronger chemical option only if needed, with safety warning>

No markdown, no JSON, no extra headings.`;

  const result = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: prompt }] }],
  });
  const text = result.response.text() ?? "";
  return parseBatchTaggedResponse(text);
}

/**
 * Batch treatment advice for PDF export or dashboard (Gemini JSON).
 * Requires authentication; does not persist to DB.
 */
export async function POST(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { pests?: { label?: string; maxConfidence?: number }[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const raw = body.pests;
  if (!Array.isArray(raw) || raw.length === 0) {
    return NextResponse.json(
      { error: "pests must be a non-empty array" },
      { status: 400 }
    );
  }

  // One treatment block per insect TYPE (label), regardless of detection count.
  const seen = new Set<string>();
  const pests = raw
    .map((p) => ({
      label: String(p.label ?? "").trim().slice(0, 80),
      maxConfidence:
        typeof p.maxConfidence === "number" && Number.isFinite(p.maxConfidence)
          ? p.maxConfidence
          : 0,
    }))
    .filter((p) => p.label.length > 0)
    .filter((p) => {
      const key = p.label.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);

  if (pests.length === 0) {
    return NextResponse.json(
      { error: "No valid pest labels" },
      { status: 400 }
    );
  }

  let genAI;
  try {
    genAI = getGeminiClient();
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: "Gemini is not configured (GEMINI_API_KEY)." },
      { status: 503 }
    );
  }

  try {
    const candidates = geminiTreatmentModelCandidates();
    const modelsTried: string[] = [];

    const mkModel = (modelName: string) => {
      modelsTried.push(modelName);
      return genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          maxOutputTokens: 900,
        },
      });
    };

    const results: PestTreatmentResult[] = [];
    let quotaHit = false;
    let warning = "";
    const failedLabels = new Set<string>();
    const byLabel = new Map<string, PestTreatmentResult>();
    const modelUsedByLabel: Record<string, string> = {};

    // 1) Efficient first pass: one combined request for all pests.
    for (const modelName of candidates) {
      if (byLabel.size > 0) break;
      try {
        const model = mkModel(modelName);
        const batch = await generateBatchPests(
          model,
          pests.map((p) => p.label)
        );
        for (const r of batch) {
          const key = r.label.trim().toLowerCase();
          if (!key) continue;
          byLabel.set(key, {
            ...r,
            label: r.label.trim(),
            description: r.description.trim(),
            safestOption: r.safestOption.trim(),
            moderateOption: r.moderateOption.trim(),
            strongerOption: r.strongerOption.trim(),
            rawText: r.rawText,
          });
          modelUsedByLabel[key] = modelName;
        }
      } catch (err) {
        const detail = geminiErrorMessage(err);
        const is429 = /429|quota|Too Many Requests|RESOURCE_EXHAUSTED/i.test(
          detail
        );
        if (is429) {
          quotaHit = true;
          warning = `${detail} — ${geminiExtraUserHint(err)}`;
        }
      }
    }

    // 2) Repair pass: re-request only missing pests across multiple rounds + model fallbacks.
    let missing = pests.filter((p) => !byLabel.has(p.label.trim().toLowerCase()));
    const retryTargets = missing.slice(0, MAX_MISSING_RETRIES);
    const beyondRetryCap = missing.slice(MAX_MISSING_RETRIES);
    for (const pest of beyondRetryCap) failedLabels.add(pest.label);

    for (let round = 0; round < MAX_RETRY_ROUNDS && retryTargets.length > 0; round++) {
      const stillMissing: typeof retryTargets = [];

      for (const pest of retryTargets) {
        const key = pest.label.trim().toLowerCase();
        if (byLabel.has(key)) continue;
        let ok = false;
        for (const modelName of candidates) {
          try {
            const model = mkModel(modelName);
            const one = await generateOnePest(model, pest.label);
            byLabel.set(key, {
              ...one,
              label: pest.label,
              description: one.description.trim(),
              safestOption: one.safestOption.trim(),
              moderateOption: one.moderateOption.trim(),
              strongerOption: one.strongerOption.trim(),
              rawText: one.rawText,
            });
            modelUsedByLabel[key] = modelName;
            ok = true;
            break;
          } catch (err) {
            const detail = geminiErrorMessage(err);
            const is429 = /429|quota|Too Many Requests|RESOURCE_EXHAUSTED/i.test(
              detail
            );
            if (is429) {
              quotaHit = true;
              warning = `${detail} — ${geminiExtraUserHint(err)}`;
            }
          }
        }
        if (!ok) stillMissing.push(pest);
      }

      if (stillMissing.length === 0) break;
      retryTargets.splice(0, retryTargets.length, ...stillMissing);
      if (round < MAX_RETRY_ROUNDS - 1) {
        await sleep(250 * (round + 1));
      }
    }

    for (const pest of retryTargets) {
      if (!byLabel.has(pest.label.trim().toLowerCase())) {
        failedLabels.add(pest.label);
      }
    }

    // Build ordered results in original pest order.
    for (const pest of pests) {
      const hit = byLabel.get(pest.label.trim().toLowerCase());
      if (hit) results.push({ ...hit, label: pest.label });
      else failedLabels.add(pest.label);
    }

    if (results.length === 0) {
      return NextResponse.json(
        {
          error:
            warning ||
            "No AI treatment blocks were generated. Retry or change model.",
        },
        { status: quotaHit ? 429 : 502 }
      );
    }

    const payload = {
      results,
      degraded: quotaHit,
      warning: warning || undefined,
      failedLabels: [...failedLabels],
      meta: {
        modelUsed: (modelsTried[0] ?? candidates[0] ?? "").toString(),
        modelsTried,
        modelUsedByLabel,
        fallbackCount: 0,
        totalRequested: pests.length,
        retryLimit: MAX_MISSING_RETRIES,
        retryRounds: MAX_RETRY_ROUNDS,
      },
    };
    console.log("pests-treatments response:", JSON.stringify(payload));
    return NextResponse.json(payload);
  } catch (e) {
    console.error("pests-treatments:", e);
    const detail = geminiErrorMessage(e);
    const hint = geminiExtraUserHint(e);
    const is429 = /429|quota|Too Many Requests|RESOURCE_EXHAUSTED/i.test(detail);
    const errorPayload = { error: `${detail} — ${hint}` };
    console.log("pests-treatments response:", JSON.stringify(errorPayload));
    return NextResponse.json(errorPayload, { status: is429 ? 429 : 502 });
  }
}
