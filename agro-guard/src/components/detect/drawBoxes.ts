import type { LabelledBox } from "@/lib/pest-model";
import { speciesInfo, SURE_SCORE } from "@/lib/species";

/** Draws boxes over a picture or video shown with `object-contain`. */
export function drawBoxes(
  canvas: HTMLCanvasElement,
  boxes: LabelledBox[],
  mediaWidth: number,
  mediaHeight: number
) {
  const { width: cw, height: ch } = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx || !mediaWidth || !mediaHeight) return;
  ctx.scale(dpr, dpr);

  const scale = Math.min(cw / mediaWidth, ch / mediaHeight);
  const w = mediaWidth * scale;
  const h = mediaHeight * scale;
  const ox = (cw - w) / 2;
  const oy = (ch - h) / 2;

  ctx.font = "600 14px system-ui, sans-serif";
  ctx.lineWidth = 3;
  for (const b of boxes) {
    const sure = b.confidence >= SURE_SCORE;
    const colour = sure ? "#b42318" : "#f4c430";
    const x = ox + b.x1 * w;
    const y = oy + b.y1 * h;
    ctx.strokeStyle = colour;
    ctx.setLineDash(sure ? [] : [8, 5]);
    ctx.strokeRect(x, y, (b.x2 - b.x1) * w, (b.y2 - b.y1) * h);

    const name = speciesInfo(b.label).name;
    const text = `${sure ? name : `Not sure: ${name}?`} ${Math.round(b.confidence * 100)}%`;
    const tw = ctx.measureText(text).width + 8;
    const tx = Math.max(0, Math.min(x, cw - tw));
    const ty = Math.max(0, y - 24);
    ctx.fillStyle = colour;
    ctx.fillRect(tx, ty, tw, 24);
    ctx.fillStyle = sure ? "#fff" : "#16281a";
    ctx.fillText(text, tx + 4, ty + 17);
  }
}
