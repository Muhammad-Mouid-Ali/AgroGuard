"use client";

import { useSyncExternalStore } from "react";
import { speciesInfo, SURE_SCORE } from "./species";

/**
 * Detections of the current session. They live in this browser tab only, so one
 * person's results can never appear on another person's dashboard.
 */

export type Detection = { label: string; confidence: number };
export type LabelStats = { label: string; maxConfidence: number; count: number };
export type LogLine = { id: number; time: string; text: string };

export type DetectionState = {
  /** One row per label, highest score first. Counts frames or sound windows. */
  stats: LabelStats[];
  /** Highest-scoring pest the model was sure about. */
  topPest: (LabelStats & { time: string }) | null;
  log: LogLine[];
};

const EMPTY: DetectionState = { stats: [], topPest: null, log: [] };
const MAX_LOG = 300;

let state = EMPTY;
let nextId = 1;
/** Sure pest counts not yet saved to the trends chart. */
let unsaved: Record<string, number> = {};
const listeners = new Set<() => void>();

function update(next: DetectionState) {
  state = next;
  listeners.forEach((l) => l());
}

const clock = () => new Date().toLocaleTimeString();

export const isAlert = (d: Detection) =>
  d.confidence >= SURE_SCORE && speciesInfo(d.label).role === "pest";

export function addLog(text: string) {
  update({
    ...state,
    log: [...state.log, { id: nextId++, time: clock(), text }].slice(-MAX_LOG),
  });
}

/** Records one analysed frame or sound window. Each label counts once per call. */
export function recordDetections(where: string, detections: Detection[]) {
  if (!detections.length) return;
  const best = new Map<string, number>();
  for (const d of detections) {
    best.set(d.label, Math.max(best.get(d.label) ?? 0, d.confidence));
  }

  const stats = new Map(state.stats.map((s) => [s.label, s]));
  let topPest = state.topPest;
  for (const [label, confidence] of best) {
    const old = stats.get(label);
    const row = {
      label,
      maxConfidence: Math.max(old?.maxConfidence ?? 0, confidence),
      count: (old?.count ?? 0) + 1,
    };
    stats.set(label, row);
    if (!isAlert({ label, confidence })) continue;
    unsaved[label] = (unsaved[label] ?? 0) + 1;
    if (!topPest || confidence > topPest.maxConfidence) {
      topPest = { ...row, time: new Date().toLocaleString() };
    }
  }

  state = {
    ...state,
    topPest,
    stats: [...stats.values()].sort(
      (a, b) => b.maxConfidence - a.maxConfidence || b.count - a.count
    ),
  };
  addLog(
    `${where}: ${[...best]
      .map(([label, c]) => `${c < SURE_SCORE ? "not sure, maybe " : ""}${speciesInfo(label).name} ${Math.round(c * 100)}%`)
      .join(", ")}`
  );
}

/** Clears results for a new file. Unsaved trend counts are kept until they are sent. */
export function resetDetections() {
  update(EMPTY);
}

export function takeUnsavedCounts(): Record<string, number> {
  const taken = unsaved;
  unsaved = {};
  return taken;
}

export function returnUnsavedCounts(counts: Record<string, number>) {
  for (const [label, n] of Object.entries(counts)) {
    unsaved[label] = (unsaved[label] ?? 0) + n;
  }
}

export const getDetections = () => state;

export function useDetections(): DetectionState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getDetections,
    () => EMPTY
  );
}
