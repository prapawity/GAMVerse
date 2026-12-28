import { rgbHex } from "@gammyverse/shared";
import type { DomeEntry } from "../proximityGroupShape";
import { domeReachesRoom, type DomeRoom } from "../proximityDomeRooms";
import { PROXIMITY_DOME } from "../proximityDomeStyle";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const FULL_CIRCLE_RAD = Math.PI * 2;
/** A soft cap at 20% maximum opacity. Indoor footprints are cut out, including overlapping rooms. */
export function drawMap2dProximityDomes(ctx: CanvasRenderingContext2D, projection: Map2dProjection, entries: readonly DomeEntry[], rooms: readonly DomeRoom[] = []): void {
  for (const { shape, own } of [...entries].sort((a, b) => Number(a.own) - Number(b.own))) {
    ctx.save();
    for (const room of rooms) {
      if (!domeReachesRoom(shape, room)) continue;
      const corner = worldToScreen(projection, { x: room.x - room.width / 2, z: room.z - room.depth / 2 });
      ctx.beginPath();
      ctx.rect(0, 0, projection.widthPx, projection.heightPx);
      ctx.rect(corner.x, corner.y, room.width * projection.pxPerM, room.depth * projection.pxPerM);
      ctx.clip("evenodd");
    }
    const center = worldToScreen(projection, shape), radiusPx = shape.radius * projection.pxPerM;
    const gradient = ctx.createRadialGradient(center.x - radiusPx * .3, center.y - radiusPx * .35, 0, center.x, center.y, radiusPx);
    const colour = rgbHex(own ? PROXIMITY_DOME.ownColour : PROXIMITY_DOME.otherColour);
    gradient.addColorStop(0, "#f2fbff");
    gradient.addColorStop(.6, colour);
    gradient.addColorStop(1, colour);
    ctx.globalAlpha = PROXIMITY_DOME.opacity;
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(center.x, center.y, radiusPx, 0, FULL_CIRCLE_RAD);
    ctx.fill();
    ctx.restore();
  }
}
