import mongoose from "mongoose";

const PestSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    pest: { type: String, required: true },
    confidence: { type: Number, required: true },
    time: { type: String },
  },
  { timestamps: true }
);

export default mongoose.models.Pest || mongoose.model("Pest", PestSchema);
