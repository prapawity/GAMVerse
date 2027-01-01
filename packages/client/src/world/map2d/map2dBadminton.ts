import { drawMap2dTennis } from "./map2dTennis";
import { drawMap2dPingpong } from "./map2dPingpong";
import type { ActivitySnapshot, RoomLayoutProp } from "@gammyverse/shared";
import { shuttleDisplayPosition, shuttleLandingPosition } from "../activities/badmintonVisual";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
/** Rally visuals use the same room clock and court coordinates in both views. */
export function drawMap2dBadminton(ctx: CanvasRenderingContext2D, p: Map2dProjection, props: readonly RoomLayoutProp[], states: readonly ActivitySnapshot[], nowMs: number, people: ReadonlyMap<string, { x:number; z:number; rotation:number }> = new Map()) {
  drawMap2dPingpong(ctx, p, props, states, nowMs);
  drawMap2dTennis(ctx, p, props, states, nowMs, people);
  for (const state of states) {
    const game = state.badminton; if (!game) continue;
    const prop = props.find(candidate => candidate.id === state.propId); if (!prop) continue;
    const point = game.rally ? shuttleDisplayPosition(game.shuttle, nowMs) : game.shuttle.position;
    const cosine = Math.cos(prop.rotation), sine = Math.sin(prop.rotation);
    const place = { x: prop.x + point.x * cosine + point.z * sine, z: prop.z - point.x * sine + point.z * cosine };
    const ground = worldToScreen(p, place), shown = worldToScreen(p, place, point.y);
    if (game.rally) {
      const target = shuttleLandingPosition(game.shuttle);
      const landing = worldToScreen(p, { x: prop.x + target.x * cosine + target.z * sine, z: prop.z - target.x * sine + target.z * cosine });
      ctx.save(); ctx.strokeStyle = "#17343d"; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(landing.x, landing.y, p.pxPerM * 0.45, p.pxPerM * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#ffd348"; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.fillStyle = "#18352a60"; ctx.beginPath(); ctx.ellipse(ground.x, ground.y, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#173337"; ctx.lineWidth = 2; ctx.fillStyle = "#fffdef"; ctx.beginPath(); ctx.moveTo(shown.x, shown.y + 3); ctx.lineTo(shown.x - 4, shown.y - 4); ctx.lineTo(shown.x + 4, shown.y - 4); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
}
