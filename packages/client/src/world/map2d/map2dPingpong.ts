import type { ActivitySnapshot, RoomLayoutProp } from "@gammyverse/shared";
import { PINGPONG_TABLE_HEIGHT_M } from "@gammyverse/shared";
import { pingpongDisplayPosition, pingpongBouncePosition } from "../activities/pingpongVisual";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const BALL_RADIUS_PX = 4, OUTLINE_WIDTH_PX = 2, BOUNCE_RADIUS_M = 0.22;
export function drawMap2dPingpong(ctx: CanvasRenderingContext2D, p: Map2dProjection, props: readonly RoomLayoutProp[], states: readonly ActivitySnapshot[], nowMs: number) {
  for (const state of states) {
    const game = state.pingpong, prop = game && props.find(prop => prop.id === state.propId);
    if (!game || !prop) continue;
    const point = game.rally ? pingpongDisplayPosition(game.shuttle, nowMs) : game.shuttle.position;
    const c = Math.cos(prop.rotation), s = Math.sin(prop.rotation);
    const place = (v: { x: number; z: number }) => ({ x: prop.x + v.x * c + v.z * s, z: prop.z - v.x * s + v.z * c });
    const shown = worldToScreen(p, place(point), point.y), shadow = worldToScreen(p, place(point), PINGPONG_TABLE_HEIGHT_M);
    ctx.save();
    const bounce = game.rally && pingpongBouncePosition(game.shuttle);
    if (bounce) {
      const target = worldToScreen(p, place(bounce), bounce.y);
      ctx.beginPath(); ctx.ellipse(target.x, target.y, p.pxPerM * BOUNCE_RADIUS_M, p.pxPerM * BOUNCE_RADIUS_M * 0.7, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#17343d"; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = "#ffd348"; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = "#14332d70"; ctx.beginPath(); ctx.ellipse(shadow.x, shadow.y, BALL_RADIUS_PX, BALL_RADIUS_PX / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fffdef"; ctx.strokeStyle = "#17343d"; ctx.lineWidth = OUTLINE_WIDTH_PX; ctx.beginPath(); ctx.arc(shown.x, shown.y, BALL_RADIUS_PX, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
  }
}
