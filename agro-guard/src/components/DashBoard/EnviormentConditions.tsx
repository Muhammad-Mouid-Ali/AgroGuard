"use client";

import { useEffect, useRef, useState } from "react";

const UPDATE_MS = 10_000;

function randInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

function randFloat(min: number, max: number, decimals: number): number {
  const v = min + Math.random() * (max - min);
  const p = 10 ** decimals;
  return Math.round(v * p) / p;
}

export default function EnvironmentConditions() {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const [temperatureC, setTemperatureC] = useState(28);
  const [humidityPct, setHumidityPct] = useState(70);
  const [lightLevel, setLightLevel] = useState<string>("High");
  const [soilMoisturePct, setSoilMoisturePct] = useState(65);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const randomize = () => {
    setTemperatureC(randFloat(18, 34, 1));
    setHumidityPct(randInt(42, 94));
    const levels = ["Low", "Medium", "High"] as const;
    setLightLevel(levels[randInt(0, levels.length - 1)]);
    setSoilMoisturePct(randInt(32, 88));
    setLastUpdated(new Date());
  };

  useEffect(() => {
    randomize();
    const id = window.setInterval(randomize, UPDATE_MS);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2 }
    );

    const el = ref.current;
    if (el) observer.observe(el);
    return () => {
      if (el) observer.unobserve(el);
    };
  }, []);

  const updatedLabel =
    lastUpdated?.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }) ?? "—";

  return (
    <div
      ref={ref}
      className={`bg-quaternary rounded-2xl shadow-lg p-6 border-2 border-tertiary/50 transition-all duration-700 ${
        isVisible ? "translate-y-0 opacity-100" : "-translate-y-20 opacity-0"
      }`}
    >
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 bg-gradient-to-br from-tertiary to-primary rounded-xl flex items-center justify-center shadow-lg">
          <span className="text-2xl">🌡️</span>
        </div>
        <h3 className="text-xl font-bold text-quaternary">Environment Conditions</h3>
      </div>

      <p className="text-xs text-secondary/80 mb-3">
        Simulated readings refresh every {UPDATE_MS / 1000}s (demo).
      </p>

      <div className="space-y-4">
        <div className="flex items-center justify-between p-3 bg-secondary/80 rounded-xl border border-tertiary/30">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🌡️</span>
            <span className="font-semibold text-quaternary">Temperature</span>
          </div>
          <span className="text-2xl font-bold text-quaternary">
            {temperatureC}°C
          </span>
        </div>

        <div className="flex items-center justify-between p-3 bg-secondary/80 rounded-xl border border-tertiary/30">
          <div className="flex items-center gap-3">
            <span className="text-2xl">💧</span>
            <span className="font-semibold text-quaternary">Humidity</span>
          </div>
          <span className="text-2xl font-bold text-quaternary">
            {humidityPct}%
          </span>
        </div>

        <div className="flex items-center justify-between p-3 bg-secondary/80 rounded-xl border border-tertiary/30">
          <div className="flex items-center gap-3">
            <span className="text-2xl">☀️</span>
            <span className="font-semibold text-quaternary">Light level</span>
          </div>
          <span className="text-2xl font-bold text-quaternary">{lightLevel}</span>
        </div>

        <div className="flex items-center justify-between p-3 bg-secondary/80 rounded-xl border border-tertiary/30">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🌱</span>
            <span className="font-semibold text-quaternary">Soil moisture</span>
          </div>
          <span className="text-2xl font-bold text-quaternary">
            {soilMoisturePct}%
          </span>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-tertiary/30">
        <p className="text-xs text-secondary/70 text-center">
          Last updated: {updatedLabel}
        </p>
      </div>
    </div>
  );
}
