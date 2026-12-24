"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImageUp, Loader2 } from "lucide-react";
import BoxedPhoto from "@/components/detect/BoxedPhoto";
import { useVideoDetection } from "@/components/detect/useVideoDetection";
import { recordDetections, resetDetections } from "@/lib/detections";
import { detectPests, loadPestModel, type LabelledBox } from "@/lib/pest-model";
import { SAMPLES, type Sample } from "@/lib/samples";

type Media = { url: string; kind: "image" | "video"; sample?: Sample };
export type RunStatus = "idle" | "working" | "done";

/** Pest detection on a photo or video. It starts by itself as soon as a file is chosen. */
export default function PhotoPanel({
  startWith,
  onStatus,
}: {
  startWith?: string | null;
  onStatus: (status: RunStatus) => void;
}) {
  const [media, setMedia] = useState<Media | null>(null);
  const [boxes, setBoxes] = useState<LabelledBox[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modelReady, setModelReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  /** Goes up with each file, so a slow result cannot land on a newer photo. */
  const run = useRef(0);
  const videoError = useVideoDetection(modelReady && media?.kind === "video", videoRef, canvasRef);

  useEffect(() => {
    if (!media || media.sample) return;
    return () => URL.revokeObjectURL(media.url);
  }, [media]);

  const open = useCallback(
    (next: Media) => {
      run.current++;
      resetDetections();
      setBoxes([]);
      setError(null);
      setModelReady(false);
      setMedia(next);
      onStatus("working");
      setBusy("Opening…");
      // On a phone the sample photos sit below the picture.
      const stage = stageRef.current;
      if (stage && stage.getBoundingClientRect().top < 64) stage.scrollIntoView({ block: "start" });
    },
    [onStatus]
  );

  const choose = useCallback(
    (file: File | undefined | null) => {
      if (!file) return;
      const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : null;
      if (!kind) {
        setError("That file is not a photo or a video. Choose a JPG, PNG, WebP or MP4 file.");
        return;
      }
      open({ url: URL.createObjectURL(file), kind });
    },
    [open]
  );

  useEffect(() => {
    const sample = SAMPLES.find((s) => s.id === startWith);
    if (sample) open({ url: sample.src, kind: "image", sample });
  }, [startWith, open]);

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => choose(e.clipboardData?.files[0]);
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [choose]);

  const fail = (message: string) => {
    setError(message);
    setBusy(null);
    onStatus("idle");
  };

  const analyse = async () => {
    if (!media) return;
    const id = run.current;
    try {
      setBusy("Loading the pest model. The first time takes a moment…");
      await loadPestModel();
      if (id !== run.current) return;
      if (media.kind === "video") {
        setModelReady(true);
        setBusy(null);
        onStatus("done");
        return;
      }
      setBusy("Looking for pests…");
      const img = imageRef.current;
      if (!img) return;
      const found = await detectPests(img, img.naturalWidth, img.naturalHeight);
      if (id !== run.current) return;
      setBoxes(found);
      recordDetections(found, !media.sample);
      setBusy(null);
      onStatus("done");
    } catch (err) {
      console.error("[pest-model]", err);
      if (id === run.current) {
        fail("The pest model could not be loaded. Check your connection, then choose the photo again.");
      }
    }
  };

  const unreadable = () => fail("Your browser cannot open this file. Try a JPG or PNG photo, or an MP4 video.");

  const input = (
    <input
      type="file"
      accept="image/*,video/*"
      className="sr-only"
      // Loading starts while the reader is still picking a file.
      onClick={() => void loadPestModel().catch(() => {})}
      onChange={(e) => {
        choose(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  return (
    <div
      // Its two parts join the grid of the page, so a phone can show the results between them.
      className="contents"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        choose(e.dataTransfer.files[0]);
      }}
    >
      <div ref={stageRef} className="scroll-mt-20 lg:col-start-1">
        {!media ? (
          <label
            className={`flex min-h-72 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-mustard-dark sm:min-h-96 ${
              dragging ? "border-leaf bg-sprout" : "border-moss/50 bg-white hover:border-leaf hover:bg-sprout/40"
            }`}
          >
            <ImageUp size={44} strokeWidth={1.5} className="text-leaf" aria-hidden />
            <span className="btn-primary mt-5">Choose a photo or video</span>
            <span className="mt-3 max-w-xs text-moss">
              or drop one here. Get close, so that the insect fills a good part of the picture.
            </span>
            {input}
          </label>
        ) : (
          <div className={`overflow-hidden rounded-xl bg-ink ${dragging ? "outline-4 outline-leaf" : ""}`}>
            <div className="relative">
              {media.kind === "image" ? (
                <BoxedPhoto
                  src={media.url}
                  alt={media.sample ? media.sample.shows : "Your photo"}
                  finds={boxes}
                  imageRef={imageRef}
                  onLoad={() => void analyse()}
                  onError={unreadable}
                  className="max-h-[65vh]"
                />
              ) : (
                <>
                  <video
                    key={media.url}
                    ref={videoRef}
                    src={media.url}
                    controls
                    muted
                    playsInline
                    onLoadedData={() => void analyse()}
                    onError={unreadable}
                    className="block max-h-[65vh] w-full object-contain"
                  />
                  <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 size-full" aria-hidden />
                </>
              )}
              {busy && (
                <p
                  role="status"
                  className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-ink/85 px-4 py-3 text-white"
                >
                  <Loader2 size={18} className="animate-spin" aria-hidden />
                  {busy}
                </p>
              )}
            </div>
            <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 ring-1 ring-line ring-inset">
              <p className="text-sm text-moss">
                {media.sample
                  ? `Photo: ${media.sample.credit}`
                  : media.kind === "video"
                    ? "Press play. The model checks about one frame a second."
                    : "This photo has not left your device."}
              </p>
              <label className="btn-quiet cursor-pointer focus-within:outline-3 focus-within:outline-mustard-dark">
                Choose another
                {input}
              </label>
            </div>
          </div>
        )}

        {(error ?? videoError) && (
          <p role="alert" className="mt-4 rounded-lg bg-pest-soft px-4 py-3 text-pest">
            {error ?? videoError}
          </p>
        )}

      </div>

      <div className="no-print order-last lg:col-start-1">
        <p className="font-semibold">No photo at hand? Try one of these.</p>
        <ul className="mt-3 grid grid-cols-4 gap-3">
          {SAMPLES.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => open({ url: s.src, kind: "image", sample: s })}
                aria-pressed={media?.sample?.id === s.id}
                className="group block w-full text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- small local file */}
                <img
                  src={s.src}
                  alt=""
                  className="aspect-square w-full rounded-lg object-cover ring-leaf ring-offset-2 ring-offset-field group-hover:ring-2 group-aria-pressed:ring-3"
                />
                <span className="mt-1.5 block text-sm leading-tight">{s.shows}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
