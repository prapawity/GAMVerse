import { ART_VOXELS_PER_M } from "@gammyverse/shared";
import { MAP2D_MAX_SCALE_PX_PER_M } from "./constants";

/**
 * How the pixels of the art meet the pixels of the screen. Everything else on the map counts in CSS pixels, of which a
 * screen may have 1.25, 1.5, 2 or more to each side (`dpr`).
 */
export type ArtScale = { pxPerM: number; dpr: number };

const WHOLE_TOLERANCE = 0.01;
/** Below this many screen pixels per art pixel, hard columns of different widths would be seen as stripes. */
const HARD_FROM = 2;

const screenPixels = ({ pxPerM, dpr }: ArtScale) => (pxPerM * dpr) / ART_VOXELS_PER_M;

/** The nearest whole pixel of the screen. */
export const onScreenPixel = ({ dpr }: Pick<ArtScale, "dpr">, valuePx: number): number => Math.round(valuePx * dpr) / dpr;

/** Whether pictures are averaged when they are drawn. Otherwise every art pixel keeps its hard edges. */
export function smoothsArt(scale: ArtScale): boolean {
  const size = screenPixels(scale);
  return size < HARD_FROM && (size < 1 - WHOLE_TOLERANCE || Math.abs(size - Math.round(size)) > WHOLE_TOLERANCE);
}

/** The most screen pixels per art pixel that fit below the largest zoom. */
const largestSize = (dpr: number) => Math.floor((MAP2D_MAX_SCALE_PX_PER_M * dpr) / ART_VOXELS_PER_M);
const scaleOfSize = (size: number, dpr: number) => (size * ART_VOXELS_PER_M) / dpr;
/** The largest zoom at which art pixels are even. Nothing zooms in further, or it would have to glide back. */
export const largestScale = (dpr: number): number => scaleOfSize(largestSize(dpr), dpr);

/** A smaller change of the zoom is a trembling finger, not a step. */
const STEP_FROM = 0.025;
/**
 * The nearest zoom at which every art pixel is the same whole number of screen pixels, and at least one step on from
 * `cameFrom`, so that no turn of the wheel is lost. Zoomed out so far that art is made smaller, every zoom is as good as the next.
 */
export function restingScale({ pxPerM, dpr }: ArtScale, cameFrom = pxPerM): number {
  const size = screenPixels({ pxPerM, dpr }), from = screenPixels({ pxPerM: cameFrom, dpr }), nearest = Math.round(size);
  if (size < 1 - WHOLE_TOLERANCE) return pxPerM;
  const wanted = size > from * (1 + STEP_FROM) ? Math.max(nearest, Math.floor(from + WHOLE_TOLERANCE) + 1)
    : size < from * (1 - STEP_FROM) ? Math.min(nearest, Math.ceil(from - WHOLE_TOLERANCE) - 1) : Math.round(from);
  return scaleOfSize(Math.max(1, Math.min(wanted, largestSize(dpr))), dpr);
}
