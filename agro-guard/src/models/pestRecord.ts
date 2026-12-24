import mongoose from "mongoose";
import { MEASURES, OUTCOMES } from "@/lib/records";

/** A pest someone found, what they did about it, and whether that worked. */
const pestRecordSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    pest: { type: String, required: true },
    /** Model score, 0 to 100. Missing when the pest was typed in by hand. */
    confidence: { type: Number },
    crop: { type: String, default: "" },
    note: { type: String, default: "" },
    measure: { type: String, enum: [...MEASURES, null], default: null },
    treatment: { type: String, default: "" },
    outcome: { type: String, enum: [...OUTCOMES, null], default: null },
    /** Set for guests only: MongoDB deletes the record after this time. */
    expiresAt: { type: Date, expires: 0 },
  },
  { timestamps: true }
);

pestRecordSchema.index({ userId: 1, createdAt: -1 });

// The name "Pest" keeps the collection that detections were already saved in.
export default mongoose.models.Pest || mongoose.model("Pest", pestRecordSchema);
