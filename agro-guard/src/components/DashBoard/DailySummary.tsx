"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { returnUnsavedCounts, takeUnsavedCounts, useDetections } from "@/lib/detections";
import { speciesInfo, SURE_SCORE } from "@/lib/species";

const SAVE_EVERY_MS = 10_000;

/** Totals for the current session. Also sends pest counts to the trends chart. */
export default function DailySummary() {
  const { stats } = useDetections();
  const { token } = useAuth();

  useEffect(() => {
    if (!token) return;
    const save = async () => {
      const deltas = takeUnsavedCounts();
      if (!Object.keys(deltas).length) return;
      try {
        const res = await fetch("/api/pest-trends", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ deltas }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        window.dispatchEvent(new CustomEvent("agro-pest-trends-refresh"));
      } catch (err) {
        console.error("[trends]", err);
        returnUnsavedCounts(deltas);
      }
    };
    const id = window.setInterval(() => void save(), SAVE_EVERY_MS);
    return () => {
      window.clearInterval(id);
      void save();
    };
  }, [token]);

  const sure = stats.filter((s) => s.maxConfidence >= SURE_SCORE);
  const helpful = sure.filter((s) => speciesInfo(s.label).role === "helpful").length;
  const rows: [string, number][] = [
    ["Kinds of pest found", sure.length - helpful],
    ["Kinds of helpful insect", helpful],
    ["Not sure", stats.length - sure.length],
  ];

  return (
    <div className="bg-quaternary rounded-2xl shadow-lg p-6 border-2 border-tertiary/30">
      <h3 className="text-xl font-bold text-primary mb-4">This session</h3>
      <dl className="space-y-3">
        {rows.map(([name, value]) => (
          <div
            key={name}
            className="flex items-center justify-between p-3 bg-white rounded-xl border border-tertiary/30"
          >
            <dt className="font-semibold text-secondary">{name}</dt>
            <dd className="text-2xl font-bold text-primary">{value}</dd>
          </div>
        ))}
      </dl>
      <Link
        href="/dashboard/detailed-report"
        className="mt-4 block w-full py-2 rounded-lg bg-secondary text-white font-semibold hover:bg-primary transition text-center"
      >
        View detailed report
      </Link>
    </div>
  );
}
