/** Field records: shared by the API and the pages. */

export const MEASURES = ["cultural", "biological", "chemical"] as const;
export const OUTCOMES = ["better", "same", "worse"] as const;
export type Measure = (typeof MEASURES)[number];
export type Outcome = (typeof OUTCOMES)[number];

export type FieldRecord = {
  id: string;
  pest: string;
  confidence: number | null;
  crop: string;
  note: string;
  measure: Measure | null;
  treatment: string;
  outcome: Outcome | null;
  createdAt: string;
};

export const MEASURE_NAMES: Record<Measure, string> = {
  cultural: "By hand or farm practice",
  biological: "Biological or natural product",
  chemical: "Chemical pesticide",
};

export const OUTCOME_NAMES: Record<Outcome, string> = {
  better: "Better",
  same: "No change",
  worse: "Worse",
};

type Editable = Omit<FieldRecord, "id" | "createdAt">;
const TEXT_LIMITS = { pest: 80, crop: 60, note: 500, treatment: 200 } as const;

/** Checks the fields a client sent. Returns only known fields, or null when one is invalid. */
export function readFields(body: unknown): Partial<Editable> | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const input = body as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== "string") return null;
    out[key] = input[key].trim().slice(0, max);
  }
  if (out.pest === "") return null;

  for (const [key, allowed] of [["measure", MEASURES], ["outcome", OUTCOMES]] as const) {
    const value = input[key];
    if (value === undefined) continue;
    if (value !== null && !(allowed as readonly unknown[]).includes(value)) return null;
    out[key] = value;
  }

  const score = input.confidence;
  if (score !== undefined && score !== null) {
    if (typeof score !== "number" || !(score >= 0 && score <= 100)) return null;
    out.confidence = score;
  }
  return out as Partial<Editable>;
}

export type EffectRow = { measure: Measure; total: number } & Record<Outcome, number>;

/** How often each kind of treatment helped, counting only records with a result. */
export function effectiveness(records: Pick<FieldRecord, "measure" | "outcome">[]): EffectRow[] {
  return MEASURES.map((measure) => {
    const rated = records.filter((r) => r.measure === measure && r.outcome);
    const count = (o: Outcome) => rated.filter((r) => r.outcome === o).length;
    return {
      measure,
      total: rated.length,
      better: count("better"),
      same: count("same"),
      worse: count("worse"),
    };
  }).filter((row) => row.total > 0);
}
