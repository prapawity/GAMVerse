import { ART_VOXELS_PER_M, GROUND_TILE_M, GROUND_TILE_PX, groundOverviewSize, type GroundPlan } from "@gammyverse/shared";
import type { GroundPicture, GroundSource } from "../surfaces/groundJobs";
import { GroundPictures } from "../surfaces/groundPictures";
import { screenToWorld, worldToScreen, type Map2dProjection } from "./map2dProjection";

/** Sharp pictures are used from this zoom on; below it the small picture of the whole map is sharp enough. */
const SHARP_FROM_PX_PER_M = 14;
const OVERVIEW_PX_PER_M = 8, LARGE_MAP_OVERVIEW_PX_PER_M = 3, LARGE_MAP_M2 = 9000;
/** 256 KB each. A large screen shows about 30. */
const MAX_TILES = 160;

type Tile = { canvas: HTMLCanvasElement; plan: GroundPlan };

export function putPicture(canvas: HTMLCanvasElement, picture: GroundPicture): void {
  canvas.getContext("2d")?.putImageData(new ImageData(picture, canvas.width, canvas.height), 0, 0);
}
const newCanvas = (width: number, height: number) => { const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height; return canvas; };

const sameGround = (a: GroundSource, b: GroundSource) => a.ground === b.ground && a.floors === b.floors && a.walls === b.walls && a.doors === b.doors && a.dimensions === b.dimensions;

function tileGrid(plan: GroundPlan) {
  const west = plan.widthPx / ART_VOXELS_PER_M / 2, north = plan.depthPx / ART_VOXELS_PER_M / 2;
  return { west, north, column: (x: number) => Math.floor((x + west) / GROUND_TILE_M), row: (z: number) => Math.floor((z + north) / GROUND_TILE_M) };
}

/** The painted ground of a map in the 2D view. Pictures near the middle of the screen are ordered first. */
export class Map2dGround {
  private readonly pictures = new GroundPictures("map");
  private source: GroundSource | null = null;
  private plan: GroundPlan | null = null;
  private tiles = new Map<string, Tile>();
  private readonly ordered = new Set<string>();
  private overview: { canvas: HTMLCanvasElement; plan: GroundPlan; painted: boolean } | null = null;

  /** Draws the ground. True while some of it still has to be painted: draw again next frame. */
  draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: GroundSource): boolean {
    if (!this.source || !this.plan || !sameGround(this.source, layout)) { this.source = layout; this.plan = this.pictures.show(layout); this.ordered.clear(); }
    this.pictures.startFrame();
    const plan = this.plan, pendingOverview = this.drawOverview(ctx, p, plan);
    return (p.pxPerM >= SHARP_FROM_PX_PER_M && this.drawTiles(ctx, p, plan)) || pendingOverview;
  }

  private drawOverview(ctx: CanvasRenderingContext2D, p: Map2dProjection, plan: GroundPlan): boolean {
    const widthM = plan.widthPx / ART_VOXELS_PER_M, depthM = plan.depthPx / ART_VOXELS_PER_M;
    if (this.overview?.plan !== plan) {
      const pxPerM = widthM * depthM > LARGE_MAP_M2 ? LARGE_MAP_OVERVIEW_PX_PER_M : OVERVIEW_PX_PER_M, size = groundOverviewSize(plan, pxPerM);
      // After an edit the old picture stays until the new one is ready.
      const canvas = this.overview && this.overview.canvas.width === size.width && this.overview.canvas.height === size.height ? this.overview.canvas : newCanvas(size.width, size.height);
      const overview = { canvas, plan, painted: false as boolean };
      this.overview = overview;
      this.pictures.order({ kind: "overview", pxPerM }, (picture) => { putPicture(canvas, picture); overview.painted = true; });
    }
    const { canvas, painted } = this.overview!;
    ctx.fillStyle = `#${plan.ground(0, 0).toString(16).padStart(6, "0")}`;
    ctx.fillRect(0, 0, p.widthPx, p.heightPx);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(canvas, p.widthPx / 2 - (p.center.x + widthM / 2) * p.pxPerM, p.heightPx / 2 - (p.center.z + depthM / 2) * p.pxPerM, widthM * p.pxPerM, depthM * p.pxPerM);
    return !painted;
  }

  private drawTiles(ctx: CanvasRenderingContext2D, p: Map2dProjection, plan: GroundPlan): boolean {
    const { west, north, column, row } = tileGrid(plan), start = screenToWorld(p, { x: 0, y: 0 }), end = screenToWorld(p, { x: p.widthPx, y: p.heightPx });
    const middle = { x: (p.center.x + west) / GROUND_TILE_M - 0.5, z: (p.center.z + north) / GROUND_TILE_M - 0.5 };
    const wanted: { column: number; row: number; away: number }[] = [];
    for (let tz = row(start.z); tz <= row(end.z); tz += 1) for (let tx = column(start.x); tx <= column(end.x); tx += 1) wanted.push({ column: tx, row: tz, away: Math.hypot(tx - middle.x, tz - middle.z) });
    wanted.sort((a, b) => a.away - b.away);
    let pending = false;
    ctx.imageSmoothingEnabled = p.pxPerM < ART_VOXELS_PER_M;
    for (const place of wanted) {
      const key = `${place.column}:${place.row}`;
      if (this.tiles.get(key)?.plan !== plan) { this.order(key, plan, place.column, place.row); pending ||= this.tiles.get(key)?.plan !== plan; }
      const tile = this.tiles.get(key);
      if (!tile) continue;
      // Used last, dropped last.
      this.tiles.delete(key); this.tiles.set(key, tile);
      this.blit(ctx, p, plan, tile, place.column, place.row);
    }
    while (this.tiles.size > Math.max(MAX_TILES, wanted.length)) this.tiles.delete(this.tiles.keys().next().value!);
    return pending;
  }

  private order(key: string, plan: GroundPlan, column: number, row: number): void {
    if (this.ordered.has(key) || !this.pictures.mayOrder) return;
    this.ordered.add(key);
    this.pictures.order({ kind: "tile", column, row }, (picture) => {
      this.ordered.delete(key);
      const canvas = this.tiles.get(key)?.canvas ?? newCanvas(GROUND_TILE_PX, GROUND_TILE_PX);
      putPicture(canvas, picture);
      this.tiles.set(key, { canvas, plan });
    });
  }

  private blit(ctx: CanvasRenderingContext2D, p: Map2dProjection, plan: GroundPlan, tile: Tile, column: number, row: number): void {
    const { west, north } = tileGrid(plan), left = (index: number) => Math.round(p.widthPx / 2 + (index * GROUND_TILE_M - west - p.center.x) * p.pxPerM), top = (index: number) => Math.round(p.heightPx / 2 + (index * GROUND_TILE_M - north - p.center.z) * p.pxPerM);
    const x = left(column), y = top(row);
    ctx.drawImage(tile.canvas, x, y, left(column + 1) - x, top(row + 1) - y);
  }

  /** Draws a part of the pictures again, over whatever stands behind a hill. Metres as drawn, without heights. */
  drawPart(ctx: CanvasRenderingContext2D, p: Map2dProjection, area: { left: number; right: number; far: number; near: number }): void {
    const plan = this.plan;
    if (!plan || p.pxPerM < SHARP_FROM_PX_PER_M) return;
    const flat = { ...p, heightAt: undefined }, start = worldToScreen(flat, { x: area.left, z: area.far }), end = worldToScreen(flat, { x: area.right, z: area.near }), { column, row } = tileGrid(plan);
    ctx.save();
    ctx.beginPath();
    ctx.rect(start.x, start.y, end.x - start.x, end.y - start.y);
    ctx.clip();
    ctx.imageSmoothingEnabled = p.pxPerM < ART_VOXELS_PER_M;
    for (let tz = row(area.far); tz <= row(area.near); tz += 1) for (let tx = column(area.left); tx <= column(area.right); tx += 1) {
      const tile = this.tiles.get(`${tx}:${tz}`);
      if (tile) this.blit(ctx, p, plan, tile, tx, tz);
    }
    ctx.restore();
  }

  dispose(): void { this.pictures.dispose(); this.tiles.clear(); this.ordered.clear(); this.overview = null; this.source = null; this.plan = null; }
}
