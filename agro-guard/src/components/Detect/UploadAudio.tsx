"use client";

import { useState } from "react";
import { AudioLines, PlayCircle, UploadCloud } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "@/contexts/AuthContext";
import { addLog, recordDetections, resetDetections, type Detection } from "@/lib/detections";
import { speciesInfo, SURE_SCORE } from "@/lib/species";

type AudioDetection = {
  label: string;
  count: number;
  confidence: number;
};

/** Insect detection from a sound recording, on the Python model server. */
export default function UploadAudio() {
  const { token } = useAuth();
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [chunksProcessed, setChunksProcessed] = useState(0);
  const [detections, setDetections] = useState<AudioDetection[]>([]);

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
    setStatus("Listening to the recording…");
    try {
      const form = new FormData();
      form.append("file", fileObj);
      const res = await fetch("/api/detect-audio", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as {
        status?: string;
        chunksProcessed?: number;
        detections?: AudioDetection[];
        windows?: { start: number; detections: Detection[] }[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setChunksProcessed(Number(data.chunksProcessed ?? 0));
      setDetections(Array.isArray(data.detections) ? data.detections : []);
      resetDetections();
      addLog("Sound detection started");
      for (const w of data.windows ?? []) {
        recordDetections(`At ${w.start.toFixed(1)} s`, w.detections);
      }
      setStatus(null);
    } catch (e) {
      console.error(e);
      const msg =
        e instanceof Error
          ? e.message
          : "Sound detection failed.";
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
          Upload a recording of up to 4 MB. The model listens in 2.5 second windows and knows 12 insects. It was trained on clean recordings, so expect mistakes with field noise.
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
            Windows analysed:{" "}
            <span className="font-semibold text-primary">{chunksProcessed}</span>
          </p>
          {detections.length === 0 && (
            <p className="text-sm text-secondary">No insect recognised.</p>
          )}
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b border-tertiary/20">
                  <th className="py-2 pr-4">Insect</th>
                  <th className="py-2 pr-4">Result</th>
                  <th className="py-2 pr-4">Windows</th>
                  <th className="py-2 pr-4">Highest score</th>
                </tr>
              </thead>
              <tbody>
                {detections.map((d) => (
                  <tr key={d.label} className="border-b border-tertiary/10">
                    <td className="py-2 pr-4 text-primary">
                      {speciesInfo(d.label).name} <em>({d.label})</em>
                    </td>
                    <td className="py-2 pr-4 text-primary">
                      {d.confidence < SURE_SCORE
                        ? "Not sure"
                        : speciesInfo(d.label).role === "helpful"
                          ? "Helpful"
                          : "Pest"}
                    </td>
                    <td className="py-2 pr-4 text-primary">{d.count}</td>
                    <td className="py-2 pr-4 text-primary">
                      {`${Math.round(d.confidence * 100)}%`}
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
