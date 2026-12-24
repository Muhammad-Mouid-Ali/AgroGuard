import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth-jwt";
import AgroChat from "@/models/agroChat";

/** List chats for the authenticated user (newest first). */
export async function GET(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();

  const chats = await AgroChat.find({ userId: user.id })
    .sort({ lastMessageAt: -1 })
    .limit(80)
    .select("title lastMessageAt messages updatedAt createdAt")
    .lean();

  const list = chats.map((c) => {
    const msgs = c.messages as { role: string; content: string; createdAt?: Date }[];
    const last = msgs.length ? msgs[msgs.length - 1] : null;
    return {
      id: String(c._id),
      title: c.title,
      lastMessageAt: c.lastMessageAt,
      updatedAt: c.updatedAt,
      preview: last?.content?.slice(0, 80) ?? "",
    };
  });

  return NextResponse.json({ chats: list });
}

/** Create a new empty chat. */
export async function POST(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();

  const body = await req.json().catch(() => ({}));
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 120)
      : "New chat";

  const chat = await AgroChat.create({
    userId: user.id,
    title,
    messages: [],
    lastMessageAt: new Date(),
  });

  return NextResponse.json({
    chat: {
      id: String(chat._id),
      title: chat.title,
      lastMessageAt: chat.lastMessageAt,
      messages: [],
    },
  });
}
