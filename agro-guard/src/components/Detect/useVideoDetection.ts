"use client";

import { useEffect, useState, type RefObject } from "react";
import { recordDetections } from "@/lib/detections";
import { detectPests, type LabelledBox } from "@/lib/pest-model";
import { drawBoxes } from "./drawBoxes";

/** Seconds of video between analysed frames. */
export const SAMPLE_SECONDS = 1;

/**
 * Analyses a playing video about once per second and draws the latest boxes over it.
 * Frames are skipped, not queued, when the device is slower than that.
 */
export function useVideoDetection(
  active: boolean,
  videoRef: RefObject<HTMLVideoElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>
) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let busy = false;
    let lastTime = -Infinity;
    let boxes: LabelledBox[] = [];

    const tick = async () => {
      const video = videoRef.current;
      if (stopped || busy || !video?.videoWidth) return;
      const time = video.currentTime;
      // A jump backwards means the video was restarted or rewound.
      if (time >= lastTime && time - lastTime < SAMPLE_SECONDS) return;
      busy = true;
      lastTime = time;
      try {
        boxes = await detectPests(video, video.videoWidth, video.videoHeight);
        if (stopped) return;
        setError(null);
        recordDetections(`At ${time.toFixed(1)} s`, boxes);
        redraw();
      } catch (err) {
        console.error("[pest-model]", err);
        if (!stopped) setError("The pest model could not run in this browser.");
        stopped = true;
      } finally {
        busy = false;
      }
    };

    const redraw = () => {
      const video = videoRef.current;
      if (canvasRef.current && video) {
        drawBoxes(canvasRef.current, boxes, video.videoWidth, video.videoHeight);
      }
    };

    const id = window.setInterval(() => void tick(), 200);
    window.addEventListener("resize", redraw);
    const canvas = canvasRef.current;
    return () => {
      stopped = true;
      window.clearInterval(id);
      window.removeEventListener("resize", redraw);
      canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active, videoRef, canvasRef]);

  return error;
}
