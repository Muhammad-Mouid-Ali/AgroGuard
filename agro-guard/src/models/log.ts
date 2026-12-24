import mongoose from "mongoose";

const VideoLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    logs: {
      type: [String],
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.models.VideoLog ||
  mongoose.model("VideoLog", VideoLogSchema);
