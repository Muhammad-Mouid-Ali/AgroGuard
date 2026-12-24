"use client";

import { useEffect, useRef, useState } from "react";

export default function Webcam() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function enableWebcam() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error(err);
        setError("Could not access webcam. Check permissions.");
      }
    }

    enableWebcam();
  }, []);

  return (
    <div className="w-full max-w-3xl mx-auto">
      <h1 className="text-4xl font-bold text-primary mb-4">
        Laptop / USB Camera
      </h1>

      <p className="text-secondary mb-6">
        Your browser is using your laptop or USB webcam. Pest detection will be
        added soon.
      </p>

      <div className="bg-white rounded-2xl shadow-lg p-6 border border-tertiary/30 space-y-4">
        {/* Error */}
        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">
            {error}
          </p>
        )}

        {/* Webcam Preview */}
        <div className="bg-black/80 rounded-xl h-64 flex items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover rounded-xl"
          />
        </div>

        <button className="px-6 py-2 rounded-lg bg-secondary text-tertiary font-semibold hover:bg-secondary/80 transition-colors">
          Start Detection (Coming Soon)
        </button>
      </div>
    </div>
  );
}
