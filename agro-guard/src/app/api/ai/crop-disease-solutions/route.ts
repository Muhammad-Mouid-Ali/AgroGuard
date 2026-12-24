import { NextResponse } from "next/server";
import {
  getGeminiClient,
  geminiTreatmentModelCandidates,
  geminiErrorMessage,
  geminiExtraUserHint,
} from "@/lib/gemini";

type Body = {
  crops?: { name?: string }[];
  diseases?: { name?: string; probability?: number }[];
};

function formatProbHint(p: number | undefined): string {
  if (p == null || Number.isNaN(p)) return "";
  const pct = p <= 1 ? p * 100 : p;
  return ` (~${Math.round(pct * 10) / 10}% model confidence)`;
}

function buildPrompt(crops: string[], diseases: { name: string; p?: number }[]): string {
  const cropLine = crops.length ? crops.join(", ") : "not confidently identified";
  const diseaseBlock =
    diseases.length > 0
      ? diseases
          .map((d) => `- ${d.name}${formatProbHint(d.p)}`)
          .join("\n")
      : "- No specific disease strongly suggested (plant may be healthy or image unclear)";

  return `You are an agricultural extension advisor. A farmer used an automated crop/disease identification tool. Use ONLY these hints as context (they may be imperfect):

Likely crop(s): ${cropLine}

Disease / condition suggestions from the tool:
${diseaseBlock}

Write practical guidance for a smallholder farmer. Output Markdown only (no JSON, no code fences around the whole document).

Use exactly these level-2 headings in this order:

## Summary
## Prevention and cultural practices
## Organic and low-risk options
## Integrated and conventional options
## Important notes

Rules:
- Tie advice to the named crop(s) and disease(s) when possible. If disease is unclear, focus on monitoring, sanitation, and when to seek lab diagnosis.
- Prefer region-agnostic advice; mention that product names and registrations vary by country.
- Stress safety: follow label directions, pre-harvest intervals, PPE, local regulations, and consulting a certified agronomist for severe outbreaks.
- Explicitly state that automated ID is uncertain and field verification matters.
- Keep sections concise and actionable, not generic filler.`;
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const crops = (body.crops ?? [])
    .map((c) => String(c.name ?? "").trim())
    .filter(Boolean)
    .slice(0, 4);

  const diseases = (body.diseases ?? [])
    .map((d) => ({
      name: String(d.name ?? "").trim(),
      p:
        typeof d.probability === "number" && Number.isFinite(d.probability)
          ? d.probability
          : undefined,
    }))
    .filter((d) => d.name.length > 0)
    .slice(0, 6);

  if (crops.length === 0 && diseases.length === 0) {
    return NextResponse.json(
      { error: "Provide at least one crop or disease name from detection." },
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

  const prompt = buildPrompt(crops, diseases);
  const candidates = geminiTreatmentModelCandidates();
  let lastErr: unknown;

  for (const modelName of candidates) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          maxOutputTokens: 2048,
        },
      });
      const result = await model.generateContent({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });
      const text = (result.response.text() ?? "").trim();
      if (!text) {
        lastErr = new Error("Empty response from model");
        continue;
      }
      return NextResponse.json({
        markdown: text,
        model: modelName,
      });
    } catch (err) {
      lastErr = err;
    }
  }

  const detail = geminiErrorMessage(lastErr);
  const hint = geminiExtraUserHint(lastErr);
  return NextResponse.json(
    { error: detail, hint },
    { status: 502 }
  );
}
