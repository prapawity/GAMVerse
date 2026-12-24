import { artModelDef, ART_VOXELS_PER_M, lightPoolOf, type LightPool, type RoomLayoutProp } from "@gammyverse/shared";
import { quarterTurn } from "./artSprites";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

const pools = new Map<string, { pool: LightPool; canvas: HTMLCanvasElement } | null>();

/** The light picture of a model, painted once. Null when it throws no light. */
function poolOf(asset: string) {
  const known = pools.get(asset);
  if (known !== undefined) return known;
  const def = artModelDef(asset), pool = def ? lightPoolOf(def) : null;
  if (!pool) { pools.set(asset, null); return null; }
  const canvas = document.createElement("canvas");
  canvas.width = pool.width; canvas.height = pool.height;
  const ctx = canvas.getContext("2d")!, image = ctx.createImageData(pool.width, pool.height);
  pool.alpha.forEach((alpha, i) => image.data.set([(pool.colour >> 16) & 255, (pool.colour >> 8) & 255, pool.colour & 255, Math.round(alpha * 255)], i * 4));
  ctx.putImageData(image, 0, 0);
  const made = { pool, canvas };
  pools.set(asset, made);
  return made;
}

/** Whether a prop throws light on the floor in the 2D view. Windows do so only on the wall that faces us. */
export function throwsLight(prop: Pick<RoomLayoutProp, "asset" | "rotation">): boolean {
  const light = poolOf(prop.asset);
  return Boolean(light && (light.pool.originY >= 0 || quarterTurn(prop.rotation) === 0));
}

export function drawPropLight(ctx: CanvasRenderingContext2D, p: Map2dProjection, prop: Pick<RoomLayoutProp, "asset" | "x" | "z">): void {
  const light = poolOf(prop.asset);
  if (!light) return;
  const { pool, canvas } = light, scale = p.pxPerM / ART_VOXELS_PER_M, place = worldToScreen(p, prop);
  ctx.imageSmoothingEnabled = scale < 1;
  ctx.drawImage(canvas, Math.round(place.x - pool.originX * scale), Math.round(place.y - pool.originY * scale), Math.round(pool.width * scale), Math.round(pool.height * scale));
}
