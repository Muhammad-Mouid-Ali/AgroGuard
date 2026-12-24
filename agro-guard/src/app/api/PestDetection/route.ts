import { guard, jsonError } from "@/lib/api-guard";
import PestDetection from "@/models/pestDetection";

/** Saves one detection the user chose to keep. */
export async function POST(req: Request) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const { pest, confidence, time } = body ?? {};
  if (
    typeof pest !== "string" ||
    !pest.trim() ||
    typeof confidence !== "number" ||
    !(confidence >= 0 && confidence <= 100) ||
    typeof time !== "string"
  ) {
    return jsonError("Missing or invalid fields", 400);
  }

  const record = await PestDetection.create({
    userId: auth.user.id,
    pest: pest.trim().slice(0, 80),
    confidence,
    time: time.slice(0, 40),
  });
  return Response.json({ success: true, record });
}
