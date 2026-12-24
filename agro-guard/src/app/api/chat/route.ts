import { NextResponse } from "next/server";
import { guard } from "@/lib/api-guard";
import { ownedBy } from "@/lib/guest-data";
import AgroChat from "@/models/agroChat";

/** List chats for the authenticated user (newest first). */
export async function GET(req: Request) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;
  const { user } = auth;

  const chats = await AgroChat.find(
    { userId: user.id, "messages.0": { $exists: true } },
    { title: 1, lastMessageAt: 1 }
  )
    .sort({ lastMessageAt: -1 })
    .limit(80)
    .lean();

  return NextResponse.json({
    chats: chats.map((c) => ({
      id: String(c._id),
      title: c.title,
      lastMessageAt: c.lastMessageAt,
    })),
  });
}

/** Create a new empty chat. It is listed once it holds a message. */
export async function POST(req: Request) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;
  const { user } = auth;

  const body = await req.json().catch(() => ({}));
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 120)
      : "New chat";

  const chat = await AgroChat.create({
    ...ownedBy(user),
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
