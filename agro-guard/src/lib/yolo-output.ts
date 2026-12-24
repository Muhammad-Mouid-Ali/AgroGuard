/** Turning raw YOLO output into boxes. Kept free of browser code so it can be tested. */

export type Box = {
  classId: number;
  confidence: number;
  /** Corners as fractions of the original picture. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type Letterbox = { scale: number; padX: number; padY: number; width: number; height: number };

/** Fits a picture inside a square without stretching it, as in training. */
export function letterbox(width: number, height: number, size: number): Letterbox {
  const scale = Math.min(size / width, size / height);
  return {
    scale,
    padX: Math.max(0, Math.round((size - Math.round(width * scale)) / 2 - 0.1)),
    padY: Math.max(0, Math.round((size - Math.round(height * scale)) / 2 - 0.1)),
    width,
    height,
  };
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
  const h = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
  if (w <= 0 || h <= 0) return 0;
  const area = (c: Box) => (c.x2 - c.x1) * (c.y2 - c.y1);
  return (w * h) / (area(a) + area(b) - w * h);
}

/** Output layout: [cx, cy, w, h, one score per class] × candidates, stored row by row. */
export function parseOutput(
  data: Float32Array,
  classCount: number,
  box: Letterbox,
  minConfidence = 0.25,
  maxOverlap = 0.7
): Box[] {
  const n = data.length / (4 + classCount);
  const found: Box[] = [];
  for (let i = 0; i < n; i++) {
    let classId = 0;
    let confidence = 0;
    for (let c = 0; c < classCount; c++) {
      const score = data[(4 + c) * n + i];
      if (score > confidence) {
        confidence = score;
        classId = c;
      }
    }
    if (confidence <= minConfidence) continue;
    const [cx, cy, w, h] = [data[i], data[n + i], data[2 * n + i], data[3 * n + i]];
    const x = (v: number) => clamp((v - box.padX) / box.scale / box.width);
    const y = (v: number) => clamp((v - box.padY) / box.scale / box.height);
    found.push({
      classId,
      confidence,
      x1: x(cx - w / 2),
      y1: y(cy - h / 2),
      x2: x(cx + w / 2),
      y2: y(cy + h / 2),
    });
  }

  found.sort((a, b) => b.confidence - a.confidence);
  const kept: Box[] = [];
  for (const candidate of found) {
    if (kept.every((k) => k.classId !== candidate.classId || overlap(k, candidate) <= maxOverlap)) {
      kept.push(candidate);
    }
  }
  return kept;
}
