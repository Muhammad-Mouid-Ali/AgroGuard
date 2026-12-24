import { guard, jsonError, LIMITS, tooLarge } from "@/lib/api-guard";

const KINDWISE_URL =
  "https://crop.kindwise.com/api/v1/identification?details=taxonomy,wiki_url";

/** Crop disease identification. Runs on Kindwise, an outside service. */
export async function POST(req: Request) {
  const auth = await guard(req, LIMITS.cropHealth);
  if ("response" in auth) return auth.response;

  const apiKey = process.env.CROP_HEALTH_API_KEY?.trim();
  if (!apiKey) return jsonError("Crop disease detection is not set up.", 503);
  if (tooLarge(req)) return jsonError("Image is too large (4 MB maximum).", 413);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return jsonError("No image file provided.", 400);
  }
  if (tooLarge(req, file.size)) {
    return jsonError("Image is too large (4 MB maximum).", 413);
  }
  if (!file.type.startsWith("image/")) {
    return jsonError("File must be an image.", 400);
  }

  const image = Buffer.from(await file.arrayBuffer()).toString("base64");
  const upstream = await fetch(KINDWISE_URL, {
    method: "POST",
    headers: { "Api-Key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ images: [image] }),
  }).catch(() => null);
  const data = await upstream?.json().catch(() => null);
  if (!upstream?.ok || !data) {
    console.error("[crop-health] Kindwise failed:", upstream?.status);
    return jsonError("The crop disease service did not answer. Try again later.", 502);
  }
  return Response.json(data);
}
