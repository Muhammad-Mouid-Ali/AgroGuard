import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth-jwt";
import AgroChat from "@/models/agroChat";

type RouteCtx = { params: Promise<{ chatId: string }> };

/** Load one chat (messages included) for the authenticated user. */
export async function GET(req: Request, ctx: RouteCtx) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { chatId } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    return NextResponse.json({ error: "Invalid chat id" }, { status: 400 });
  }

  await connectDB();
  const chat = await AgroChat.findOne({ _id: chatId, userId: user.id })
    .lean()
    .exec();

  if (!chat) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const c = chat as {
    _id: mongoose.Types.ObjectId;
    title: string;
    messages: unknown[];
    lastMessageAt: Date;
  };

  return NextResponse.json({
    chat: {
      id: String(c._id),
      title: c.title,
      messages: c.messages,
      lastMessageAt: c.lastMessageAt,
    },
  });
}
