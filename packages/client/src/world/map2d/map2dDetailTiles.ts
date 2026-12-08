import type { RoomLayout } from "@gammyverse/shared";
import type { Map2dProjection } from "./map2dProjection";
import { drawMap2dStaticDetail } from "./map2dStaticDrawing";

// The whole-map static bitmap is capped at 4096 px, about 22 px/m on a 182 m office, so at play zoom (64 px/m) floors
// and room shading were upscaled and blurry. These tiles redraw the floor layer at the real zoom for the area on
// screen, a few tiles per frame, and keep them for reuse; the blurry bitmap shows underneath until a tile is ready.
const TILE_PX = 512;
// One tile per frame: each build redraws the floor layer clipped to the tile, so more would bring back walking hitches.
const BUILD_PER_FRAME = 1;
const CACHE_LIMIT = 96;
/** Tiles are drawn at a rounded zoom and scaled by the small remainder, so smooth zooming does not rebuild every step. */
const ZOOM_BUCKET_PX_PER_M = 4;
const ZOOM_SETTLE_MS = 180;

export type TileIndex = { tx: number; tz: number };

/** Tiles (in tile units at `pxPerM`) covering the screen. */
export function visibleTiles(p: Pick<Map2dProjection, "center" | "widthPx" | "heightPx">, pxPerM: number): TileIndex[] {
  const halfW = p.widthPx / 2, halfH = p.heightPx / 2;
  const x0 = Math.floor((p.center.x * pxPerM - halfW) / TILE_PX), x1 = Math.floor((p.center.x * pxPerM + halfW) / TILE_PX);
  const z0 = Math.floor((p.center.z * pxPerM - halfH) / TILE_PX), z1 = Math.floor((p.center.z * pxPerM + halfH) / TILE_PX);
  const tiles: TileIndex[] = [];
  for (let tz = z0; tz <= z1; tz += 1) for (let tx = x0; tx <= x1; tx += 1) tiles.push({ tx, tz });
  return tiles;
}

export function tileZoom(pxPerM: number) {
  return Math.max(ZOOM_BUCKET_PX_PER_M, Math.round(pxPerM / ZOOM_BUCKET_PX_PER_M) * ZOOM_BUCKET_PX_PER_M);
}

export class Map2dDetailTiles {
  private readonly cache = new Map<string, HTMLCanvasElement>();
  private contentKey = "";
  private previousZoom: number | undefined;
  private zoomChangedAtMs = Number.NEGATIVE_INFINITY;

  draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout, contentKey: string, nowMs: number) {
    if (contentKey !== this.contentKey) { this.cache.clear(); this.contentKey = contentKey; }
    if (this.previousZoom !== undefined && this.previousZoom !== p.pxPerM) this.zoomChangedAtMs = nowMs;
    this.previousZoom = p.pxPerM;
    const zoom = tileZoom(p.pxPerM);
    const factor = p.pxPerM / zoom;
    let built = 0;
    let pending = false;
    // Tile coordinates at the bucket zoom, for the area the screen covers at the real zoom.
    const reach = { center: p.center, widthPx: p.widthPx / factor, heightPx: p.heightPx / factor };
    for (const { tx, tz } of visibleTiles(reach, zoom)) {
      const key = `${zoom}:${tx}:${tz}`;
      let tile = this.cache.get(key);
      if (!tile) {
        if (nowMs - this.zoomChangedAtMs < ZOOM_SETTLE_MS || built >= BUILD_PER_FRAME) { pending = true; continue; }
        built += 1;
        tile = this.build(layout, zoom, tx, tz);
        if (this.cache.size >= CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value!);
        this.cache.set(key, tile);
      }
      const left = p.widthPx / 2 + (tx * TILE_PX / zoom - p.center.x) * p.pxPerM;
      const top = p.heightPx / 2 + (tz * TILE_PX / zoom - p.center.z) * p.pxPerM;
      ctx.drawImage(tile, Math.round(left), Math.round(top), Math.ceil(TILE_PX * factor), Math.ceil(TILE_PX * factor));
    }
    return built > 0 || pending;
  }

  private build(layout: RoomLayout, zoom: number, tx: number, tz: number) {
    const canvas = document.createElement("canvas");
    canvas.width = TILE_PX;
    canvas.height = TILE_PX;
    const ctx = canvas.getContext("2d");
    if (ctx) drawMap2dStaticDetail(ctx, { center: { x: (tx + 0.5) * TILE_PX / zoom, z: (tz + 0.5) * TILE_PX / zoom }, pxPerM: zoom, widthPx: TILE_PX, heightPx: TILE_PX, dpr: 1 }, layout);
    return canvas;
  }

  dispose() { this.cache.clear(); }
}
