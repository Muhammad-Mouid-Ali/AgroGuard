import mongoose from "mongoose";

/** One passage of a trusted document, with its embedding. Filled by scripts/ingest.ts. */
const libraryPassageSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  title: { type: String, required: true },
  url: { type: String, required: true },
  publisher: { type: String, required: true },
  licence: { type: String, required: true },
  section: { type: String, default: "" },
  text: { type: String, required: true },
  position: { type: Number, required: true },
  embedding: { type: [Number], required: true },
  embeddingModel: { type: String, required: true },
});

export default mongoose.models.LibraryPassage ||
  mongoose.model("LibraryPassage", libraryPassageSchema);
