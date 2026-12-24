"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Advice from "@/components/detect/Advice";
import CameraPanel from "@/components/detect/CameraPanel";
import PhotoPanel, { type RunStatus } from "@/components/detect/PhotoPanel";
import Results from "@/components/detect/Results";
import SoundPanel from "@/components/detect/SoundPanel";
import { useSaveTrends } from "@/components/detect/useSaveTrends";
import { resetDetections, useDetections } from "@/lib/detections";
import { SOUND_ENABLED } from "@/lib/features";
import { SURE_SCORE } from "@/lib/species";

const MODES = [
  { id: "photo", label: "Photo or video" },
  { id: "camera", label: "Live camera" },
  ...(SOUND_ENABLED ? [{ id: "sound", label: "Sound" } as const] : []),
] as const;
type Mode = "photo" | "camera" | "sound";

export default function DetectApp() {
  const sample = useSearchParams().get("sample");
  const [mode, setMode] = useState<Mode>("photo");
  const [status, setStatusState] = useState<RunStatus>("idle");
  const [adviceFor, setAdviceFor] = useState<string | null>(null);
  const { stats } = useDetections();
  useSaveTrends();

  const setStatus = useCallback((next: RunStatus) => {
    setStatusState(next);
    if (next === "working") setAdviceFor(null);
  }, []);

  useEffect(() => resetDetections, []);

  const switchTo = (next: Mode) => {
    if (next === mode) return;
    resetDetections();
    setStatus("idle");
    setAdviceFor(null);
    setMode(next);
  };

  const advised = stats.find((s) => s.label === adviceFor);

  return (
    <>
      <div className="no-print mb-5 inline-flex rounded-lg border border-line bg-white p-1" role="group" aria-label="Input">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            onClick={() => switchTo(m.id)}
            className="min-h-11 rounded-md px-4 font-semibold text-moss hover:text-ink aria-pressed:bg-forest aria-pressed:text-white"
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr]">
        {mode === "photo" && <PhotoPanel startWith={sample} onStatus={setStatus} />}
        {mode === "camera" && <CameraPanel onStatus={setStatus} />}
        {mode === "sound" && <SoundPanel onStatus={setStatus} />}
        <Results status={status} onAdvice={setAdviceFor} adviceFor={adviceFor} />
      </div>

      {advised && (
        <Advice key={advised.label} label={advised.label} sure={advised.maxConfidence >= SURE_SCORE} />
      )}
    </>
  );
}
