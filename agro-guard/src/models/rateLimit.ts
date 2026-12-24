import mongoose from "mongoose";

/** One counter per key and time window. MongoDB deletes expired windows itself. */
const rateLimitSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  count: { type: Number, required: true, default: 0 },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.models.RateLimit ||
  mongoose.model("RateLimit", rateLimitSchema);
