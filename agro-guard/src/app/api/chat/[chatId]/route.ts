import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { guard, jsonError } from "@/lib/api-guard";
import AgroChat from "@/models/agroChat";

type RouteCtx = { params: Promise<{ chatId: string }> };

/** Load one chat (messages included) for the authenticated user. */
export async function GET(req: Request, ctx: RouteCtx) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;
  const { user } = auth;

  const { chatId } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(chatId)) {
    return NextResponse.json({ error: "Invalid chat id" }, { status: 400 });
  }

  const chat = await AgroChat.findOne({ _id: chatId, userId: user.id })
    .lean()
    .exec();

  if (!chat) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const c = chat as unknown as {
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

export async function DELETE(req: Request, ctx: RouteCtx) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;
  const { chatId } = await ctx.params;
  if (!mongoose.Types.ObjectId.isValid(chatId)) return jsonError("Not found", 404);
  const { deletedCount } = await AgroChat.deleteOne({ _id: chatId, userId: auth.user.id });
  return deletedCount ? Response.json({ success: true }) : jsonError("Not found", 404);
}
