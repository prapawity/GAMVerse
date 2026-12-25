import { ART_VOXELS_PER_M } from "@gammyverse/shared";

// Small pictures painted from cubes, shared by furniture (artSprites.ts) and people (personSprites.ts).

/** A painted picture. The origin is the pixel that stands on the given ground point. */
export type Picture = { canvas: HTMLCanvasElement; originX: number; originY: number };

/**
 * Painting time per frame. The renderer draws again until nothing is left to paint. People have a share of their own,
 * so that nobody waits behind a street full of furniture.
 */
const FRAME_BUDGET_MS = { people: 4, things: 5 } as const;
type Painter = keyof typeof FRAME_BUDGET_MS;
export type SpriteFrameResult = {
  /** Some sprites still have to be painted: draw the map again. */
  pending: boolean;
  /** Something on screen glows, blinks or steams: draw again when the animation clock ticks. */
  moving: boolean;
};
type Frame = SpriteFrameResult & { spentMs: Record<Painter, number>; asked: Set<string> };
let frame: Frame | null = null;
/** Pictures that take longer than one frame, half painted. */
const unfinished = new Map<string, Generator<void, unknown>>();

export function beginMap2dSpriteFrame(): void { frame = { pending: false, moving: false, spentMs: { people: 0, things: 0 }, asked: new Set() }; }
export function endMap2dSpriteFrame(): SpriteFrameResult {
  const result = { pending: frame?.pending ?? false, moving: frame?.moving ?? false };
  // What has left the screen gives its memory back.
  if (frame) for (const key of unfinished.keys()) if (!frame.asked.has(key)) unfinished.delete(key);
  frame = null;
  return result;
}

/**
 * Runs `paint` unless the painting of this frame has used up its time; then it reports the work as pending. Only
 * painting counts, so however long the rest of the frame takes, at least one new picture is painted.
 */
export function withinBudget<T>(painter: Painter, paint: () => T): T | undefined {
  if (!frame) return paint();
  if (frame.spentMs[painter] >= FRAME_BUDGET_MS[painter]) { frame.pending = true; return undefined; }
  const startedAtMs = performance.now(), made = paint();
  frame.spentMs[painter] += performance.now() - startedAtMs;
  return made;
}

/** Like withinBudget, for a picture that is painted in steps: it goes on in the next frame where this one stops. */
export function inSteps<T>(key: string, start: () => Generator<void, T>): T | undefined {
  frame?.asked.add(key);
  const work = (unfinished.get(key) ?? start()) as Generator<void, T>;
  for (;;) {
    const step = withinBudget("things", () => work.next());
    if (!step) { unfinished.set(key, work); return undefined; }
    if (step.done) { unfinished.delete(key); return step.value; }
  }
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
