"use client";

import { useMemo, useState } from "react";
import { AudioLines, PlayCircle, UploadCloud } from "lucide-react";
import toast from "react-hot-toast";
import { SERVER_BASE } from "@/lib/api-config";

type AudioDetection = {
  label: string;
  count: number;
  confidence: number;
  adjustedConfidence?: number;
};

export default function UploadAudioPage() {
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [chunksProcessed, setChunksProcessed] = useState(0);
  const [detections, setDetections] = useState<AudioDetection[]>([]);

  const top = useMemo(() => detections[0] ?? null, [detections]);

  const resetAll = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setFileObj(null);
    setAudioUrl(null);
    setStatus(null);
    setChunksProcessed(0);
    setDetections([]);
  };

  const runDetection = async () => {
    if (!fileObj) {
      toast.error("Choose an audio file first.");
      return;
    }
    setRunning(true);
    setStatus("Uploading audio and running pest model...");
    try {
      const form = new FormData();
      form.append("file", fileObj);
      const res = await fetch(`${SERVER_BASE}/detect-audio`, {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        chunksProcessed?: number;
        detections?: AudioDetection[];
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.message || data.error || `HTTP ${res.status}`);
      }
      setChunksProcessed(Number(data.chunksProcessed ?? 0));
      setDetections(Array.isArray(data.detections) ? data.detections : []);
      setStatus("Detection complete. Dashboard advisory/summary/logs are updated.");
      toast.success("Audio detection completed");
    } catch (e) {
      console.error(e);
      const msg =
        e instanceof Error
          ? e.message
          : "Audio detection failed. Check FastAPI logs and data.pkl.";
      setStatus(msg);
      toast.error(msg);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-primary tracking-tight">
          Upload audio
        </h2>
        <p className="text-secondary mt-1 text-sm md:text-base leading-relaxed">
          Upload an audio clip. The model uses 2.5s spectrogram windows, starting a new
          patch every 2 seconds (overlapping). Logs and dashboard update like video
          monitoring.
        </p>
      </div>

      <label
        className="flex flex-col items-center justify-center border-2 border-dashed border-tertiary/50 rounded-2xl p-8 md:p-10 cursor-pointer
        hover:border-tertiary hover:bg-quaternary/30 transition-all duration-300 shadow-sm hover:shadow-md"
      >
        <UploadCloud size={44} className="text-tertiary mb-3" />
        <span className="text-primary font-semibold text-lg">
          Drop an audio file or click to upload
        </span>
        <span className="text-secondary text-sm mt-1">WAV, MP3, M4A, OGG...</span>
        <input
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (audioUrl) URL.revokeObjectURL(audioUrl);
            setFileObj(f);
            setAudioUrl(URL.createObjectURL(f));
            setStatus(null);
            setChunksProcessed(0);
            setDetections([]);
          }}
        />
      </label>

      {audioUrl && (
        <div className="rounded-2xl border border-tertiary/25 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-primary font-semibold">
            <AudioLines size={20} className="text-secondary" />
            Audio preview
          </div>
          <audio controls src={audioUrl} className="w-full" />
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => void runDetection()}
              disabled={running || !fileObj}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-secondary text-quaternary font-semibold
              shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-45 disabled:pointer-events-none"
            >
              <PlayCircle size={22} />
              {running ? "Detecting..." : "Start audio detection"}
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 border-tertiary/40 text-primary font-semibold hover:bg-quaternary/40 transition-all duration-200"
            >
              New audio
            </button>
          </div>
        </div>
      )}

      {status && (
        <div className="text-sm font-medium px-4 py-3 rounded-xl bg-white/90 border border-tertiary/30 text-primary shadow-sm">
          {status}
        </div>
      )}

      {(chunksProcessed > 0 || detections.length > 0) && (
        <div className="bg-white rounded-2xl border border-tertiary/25 p-5 shadow-sm">
          <p className="text-sm text-secondary mb-3">
            Chunks processed:{" "}
            <span className="font-semibold text-primary">{chunksProcessed}</span>
          </p>
          {top ? (
            <p className="text-sm text-primary mb-1">
              Top detection (raw):{" "}
              <span className="font-semibold">{top.label}</span> (
              {Math.round(top.confidence * 100)}%)
            </p>
          ) : (
            <p className="text-sm text-secondary mb-1">No confident pest class detected.</p>
          )}
          {top && typeof top.adjustedConfidence === "number" && (
            <p className="text-xs text-secondary mb-4">
            </p>
          )}
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b border-tertiary/20">
                  <th className="py-2 pr-4">Pest</th>
                  <th className="py-2 pr-4">Count</th>
                  <th className="py-2 pr-4">Confidence score</th>
                </tr>
              </thead>
              <tbody>
                {detections.map((d) => (
                  <tr key={d.label} className="border-b border-tertiary/10">
                    <td className="py-2 pr-4 text-primary">{d.label}</td>
                    <td className="py-2 pr-4 text-primary">{d.count}</td>
                    <td className="py-2 pr-4 text-primary">
                      {typeof d.adjustedConfidence === "number"
                        ? `${Math.round(d.adjustedConfidence * 100)}%`
                        : `${Math.round(d.confidence * 100)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
