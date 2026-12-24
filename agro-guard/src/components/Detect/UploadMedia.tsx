"use client";

import { useEffect, useRef, useState } from "react";
import { PlayCircle, Square, UploadCloud } from "lucide-react";
import { addLog, recordDetections, resetDetections } from "@/lib/detections";
import { detectPests, loadPestModel } from "@/lib/pest-model";
import { drawBoxes } from "./drawBoxes";
import { useVideoDetection } from "./useVideoDetection";

type Media = { url: string; kind: "image" | "video" };

/** Pest detection on a photo or video from the user's device. */
export default function UploadMedia() {
  const [media, setMedia] = useState<Media | null>(null);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoError = useVideoDetection(
    running && media?.kind === "video",
    videoRef,
    canvasRef
  );

  useEffect(() => {
    if (!media) return;
    return () => URL.revokeObjectURL(media.url);
  }, [media]);

  const choose = (file: File | undefined) => {
    if (!file) return;
    const kind = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("video/")
        ? "video"
        : null;
    if (!kind) {
      setMessage("Choose a photo or a video.");
      return;
    }
    setRunning(false);
    setMessage(null);
    resetDetections();
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setMedia({ url: URL.createObjectURL(file), kind });
  };

  const start = async () => {
    setLoading(true);
    setMessage("Loading the pest model (about 13 MB, first time only)…");
    try {
      await loadPestModel();
      setMessage(null);
      resetDetections();
      addLog("Detection started");
      if (media?.kind === "video") {
        setRunning(true);
        await videoRef.current?.play().catch(() => setMessage("Press play to begin."));
        return;
      }
      const img = imageRef.current;
      if (!img) return;
      const boxes = await detectPests(img, img.naturalWidth, img.naturalHeight);
      recordDetections("Photo", boxes);
      if (canvasRef.current) {
        drawBoxes(canvasRef.current, boxes, img.naturalWidth, img.naturalHeight);
      }
      setMessage(
        boxes.length ? null : "No known pest found. The model can miss pests, so check by eye too."
      );
    } catch (err) {
      console.error("[pest-model]", err);
      setMessage("The pest model could not be loaded. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const mediaClass = "block w-full max-h-[70vh] object-contain";

  return (
    <div className="space-y-6">
      <p className="text-secondary">
        The model runs in your browser. Your photo or video is not uploaded.
      </p>

      <label className="flex flex-col items-center justify-center border-2 border-dashed border-tertiary/50 rounded-2xl p-8 cursor-pointer hover:border-tertiary hover:bg-quaternary/30 focus-within:border-tertiary transition">
        <UploadCloud size={40} className="text-tertiary mb-3" />
        <span className="text-primary font-semibold text-lg">Choose a photo or video</span>
        <input
          type="file"
          accept="image/*,video/*"
          className="sr-only"
          onChange={(e) => choose(e.target.files?.[0])}
        />
      </label>

      {media && (
        <>
          <div className="relative rounded-2xl overflow-hidden bg-black">
            {media.kind === "video" ? (
              <video
                ref={videoRef}
                src={media.url}
                controls
                muted
                playsInline
                className={mediaClass}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- local file, nothing to optimise
              <img ref={imageRef} src={media.url} alt="Your photo" className={mediaClass} />
            )}
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => (running ? setRunning(false) : void start())}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-quaternary font-semibold hover:bg-secondary transition disabled:opacity-50"
          >
            {running ? <Square size={20} /> : <PlayCircle size={22} />}
            {running ? "Stop detection" : "Start detection"}
          </button>
        </>
      )}

      {(videoError ?? message) && (
        <p role="status" className="text-sm text-primary">
          {videoError ?? message}
        </p>
      )}
    </div>
  );
}
