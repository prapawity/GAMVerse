import type { RoomWallFinish } from "@gammyverse/shared";
import { PAINTERS, paintPanel, wallFinishCanvas, WALL_TEXTURE_TILE_M } from "../wallFinishTextures";

/** Below this zoom the pattern turns to noise, so walls keep their flat colour. */
const MIN_PATTERN_PX_PER_M = 10;
const WAINSCOT_HEIGHT_RATIO = 0.4;
const NATURAL_FINISH_ALPHA = 0.92;
const PAINTED_FINISH_ALPHA = 0.55;
const TILE_SOURCE_PX = 256;

const patternCache = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern>>();
function finishPattern(ctx: CanvasRenderingContext2D, key: string, canvas: HTMLCanvasElement): CanvasPattern | null {
  let byKey = patternCache.get(ctx);
  if (!byKey) patternCache.set(ctx, (byKey = new Map()));
  let pattern = byKey.get(key);
  if (!pattern) {
    pattern = ctx.createPattern(canvas, "repeat") ?? undefined;
    if (pattern) byKey.set(key, pattern);
  }
  return pattern ?? null;
}

function fillWithTile(ctx: CanvasRenderingContext2D, key: string, canvas: HTMLCanvasElement | null, x: number, y: number, w: number, h: number, pxPerM: number, heightRatio: number, alpha: number, blend: GlobalCompositeOperation) {
  if (!canvas) return;
  const pattern = finishPattern(ctx, key, canvas);
  if (!pattern) return;
  const scale = pxPerM * WALL_TEXTURE_TILE_M / TILE_SOURCE_PX;
  // Anchor the tile to the face's bottom-left so bricks line up along a wall.
  pattern.setTransform(new DOMMatrix([scale, 0, 0, scale * heightRatio, x, y + h]));
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.globalCompositeOperation = blend;
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/**
 * Paint the visible front face of a 2D wall with the same tile the 3D wall uses.
 * Natural finishes (brick, timber, stone) cover the base colour; painted ones
 * (plaster, tile) multiply over it so the room colour still shows.
 */
export function drawWallFinishFace(ctx: CanvasRenderingContext2D, finish: RoomWallFinish, x: number, y: number, w: number, h: number, pxPerM: number, heightRatio: number): void {
  if (pxPerM < MIN_PATTERN_PX_PER_M || w < 1 || h < 1) return;
  if (finish === "wainscot") {
    fillWithTile(ctx, "plaster", wallFinishCanvas("plaster", PAINTERS.plaster), x, y, w, h, pxPerM, heightRatio, PAINTED_FINISH_ALPHA, "multiply");
    const panelH = h * WAINSCOT_HEIGHT_RATIO;
    fillWithTile(ctx, "panel", wallFinishCanvas("panel", paintPanel), x, y + h - panelH, w, panelH, pxPerM, heightRatio, 1, "source-over");
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(x, y + h - panelH - 1, w, 2);
    return;
  }
  const natural = finish === "brick" || finish === "wood" || finish === "stone" || finish === "hull";
  fillWithTile(ctx, finish, wallFinishCanvas(finish, PAINTERS[finish]), x, y, w, h, pxPerM, heightRatio, natural ? NATURAL_FINISH_ALPHA : PAINTED_FINISH_ALPHA, natural ? "source-over" : "multiply");
}
