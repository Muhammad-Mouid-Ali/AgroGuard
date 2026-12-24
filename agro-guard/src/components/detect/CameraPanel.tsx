"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Square } from "lucide-react";
import type { RunStatus } from "@/components/detect/PhotoPanel";
import { useVideoDetection } from "@/components/detect/useVideoDetection";
import { resetDetections, useDetections } from "@/lib/detections";
import { loadPestModel } from "@/lib/pest-model";

/** Live pest detection from the device's camera. Works on phones and laptops. */
export default function CameraPanel({ onStatus }: { onStatus: (status: RunStatus) => void }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const mounted = useRef(true);
  const modelError = useVideoDetection(stream !== null, videoRef, canvasRef);
  const label = useDetections().topPest?.label;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [stream]);

  useEffect(() => {
    if (label && stream && sound) void audioRef.current?.play().catch(() => {});
  }, [label, stream, sound]);

  const start = async () => {
    setStarting(true);
    setError(null);
    onStatus("working");
    let camera: MediaStream | null = null;
    try {
      camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      await loadPestModel();
      if (!mounted.current) {
        camera.getTracks().forEach((t) => t.stop());
        return;
      }
      resetDetections();
      setStream(camera);
      onStatus("done");
    } catch (err) {
      console.error("[camera]", err);
      setError(
        camera
          ? "The pest model could not be loaded. Check your connection and try again."
          : "The camera did not start. Allow this site to use it in your browser settings, then try again."
      );
      camera?.getTracks().forEach((t) => t.stop());
      onStatus("idle");
    } finally {
      setStarting(false);
    }
  };

  return (
    <div>
      <audio ref={audioRef} src="/alert.mp3" preload="none" />
      <div className="relative grid min-h-72 place-items-center overflow-hidden rounded-xl bg-ink sm:min-h-96">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`w-full object-contain ${stream ? "block max-h-[65vh]" : "hidden"}`}
        />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 size-full" aria-hidden />
        {!stream && (
          <div className="p-8 text-center text-white">
            <Camera size={44} strokeWidth={1.5} className="mx-auto text-mustard" aria-hidden />
            <p className="mx-auto mt-4 max-w-xs">
              Hold your phone close to the leaf. The video stays on your device.
            </p>
            <button type="button" disabled={starting} onClick={() => void start()} className="btn-mustard mt-5">
              {starting ? "Starting…" : "Start camera"}
            </button>
          </div>
        )}
      </div>
      {stream && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => setSound(e.target.checked)}
              className="size-5 accent-leaf"
            />
            Play a sound when a pest is found
          </label>
          <button
            type="button"
            onClick={() => {
              setStream(null);
            }}
            className="btn-quiet"
          >
            <Square size={18} aria-hidden /> Stop camera
          </button>
        </div>
      )}
      {(error ?? modelError) && (
        <p role="alert" className="mt-4 rounded-lg bg-pest-soft px-4 py-3 text-pest">
          {error ?? modelError}
        </p>
      )}
    </div>
  );
}
