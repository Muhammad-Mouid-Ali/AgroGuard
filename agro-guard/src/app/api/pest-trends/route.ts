import { guard, jsonError } from "@/lib/api-guard";
import { ownedBy } from "@/lib/guest-data";
import PestDayStat from "@/models/pestDayStat";

const DAYS = 7;
const DAY_MS = 86_400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The reader's own calendar day, so a find at 2 am in Lahore counts for that day. Anything
 * more than a day away from UTC cannot be a real local date, and falls back to the UTC day.
 */
function localDay(value: unknown): string {
  const today = isoDay(Date.now());
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return today;
  const distance = Math.abs(Date.parse(value) - Date.parse(today));
  return distance <= DAY_MS ? value : today;
}

/** Finds per day and per pest over the last seven days, ending on `?today=`. */
export async function GET(req: Request) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;

  const end = Date.parse(localDay(new URL(req.url).searchParams.get("today")));
  const days = Array.from({ length: DAYS }, (_, i) => isoDay(end - (DAYS - 1 - i) * DAY_MS));
  const rows = await PestDayStat.find({
    userId: auth.user.id,
    day: { $gte: days[0], $lte: days[DAYS - 1] },
  }).lean<{ day: string; pest: string; count: number }[]>();

  const pests = new Map<string, number>();
  for (const r of rows) pests.set(r.pest, (pests.get(r.pest) ?? 0) + r.count);

  return Response.json({
    dailyTotals: days.map((day) => ({
      day,
      total: rows.reduce((sum, r) => sum + (r.day === day ? r.count : 0), 0),
    })),
    pestTotals: [...pests]
      .map(([pest, count]) => ({ pest, count }))
      .sort((a, b) => b.count - a.count),
  });
}

/** Adds finds to today's totals. Body: { today, deltas: { pest: count } }. */
export async function POST(req: Request) {
  const auth = await guard(req);
  if ("response" in auth) return auth.response;

  const body = await req.json().catch(() => null);
  const deltas = body?.deltas;
  if (!deltas || typeof deltas !== "object") return jsonError("Missing deltas object", 400);

  const day = localDay(body.today);
  const owner = ownedBy(auth.user);
  const updates = Object.entries(deltas)
    .slice(0, 120)
    .map(([pest, n]) => ({
      pest: pest.trim().slice(0, 80),
      count: typeof n === "number" ? Math.min(Math.floor(n), 1000) : 0,
    }))
    .filter((d) => d.pest && d.count >= 1)
    .map(({ pest, count }) => ({
      updateOne: {
        filter: { userId: auth.user.id, day, pest },
        update: { $inc: { count }, $setOnInsert: { ...owner, day, pest } },
        upsert: true,
      },
    }));
  if (updates.length) await PestDayStat.bulkWrite(updates, { ordered: false });
  return Response.json({ ok: true });
}
