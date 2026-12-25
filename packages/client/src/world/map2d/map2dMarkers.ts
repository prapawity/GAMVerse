import { NAME_TAG } from "../people/personTag";

/**
 * Lines drawn on the map: rings, frames and crosses. A light line on a wider dark one is seen on every floor, because
 * one of the two always stands out from it.
 */
export const MARKER = { rim: NAME_TAG.ink, own: NAME_TAG.ownPaper, frame: "#ffffff", speaking: "#42c87b", rimPx: 2 } as const;

/** Strokes the current path as a marker. */
export function strokeMarker(ctx: CanvasRenderingContext2D, colour: string, widthPx: number): void {
  ctx.strokeStyle = MARKER.rim;
  ctx.lineWidth = widthPx + MARKER.rimPx * 2;
  ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.lineWidth = widthPx;
  ctx.stroke();
}
