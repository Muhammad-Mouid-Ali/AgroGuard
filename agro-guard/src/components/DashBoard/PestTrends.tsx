"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

type DailyTotal = { day: string; label: string; total: number };
type PestTotal = { pest: string; count: number };

type TrendApiResponse = {
  dailyTotals: DailyTotal[];
  pestTotals: PestTotal[];
  weeklyAvg: number;
  range: { start: string; end: string };
};

export default function PestTrends() {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<TrendApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const loadData = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/pest-trends", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json()) as TrendApiResponse & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setData(json);
    } catch (e) {
      console.error(e);
      toast.error("Could not load pest trends.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const onRefresh = () => void loadData();
    window.addEventListener("agro-pest-trends-refresh", onRefresh);
    return () =>
      window.removeEventListener("agro-pest-trends-refresh", onRefresh);
  }, [loadData]);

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

  const weekData = data?.dailyTotals ?? [];
  const maxValue = Math.max(...weekData.map((d) => d.total), 1);
  const peakDay =
    weekData.length > 0
      ? weekData.reduce((a, b) => (a.total >= b.total ? a : b))
      : null;

  const exportPdf = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Log in to export.");
      return;
    }
    setExporting(true);
    try {
      const res = await fetch("/api/pest-trends", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = (await res.json()) as TrendApiResponse & { error?: string };
      if (!res.ok) throw new Error(payload.error || "Failed to load data");

      const doc = new jsPDF();
      doc.setFontSize(16);
      doc.text("AgroGuard — Pest detections report", 14, 18);
      doc.setFontSize(10);
      doc.text(
        `Previous 7 days (UTC): ${payload.range.start} → ${payload.range.end}`,
        14,
        26
      );
      doc.text(`Weekly average (detections / day): ${payload.weeklyAvg}`, 14, 32);

      autoTable(doc, {
        startY: 38,
        head: [["Pest name", "Times detected (7 days)"]],
        body:
          payload.pestTotals.length > 0
            ? payload.pestTotals.map((p) => [p.pest, String(p.count)])
            : [["—", "No detections recorded in this period"]],
        styles: { fontSize: 10, cellPadding: 3 },
        headStyles: { fillColor: [22, 101, 52] },
        theme: "grid",
      });

      const docExt = doc as unknown as { lastAutoTable?: { finalY: number } };
      let y = (docExt.lastAutoTable?.finalY ?? 70) + 14;
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text("Daily totals (all pests)", 14, y);
      y += 10;

      const chartMax = Math.max(
        ...payload.dailyTotals.map((d) => d.total),
        1
      );
      const barW = 20;
      const gap = 4;
      let x = 14;
      const chartH = 48;
      const baseline = y + chartH;

      for (const d of payload.dailyTotals) {
        const h = chartMax > 0 ? (d.total / chartMax) * chartH : 0;
        doc.setFillColor(34, 197, 94);
        doc.rect(x, baseline - h, barW, h, "F");
        doc.setFontSize(8);
        doc.setTextColor(0, 0, 0);
        if (d.total > 0) {
          doc.text(String(d.total), x + barW / 2 - 3, baseline - h - 2);
        }
        doc.text(d.label, x + 3, baseline + 4);
        x += barW + gap;
      }

      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      doc.text(
        "Counts are stored when live detection logs are received on the dashboard.",
        14,
        baseline + 14
      );

      const fname = `agroguard-pest-trends-${payload.range.end}.pdf`;
      doc.save(fname);
      toast.success("PDF downloaded.");
    } catch (e) {
      console.error(e);
      toast.error(
        e instanceof Error ? e.message : "Export failed."
      );
    } finally {
      setExporting(false);
    }
  }, []);

  return (
    <div
      ref={ref}
      className={`bg-white rounded-2xl shadow-lg p-6 border-2 border-tertiary/30 transition-all duration-700 ${
        isVisible ? "translate-y-0 opacity-100" : "-translate-y-20 opacity-0"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-tertiary to-secondary rounded-xl flex items-center justify-center">
            <span className="text-2xl">📈</span>
          </div>
          <div>
            <h3 className="text-xl font-bold text-primary">Pest Detection Trends</h3>
            <p className="text-xs text-secondary/70">Last 7 days (UTC), from saved logs</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm text-secondary font-semibold">Weekly avg / day</p>
          <p className="text-2xl font-bold text-tertiary">
            {loading ? "…" : data?.weeklyAvg ?? "—"}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="h-64 flex items-center justify-center text-secondary text-sm">
          Loading trends…
        </div>
      ) : (
        <>
          <div className="h-64 flex items-end justify-between gap-2 sm:gap-3 mb-4">
            {weekData.map((row, index) => (
              <div
                key={row.day}
                className="flex-1 flex flex-col items-center gap-2 min-w-0"
              >
                <div className="w-full relative" style={{ height: "200px" }}>
                  <div
                    className="absolute bottom-0 w-full bg-gradient-to-t from-tertiary to-secondary rounded-t-lg transition-all duration-1000 hover:opacity-80 cursor-default"
                    style={{
                      height: isVisible
                        ? `${(row.total / maxValue) * 100}%`
                        : "0%",
                      transitionDelay: isVisible ? `${index * 80}ms` : "0ms",
                    }}
                    title={`${row.day}: ${row.total}`}
                  >
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-primary text-quaternary px-2 py-1 rounded text-xs font-bold whitespace-nowrap opacity-0 hover:opacity-100 transition-opacity pointer-events-none">
                      {row.total}
                    </div>
                  </div>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-secondary truncate w-full text-center">
                  {row.label}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-4 border-t border-tertiary/20 text-xs text-secondary">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-gradient-to-r from-tertiary to-secondary rounded" />
              <span>Total detections / day</span>
            </div>
            {peakDay && peakDay.total > 0 && (
              <span className="text-secondary/80">
                Peak: {peakDay.label} ({peakDay.total})
              </span>
            )}
          </div>
        </>
      )}

      <div className="mt-4 flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="flex-1 py-2 rounded-lg bg-white border border-tertiary/30 text-primary font-semibold hover:bg-quaternary/30 transition-colors disabled:opacity-50"
        >
          Refresh
        </button>
        <button
          type="button"
          onClick={() => void exportPdf()}
          disabled={exporting || loading}
          className="flex-1 py-2 rounded-lg bg-tertiary/90 text-quaternary font-semibold hover:bg-tertiary transition-colors disabled:opacity-50"
        >
          {exporting ? "Exporting…" : "Export data →"}
        </button>
      </div>
    </div>
  );
}
