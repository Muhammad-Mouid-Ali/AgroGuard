"use client";

import { useCallback, useEffect, useState } from "react";
import { LocateFixed } from "lucide-react";
import { api } from "@/lib/api";

type Day = {
  date: string;
  tempMax: number | null;
  tempMin: number | null;
  precipProb: number | null;
};

const RAIN_LIKELY = 50;
const degrees = (v: number | null) => (v === null ? "–" : `${Math.round(v)}°`);

/** The coming days from Open-Meteo, because rain washes a spray off. */
export default function Weather() {
  const [days, setDays] = useState<Day[] | null>(null);
  const [here, setHere] = useState(false);
  const [message, setMessage] = useState<string | null>("Loading the forecast…");

  const load = useCallback(async (query = "") => {
    try {
      setDays((await api<{ days: Day[] }>(`/api/weather/forecast${query}`)).days);
      setHere(query !== "");
      setMessage(null);
    } catch {
      setMessage("The forecast is not available right now.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const locate = () => {
    setMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      // Two decimals are about one kilometre, which is enough for a forecast.
      ({ coords }) =>
        void load(`?lat=${coords.latitude.toFixed(2)}&lon=${coords.longitude.toFixed(2)}`),
      () => setMessage("Your location is not available. Allow this site to use it, then try again.")
    );
  };

  const wet = days?.slice(0, 2).some((d) => (d.precipProb ?? 0) >= RAIN_LIKELY);

  return (
    <section aria-labelledby="weather" className="card no-print p-5">
      <h2 id="weather" className="text-lg font-bold">
        Weather {here ? "near you" : "in Lahore"}
      </h2>
      {days && (
        <>
          <p className="mt-1">
            {wet
              ? "Rain is likely today or tomorrow, and it can wash a spray off."
              : "No rain expected today or tomorrow."}
          </p>
          <table className="mt-3 w-full text-left tabular-nums">
            <thead className="text-sm text-moss">
              <tr>
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 text-right font-medium">Low</th>
                <th className="py-1 text-right font-medium">High</th>
                <th className="py-1 text-right font-medium">Rain</th>
              </tr>
            </thead>
            <tbody>
              {days.slice(0, 5).map((d, i) => (
                <tr key={d.date} className="border-t border-line">
                  <td className="py-1.5">
                    {i === 0
                      ? "Today"
                      : new Date(`${d.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long" })}
                  </td>
                  <td className="py-1.5 text-right">{degrees(d.tempMin)}</td>
                  <td className="py-1.5 text-right">{degrees(d.tempMax)}</td>
                  <td className="py-1.5 text-right">
                    {d.precipProb === null ? "–" : `${d.precipProb}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {message && (
        <p role="status" className="mt-2 text-moss">
          {message}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {!here && (
          <button type="button" onClick={locate} className="flex min-h-11 items-center gap-2 font-semibold text-leaf">
            <LocateFixed size={18} aria-hidden /> Use my location
          </button>
        )}
        <a href="https://open-meteo.com" className="text-sm text-moss underline underline-offset-4">
          Data by Open-Meteo
        </a>
      </div>
    </section>
  );
}
