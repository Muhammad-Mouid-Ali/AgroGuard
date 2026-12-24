"use client";

import { useEffect, useState } from "react";

type Day = {
  date: string;
  tempMax: number | null;
  tempMin: number | null;
  precipProb: number | null;
};

const degrees = (v: number | null) => (v === null ? "–" : `${Math.round(v)}°C`);

/** Today's forecast from Open-Meteo, for the default location of the weather route. */
export default function EnvironmentConditions() {
  const [today, setToday] = useState<Day | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/weather/forecast")
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setToday((await res.json()).days[0]);
      })
      .catch((err) => {
        console.error("[weather]", err);
        setFailed(true);
      });
  }, []);

  const rows: [string, string][] = today
    ? [
        ["High", degrees(today.tempMax)],
        ["Low", degrees(today.tempMin)],
        ["Chance of rain", today.precipProb === null ? "–" : `${today.precipProb}%`],
      ]
    : [];

  return (
    <div className="bg-quaternary rounded-2xl shadow-lg p-6 border-2 border-tertiary/50">
      <h3 className="text-xl font-bold text-primary mb-1">Weather today</h3>
      <p className="text-xs text-secondary mb-4">Forecast for Lahore, from Open-Meteo</p>
      {rows.length ? (
        <dl className="space-y-3">
          {rows.map(([name, value]) => (
            <div
              key={name}
              className="flex items-center justify-between p-3 bg-white rounded-xl border border-tertiary/30"
            >
              <dt className="font-semibold text-secondary">{name}</dt>
              <dd className="text-xl font-bold text-primary">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm text-secondary">
          {failed ? "The forecast is not available right now." : "Loading the forecast…"}
        </p>
      )}
    </div>
  );
}
