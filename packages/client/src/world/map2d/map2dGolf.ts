import type { ActivitySnapshot, RoomLayoutProp } from "@gammyverse/shared";
import { golfAimPoints, golfDisplayPosition, type GolfAim } from "../activities/golfVisual";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
export function drawMap2dGolf(ctx: CanvasRenderingContext2D, p: Map2dProjection, props: readonly RoomLayoutProp[], states: readonly ActivitySnapshot[], nowMs: number, id: string | null = null, aim: GolfAim | null = null) {
  for (const state of states) {
    const game = state.golf, prop = game && props.find(q => q.id === state.propId);
    if (!game || !prop)
      continue;
    const c = Math.cos(prop.rotation), s = Math.sin(prop.rotation), screen = (v: {
      x: number;
      y: number;
      z: number;
    }) => worldToScreen(p, { x: prop.x + c * v.x + s * v.z, z: prop.z - s * v.x + c * v.z }, v.y);
    ctx.save();
    for (const [player, ball] of Object.entries(game.balls).sort(([a], [b]) => Number(a === id) - Number(b === id))) {
      if (ball.holed)
        continue;
      const q = screen(golfDisplayPosition(ball, nowMs));
      ctx.fillStyle = player === id ? '#fffce6' : '#ffd348';
      ctx.strokeStyle = '#142c37';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (player === id && aim?.propId === prop.id) {
        const [a, b] = golfAimPoints(ball.position, aim.yawRad, aim.power), from = screen(a), to = screen(b);
        ctx.strokeStyle = '#ffd348';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    ctx.restore();
  }
}
