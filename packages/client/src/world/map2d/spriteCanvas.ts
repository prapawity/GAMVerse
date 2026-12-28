import { ART_VOXELS_PER_M } from "@gammyverse/shared";
import { onScreenPixel, smoothsArt, type ArtScale } from "./map2dPixels";
import { pixelBytes, type PixelPicture } from "./spritePixels";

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
type Frame = SpriteFrameResult & { missing: boolean;  spentMs: Record<Painter, number>; asked: Set<string>; middle: { x: number; y: number } };
let frame: Frame | null = null;
/** Pictures that take longer than one frame, half painted. */
const unfinished = new Map<string, Generator<void, unknown>>();

/** @param middle of the screen, in CSS pixels */
export function beginMap2dSpriteFrame(middle = { x: 0, y: 0 }): void { frame = { middle, missing: false, pending: false, moving: false, spentMs: { people: 0, things: 0 }, asked: new Set() }; }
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
  if (frame.spentMs[painter] >= FRAME_BUDGET_MS[painter]) { frame.pending = true; if (painter === "things") frame.missing = true; return undefined; }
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

/** How far a place on the screen is from its middle, where the own person is. */
export const pixelsFromMiddle = (x: number, y: number): number => (frame ? Math.hypot(x - frame.middle.x, y - frame.middle.y) : 0);

/** Says that the picture of a thing is not there yet. */
export function markMissing(): void { if (frame) frame.missing = true; }
/** Whether a thing had no picture since this was asked last. */
export function takeMissing(): boolean {
  const missing = frame?.missing ?? false;
  if (frame) frame.missing = false;
  return missing;
}

/** Says that something drawn in this frame moves by itself. */
export function markMoving(): void { if (frame) frame.moving = true; }

/** A canvas from 0xAARRGGBB pixels. */
export const paintCanvas = (width: number, height: number, pixelAt: (index: number) => number): HTMLCanvasElement => canvasOf(width, height, pixelBytes(width * height, pixelAt));
export const pictureOnCanvas = ({ width, height, originX, originY, bytes }: PixelPicture): Picture => ({ canvas: canvasOf(width, height, bytes), originX, originY });

function canvasOf(width: number, height: number, bytes: Uint8ClampedArray): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(width, height);
  image.data.set(bytes);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function blit(ctx: CanvasRenderingContext2D, image: Picture, x: number, y: number, p: ArtScale): void {
  const scale = p.pxPerM / ART_VOXELS_PER_M;
  ctx.imageSmoothingEnabled = smoothsArt(p);
  ctx.drawImage(image.canvas, onScreenPixel(p, x - image.originX * scale), onScreenPixel(p, y - image.originY * scale), onScreenPixel(p, image.canvas.width * scale), onScreenPixel(p, image.canvas.height * scale));
}
