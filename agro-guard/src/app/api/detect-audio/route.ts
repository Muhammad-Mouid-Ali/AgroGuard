import { guard, jsonError, LIMITS, tooLarge } from "@/lib/api-guard";

/** Passes one audio clip to the Python model server and returns its answer. */
export async function POST(req: Request) {
  const auth = await guard(req, LIMITS.model);
  if ("response" in auth) return auth.response;

  const base = process.env.MODEL_BACKEND_URL?.replace(/\/$/, "");
  if (!base) return jsonError("Sound detection is not available here.", 503);
  if (tooLarge(req)) return jsonError("Audio is too large (4 MB maximum).", 413);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return jsonError("No audio file provided.", 400);
  }
  if (tooLarge(req, file.size)) {
    return jsonError("Audio is too large (4 MB maximum).", 413);
  }

  const out = new FormData();
  out.set("file", file, "audio");
  const headers: HeadersInit = process.env.MODEL_BACKEND_TOKEN
    ? { "X-Backend-Token": process.env.MODEL_BACKEND_TOKEN }
    : {};
  const res = await fetch(`${base}/detect-audio`, {
    method: "POST",
    body: out,
    headers,
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
  if (!res?.ok || !data) {
    console.error("[detect-audio] model server failed:", res?.status);
    return jsonError(
      typeof data?.error === "string" ? data.error : "The sound model did not answer.",
      res?.status === 400 ? 400 : 502
    );
  }
  return Response.json(data);
}
