import { beforeEach, describe, expect, it } from "vitest";
import {
  getDetections,
  recordDetections,
  resetDetections,
  takeUnsavedCounts,
} from "@/lib/detections";
import classes from "@/lib/pest-classes.json";
import { SAMPLES } from "@/lib/samples";
import { speciesInfo } from "@/lib/species";
import { letterbox, parseOutput } from "@/lib/yolo-output";

describe("model output", () => {
  /** Builds raw output from [cx, cy, w, h, ...scores] candidates. */
  const raw = (rows: number[][]) =>
    new Float32Array(rows[0].flatMap((_, k) => rows.map((r) => r[k])));

  it("maps boxes back to the original picture", () => {
    const fit = letterbox(1280, 720, 640);
    expect(fit).toMatchObject({ scale: 0.5, padX: 0, padY: 140 });
    const [box] = parseOutput(raw([[320, 320, 320, 180, 0.1, 0.9]]), 2, fit);
    expect(box).toMatchObject({ classId: 1, x1: 0.25, y1: 0.25, x2: 0.75, y2: 0.75 });
  });

  it("drops weak boxes and duplicates, and keeps different pests", () => {
    const boxes = parseOutput(
      raw([
        [100, 100, 50, 50, 0.9, 0],
        [101, 100, 50, 50, 0.8, 0],
        [100, 100, 50, 50, 0, 0.7],
        [300, 300, 50, 50, 0.2, 0],
      ]),
      2,
      letterbox(640, 640, 640)
    );
    expect(boxes.map((b) => [b.classId, +b.confidence.toFixed(1)])).toEqual([[0, 0.9], [1, 0.7]]);
  });
});

describe("session results", () => {
  beforeEach(() => {
    resetDetections();
    takeUnsavedCounts();
  });

  it("alerts only for pests the model is sure about", () => {
    recordDetections([
      { label: "Bombus terrestris", confidence: 0.99 },
      { label: "aphids", confidence: 0.3 },
    ]);
    expect(getDetections().topPest).toBeNull();
    expect(takeUnsavedCounts()).toEqual({});
    recordDetections([{ label: "grub", confidence: 0.6 }]);
    expect(getDetections().topPest?.label).toBe("grub");
    expect(takeUnsavedCounts()).toEqual({ grub: 1 });
  });

  it("counts a pest once per session in the trends, and samples not at all", () => {
    recordDetections([{ label: "grub", confidence: 0.6 }], false);
    expect(takeUnsavedCounts()).toEqual({});
    resetDetections();
    recordDetections([{ label: "grub", confidence: 0.6 }]);
    recordDetections([{ label: "grub", confidence: 0.7 }]);
    expect(getDetections().stats[0]).toMatchObject({ count: 2, maxConfidence: 0.7 });
    expect(takeUnsavedCounts()).toEqual({ grub: 1 });
  });

  it("shows the model's own label and score", () => {
    recordDetections([{ label: "Papilio xuthus", confidence: 0.36 }]);
    expect(getDetections().stats).toEqual([
      { label: "Papilio xuthus", maxConfidence: 0.36, count: 1 },
    ]);
  });
});

describe("model groups", () => {
  it("names all 33 groups, and never as a helpful insect", () => {
    expect(new Set(classes).size).toBe(33);
    for (const c of classes) expect(speciesInfo(c)).toMatchObject({ role: "pest" });
  });

  it("does not call the grape borer a tiger beetle, which is a helpful insect", () => {
    expect(speciesInfo("Tiger Beetle").name).toBe("Grape borer beetle");
  });

  it("still names species in records saved with the older model", () => {
    expect(speciesInfo("Cicadellidae").name).toBe("Leafhopper");
  });

  it("uses only labels the model has in the sample photos", () => {
    for (const s of SAMPLES) for (const f of s.finds) expect(classes).toContain(f.label);
  });
});
