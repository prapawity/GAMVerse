import { rgbHex } from "@gammyverse/shared";
import { MARKER } from "./map2dMarkers";
import { VOICE_RING } from "../proximityDome";
import type { DomeEntry } from "../proximityGroupShape";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const RING_COLOUR = rgbHex(VOICE_RING.colour);
const MIN_WIDTH_PX = 2;
const FULL_CIRCLE_RAD = Math.PI * 2;

/** The same dashed rings as in 3D: how far voices carry. Each dash lies on a slightly larger dark one. Your own group is drawn last. */
export function drawMap2dProximityDomes(ctx: CanvasRenderingContext2D, projection: Map2dProjection, entries: readonly DomeEntry[]): void {
  const [ringPx, dashPx, gapPx] = [VOICE_RING.widthM, VOICE_RING.dashM, VOICE_RING.gapM].map((metres) => metres * projection.pxPerM) as [number, number, number];
  const widthPx = Math.max(MIN_WIDTH_PX, ringPx), rimPx = Math.min(MARKER.rimPx, gapPx / 4);
  ctx.save();
  for (const { shape, own } of [...entries].sort((a, b) => Number(a.own) - Number(b.own))) {
    const center = worldToScreen(projection, shape);
    ctx.globalAlpha = own ? VOICE_RING.ownOpacity : VOICE_RING.otherOpacity;
    ctx.beginPath();
    ctx.arc(center.x, center.y, shape.radius * projection.pxPerM, 0, FULL_CIRCLE_RAD);
    for (const [colour, extra] of [[MARKER.rim, rimPx], [RING_COLOUR, 0]] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = widthPx + extra * 2;
      ctx.setLineDash([dashPx + extra * 2, gapPx - extra * 2]);
      ctx.lineDashOffset = extra;
      ctx.stroke();
    }
  }
  ctx.restore();
}
