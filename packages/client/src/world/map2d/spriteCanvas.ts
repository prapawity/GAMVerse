import { ART_VOXELS_PER_M } from "@gammyverse/shared";

// Small pictures painted from cubes, shared by furniture (artSprites.ts) and people (personSprites.ts).

/** A painted picture. The origin is the pixel that stands on the given ground point. */
export type Picture = { canvas: HTMLCanvasElement; originX: number; originY: number };

// Painting takes about two milliseconds per model. While a frame is being drawn only a few new ones are painted, and
// the renderer draws again until none is left.
const FRAME_BUDGET_MS = 5;
export type SpriteFrameResult = {
  /** Some sprites still have to be painted: draw the map again. */
  pending: boolean;
  /** Something on screen glows, blinks or steams: draw again when the animation clock ticks. */
  moving: boolean;
};
let frame: (SpriteFrameResult & { startedAtMs: number }) | null = null;
export function beginMap2dSpriteFrame(): void { frame = { startedAtMs: performance.now(), pending: false, moving: false }; }
export function endMap2dSpriteFrame(): SpriteFrameResult {
  const result = { pending: frame?.pending ?? false, moving: frame?.moving ?? false };
  frame = null;
  return result;
}

/** Runs `paint` unless this frame has used up its time; then it reports the work as pending. */
export function withinBudget<T>(paint: () => T): T | undefined {
  if (frame && performance.now() - frame.startedAtMs >= FRAME_BUDGET_MS) { frame.pending = true; return undefined; }
  return paint();
}

/** Says that something drawn in this frame moves by itself. */
export function markMoving(): void { if (frame) frame.moving = true; }

/** A canvas from 0xAARRGGBB pixels. */
export function paintCanvas(width: number, height: number, pixelAt: (index: number) => number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i += 1) {
    const pixel = pixelAt(i);
    if (!pixel) continue;
    // Image data clamps larger numbers to 255 instead of keeping the low byte, so each channel is cut out first.
    image.data[i * 4] = (pixel >> 16) & 255; image.data[i * 4 + 1] = (pixel >> 8) & 255; image.data[i * 4 + 2] = pixel & 255; image.data[i * 4 + 3] = pixel >>> 24;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function blit(ctx: CanvasRenderingContext2D, image: Picture, x: number, y: number, pxPerM: number): void {
  const scale = pxPerM / ART_VOXELS_PER_M;
  // Enlarged art keeps hard pixels; made smaller, it is averaged so that thin lines do not come and go.
  ctx.imageSmoothingEnabled = scale < 1;
  ctx.drawImage(image.canvas, Math.round(x - image.originX * scale), Math.round(y - image.originY * scale), Math.round(image.canvas.width * scale), Math.round(image.canvas.height * scale));
}
