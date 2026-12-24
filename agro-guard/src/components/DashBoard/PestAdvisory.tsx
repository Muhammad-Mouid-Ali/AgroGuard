"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import TreatmentModal from "@/components/DashBoard/TreatmentModal";
import { useAuth } from "@/contexts/AuthContext";
import { useDetections } from "@/lib/detections";
import { speciesInfo, SURE_SCORE } from "@/lib/species";

const buttonClass =
  "w-full py-3 rounded-xl font-bold transition disabled:opacity-50 disabled:cursor-not-allowed";

/** The strongest sure pest of this session. Helpful insects never raise an alert. */
export default function PestAdvisory() {
  const { stats, topPest } = useDetections();
  const { token } = useAuth();
  const [treatmentOpen, setTreatmentOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const label = topPest?.label;
  useEffect(() => {
    if (label) void audioRef.current?.play().catch(() => {});
  }, [label]);

  const percent = Math.round((topPest?.maxConfidence ?? 0) * 100);
  const helpful = stats.filter(
    (s) => s.maxConfidence >= SURE_SCORE && speciesInfo(s.label).role === "helpful"
  );

  const save = async () => {
    if (!topPest) return;
    try {
      const res = await fetch("/api/PestDetection", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ pest: topPest.label, confidence: percent, time: topPest.time }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.success("Detection saved");
    } catch (err) {
      console.error(err);
      toast.error("Could not save the detection.");
    }
  };

  return (
    <div
      className={`rounded-2xl shadow-lg p-6 border-2 ${
        topPest ? "bg-red-50 border-red-300" : "bg-quaternary border-tertiary/30"
      }`}
    >
      <audio ref={audioRef} src="/alert.mp3" preload="auto" />
      <h3 className={`text-xl font-bold mb-4 ${topPest ? "text-red-800" : "text-primary"}`}>
        {topPest ? "Pest found" : "No pest alert"}
      </h3>

      <div className="bg-white rounded-xl p-4 mb-4 text-sm text-secondary space-y-1">
        {topPest ? (
          <>
            <p className="font-bold text-lg text-red-800">{speciesInfo(topPest.label).name}</p>
            <p className="italic">{topPest.label}</p>
            <p>Model score: {percent}%</p>
            <p>{topPest.time}</p>
            <p className="pt-2">Confirm it by eye before you treat.</p>
          </>
        ) : (
          <p>An alert appears here when the model scores a pest at {SURE_SCORE * 100}% or more.</p>
        )}
        {helpful.map((s) => {
          const info = speciesInfo(s.label);
          return (
            <p key={s.label} className="pt-2 text-green-800">
              <strong>{info.name}</strong> is helpful: {info.note}
            </p>
          );
        })}
      </div>

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setTreatmentOpen(true)}
          disabled={!topPest}
          className={`${buttonClass} bg-red-700 text-white hover:bg-red-800`}
        >
          View treatment options
        </button>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!topPest}
          className={`${buttonClass} bg-white border border-tertiary text-primary hover:bg-quaternary`}
        >
          Save detection
        </button>
      </div>

      <TreatmentModal
        open={treatmentOpen}
        onClose={() => setTreatmentOpen(false)}
        pestLabel={topPest?.label ?? ""}
        confidencePercent={percent}
      />
    </div>
  );
}
