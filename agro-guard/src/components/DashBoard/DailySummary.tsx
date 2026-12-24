"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SERVER_BASE } from "@/lib/api-config";
import TreatmentModal from "@/components/DashBoard/TreatmentModal";

declare global {
  interface Window {
    __agroDailySummaryState?: {
      totalDetections: number;
      highestConfidence: number;
      detectedPests: string[];
      detectionStats?: Array<{
        label: string;
        maxConfidence: number;
        count: number;
      }>;
    };
  }
}

function topPestFromStats(
  stats: Array<{ label: string; maxConfidence: number; count: number }> | undefined
): { label: string; confidencePct: number } | null {
  if (!stats?.length) return null;
  let best = stats[0];
  for (const s of stats) {
    if (s.maxConfidence > best.maxConfidence) best = s;
  }
  return { label: best.label, confidencePct: Math.round(best.maxConfidence * 100) };
}

export default function DailySummary() {
  const initialState =
    typeof window !== "undefined" ? window.__agroDailySummaryState : undefined;
  const [isVisible, setIsVisible] = useState(false);
  const [totalDetections, setTotalDetections] = useState(
    initialState?.totalDetections ?? 0
  );
  const [highestConfidence, setHighestConfidence] = useState(
    initialState?.highestConfidence ?? 0
  );
  const ref = useRef<HTMLDivElement>(null);
  const detectedPestsRef = useRef<Set<string>>(
    new Set(initialState?.detectedPests ?? [])
  );
  const detectionStatsRef = useRef<
    Map<string, { maxConfidence: number; count: number }>
  >(
    new Map(
      (initialState?.detectionStats ?? []).map((x) => [
        x.label,
        { maxConfidence: x.maxConfidence, count: x.count },
      ])
    )
  );
  /** Batched for POST /api/pest-trends (flushed every 10s). */
  const pendingTrendDeltasRef = useRef<Record<string, number>>({});

  const [topPest, setTopPest] = useState<{
    label: string;
    confidencePct: number;
  } | null>(() => topPestFromStats(initialState?.detectionStats));
  const [treatmentOpen, setTreatmentOpen] = useState(false);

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

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) {
        observer.unobserve(ref.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__agroDailySummaryState = {
      totalDetections,
      highestConfidence,
      detectedPests: Array.from(detectedPestsRef.current),
      detectionStats: Array.from(detectionStatsRef.current.entries()).map(
        ([label, data]) => ({
          label,
          maxConfidence: data.maxConfidence,
          count: data.count,
        })
      ),
    };
  }, [totalDetections, highestConfidence]);

  /** Sync UI when returning from detailed report (dashboard dispatches after clearing window). */
  useEffect(() => {
    const onClear = () => {
      setTotalDetections(0);
      setHighestConfidence(0);
      detectedPestsRef.current = new Set();
      detectionStatsRef.current = new Map();
      setTopPest(null);
      setTreatmentOpen(false);
    };
    window.addEventListener("agro-dashboard-clear-detections", onClear);
    return () =>
      window.removeEventListener("agro-dashboard-clear-detections", onClear);
  }, []);

  useEffect(() => {
    const url = `${SERVER_BASE}/stream-logs`;
    let es: EventSource | null = null;
    let retryDelay = 1000;

    const recomputeTopPest = () => {
      const stats = Array.from(detectionStatsRef.current.entries()).map(
        ([label, data]) => ({
          label,
          maxConfidence: data.maxConfidence,
          count: data.count,
        })
      );
      setTopPest(topPestFromStats(stats));
    };

    const resetForNewVideo = () => {
      setTotalDetections(0);
      setHighestConfidence(0);
      detectedPestsRef.current = new Set();
      detectionStatsRef.current = new Map();
      setTopPest(null);
    };

    const parseFrameLog = (line: string) => {
      // Expected log shape:
      // INFO:AGROGUARD:Frame 12   | pestA: 0.45 | pestB: 0.62
      const marker = "|";
      if (!line.includes("INFO:AGROGUARD:Frame") || !line.includes(marker)) return;

      const detectionPart = line.split(marker).slice(1).join("|");
      if (!detectionPart.trim()) return;

      const entries = detectionPart
        .split("|")
        .map((part) => part.trim())
        .filter(Boolean);

      let frameTopConfidence = 0;

      for (const entry of entries) {
        const [pestRaw, confRaw] = entry.split(":");
        if (!pestRaw || !confRaw) continue;

        const pest = pestRaw.trim();
        const confidence = Number(confRaw.trim());
        if (!Number.isFinite(confidence)) continue;

        detectedPestsRef.current.add(pest);
        const prev = detectionStatsRef.current.get(pest);
        if (!prev) {
          detectionStatsRef.current.set(pest, { maxConfidence: confidence, count: 1 });
        } else {
          detectionStatsRef.current.set(pest, {
            maxConfidence:
              confidence > prev.maxConfidence ? confidence : prev.maxConfidence,
            count: prev.count + 1,
          });
        }
        if (confidence > frameTopConfidence) {
          frameTopConfidence = confidence;
        }

        pendingTrendDeltasRef.current[pest] =
          (pendingTrendDeltasRef.current[pest] || 0) + 1;
      }

      setTotalDetections(detectedPestsRef.current.size);
      setHighestConfidence((prev) =>
        frameTopConfidence > prev ? frameTopConfidence : prev
      );
      recomputeTopPest();
    };

    const connect = () => {
      es = new EventSource(url);

      es.onmessage = (event) => {
        const line = event.data?.trim();
        if (!line) return;

        if (
          line.includes("INFO:AGROGUARD:Detection state reset for new video.") ||
          line.includes("INFO:AGROGUARD:Pest state reset.")
        ) {
          resetForNewVideo();
          return;
        }

        parseFrameLog(line);
        retryDelay = 1000;
      };

      es.onerror = () => {
        es?.close();
        es = null;
        setTimeout(connect, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 30000);
      };
    };

    connect();
    return () => {
      es?.close();
    };
  }, []);

  useEffect(() => {
    const flushTrendDeltas = () => {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token) return;
      const raw = pendingTrendDeltasRef.current;
      const keys = Object.keys(raw);
      if (keys.length === 0) return;
      pendingTrendDeltasRef.current = {};
      void fetch("/api/pest-trends", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ deltas: raw }),
      })
        .then((res) => {
          if (res.ok) {
            window.dispatchEvent(new CustomEvent("agro-pest-trends-refresh"));
          }
        })
        .catch(() => {
          for (const k of keys) {
            const v = raw[k] ?? 0;
            if (v < 1) continue;
            pendingTrendDeltasRef.current[k] =
              (pendingTrendDeltasRef.current[k] || 0) + v;
          }
        });
    };

    const id = window.setInterval(flushTrendDeltas, 10000);
    return () => {
      window.clearInterval(id);
      flushTrendDeltas();
    };
  }, []);

  return (
    <div ref={ref}
      className={`bg-quaternary rounded-2xl shadow-lg p-6 border-2 border-tertiary/30 transition-all duration-1100 ${
        isVisible ? "translate-y-0 opacity-100" : "-translate-y-20 opacity-0"
      }`}
    >
      {/* Rest of the component remains the same */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 bg-gradient-to-br from-tertiary to-secondary rounded-xl flex items-center justify-center">
          <span className="text-2xl">📊</span>
        </div>
        <h3 className="text-xl font-bold text-primary">24 Hour Summary</h3>
      </div>

      <div className="space-y-4">
        {/* Total Detections */}
        <div className="p-4 bg-gradient-to-r from-green-100 to-emerald-100 rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-secondary">Total Detections</span>
            <span className="text-3xl">🔍</span>
          </div>
          <p className="text-4xl font-bold text-primary">{totalDetections}</p>
          <p className="text-xs text-secondary/70 mt-1">
            Current video detections
          </p>
        </div>

        {/* Alerts Triggered */}
        <div className="p-4 bg-gradient-to-r from-orange-200 to-red-300 rounded-xl border border-orange-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-orange-800">Alerts Triggered</span>
            <span className="text-3xl">🚨</span>
          </div>
          <p className="text-4xl font-bold text-red-700">
            {Math.round(highestConfidence * 100)}%
          </p>
          <p className="text-xs text-orange-700 mt-1">
            Highest confidence score
          </p>
          {topPest && (
            <div className="mt-3 pt-3 border-t border-orange-300/60 space-y-2">
              <p className="text-xs font-semibold text-orange-900">
                Top detection:{" "}
                <span className="font-extrabold">{topPest.label}</span> (
                {topPest.confidencePct}%)
              </p>
              <button
                type="button"
                onClick={() => setTreatmentOpen(true)}
                className="w-full py-2 rounded-lg bg-white/90 text-orange-900 font-semibold text-sm border border-orange-300 hover:bg-white transition"
              >
                View treatment
              </button>
            </div>
          )}
        </div>

      
      </div>

      <TreatmentModal
        open={treatmentOpen}
        onClose={() => setTreatmentOpen(false)}
        pestLabel={topPest?.label ?? ""}
        confidencePercent={topPest?.confidencePct ?? 0}
      />

      <div className="mt-4 pt-4 border-t border-tertiary/20">
        <Link
          href="/dashboard/detailed-report"
          className="block w-full py-2 rounded-lg bg-secondary text-tertiary font-semibold hover:bg-secondary/20 transition-colors text-center"
        >
          View Detailed Report →
        </Link>
      </div>
    </div>
  );
}