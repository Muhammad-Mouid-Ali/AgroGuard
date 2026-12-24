"use client";

import { useEffect, useState } from "react";
import { api, today } from "@/lib/api";
import { speciesInfo } from "@/lib/species";

type Trends = {
  dailyTotals: { day: string; total: number }[];
  pestTotals: { pest: string; count: number }[];
};

const dayName = (day: string, weekday: "short" | "long") =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday });

/** Sure finds per day over the last week. */
export default function TrendChart({ signedIn }: { signedIn: boolean }) {
  const [data, setData] = useState<Trends | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    api<Trends>(`/api/pest-trends?today=${today()}`)
      .then(setData)
      .catch((err) => {
        console.error("[trends]", err);
        setFailed(true);
      });
  }, [signedIn]);

  const total = data?.dailyTotals.reduce((n, d) => n + d.total, 0) ?? 0;
  const max = Math.max(1, ...(data?.dailyTotals.map((d) => d.total) ?? []));

  return (
    <section aria-labelledby="week" className="card p-5">
      <h2 id="week" className="text-lg font-bold">
        Pests in your photos this week
      </h2>
      {failed ? (
        <p className="mt-2 text-moss">The chart could not be loaded.</p>
      ) : total === 0 ? (
        <p className="mt-2 text-moss">
          Pests that score 50% or more in your photos and videos are counted here.
        </p>
      ) : (
        <>
          <ol className="mt-4 flex h-32 items-stretch gap-1.5 border-b border-moss/50">
            {data!.dailyTotals.map(({ day, total }) => (
              <li
                key={day}
                tabIndex={0}
                aria-label={`${dayName(day, "long")}: ${total}`}
                className="group relative flex flex-1 flex-col justify-end hover:bg-field"
              >
                {total > 0 && (
                  <>
                    <span
                      className={`text-center text-sm font-semibold tabular-nums ${
                        total === max ? "" : "opacity-0 group-hover:opacity-100 group-focus:opacity-100"
                      }`}
                    >
                      {total}
                    </span>
                    <span
                      className="mx-auto w-full max-w-6 rounded-t bg-leaf group-hover:bg-leaf-dark"
                      style={{ height: `${(total / max) * 78}%` }}
                    />
                  </>
                )}
              </li>
            ))}
          </ol>
          <div className="mt-1 flex gap-1.5 text-center text-sm text-moss" aria-hidden>
            {data!.dailyTotals.map(({ day }) => (
              <span key={day} className="flex-1">
                {dayName(day, "short")}
              </span>
            ))}
          </div>
          <ul className="mt-4 space-y-1">
            {data!.pestTotals.slice(0, 5).map((p) => (
              <li key={p.pest} className="flex justify-between gap-3">
                <span>{speciesInfo(p.pest).name}</span>
                <span className="font-semibold tabular-nums">{p.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
