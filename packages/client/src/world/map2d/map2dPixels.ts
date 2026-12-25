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

/** From this share of the way on a zoom goes to the next resting place, otherwise back to the last one. */
const GO_ON_FROM = 0.15;
/**
 * The zoom at which every art pixel is the same whole number of screen pixels, near `pxPerM` and in the direction in
 * which it moved from `cameFrom`. Zoomed out so far that art is made smaller, every zoom is as good as the next.
 */
export function restingScale({ pxPerM, dpr }: ArtScale, cameFrom = pxPerM): number {
  const size = screenPixels({ pxPerM, dpr }), low = Math.floor(size + WHOLE_TOLERANCE), high = Math.ceil(size - WHOLE_TOLERANCE);
  if (size < 1 - WHOLE_TOLERANCE) return pxPerM;
  const wanted = pxPerM > cameFrom ? (size - low >= GO_ON_FROM ? high : low) : pxPerM < cameFrom ? (high - size >= GO_ON_FROM ? low : high) : Math.round(size);
  return (Math.max(1, Math.min(wanted, Math.floor((MAP2D_MAX_SCALE_PX_PER_M * dpr) / ART_VOXELS_PER_M))) * ART_VOXELS_PER_M) / dpr;
}
