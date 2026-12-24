"use client";

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import RequireAuth from "@/components/auth/RequireAuth";
import { SERVER_BASE } from "@/lib/api-config";

type DetectionMax = {
  label: string;
  maxConfidence: number; // 0..1
  count: number;
};

function rankColorClass(rank: number) {
  // rank: 0 (highest) -> more intense red, then lighter
  const palette = [
    "from-red-600 to-red-500 border-red-300",
    "from-red-500 to-red-400 border-red-250",
    "from-red-400 to-red-300 border-red-200",
    "from-red-300 to-red-200 border-red-200",
    "from-red-200 to-red-100 border-red-100",
    "from-rose-200 to-rose-100 border-rose-100",
  ];
  return palette[Math.min(rank, palette.length - 1)];
}

function ensurePdfSpace(doc: jsPDF, y: number, needed: number): number {
  const pageH = doc.internal.pageSize.getHeight();
  if (y + needed > pageH - 18) {
    doc.addPage();
    return 22;
  }
  return y;
}

type TreatmentBlock = {
  label: string;
  description: string;
  safestOption: string;
  moderateOption: string;
  strongerOption: string;
  rawText?: string;
};

type TreatmentsApiResponse = {
  results?: TreatmentBlock[];
  degraded?: boolean;
  warning?: string;
  failedLabels?: string[];
  meta?: {
    modelUsed?: string;
    fallbackCount?: number;
    totalRequested?: number;
  };
  error?: string;
};

function normLabel(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function DetailedReportContent() {
  const router = useRouter();
  const initialFromDashboard =
    typeof window !== "undefined"
      ? window.__agroDailySummaryState?.detectionStats ?? []
      : [];

  const mapRef = useRef<Map<string, { maxConfidence: number; count: number }>>(
    new Map(
      initialFromDashboard.map((x) => [
        x.label,
        { maxConfidence: x.maxConfidence, count: x.count },
      ])
    )
  );
  const [items, setItems] = useState<DetectionMax[]>([]);
  const [highestConfidence, setHighestConfidence] = useState(0);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const pdfRequestSeq = useRef(0);

  const totalUnique = items.length;
  const totalMentions = useMemo(
    () => items.reduce((sum, item) => sum + item.count, 0),
    [items]
  );

  useEffect(() => {
    // Seed UI immediately from dashboard cache (works after video completes).
    const seeded = Array.from(mapRef.current.entries()).map(([label, data]) => ({
      label,
      maxConfidence: data.maxConfidence,
      count: data.count,
    }));
    seeded.sort((a, b) => b.maxConfidence - a.maxConfidence || b.count - a.count);
    setItems(seeded);
    setHighestConfidence(
      seeded.reduce((m, x) => (x.maxConfidence > m ? x.maxConfidence : m), 0)
    );
  }, []);

  useEffect(() => {
    const url = `${SERVER_BASE}/stream-logs`;
    let es: EventSource | null = null;
    let retryDelay = 1000;

    const resetForNewVideo = () => {
      mapRef.current = new Map();
      setItems([]);
      setHighestConfidence(0);
    };

    const parseFrameLog = (line: string) => {
      // INFO:AGROGUARD:Frame 12   | pestA: 0.45 | pestB: 0.62
      const marker = "|";
      if (!line.includes("INFO:AGROGUARD:Frame") || !line.includes(marker)) return;

      const detectionPart = line.split(marker).slice(1).join("|");
      if (!detectionPart.trim()) return;

      const entries = detectionPart
        .split("|")
        .map((p) => p.trim())
        .filter(Boolean);

      let frameTop = 0;
      let changed = false;

      for (const entry of entries) {
        const [labelRaw, confRaw] = entry.split(":");
        if (!labelRaw || !confRaw) continue;

        const label = labelRaw.trim();
        const confidence = Number(confRaw.trim());
        if (!Number.isFinite(confidence)) continue;

        if (confidence > frameTop) frameTop = confidence;

        const prev = mapRef.current.get(label);
        if (!prev) {
          mapRef.current.set(label, { maxConfidence: confidence, count: 1 });
          changed = true;
          continue;
        }

        const nextCount = prev.count + 1;
        const nextMax = confidence > prev.maxConfidence ? confidence : prev.maxConfidence;
        if (nextCount !== prev.count || nextMax !== prev.maxConfidence) {
          mapRef.current.set(label, { maxConfidence: nextMax, count: nextCount });
          changed = true;
        }
      }

      setHighestConfidence((prev) => (frameTop > prev ? frameTop : prev));

      if (!changed) return;

      const next = Array.from(mapRef.current.entries()).map(([label, data]) => ({
        label,
        maxConfidence: data.maxConfidence,
        count: data.count,
      }));
      next.sort((a, b) => b.maxConfidence - a.maxConfidence || b.count - a.count);
      setItems(next);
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
    return () => es?.close();
  }, []);

  const highestPercent = useMemo(
    () => Math.round(highestConfidence * 100),
    [highestConfidence]
  );

  const downloadPdfReport = async () => {
    if (items.length === 0) return;

    const token = localStorage.getItem("token");
    if (!token) {
      toast.error("Log in to include AI treatment guidance in the PDF.");
      return;
    }

    pdfRequestSeq.current += 1;
    const seq = pdfRequestSeq.current;
    const snapshot = items.map((i) => ({ ...i }));

    setPdfGenerating(true);
    const loadingId = toast.loading(
      "Clearing previous PDF context & fetching AI treatments…"
    );

    try {
      const res = await fetch("/api/ai/pests-treatments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pests: snapshot.map((d) => ({
            label: d.label,
            maxConfidence: d.maxConfidence,
          })),
        }),
      });

      const json = (await res.json()) as TreatmentsApiResponse;
      if (seq !== pdfRequestSeq.current) return;

      const results = json.results ?? [];
      const byLabel = new Map(results.map((r) => [normLabel(r.label), r]));
      const failedSet = new Set(
        (json.failedLabels ?? []).map((s) => normLabel(String(s)))
      );

      if (!res.ok) {
        // Always continue PDF generation even when AI fails.
        for (const row of snapshot) {
          failedSet.add(normLabel(row.label));
        }
      }

      toast.dismiss(loadingId);
      if (seq !== pdfRequestSeq.current) return;

      const doc = new jsPDF();
      const now = new Date();
      const generatedAt = now.toLocaleString();
      const mentions = snapshot.reduce((s, x) => s + x.count, 0);
      const hp = Math.round(
        snapshot.reduce((m, x) => Math.max(m, x.maxConfidence), 0) * 100
      );

      doc.setFontSize(18);
      doc.setTextColor(0, 0, 0);
      doc.text("AgroGuard - Detailed Detection Report", 14, 20);

      doc.setFontSize(11);
      doc.text(`Generated: ${generatedAt}`, 14, 30);
      doc.text(`Total Unique Detections: ${snapshot.length}`, 14, 38);
      doc.text(`Total Detection Mentions: ${mentions}`, 14, 46);
      doc.text(`Highest Confidence Score: ${hp}%`, 14, 54);

      autoTable(doc, {
        startY: 62,
        head: [["Rank", "Detection", "Mentions", "Highest Confidence"]],
        body: snapshot.map((d, idx) => [
          String(idx + 1),
          d.label,
          String(d.count),
          `${Math.round(d.maxConfidence * 100)}%`,
        ]),
        styles: {
          fontSize: 10,
          cellPadding: 3,
        },
        headStyles: {
          fillColor: [185, 28, 28],
        },
        alternateRowStyles: {
          fillColor: [254, 242, 242],
        },
        theme: "grid",
      });

      const docExt = doc as unknown as {
        lastAutoTable?: { finalY: number };
      };
      let y = (docExt.lastAutoTable?.finalY ?? 70) + 14;

      doc.setFontSize(13);
      y = ensurePdfSpace(doc, y, 12);
      doc.setFont("helvetica", "bold");
      doc.text("AI treatment guidance (per detected pest)", 14, y);
      y += 10;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);

      const bodyWidth = 182;

      for (const row of snapshot) {
        if (seq !== pdfRequestSeq.current) return;
        const tr = byLabel.get(normLabel(row.label));

        y = ensurePdfSpace(doc, y, 28);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.text(`Pest: ${row.label}`, 14, y);
        y += 7;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);

        if (tr) {
          const hasStructured =
            Boolean(tr.description?.trim()) &&
            Boolean(tr.safestOption?.trim()) &&
            Boolean(tr.moderateOption?.trim()) &&
            Boolean(tr.strongerOption?.trim());

          if (!hasStructured && tr.rawText?.trim()) {
            const head = doc.splitTextToSize("AI response (raw):", bodyWidth);
            y = ensurePdfSpace(doc, y, head.length * 5 + 4);
            doc.setFont("helvetica", "bold");
            doc.text(head, 14, y);
            y += head.length * 5;
            doc.setFont("helvetica", "normal");

            const rawLines = doc.splitTextToSize(tr.rawText.trim(), bodyWidth);
            y = ensurePdfSpace(doc, y, rawLines.length * 4 + 6);
            doc.text(rawLines, 14, y);
            y += rawLines.length * 4 + 4;
          } else {
          const sections: [string, string][] = [
            ["Description", tr.description],
            ["1. Safest option (organic / eco-friendly)", tr.safestOption],
            ["2. Moderate alternative", tr.moderateOption],
            [
              "3. Stronger chemical option (only if needed)",
              tr.strongerOption,
            ],
          ];
          for (const [heading, body] of sections) {
            const headLines = doc.splitTextToSize(`${heading}:`, bodyWidth);
            y = ensurePdfSpace(doc, y, headLines.length * 5 + 4);
            doc.setFont("helvetica", "bold");
            doc.text(headLines, 14, y);
            y += headLines.length * 5;
            doc.setFont("helvetica", "normal");
            const bodyLines = doc.splitTextToSize(body, bodyWidth);
            y = ensurePdfSpace(doc, y, bodyLines.length * 4 + 4);
            doc.text(bodyLines, 14, y);
            y += bodyLines.length * 4 + 2;
          }
          }
        } else {
          const missingMsg = failedSet.has(normLabel(row.label))
            ? "No AI block generated for this pest in this run."
            : "No AI treatment block available for this pest in this run.";
          const fallback = doc.splitTextToSize(missingMsg, bodyWidth);
          y = ensurePdfSpace(doc, y, fallback.length * 4);
          doc.text(fallback, 14, y);
          y += fallback.length * 4 + 6;
        }

        y += 4;
      }

      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      const disclaimer = doc.splitTextToSize(
        "Disclaimer: Guidance is AI-generated for planning only. Always follow product labels, local regulations, and consult a qualified agronomist for serious infestations.",
        bodyWidth
      );
      y = ensurePdfSpace(doc, y, disclaimer.length * 4 + 6);
      doc.text(disclaimer, 14, y);

      const safeDate = now.toISOString().slice(0, 19).replace(/[:T]/g, "-");
      doc.save(`agroguard-detailed-report-${safeDate}.pdf`);
      if (res.ok) {
        toast.success("PDF downloaded with treatment guidance.");
      } else {
        toast.success("PDF downloaded (AI blocks unavailable in this run).");
      }
    } catch (e) {
      toast.dismiss(loadingId);
      console.error(e);
      toast.error(
        e instanceof Error ? e.message : "Could not build PDF. Try again."
      );
    } finally {
      if (seq === pdfRequestSeq.current) {
        setPdfGenerating(false);
      }
    }
  };

  return (
    <>
      <Header />

      <div className="min-h-screen bg-quaternary pt-32 pb-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="flex items-center justify-between gap-4 flex-wrap mb-10">
            <div>
              <h1 className="text-4xl font-extrabold text-primary tracking-tight">
                Detailed Report
              </h1>
              <p className="text-secondary mt-2">
                Unique detections for the current video, sorted by highest confidence.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void downloadPdfReport()}
                disabled={items.length === 0 || pdfGenerating}
                className="px-4 py-2 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700 transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {pdfGenerating ? "Building PDF…" : "Download PDF"}
              </button>
              <button
                type="button"
                onClick={() => router.push("/dashboard?method=upload")}
                className="px-4 py-2 rounded-xl bg-white border border-tertiary/30 shadow-sm text-primary font-semibold hover:bg-quaternary/40 transition"
              >
                ← Back to Dashboard
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
            <div className="bg-white rounded-2xl shadow-lg border border-tertiary/30 p-6">
              <div className="text-sm font-semibold text-secondary mb-2">
                Total Unique Detections
              </div>
              <div className="text-4xl font-extrabold text-primary">
                {totalUnique}
              </div>
              <div className="text-xs text-secondary/70 mt-2">
                Counts different labels (animals/pests) detected in this video session
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-lg border border-tertiary/30 p-6">
              <div className="text-sm font-semibold text-secondary mb-2">
                Highest Confidence Score
              </div>
              <div className="text-4xl font-extrabold text-primary">
                {highestPercent}%
              </div>
              <div className="text-xs text-secondary/70 mt-2">
                Highest confidence seen so far in the current video
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-lg border border-tertiary/30 p-6">
              <div className="text-sm font-semibold text-secondary mb-2">
                Total Detection Mentions
              </div>
              <div className="text-4xl font-extrabold text-primary">
                {totalMentions}
              </div>
              <div className="text-xs text-secondary/70 mt-2">
                Number of all detection entries in current video
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-lg border border-tertiary/30 p-6">
              <div className="text-sm font-semibold text-secondary mb-2">
                Ordering
              </div>
              <div className="text-lg font-bold text-primary">
                Highest → Lowest
              </div>
              <div className="text-xs text-secondary/70 mt-2">
                Top detection appears first
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl shadow-xl border border-tertiary/30 p-6 md:p-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-primary">
                Detections (Max Confidence per Label)
              </h2>
              <div className="text-sm text-secondary">
                {items.length === 0 ? "Waiting for detections…" : `${items.length} found`}
              </div>
            </div>

            {items.length === 0 ? (
              <div className="py-14 text-center text-secondary">
                Start live detection to populate this report.
              </div>
            ) : (
              <div className="grid gap-4">
                {items.map((d, idx) => {
                  const percent = Math.round(d.maxConfidence * 100);
                  const colors = rankColorClass(idx);

                  return (
                    <div
                      key={d.label}
                      className={`rounded-2xl p-[1px] bg-gradient-to-r ${colors} shadow-md`}
                    >
                      <div className="rounded-2xl bg-white/90 backdrop-blur px-5 py-4 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-secondary">
                            Rank #{idx + 1}
                          </div>
                          <div className="text-xl font-extrabold text-primary truncate">
                            {d.label}
                          </div>
                          <div className="text-sm text-secondary mt-1">
                            Detected {d.count} time{d.count > 1 ? "s" : ""}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-xs font-semibold text-secondary">
                            Highest Confidence
                          </div>
                          <div className="text-2xl font-extrabold text-primary">
                            {percent}%
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <Footer />
    </>
  );
}

export default function DetailedReportPage() {
  return (
    <RequireAuth>
      <DetailedReportContent />
    </RequireAuth>
  );
}
