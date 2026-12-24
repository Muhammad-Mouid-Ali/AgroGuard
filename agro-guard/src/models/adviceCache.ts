import mongoose from "mongoose";

/** Treatment advice already written for a pest. Cleared whenever the library is loaded. */
const adviceCacheSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  advice: { type: mongoose.Schema.Types.Mixed, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export default mongoose.models.AdviceCache ||
  mongoose.model("AdviceCache", adviceCacheSchema);
