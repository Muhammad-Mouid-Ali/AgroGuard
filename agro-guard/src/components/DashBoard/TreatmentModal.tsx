"use client";

import { useEffect, useState } from "react";
import { X, Loader2, Leaf } from "lucide-react";
import type { PestTreatment } from "@/app/api/ai/pests-treatments/route";
import SourceList from "@/components/common/SourceList";
import { speciesInfo } from "@/lib/species";

type Props = {
  open: boolean;
  onClose: () => void;
  pestLabel: string;
  /** 0–100 for display */
  confidencePercent: number;
};

export default function TreatmentModal({
  open,
  onClose,
  pestLabel,
  confidencePercent,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PestTreatment | null>(null);

  useEffect(() => {
    if (!open || !pestLabel) {
      setData(null);
      setError(null);
      return;
    }

    const ctrl = new AbortController();
    (async () => {
      setLoading(true);
      setError(null);
      setData(null);
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          setError("Please log in to load treatment advice.");
          return;
        }
        const res = await fetch("/api/ai/pests-treatments", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            pests: [
              {
                label: pestLabel,
                maxConfidence: confidencePercent / 100,
              },
            ],
          }),
          signal: ctrl.signal,
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Could not load treatments.");
          return;
        }
        const row = json.results?.[0] as PestTreatment | undefined;
        if (!row) {
          setError("No treatment data returned.");
          return;
        }
        setData(row);
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError("Network error. Try again.");
      } finally {
        setLoading(false);
      }
    })();

    return () => ctrl.abort();
  }, [open, pestLabel, confidencePercent]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="treatment-modal-title"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto border border-tertiary/20">
        <div className="sticky top-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-tertiary/15 bg-gradient-to-r from-green-50 to-emerald-50">
          <div className="flex items-center gap-2 min-w-0">
            <Leaf className="text-green-700 shrink-0" size={22} />
            <h2
              id="treatment-modal-title"
              className="font-bold text-primary text-lg truncate"
            >
              Treatment options
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/80 text-primary"
            aria-label="Close"
          >
            <X size={22} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <p className="text-xs font-semibold text-secondary uppercase tracking-wide">
              Detected pest
            </p>
            <p className="text-xl font-extrabold text-primary">{speciesInfo(pestLabel).name}</p>
            <p className="text-sm text-secondary mt-1">
              Model confidence:{" "}
              <span className="font-semibold text-primary">
                {confidencePercent}%
              </span>
            </p>
          </div>

          {loading && (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-secondary">
              <Loader2 className="w-10 h-10 animate-spin text-tertiary" />
              <p className="text-sm">Searching the document library…</p>
            </div>
          )}

          {error && !loading && (
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm px-4 py-3">
              {error}
            </div>
          )}

          {data && !loading && (
            <div className="space-y-4 text-sm text-primary leading-relaxed">
              <section>
                <h3 className="font-bold text-green-800 mb-1">Overview</h3>
                <p>{data.description}</p>
              </section>
              {data.safestOption && (
                <section className="rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                <h3 className="font-bold text-emerald-900 mb-2">
                  1. Safest option (preferred)
                </h3>
                <p className="text-emerald-900/90">{data.safestOption}</p>
              </section>
              )}
              {data.moderateOption && (
                <section className="rounded-xl bg-amber-50 border border-amber-200 p-4">
                <h3 className="font-bold text-amber-900 mb-2">
                  2. Moderate alternative
                </h3>
                <p className="text-amber-900/90">{data.moderateOption}</p>
              </section>
              )}
              {data.strongerOption && (
                <section className="rounded-xl bg-orange-50 border border-orange-200 p-4">
                <h3 className="font-bold text-orange-900 mb-2">
                  3. Stronger option (only if needed)
                </h3>
                <p className="text-orange-900/90">{data.strongerOption}</p>
              </section>
              )}
              <SourceList sources={data.sources} />
              <p className="text-xs text-secondary">
                Always follow label directions, local regulations, and consult an
                agronomist for severe infestations.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
