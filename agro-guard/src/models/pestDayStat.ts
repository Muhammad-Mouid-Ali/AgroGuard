import mongoose from "mongoose";

/**
 * Per-user, per-calendar-day (UTC), per-pest detection counts for trend charts and export.
 */
const pestDayStatSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    day: { type: String, required: true },
    pest: { type: String, required: true },
    count: { type: Number, required: true, default: 0, min: 0 },
    /** Set for guests only: MongoDB deletes the document after this time. */
    expiresAt: { type: Date, expires: 0 },
  },
  { timestamps: true }
);

pestDayStatSchema.index({ userId: 1, day: 1, pest: 1 }, { unique: true });

export default mongoose.models.PestDayStat ||
  mongoose.model("PestDayStat", pestDayStatSchema);
