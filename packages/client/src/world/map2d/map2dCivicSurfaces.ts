import type { RoomLayoutProp } from "@gammyverse/shared";

/** Match the real water, stone and timber ground props instead of the generic green fallback. */
export function drawCivicSurface(ctx: CanvasRenderingContext2D, prop: RoomLayoutProp, widthPx: number, depthPx: number): boolean {
  const color = prop.asset === "civic-park-water" ? "#4da5b8"
    : prop.asset === "civic-park-path" ? "#e0d5bb"
    : prop.asset === "civic-park-bridge" ? "#b28d69" : null;
  if (!color) return false;
  ctx.fillStyle = color;
  ctx.fillRect(-widthPx / 2, -depthPx / 2, widthPx, depthPx);
  if (prop.asset === "civic-park-water") {
    ctx.strokeStyle = "#c5d4b7";
    ctx.lineWidth = Math.max(1, Math.min(widthPx, depthPx) * 0.025);
    ctx.strokeRect(-widthPx / 2, -depthPx / 2, widthPx, depthPx);
  } else if (prop.asset === "civic-park-bridge" && depthPx >= 8) {
    ctx.fillStyle = "#947455";
    for (let i = 1; i < 4; i++) ctx.fillRect(-widthPx / 2, -depthPx / 2 + depthPx * i / 4, widthPx, Math.max(1, depthPx * 0.025));
  }
  return true;
}
