import { ART_VOXELS_PER_M, GROUND_TILE_M, GROUND_TILE_PX, groundOverviewSize, paintGroundOverview, paintGroundTile, planGround, type GroundPlan, type RoomLayout } from "@gammyverse/shared";
import { screenToWorld, type Map2dProjection } from "./map2dProjection";

/** Sharp pictures are used from this zoom on; below it the small picture of the whole map is sharp enough. */
const SHARP_FROM_PX_PER_M = 14;
const OVERVIEW_PX_PER_M = 8, LARGE_MAP_OVERVIEW_PX_PER_M = 3, LARGE_MAP_M2 = 9000;
const OVERVIEW_ROWS_PER_STEP = 24;
/** Painting time per frame. A picture of 8 × 8 m takes one to five milliseconds. */
const FRAME_BUDGET_MS = 5;
/** 256 KB each. A large screen shows about 30. */
const MAX_TILES = 160;

type Tile = { canvas: HTMLCanvasElement; plan: GroundPlan };

export function putPixels(canvas: HTMLCanvasElement, pixels: Uint32Array, width: number, height: number, top = 0): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const image = ctx.createImageData(width, height), data = image.data;
  for (let i = 0; i < pixels.length; i += 1) { const colour = pixels[i]!; data[i * 4] = colour >> 16; data[i * 4 + 1] = (colour >> 8) & 255; data[i * 4 + 2] = colour & 255; data[i * 4 + 3] = 255; }
  ctx.putImageData(image, 0, top);
}
const newCanvas = (width: number, height: number) => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; return canvas; };

type GroundSource = Pick<RoomLayout, "dimensions" | "ground" | "floors" | "walls" | "doors">;
const sameGround = (a: GroundSource, b: GroundSource) => a.ground === b.ground && a.floors === b.floors && a.walls === b.walls && a.doors === b.doors && a.dimensions === b.dimensions;

/** The painted ground of a map in the 2D view. Pictures are painted near the middle of the screen first, a few per frame. */
export class Map2dGround {
  private source: GroundSource | null = null;
  private plan: GroundPlan | null = null;
  private tiles = new Map<string, Tile>();
  private overview: { canvas: HTMLCanvasElement; plan: GroundPlan; pxPerM: number; rows: number } | null = null;

  /** Draws the ground. True while some of it still has to be painted: draw again next frame. */
  draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: GroundSource): boolean {
    if (!this.source || !this.plan || !sameGround(this.source, layout)) { this.source = layout; this.plan = planGround(layout); }
    const plan = this.plan, startedAt = performance.now(), withinBudget = () => performance.now() - startedAt < FRAME_BUDGET_MS;
    const pendingOverview = this.drawOverview(ctx, p, plan, withinBudget);
    return (p.pxPerM >= SHARP_FROM_PX_PER_M && this.drawTiles(ctx, p, plan, withinBudget)) || pendingOverview;
  }

  private drawOverview(ctx: CanvasRenderingContext2D, p: Map2dProjection, plan: GroundPlan, withinBudget: () => boolean): boolean {
    const widthM = plan.widthPx / ART_VOXELS_PER_M, depthM = plan.depthPx / ART_VOXELS_PER_M;
    if (this.overview?.plan !== plan) {
      const pxPerM = widthM * depthM > LARGE_MAP_M2 ? LARGE_MAP_OVERVIEW_PX_PER_M : OVERVIEW_PX_PER_M, size = groundOverviewSize(plan, pxPerM);
      // After an edit the old picture stays until its rows are painted over.
      const canvas = this.overview && this.overview.canvas.width === size.width && this.overview.canvas.height === size.height ? this.overview.canvas : newCanvas(size.width, size.height);
      this.overview = { canvas, plan, pxPerM, rows: 0 };
    }
    const overview = this.overview!, { canvas } = overview;
    do {
      if (overview.rows >= canvas.height) break;
      const to = Math.min(canvas.height, overview.rows + OVERVIEW_ROWS_PER_STEP), part = paintGroundOverview(plan, overview.pxPerM, overview.rows, to);
      putPixels(canvas, part.pixels, part.width, part.height, overview.rows);
      overview.rows = to;
    } while (withinBudget());
    ctx.fillStyle = `#${plan.ground(0, 0).toString(16).padStart(6, "0")}`;
    ctx.fillRect(0, 0, p.widthPx, p.heightPx);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(canvas, p.widthPx / 2 - (p.center.x + widthM / 2) * p.pxPerM, p.heightPx / 2 - (p.center.z + depthM / 2) * p.pxPerM, widthM * p.pxPerM, depthM * p.pxPerM);
    return overview.rows < canvas.height;
  }

  private drawTiles(ctx: CanvasRenderingContext2D, p: Map2dProjection, plan: GroundPlan, withinBudget: () => boolean): boolean {
    const west = plan.widthPx / ART_VOXELS_PER_M / 2, north = plan.depthPx / ART_VOXELS_PER_M / 2, start = screenToWorld(p, { x: 0, y: 0 }), end = screenToWorld(p, { x: p.widthPx, y: p.heightPx });
    const column = (x: number) => Math.floor((x + west) / GROUND_TILE_M), row = (z: number) => Math.floor((z + north) / GROUND_TILE_M);
    const middle = { x: (p.center.x + west) / GROUND_TILE_M - 0.5, z: (p.center.z + north) / GROUND_TILE_M - 0.5 };
    const wanted: { column: number; row: number; away: number }[] = [];
    for (let tz = row(start.z); tz <= row(end.z); tz += 1) for (let tx = column(start.x); tx <= column(end.x); tx += 1) wanted.push({ column: tx, row: tz, away: Math.hypot(tx - middle.x, tz - middle.z) });
    wanted.sort((a, b) => a.away - b.away);
    let pending = false;
    const left = (index: number) => Math.round(p.widthPx / 2 + (index * GROUND_TILE_M - west - p.center.x) * p.pxPerM), top = (index: number) => Math.round(p.heightPx / 2 + (index * GROUND_TILE_M - north - p.center.z) * p.pxPerM);
    ctx.imageSmoothingEnabled = p.pxPerM < ART_VOXELS_PER_M;
    for (const place of wanted) {
      const key = `${place.column}:${place.row}`;
      let tile = this.tiles.get(key);
      if (tile?.plan !== plan) {
        if (withinBudget()) tile = this.paint(key, plan, place.column, place.row, tile?.canvas); else pending = true;
      }
      if (!tile) continue;
      // Used last, dropped last.
      this.tiles.delete(key); this.tiles.set(key, tile);
      const x = left(place.column), y = top(place.row);
      ctx.drawImage(tile.canvas, x, y, left(place.column + 1) - x, top(place.row + 1) - y);
    }
    while (this.tiles.size > Math.max(MAX_TILES, wanted.length)) this.tiles.delete(this.tiles.keys().next().value!);
    return pending;
  }

  private paint(key: string, plan: GroundPlan, column: number, row: number, reuse?: HTMLCanvasElement): Tile {
    const canvas = reuse ?? newCanvas(GROUND_TILE_PX, GROUND_TILE_PX);
    putPixels(canvas, paintGroundTile(plan, column, row), GROUND_TILE_PX, GROUND_TILE_PX);
    const tile = { canvas, plan };
    this.tiles.set(key, tile);
    return tile;
  }

  dispose(): void { this.tiles.clear(); this.overview = null; this.source = null; this.plan = null; }
}
