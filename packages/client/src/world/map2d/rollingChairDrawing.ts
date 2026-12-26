import { CHAIR_ASSET, CHAIR_SEAT_M, chairYawRad } from "../people/chairSeat";
import { drawArt, drawSeatFront } from "./artSprites";
import type { Map2dPlayer } from "./map2dAvatarVisual";
import { drawMap2dAvatar } from "./map2dAvatarDrawing";
import type { AvatarPortraits } from "./avatarPortraits";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const CUSHION = { y: CHAIR_SEAT_M, z: 0 };

/** Paint the near armrest and back over the sitter, just like a chair in the room. */
export function drawRollingChair(ctx: CanvasRenderingContext2D, p: Map2dProjection, player: Map2dPlayer, portraits?: AvatarPortraits, nowMs?: number) {
  const base = worldToScreen(p, player, (player.renderElevationM ?? CHAIR_SEAT_M) - CHAIR_SEAT_M);
  const place = { ...base, rotationRad: chairYawRad(player.rotation), pxPerM: p.pxPerM, dpr: p.dpr };
  drawArt(ctx, CHAIR_ASSET, place);
  drawMap2dAvatar(ctx, p, player, portraits, undefined, nowMs);
  drawSeatFront(ctx, CHAIR_ASSET, CUSHION, place);
}
