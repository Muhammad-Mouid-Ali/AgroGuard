import { guard, jsonError } from "@/lib/api-guard";
import VideoLog from "@/models/log";

export async function POST(req: Request) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const logs: unknown = body?.logs;
  if (!Array.isArray(logs) || !logs.every((l) => typeof l === "string")) {
    return jsonError("Logs array required", 400);
  }

  await VideoLog.create({
    userId: auth.user.id,
    logs: logs.slice(-300).map((l: string) => l.slice(0, 500)),
  });
  return Response.json({ success: true, message: "Logs saved successfully" });
}
