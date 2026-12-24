import { connectDB } from "@/lib/db";
import VideoLog from "@/models/log";
import jwt from "jsonwebtoken";

export async function POST(req: Request) {
  await connectDB();

  const token = req.headers.get("authorization")?.replace("Bearer ", "");

  if (!token) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET!);
  } catch {
    return Response.json({ error: "Invalid token" }, { status: 401 });
  }

  const { logs } = await req.json();

  if (!logs || !Array.isArray(logs)) {
    return Response.json({ error: "Logs array required" }, { status: 400 });
  }

  const saved = await VideoLog.create({
    userId: decoded.id,
    logs,
  });

  return Response.json({
    success: true,
    message: "Logs saved successfully",
    data: saved,
  });
}
