import type { FieldRecord } from "@/lib/records";

/** Older rows were saved before crop, treatment and result existed. */
export function toRecord(row: Partial<FieldRecord> & { _id: unknown }): FieldRecord {
  return {
    id: String(row._id),
    pest: row.pest ?? "",
    confidence: row.confidence ?? null,
    crop: row.crop ?? "",
    note: row.note ?? "",
    measure: row.measure ?? null,
    treatment: row.treatment ?? "",
    outcome: row.outcome ?? null,
    createdAt: new Date(row.createdAt!).toISOString(),
  };
}
