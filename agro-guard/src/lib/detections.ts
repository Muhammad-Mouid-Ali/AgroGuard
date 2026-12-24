"use client";

import { useSyncExternalStore } from "react";
import { speciesInfo, SURE_SCORE } from "./species";

/** Finds in the photo, video, camera view or recording that is open now. */

export type Detection = { label: string; confidence: number };
export type LabelStats = { label: string; maxConfidence: number; count: number };

export type DetectionState = {
  /** One row per label, highest score first. Counts frames or sound windows. */
  stats: LabelStats[];
  /** Highest-scoring pest the model was sure about. */
  topPest: LabelStats | null;
};

const EMPTY: DetectionState = { stats: [], topPest: null };

let state = EMPTY;
/** Sure pests not yet saved to the trends chart. */
let unsaved: Record<string, number> = {};
/** Pests of this session that the chart already counts. */
let counted = new Set<string>();
const listeners = new Set<() => void>();

function update(next: DetectionState) {
  state = next;
  listeners.forEach((l) => l());
}

export const isAlert = (d: Detection) =>
  d.confidence >= SURE_SCORE && speciesInfo(d.label).role === "pest";

/**
 * Records one analysed frame or sound window. A pest counts once per photo, video or camera
 * session in the trends, however many frames show it. Sample photos do not count.
 */
export function recordDetections(detections: Detection[], inTrends = true) {
  if (!detections.length) return;
  const stats = new Map(state.stats.map((s) => [s.label, s]));
  const best = new Map<string, number>();
  for (const d of detections) {
    best.set(d.label, Math.max(best.get(d.label) ?? 0, d.confidence));
  }
  for (const [label, confidence] of best) {
    const old = stats.get(label);
    stats.set(label, {
      label,
      maxConfidence: Math.max(old?.maxConfidence ?? 0, confidence),
      count: (old?.count ?? 0) + 1,
    });
    if (inTrends && isAlert({ label, confidence }) && !counted.has(label)) {
      counted.add(label);
      unsaved[label] = (unsaved[label] ?? 0) + 1;
    }
  }
  const sorted = [...stats.values()].sort(
    (a, b) => b.maxConfidence - a.maxConfidence || b.count - a.count
  );
  update({
    stats: sorted,
    topPest: sorted.find((s) => isAlert({ label: s.label, confidence: s.maxConfidence })) ?? null,
  });
}

/** Clears results for a new file. Unsaved trend counts are kept until they are sent. */
export function resetDetections() {
  counted = new Set();
  update(EMPTY);
}

/** Hands over the counts that still have to be sent, and forgets them. */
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
