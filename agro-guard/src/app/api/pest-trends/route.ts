import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth-jwt";
import PestDayStat from "@/models/pestDayStat";

function utcDayString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Last 7 calendar days in UTC ending today, oldest first. */
function lastSevenUtcDays(): { day: string; label: string }[] {
  const end = new Date();
  const out: { day: string; label: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(
      Date.UTC(
        end.getUTCFullYear(),
        end.getUTCMonth(),
        end.getUTCDate() - i
      )
    );
    const day = utcDayString(d);
    const label = d.toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    });
    out.push({ day, label });
  }
  return out;
}

/**
 * GET: aggregated totals for charts + PDF (last 7 UTC days).
 * POST: increment counts from batched stream detections (body.deltas: Record<pest, number>).
 */
export async function GET(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();

  const daysMeta = lastSevenUtcDays();
  const startDay = daysMeta[0].day;
  const endDay = daysMeta[daysMeta.length - 1].day;

  const rows = await PestDayStat.find({
    userId: user.id,
    day: { $gte: startDay, $lte: endDay },
  }).lean();

  const byDay = new Map<string, number>();
  const byPest = new Map<string, number>();

  for (const r of rows) {
    const d = r as { day: string; pest: string; count: number };
    byDay.set(d.day, (byDay.get(d.day) || 0) + d.count);
    byPest.set(d.pest, (byPest.get(d.pest) || 0) + d.count);
  }

  const dailyTotals = daysMeta.map(({ day, label }) => ({
    day,
    label,
    total: byDay.get(day) || 0,
  }));

  const pestTotals = [...byPest.entries()]
    .map(([pest, count]) => ({ pest, count }))
    .sort((a, b) => b.count - a.count);

  const weekSum = dailyTotals.reduce((s, x) => s + x.total, 0);
  const weeklyAvg =
    dailyTotals.length > 0 ? Math.round((weekSum / dailyTotals.length) * 10) / 10 : 0;

  return NextResponse.json({
    dailyTotals,
    pestTotals,
    weeklyAvg,
    range: { start: startDay, end: endDay },
  });
}

export async function POST(req: Request) {
  const user = getUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { deltas?: Record<string, number> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const deltas = body.deltas;
  if (!deltas || typeof deltas !== "object") {
    return NextResponse.json({ error: "Missing deltas object" }, { status: 400 });
  }

  await connectDB();

  const today = utcDayString(new Date());
  let updated = 0;

  for (const [pest, raw] of Object.entries(deltas)) {
    const pestName = String(pest).trim();
    const n = typeof raw === "number" ? Math.floor(raw) : 0;
    if (!pestName || n < 1) continue;

    await PestDayStat.updateOne(
      { userId: user.id, day: today, pest: pestName },
      {
        $inc: { count: n },
        $setOnInsert: {
          userId: user.id,
          day: today,
          pest: pestName,
        },
      },
      { upsert: true }
    );
    updated += n;
  }

  return NextResponse.json({ ok: true, day: today, incrementsApplied: updated });
}
