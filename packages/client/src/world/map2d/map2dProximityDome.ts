import { VOICE_RING } from "../proximityDome";
import type { DomeEntry } from "../proximityGroupShape";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const RING_RGB = `${VOICE_RING.colour >> 16}, ${(VOICE_RING.colour >> 8) & 255}, ${VOICE_RING.colour & 255}`;
const MIN_WIDTH_PX = 2;
const FULL_CIRCLE_RAD = Math.PI * 2;

/** The same dashed rings as in 3D: how far voices carry. Your own group is drawn last. */
export function drawMap2dProximityDomes(ctx: CanvasRenderingContext2D, projection: Map2dProjection, entries: readonly DomeEntry[]): void {
  ctx.save();
  ctx.lineWidth = Math.max(MIN_WIDTH_PX, VOICE_RING.widthM * projection.pxPerM);
  ctx.setLineDash([VOICE_RING.dashM * projection.pxPerM, VOICE_RING.gapM * projection.pxPerM]);
  for (const { shape, own } of [...entries].sort((a, b) => Number(a.own) - Number(b.own))) {
    const center = worldToScreen(projection, shape);
    ctx.strokeStyle = `rgba(${RING_RGB}, ${own ? VOICE_RING.ownOpacity : VOICE_RING.otherOpacity})`;
    ctx.beginPath();
    ctx.arc(center.x, center.y, shape.radius * projection.pxPerM, 0, FULL_CIRCLE_RAD);
    ctx.stroke();
  }
  ctx.restore();
}
