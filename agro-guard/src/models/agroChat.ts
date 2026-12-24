import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant", "system"],
      required: true,
    },
    content: { type: String, required: true },
    /** Library documents an assistant reply cites. */
    sources: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const agroChatSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, default: "New chat" },
    messages: { type: [chatMessageSchema], default: [] },
    /** Denormalized for fast list sorting (last user or assistant message time). */
    lastMessageAt: { type: Date, default: Date.now },
    /** Set for guests only: MongoDB deletes the document after this time. */
    expiresAt: { type: Date, expires: 0 },
  },
  { timestamps: true }
);

agroChatSchema.index({ userId: 1, lastMessageAt: -1 });

export default mongoose.models.AgroChat ||
  mongoose.model("AgroChat", agroChatSchema);
