"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  UploadCloud,
  VideoIcon,
  PlayCircle,
  Square,
} from "lucide-react";
import toast from "react-hot-toast";
import { SERVER_BASE, getDetectWebSocketUrl } from "@/lib/api-config";

/** Normalized box (0–1) relative to captured frame (videoWidth × videoHeight) */
type DetectionBox = {
  label: string;
  confidence: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  classifier_label?: string | null;
  classifier_confidence?: number | null;
  consensus?: boolean;
  consensus_note?: string | null;
};

/** Fixed video-time interval between frames sent to the model (seconds). */
const VIDEO_SAMPLE_INTERVAL_SEC = 2;
/** Show boxes from the latest sample at or before currentTime; small epsilon for clock jitter */
const VIDEO_TIME_LEAD_SEC = 0.05;
/** Before the first “past” key exists, snap to nearest sample within this window */
const STARTUP_SNAP_SEC = 0.55;
const MAX_SEND_QUEUE = 10;
const BACKEND_CHECK_MS = 8000;
const INFERENCE_TIMEOUT_MS = 180000;
/** Buffer overlay: at most this long (ms) */
const BUFFER_MAX_MS = 4000;
/** Can hide early if we have a result and at least this much time passed */
const BUFFER_MIN_MS = 2000;
/** Enough results to dismiss buffer quickly */
const BUFFER_FAST_RESULTS = 2;
/** Progress bar target sample count during buffer window */
const BUFFER_SAMPLES_TARGET = 3;
/** Hide buffering overlay even if API keeps failing */
const BUFFER_FORCE_CLEAR_MS = 12000;

type TimelineEntry = { boxes: DetectionBox[]; width: number; height: number };

function getVideoContentRect(video: HTMLVideoElement) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const rect = video.getBoundingClientRect();
  const scale = Math.min(rect.width / vw, rect.height / vh);
  const dw = vw * scale;
  const dh = vh * scale;
  const ox = (rect.width - dw) / 2;
  const oy = (rect.height - dh) / 2;
  return { vw, vh, dw, dh, ox, oy, cw: rect.width, ch: rect.height };
}

/** Nearest key within tolerance (used before playback passes first sample time) */
function pickTimelineNearest(
  map: Map<number, TimelineEntry>,
  t: number,
  tol: number
): TimelineEntry | null {
  if (map.size === 0) return null;
  let bestK: number | null = null;
  let bestDiff = Infinity;
  for (const k of map.keys()) {
    const d = Math.abs(k - t);
    if (d < bestDiff) {
      bestDiff = d;
      bestK = k;
    }
  }
  if (bestK === null || bestDiff > tol) return null;
  return map.get(bestK) ?? null;
}

/**
 * Prefer the most recent detection whose sample time is at or before currentTime
 * so boxes stay stable until the next sampled instant (no “early” future boxes).
 */
function pickTimelineForPlayback(
  map: Map<number, TimelineEntry>,
  t: number
): TimelineEntry | null {
  let bestK = -Infinity;
  for (const k of map.keys()) {
    if (k <= t + VIDEO_TIME_LEAD_SEC && k > bestK) bestK = k;
  }
  if (bestK !== -Infinity) return map.get(bestK) ?? null;
  return pickTimelineNearest(map, t, STARTUP_SNAP_SEC);
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  const i = dataUrl.indexOf(",");
  if (i < 0) return null;
  const b64 = dataUrl.slice(i + 1);
  try {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) arr[j] = bin.charCodeAt(j);
    return new Blob([arr], { type: "image/jpeg" });
  } catch {
    return null;
  }
}

function strokeFillForConfidence(conf: number): { stroke: string; fill: string; textBg: string } {
  if (conf >= 0.75) {
    return {
      stroke: "rgba(34, 197, 94, 0.98)",
      fill: "rgba(34, 197, 94, 0.12)",
      textBg: "rgba(22, 101, 52, 0.94)",
    };
  }
  if (conf >= 0.45) {
    return {
      stroke: "rgba(234, 179, 8, 0.98)",
      fill: "rgba(234, 179, 8, 0.14)",
      textBg: "rgba(120, 80, 10, 0.92)",
    };
  }
  return {
    stroke: "rgba(239, 68, 68, 0.95)",
    fill: "rgba(239, 68, 68, 0.12)",
    textBg: "rgba(127, 29, 29, 0.92)",
  };
}

export default function UploadVideo() {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [fileObj, setFileObj] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [bufferPercent, setBufferPercent] = useState(0);
  const [bufferReady, setBufferReady] = useState(false);
  const [apiReachable, setApiReachable] = useState(false);
  const [transport, setTransport] = useState<"idle" | "ws" | "http">("idle");

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const timelineRef = useRef<Map<number, TimelineEntry>>(new Map());
  const sendQueueRef = useRef<{ timestamp: number; image: string }[]>([]);
  const processingRef = useRef(false);
  const resultsCountRef = useRef(0);
  const detectingRef = useRef(false);
  const stopRequestedRef = useRef(false);
  const fetchErrorToastShownRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const lastSampleVideoTimeRef = useRef<number | null>(null);
  const bufferPhaseStartRef = useRef(0);

  useEffect(() => {
    detectingRef.current = detecting;
  }, [detecting]);

  useEffect(() => {
    if (!detecting) return;
    const t = window.setTimeout(() => {
      setBufferReady(true);
    }, BUFFER_FORCE_CLEAR_MS);
    return () => clearTimeout(t);
  }, [detecting]);

  /** Time-based progress while waiting for first results */
  useEffect(() => {
    if (!detecting || bufferReady) return;
    const id = window.setInterval(() => {
      recomputeBufferStateRef.current();
    }, 200);
    return () => clearInterval(id);
  }, [detecting, bufferReady]);

  const recomputeBufferStateRef = useRef<() => void>(() => {});

  const recomputeBufferState = useCallback(() => {
    const elapsed = Date.now() - bufferPhaseStartRef.current;
    const n = resultsCountRef.current;
    const timeRatio = Math.min(1, elapsed / BUFFER_MAX_MS);
    const resultRatio = Math.min(1, n / BUFFER_SAMPLES_TARGET);
    const pct = Math.min(
      100,
      Math.round(100 * (0.35 * timeRatio + 0.65 * resultRatio))
    );
    setBufferPercent(pct);
    const ready =
      elapsed >= BUFFER_MAX_MS ||
      n >= BUFFER_FAST_RESULTS ||
      (elapsed >= BUFFER_MIN_MS && n >= 1);
    if (ready) setBufferReady(true);
  }, []);

  useEffect(() => {
    recomputeBufferStateRef.current = recomputeBufferState;
  }, [recomputeBufferState]);

  const applyDetectionResult = useCallback(
    (
      jobTs: number,
      data: {
        type?: string;
        boxes?: DetectionBox[];
        width?: number;
        height?: number;
      }
    ) => {
      if (data.type === "result") {
        const boxes: DetectionBox[] = data.boxes || [];
        timelineRef.current.set(jobTs, {
          boxes,
          width: data.width ?? 0,
          height: data.height ?? 0,
        });
        resultsCountRef.current += 1;
        recomputeBufferState();
      }
    },
    [recomputeBufferState]
  );

  const postOneFrame = useCallback(
    async (job: { timestamp: number; image: string }) => {
      const blob = dataUrlToBlob(job.image);
      if (!blob) return;

      const form = new FormData();
      form.append("timestamp", String(job.timestamp));
      form.append("file", blob, "frame.jpg");

      const ctrl = new AbortController();
      const to = setTimeout(() => ctrl.abort(), INFERENCE_TIMEOUT_MS);
      try {
        const res = await fetch(`${SERVER_BASE}/detect-frame`, {
          method: "POST",
          body: form,
          signal: ctrl.signal,
        });
        const data = (await res.json().catch(() => ({}))) as Record<
          string,
          unknown
        >;

        if (!res.ok) {
          setBufferReady(true);
          if (
            res.status === 502 &&
            data?.error === "upstream_unreachable"
          ) {
            if (!fetchErrorToastShownRef.current) {
              fetchErrorToastShownRef.current = true;
              toast.error(
                "Next.js could not reach the model API. Set MODEL_BACKEND_URL in .env.local and start uvicorn."
              );
            }
            return;
          }
          if (data?.type === "error") {
            console.warn("detect-frame:", data.message);
            return;
          }
          console.warn("detect-frame HTTP", res.status, data);
          return;
        }

        if (data.type === "error") {
          console.warn("detect-frame:", data.message);
          return;
        }
        if (data.type === "result") {
          applyDetectionResult(job.timestamp, data as Parameters<
            typeof applyDetectionResult
          >[1]);
        }
      } catch (e) {
        setBufferReady(true);
        if ((e as Error).name === "AbortError") {
          toast.error("Detection timed out — try a shorter video or faster GPU.");
        } else {
          console.error(e);
          const msg = String((e as Error)?.message || e);
          const looksLikeNetwork =
            msg.includes("Failed to fetch") ||
            msg.includes("NetworkError") ||
            msg.includes("Load failed");
          if (looksLikeNetwork && !fetchErrorToastShownRef.current) {
            fetchErrorToastShownRef.current = true;
            toast.error(
              "Network error talking to /api/model-backend. Check uvicorn and restart Next.js."
            );
          }
        }
      } finally {
        clearTimeout(to);
      }
    },
    [applyDetectionResult]
  );

  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    try {
      while (
        sendQueueRef.current.length > 0 &&
        detectingRef.current &&
        !stopRequestedRef.current
      ) {
        const job = sendQueueRef.current.shift();
        if (!job) break;
        setStatus(`AI: ${job.timestamp.toFixed(2)}s (YOLO + ResNet)…`);

        const ws = wsRef.current;
        if (ws && ws.readyState === WebSocket.OPEN) {
          try {
            await new Promise<void>((resolve, reject) => {
              const to = window.setTimeout(() => {
                ws.removeEventListener("message", onMsg);
                reject(new Error("ws inference timeout"));
              }, INFERENCE_TIMEOUT_MS);
              const onMsg = (ev: MessageEvent) => {
                clearTimeout(to);
                ws.removeEventListener("message", onMsg);
                try {
                  const data = JSON.parse(String(ev.data)) as Record<
                    string,
                    unknown
                  >;
                  if (data.type === "error") {
                    console.warn("detect ws:", data.message);
                    setBufferReady(true);
                  } else if (data.type === "result") {
                    applyDetectionResult(
                      job.timestamp,
                      data as Parameters<typeof applyDetectionResult>[1]
                    );
                  }
                } catch (err) {
                  console.error("detect ws parse", err);
                  setBufferReady(true);
                }
                resolve();
              };
              ws.addEventListener("message", onMsg);
              ws.send(
                JSON.stringify({
                  type: "frame",
                  timestamp: job.timestamp,
                  image: job.image,
                })
              );
            });
          } catch {
            setTransport("http");
            await postOneFrame(job);
          }
        } else {
          await postOneFrame(job);
        }

        if (detectingRef.current && !stopRequestedRef.current) {
          setStatus("Playing — overlays follow video time");
        }
      }
    } finally {
      processingRef.current = false;
    }
  }, [applyDetectionResult, postOneFrame]);

  const captureFrameJpeg = useCallback((video: HTMLVideoElement) => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return null;
    let c = captureCanvasRef.current;
    if (!c) {
      c = document.createElement("canvas");
      captureCanvasRef.current = c;
    }
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    try {
      ctx.drawImage(video, 0, 0, w, h);
      return c.toDataURL("image/jpeg", 0.82);
    } catch {
      return null;
    }
  }, []);

  const tryOpenWebSocket = useCallback(async (): Promise<boolean> => {
    const url = getDetectWebSocketUrl();
    return new Promise((resolve) => {
      let settled = false;
      const ws = new WebSocket(url);
      const fail = () => {
        if (settled) return;
        settled = true;
        try {
          ws.close();
        } catch {
          /* ignore */
        }
        resolve(false);
      };
      const ok = () => {
        if (settled) return;
        settled = true;
        wsRef.current = ws;
        resolve(true);
      };
      const t = window.setTimeout(fail, 4500);
      ws.onopen = () => {
        clearTimeout(t);
        ok();
      };
      ws.onerror = () => {
        clearTimeout(t);
        fail();
      };
    });
  }, []);

  const syncLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const interval = VIDEO_SAMPLE_INTERVAL_SEC;

    if (video && canvas && detectingRef.current && !stopRequestedRef.current) {
      const t = video.currentTime;

      if (video.videoWidth && !video.ended) {
        const last = lastSampleVideoTimeRef.current;
        const needSample =
          last === null
            ? true
            : t - last >= interval - 0.0001;
        if (needSample) {
          const jpeg = captureFrameJpeg(video);
          if (jpeg) {
            lastSampleVideoTimeRef.current = t;
            if (sendQueueRef.current.length >= MAX_SEND_QUEUE) {
              sendQueueRef.current.shift();
            }
            sendQueueRef.current.push({ timestamp: t, image: jpeg });
            void processQueue();
          }
        }
      }

      const dpr =
        typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
      const rect = getVideoContentRect(video);
      const ctx = canvas.getContext("2d");
      if (ctx && rect) {
        const cssW = rect.cw;
        const cssH = rect.ch;
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cssW, cssH);

        const entry = pickTimelineForPlayback(timelineRef.current, t);
        if (entry && entry.boxes.length > 0) {
          const { dw, dh, ox, oy, vw, vh } = rect;
          const iw = entry.width || vw;
          const ih = entry.height || vh;

          for (const b of entry.boxes) {
            const nx1 = (b.x1 * iw) / vw;
            const ny1 = (b.y1 * ih) / vh;
            const nx2 = (b.x2 * iw) / vw;
            const ny2 = (b.y2 * ih) / vh;

            const px1 = nx1 * dw + ox;
            const py1 = ny1 * dh + oy;
            const px2 = nx2 * dw + ox;
            const py2 = ny2 * dh + oy;

            const colors = strokeFillForConfidence(b.confidence);
            ctx.strokeStyle = colors.stroke;
            ctx.lineWidth = 2;
            ctx.fillStyle = colors.fill;
            const rw = px2 - px1;
            const rh = py2 - py1;
            ctx.fillRect(px1, py1, rw, rh);
            ctx.strokeRect(px1, py1, rw, rh);

            const pct = (b.confidence * 100).toFixed(0);
            const main =
              b.consensus === true
                ? `${b.label} ★ ${pct}%`
                : `${b.label} ${pct}%`;
            const sub =
              b.classifier_label != null && b.classifier_confidence != null
                ? `ResNet: ${b.classifier_label} ${(b.classifier_confidence * 100).toFixed(0)}%`
                : null;
            ctx.font = "600 12px system-ui, sans-serif";
            const tw = Math.max(
              ctx.measureText(main).width,
              sub ? ctx.measureText(sub).width : 0
            );
            const bhBar = sub ? 36 : 20;
            ctx.fillStyle = colors.textBg;
            ctx.fillRect(px1, Math.max(0, py1 - bhBar), tw + 8, bhBar);
            ctx.fillStyle = "#f7fee7";
            ctx.fillText(main, px1 + 4, Math.max(14, py1 - (sub ? 32 : 6)));
            if (sub) {
              ctx.font = "500 10px system-ui, sans-serif";
              ctx.fillStyle = "#ecfccb";
              ctx.fillText(sub, px1 + 4, Math.max(12, py1 - 14));
            }
          }
        }
      }
    }

    if (detectingRef.current && !stopRequestedRef.current) {
      rafRef.current = requestAnimationFrame(syncLoop);
    }
  }, [captureFrameJpeg, processQueue]);

  const stopDetection = useCallback(() => {
    stopRequestedRef.current = true;
    detectingRef.current = false;
    setDetecting(false);
    setApiReachable(false);
    setTransport("idle");
    try {
      wsRef.current?.close();
    } catch {
      /* ignore */
    }
    wsRef.current = null;
    lastSampleVideoTimeRef.current = null;
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    sendQueueRef.current = [];
    processingRef.current = false;
    setBufferPercent(0);
    setBufferReady(false);
    resultsCountRef.current = 0;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setStatus("Detection stopped.");
  }, []);

  const startDetection = useCallback(async () => {
    const video = videoRef.current;
    if (!fileObj || !video) {
      toast.error("Choose a video first.");
      return;
    }

    setStatus("Checking backend…");
    stopRequestedRef.current = false;
    fetchErrorToastShownRef.current = false;

    const ctrl = new AbortController();
    const checkTimer = setTimeout(() => ctrl.abort(), BACKEND_CHECK_MS);
    try {
      const ping = await fetch(`${SERVER_BASE}/latest-pest`, {
        signal: ctrl.signal,
      });
      if (!ping.ok) {
        throw new Error(`Backend returned ${ping.status}`);
      }
    } catch {
      toast.error(
        "Cannot reach the model API via /api/model-backend. Start uvicorn (port 8000) and restart `npm run dev`."
      );
      setStatus("Backend unreachable — start FastAPI (uvicorn app:app --reload).");
      return;
    } finally {
      clearTimeout(checkTimer);
    }

    setApiReachable(true);
    timelineRef.current = new Map();
    resultsCountRef.current = 0;
    setBufferPercent(0);
    setBufferReady(false);
    bufferPhaseStartRef.current = Date.now();
    lastSampleVideoTimeRef.current = null;
    detectingRef.current = true;
    setDetecting(true);

    try {
      wsRef.current?.close();
    } catch {
      /* ignore */
    }
    wsRef.current = null;
    const wsOk = await tryOpenWebSocket();
    setTransport(wsOk ? "ws" : "http");

    void video.play().catch(() => {
      toast.error(
        "If the video did not start, press play — sampling uses video time."
      );
    });

    setStatus(
      wsOk
        ? "WebSocket inference — video plays at full speed."
        : "HTTP fallback — video plays at full speed."
    );

    rafRef.current = requestAnimationFrame(syncLoop);
  }, [fileObj, syncLoop, tryOpenWebSocket]);

  useEffect(() => {
    return () => {
      stopRequestedRef.current = true;
      try {
        wsRef.current?.close();
      } catch {
        /* ignore */
      }
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    stopRequestedRef.current = true;
    detectingRef.current = false;
    setDetecting(false);
    setApiReachable(false);
    setTransport("idle");
    try {
      wsRef.current?.close();
    } catch {
      /* ignore */
    }
    wsRef.current = null;
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setFileObj(f);
    setVideoUrl(URL.createObjectURL(f));
    setStatus(null);
    stopRequestedRef.current = false;
  };

  const resetAll = () => {
    stopDetection();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setFileObj(null);
    setVideoUrl(null);
    setStatus(null);
    timelineRef.current.clear();
  };

  const showBufferOverlay = detecting && !bufferReady;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl md:text-3xl font-bold text-primary tracking-tight">
          Upload video
        </h2>
        <p className="text-secondary mt-1 text-sm md:text-base leading-relaxed">
          Playback runs at normal speed. One frame every{" "}
          <span className="font-medium">{VIDEO_SAMPLE_INTERVAL_SEC}s</span> of
          video time is sent for YOLO + ResNet. Overlays follow{" "}
          <span className="font-medium">currentTime</span> via requestAnimationFrame.
          Prefer WebSocket to FastAPI when available.
        </p>
      </div>

      <label
        className="flex flex-col items-center justify-center border-2 border-dashed border-tertiary/50 rounded-2xl p-8 md:p-10 cursor-pointer
        hover:border-tertiary hover:bg-quaternary/30 transition-all duration-300 shadow-sm hover:shadow-md"
      >
        <UploadCloud size={44} className="text-tertiary mb-3" />
        <span className="text-primary font-semibold text-lg">
          Drop a file or click to upload
        </span>
        <span className="text-secondary text-sm mt-1">MP4, WebM, MOV…</span>
        <input
          type="file"
          accept="video/*"
          onChange={handleUpload}
          className="hidden"
        />
      </label>

      {videoUrl && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-primary font-semibold">
            <VideoIcon size={22} className="text-secondary" />
            Preview & detection
            <span className="text-sm font-normal text-secondary">
              · sample every {VIDEO_SAMPLE_INTERVAL_SEC}s (video time)
            </span>
          </div>

          <div
            className="relative rounded-2xl overflow-hidden bg-black/90 shadow-xl border border-tertiary/20 ring-1 ring-black/5 flex justify-center"
            style={{ minHeight: "200px" }}
          >
            <div className="relative w-full max-w-full">
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                playsInline
                preload="auto"
                className="w-full max-h-[min(70vh,560px)] object-contain block"
                onLoadedMetadata={(e) => {
                  const v = e.currentTarget;
                  const c = canvasRef.current;
                  if (c && v) {
                    const r = getVideoContentRect(v);
                    if (r) {
                      c.style.width = `${r.cw}px`;
                      c.style.height = `${r.ch}px`;
                    }
                  }
                }}
              />
              <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden
              />

              {detecting && (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center bg-primary/55 backdrop-blur-[2px] transition-opacity duration-500 pointer-events-none"
                  style={{
                    opacity: showBufferOverlay ? 1 : 0,
                  }}
                >
                  <p className="text-quaternary font-semibold text-lg mb-2 drop-shadow text-center px-4">
                    Buffering AI detection… ({bufferPercent}%)
                  </p>
                  <div className="w-56 h-2 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-tertiary to-quaternary transition-all duration-500 ease-out"
                      style={{ width: `${bufferPercent}%` }}
                    />
                  </div>
                  <p className="text-quaternary/90 text-sm mt-2 text-center px-4">
                    Sampling a few frames — playback stays smooth
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            {!detecting ? (
              <button
                type="button"
                disabled={!fileObj}
                onClick={() => void startDetection()}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-secondary text-quaternary font-semibold
                shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-45 disabled:pointer-events-none"
              >
                <PlayCircle size={22} />
                Start detection
              </button>
            ) : (
              <button
                type="button"
                onClick={stopDetection}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-secondary/90 text-quaternary font-semibold shadow-md hover:bg-secondary transition-all duration-200"
              >
                <Square size={20} />
                Stop detection
              </button>
            )}

            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 border-tertiary/40 text-primary font-semibold hover:bg-quaternary/40 transition-all duration-200"
            >
              New video
            </button>
          </div>

          <div className="flex flex-wrap gap-3 text-xs text-secondary">
            <span
              className={`px-2 py-1 rounded-lg ${apiReachable ? "bg-green-100 text-green-900" : "bg-gray-100"}`}
            >
              API: {apiReachable ? "reachable" : "idle"}
            </span>
            <span className="px-2 py-1 rounded-lg bg-white border border-tertiary/30">
              Transport: {transport === "idle" ? "—" : transport.toUpperCase()}
            </span>
            <span className="px-2 py-1 rounded-lg bg-white border border-tertiary/30">
              {transport === "ws"
                ? `${getDetectWebSocketUrl()}`
                : `POST ${SERVER_BASE}/detect-frame`}
            </span>
          </div>
        </div>
      )}

      {status && (
        <div
          className="text-sm font-medium px-4 py-3 rounded-xl bg-white/90 border border-tertiary/30 text-primary shadow-sm transition-all"
          role="status"
        >
          {status}
        </div>
      )}
    </div>
  );
}
