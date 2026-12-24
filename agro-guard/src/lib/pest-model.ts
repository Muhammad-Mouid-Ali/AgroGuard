"use client";

import type { InferenceSession } from "onnxruntime-web";
import classes from "./pest-classes.json";
import { letterbox, parseOutput, type Box } from "./yolo-output";

const MODEL_URL = "/models/pest-detector.onnx";
/** Input size the model was trained with. A smaller one lowers its scores. */
const SIZE = 1024;

export type LabelledBox = Box & { label: string };

/**
 * Two threads took about 1.1 s a photo where one took 1.9 s. Threads need the isolation headers
 * from next.config.ts. iPhones and iPads stay on one thread, where shared memory can run out.
 */
function threadCount(): number {
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  if (!globalThis.crossOriginIsolated || apple) return 1;
  return Math.min(4, Math.max(1, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
}

let loading: Promise<{ ort: typeof import("onnxruntime-web/wasm"); session: InferenceSession }> | null =
  null;

/** Downloads the model once (about 13 MB). A failed download can be retried. */
export function loadPestModel() {
  loading ??= (async () => {
    const ort = await import("onnxruntime-web/wasm");
    ort.env.wasm.wasmPaths = "/ort/";
    ort.env.wasm.numThreads = threadCount();
    // Runs the model in a worker, so the page stays responsive.
    ort.env.wasm.proxy = true;
    const session = await ort.InferenceSession.create(MODEL_URL, {
      executionProviders: ["wasm"],
    });
    return { ort, session };
  })().catch((err) => {
    loading = null;
    throw err;
  });
  return loading;
}

let canvas: HTMLCanvasElement | null = null;

/** Finds pests in one picture. The picture never leaves the browser. */
export async function detectPests(
  source: CanvasImageSource,
  width: number,
  height: number
): Promise<LabelledBox[]> {
  const { ort, session } = await loadPestModel();

  canvas ??= document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const fit = letterbox(width, height, SIZE);
  ctx.fillStyle = "rgb(114,114,114)";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(
    source,
    fit.padX,
    fit.padY,
    Math.round(width * fit.scale),
    Math.round(height * fit.scale)
  );

  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
  const area = SIZE * SIZE;
  const input = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) {
    input[i] = data[4 * i] / 255;
    input[area + i] = data[4 * i + 1] / 255;
    input[2 * area + i] = data[4 * i + 2] / 255;
  }

  const result = await session.run({
    [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]),
  });
  const output = result[session.outputNames[0]].data as Float32Array;
  return parseOutput(output, classes.length, fit).map((b) => ({
    ...b,
    label: classes[b.classId],
  }));
}
