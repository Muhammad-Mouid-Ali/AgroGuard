"use client";

import { useEffect, useState } from "react";
import { AudioLines, Loader2 } from "lucide-react";
import type { RunStatus } from "@/components/detect/PhotoPanel";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { recordDetections, resetDetections, type Detection } from "@/lib/detections";

/** Insect detection from a sound recording, on the Python model server. */
export default function SoundPanel({ onStatus }: { onStatus: (status: RunStatus) => void }) {
  const { ensureSession } = useAuth();
  const [clip, setClip] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!clip) return;
    return () => URL.revokeObjectURL(clip);
  }, [clip]);

  const listen = async (file: File | undefined) => {
    if (!file) return;
    setClip(URL.createObjectURL(file));
    setError(null);
    setBusy(true);
    onStatus("working");
    resetDetections();
    try {
      await ensureSession();
      const form = new FormData();
      form.append("file", file);
      const data = await api<{ windows?: { detections: Detection[] }[] }>("/api/detect-audio", {
        body: form,
      });
      for (const w of data.windows ?? []) recordDetections(w.detections);
      onStatus("done");
    } catch (err) {
      setError((err as Error).message);
      onStatus("idle");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <label className="flex min-h-72 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-moss/50 bg-white p-8 text-center focus-within:outline-3 focus-within:outline-mustard-dark hover:border-leaf">
        <AudioLines size={44} strokeWidth={1.5} className="text-leaf" aria-hidden />
        <span className="btn-primary mt-5">Choose a recording</span>
        <span className="mt-3 max-w-sm text-moss">
          Up to 4 MB. The model knows 12 insects and was trained on clean recordings, so expect
          mistakes with field noise. The recording is sent to our server.
        </span>
        <input
          type="file"
          accept="audio/*"
          disabled={busy}
          className="sr-only"
          onChange={(e) => {
            void listen(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {clip && <audio controls src={clip} className="w-full" />}
      {busy && (
        <p role="status" className="flex items-center gap-2">
          <Loader2 size={18} className="animate-spin" aria-hidden /> Listening to the recording…
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-pest-soft px-4 py-3 text-pest">
          {error}
        </p>
      )}
    </div>
  );
}
