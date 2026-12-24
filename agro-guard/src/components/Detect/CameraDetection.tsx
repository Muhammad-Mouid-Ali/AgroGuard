"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Square } from "lucide-react";
import { addLog, resetDetections } from "@/lib/detections";
import { loadPestModel } from "@/lib/pest-model";
import { useVideoDetection } from "./useVideoDetection";

/** Live pest detection from the device's camera. Works on phones and laptops. */
export default function CameraDetection() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const error = useVideoDetection(stream !== null, videoRef, canvasRef);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [stream]);

  const start = async () => {
    setMessage("Starting the camera…");
    try {
      const [camera] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }),
        loadPestModel(),
      ]);
      resetDetections();
      addLog("Camera started");
      setStream(camera);
      setMessage(null);
    } catch (err) {
      console.error("[camera]", err);
      setMessage("Could not start the camera. Check that the browser is allowed to use it.");
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-secondary">
        Point the camera at a leaf. The model runs in your browser and nothing is uploaded.
      </p>
      <div className="relative rounded-2xl overflow-hidden bg-black min-h-64">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="block w-full max-h-[70vh] object-contain"
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden
        />
      </div>
      <button
        type="button"
        onClick={() => (stream ? setStream(null) : void start())}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-quaternary font-semibold hover:bg-secondary transition"
      >
        {stream ? <Square size={20} /> : <Camera size={22} />}
        {stream ? "Stop camera" : "Start camera"}
      </button>
      {(error ?? message) && (
        <p role="status" className="text-sm text-primary">
          {error ?? message}
        </p>
      )}
    </div>
  );
}
