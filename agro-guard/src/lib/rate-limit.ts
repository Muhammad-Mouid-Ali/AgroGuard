import RateLimit from "@/models/rateLimit";

/**
 * Counts a hit against `key` and reports whether it is still within `max` per window.
 * Stored in MongoDB because serverless instances do not share memory.
 */
export async function withinLimit(
  key: string,
  max: number,
  windowSec: number
): Promise<boolean> {
  const windowMs = windowSec * 1000;
  const slot = Math.floor(Date.now() / windowMs);
  const row = await RateLimit.findOneAndUpdate(
    { _id: `${key}:${slot}` },
    {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date((slot + 1) * windowMs) },
    },
    { upsert: true, returnDocument: "after" }
  );
  return row.count <= max;
}

/** Best available client address. Vercel sets x-forwarded-for itself. */
export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}
