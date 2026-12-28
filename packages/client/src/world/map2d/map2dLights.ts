import { artCanvas } from "./artCanvas";
import { artModelDef, lightPoolOf, type RoomLayoutProp } from "@gammyverse/shared";
import { quarterTurn, reachOf, type ArtReach } from "./artSprites";
import { blit, type Picture } from "./spriteCanvas";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const pools = new Map<string, Picture | null>();

/** The light picture of a model, painted once. Null when it throws no light. */
function poolOf(asset: string) {
  const known = pools.get(asset);
  if (known !== undefined) return known;
  const def = artModelDef(asset), pool = def ? lightPoolOf(def) : null;
  if (!pool) { pools.set(asset, null); return null; }
  const canvas = artCanvas();
  canvas.width = pool.width; canvas.height = pool.height;
  const ctx = canvas.getContext("2d")!, image = ctx.createImageData(pool.width, pool.height);
  pool.alpha.forEach((alpha, i) => image.data.set([(pool.colour >> 16) & 255, (pool.colour >> 8) & 255, pool.colour & 255, Math.round(alpha * 255)], i * 4));
  ctx.putImageData(image, 0, 0);
  const made = { canvas, originX: pool.originX, originY: pool.originY };
  pools.set(asset, made);
  return made;
}

/** Whether a prop throws light on the floor in the 2D view. Windows do so only on the wall that faces us. */
export function throwsLight(prop: Pick<RoomLayoutProp, "asset" | "rotation">): boolean {
  const light = poolOf(prop.asset);
  return Boolean(light && (light.originY >= 0 || quarterTurn(prop.rotation) === 0));
}

/** How far the light of a prop reaches around it, in metres. */
export function lightReach(asset: string): ArtReach | undefined {
  const light = poolOf(asset);
  return light ? reachOf([light]) : undefined;
}

export function drawPropLight(ctx: CanvasRenderingContext2D, p: Map2dProjection, prop: Pick<RoomLayoutProp, "asset" | "x" | "z">): void {
  const light = poolOf(prop.asset);
  if (!light) return;
  const { x, y } = worldToScreen(p, prop);
  blit(ctx, light, x, y, p);
}
