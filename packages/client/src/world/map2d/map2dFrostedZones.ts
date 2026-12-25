import type { RoomLayoutZone } from "@gammyverse/shared";
import { onLevelOf, worldToScreen, type Map2dProjection } from "./map2dProjection";

/** Blur radius in CSS px for locked rooms seen from outside. */
export const MAP2D_FROST_BLUR_PX = 7;
const MAP2D_FROST_TINT = "rgba(239, 233, 255, 0.38)";
const MAP2D_FROST_EDGE = "rgba(255, 255, 255, 0.7)";
/** Rooms are drawn with walls rising above their floor; extend the frost up to cover them. */
const MAP2D_FROST_WALL_HEIGHT_M = 2.5;

export type ScreenRect = { x: number; y: number; width: number; height: number };

/** Screen rectangle (CSS px) a frosted zone covers, clipped to the viewport; null when off screen. */
export function map2dFrostRect(projection: Map2dProjection, zone: RoomLayoutZone): ScreenRect | null {
  projection = onLevelOf(projection, zone);
  const topLeft = worldToScreen(projection, { x: zone.x - zone.width / 2, z: zone.z - zone.depth / 2 });
  const bottomRight = worldToScreen(projection, { x: zone.x + zone.width / 2, z: zone.z + zone.depth / 2 });
  const left = Math.max(0, Math.min(topLeft.x, bottomRight.x));
  const right = Math.min(projection.widthPx, Math.max(topLeft.x, bottomRight.x));
  const top = Math.max(0, Math.min(topLeft.y, bottomRight.y) - MAP2D_FROST_WALL_HEIGHT_M * projection.pxPerM * 0.5);
  const bottom = Math.min(projection.heightPx, Math.max(topLeft.y, bottomRight.y));
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Blur what is already drawn inside each locked room, then tint it like frosted glass. */
export function drawMap2dFrostedZones(ctx: CanvasRenderingContext2D, projection: Map2dProjection, zones: readonly RoomLayoutZone[]): void {
  if (zones.length === 0) return;
  const { dpr } = projection;
  for (const zone of zones) {
    const rect = map2dFrostRect(projection, zone);
    if (!rect) continue;
    const sx = Math.floor(rect.x * dpr);
    const sy = Math.floor(rect.y * dpr);
    const sw = Math.ceil(rect.width * dpr);
    const sh = Math.ceil(rect.height * dpr);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();
    ctx.filter = `blur(${MAP2D_FROST_BLUR_PX * dpr}px)`;
    ctx.drawImage(ctx.canvas, sx, sy, sw, sh, sx, sy, sw, sh);
    ctx.filter = "none";
    ctx.fillStyle = MAP2D_FROST_TINT;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = MAP2D_FROST_EDGE;
    ctx.lineWidth = dpr;
    ctx.strokeRect(sx + dpr / 2, sy + dpr / 2, sw - dpr, sh - dpr);
    ctx.restore();
  }
}
