import { connectDB } from "@/lib/db";
import { getUserFromRequest, type JwtPayload } from "@/lib/auth-jwt";
import { withinLimit } from "@/lib/rate-limit";

export function jsonError(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

type Limit = {
  name: string;
  max: number;
  windowSec: number;
  /** Daily total for all guests together, so visitors cannot use up the quota. */
  guestsPerDay: number;
};

/** Requires a signed-in user and, when given, applies a per-user request limit. */
export async function guard(
  req: Request,
  limit?: Limit
): Promise<{ user: JwtPayload } | { response: Response }> {
  const user = getUserFromRequest(req);
  if (!user) return { response: jsonError("Please sign in.", 401) };
  await connectDB();
  if (
    limit &&
    !(await withinLimit(`${limit.name}:${user.id}`, limit.max, limit.windowSec))
  ) {
    return {
      response: jsonError("Too many requests. Please try again later.", 429),
    };
  }
  if (
    limit &&
    user.guest &&
    !(await withinLimit(`${limit.name}:guests`, limit.guestsPerDay, 86_400))
  ) {
    return {
      response: jsonError("The guest limit for today is reached. Please sign up to go on.", 429),
    };
  }
  return { user };
}

/** Limits for routes that spend paid or rate-limited quota. */
export const LIMITS = {
  chat: { name: "chat", max: 40, windowSec: 3600, guestsPerDay: 200 },
  advice: { name: "advice", max: 30, windowSec: 3600, guestsPerDay: 100 },
  cropHealth: { name: "crop-health", max: 10, windowSec: 3600, guestsPerDay: 20 },
  model: { name: "model", max: 60, windowSec: 3600, guestsPerDay: 200 },
} satisfies Record<string, Limit>;

/** Vercel rejects request bodies above 4.5 MB, so stay below that. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** True when the declared or actual size is above the upload limit. */
export function tooLarge(req: Request, actualBytes = 0): boolean {
  const declared = Number(req.headers.get("content-length") ?? 0);
  return Math.max(declared, actualBytes) > MAX_UPLOAD_BYTES;
}
