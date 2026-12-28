import { ART_VOXELS_PER_M, GROUND_TILE_M, GROUND_TILE_PX, groundOverviewSize, rgbHex, type GroundPlan } from "@gammyverse/shared";
import type { GroundPicture, GroundSource } from "../surfaces/groundJobs";
import { GroundPictures } from "../surfaces/groundPictures";
import { stretchesAcross, SURROUNDINGS_M, withSurroundings } from "./groundBeyond";
import { onScreenPixel, smoothsArt } from "./map2dPixels";
import { screenToWorld, type Map2dProjection } from "./map2dProjection";

/** Sharp pictures are used from this zoom on; below it one small picture of the whole map is enough. */
const SHARP_FROM_PX_PER_M = 14;
const MAX_OVERVIEW_PX_PER_M = 8, MAX_OVERVIEW_PIXELS = 2_200_000;
/** The small picture is painted in pieces. One of them takes about as long as one sharp picture. */
const PIECE_PIXELS = 16_384;
/** 256 KB each. A large screen shows about 30. */
const MAX_TILES = 160;

type Tile = { canvas: HTMLCanvasElement; plan: GroundPlan };
/** A part of the small picture, and the middle of that part on the map. */
export type OverviewPiece = { rows: readonly [from: number, to: number]; columns: readonly [from: number, to: number]; x: number; z: number; beyond: boolean };
/** The pieces that are not ordered yet, and how many are not painted yet. */
type Overview = Tile & { pxPerM: number; pieces: OverviewPiece[]; missing: number };

/** Puts a picture on the canvas. It is as wide as the canvas, or `width`. */
export function putPicture(canvas: HTMLCanvasElement, picture: GroundPicture, left = 0, top = 0, width = canvas.width): void {
  canvas.getContext("2d")?.putImageData(new ImageData(picture, width), left, top);
}

/** Cuts the small picture of a map with its surroundings into pieces that are either on the map or beyond its border. */
export function overviewPieces(width: number, height: number, pxPerM: number): OverviewPiece[] {
  const border = Math.floor(SURROUNDINGS_M * pxPerM), cuts = (size: number) => [0, border, size - border, size], across = cuts(width), down = cuts(height), pieces: OverviewPiece[] = [];
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) {
    const columns = [across[i]!, across[i + 1]!] as const, high = Math.max(1, Math.ceil(PIECE_PIXELS / (columns[1] - columns[0])));
    for (let from = down[j]!; from < down[j + 1]!; from += high) {
      const rows = [from, Math.min(down[j + 1]!, from + high)] as const;
      pieces.push({ rows, columns, x: ((columns[0] + columns[1]) / 2 - width / 2) / pxPerM, z: ((rows[0] + rows[1]) / 2 - height / 2) / pxPerM, beyond: i !== 1 || j !== 1 });
    }
  }
  return pieces;
}
/** Takes out the piece to paint next: the map before what is beyond its border, and near the middle of the view first. */
export function takeNextPiece(pieces: OverviewPiece[], middle: { x: number; z: number }): OverviewPiece | undefined {
  const away = ({ x, z }: OverviewPiece) => Math.hypot(x - middle.x, z - middle.z);
  let best = 0;
  pieces.forEach((piece, i) => { const known = pieces[best]!; if (piece.beyond === known.beyond ? away(piece) < away(known) : known.beyond) best = i; });
  return pieces.splice(best, 1)[0];
}
/** The small picture is as sharp as its size allows: at most 9 MB. */
export const overviewPxPerM = (widthM: number, depthM: number) => Math.min(MAX_OVERVIEW_PX_PER_M, Math.sqrt(MAX_OVERVIEW_PIXELS / (widthM * depthM)));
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
  private overview: Overview | null = null;

  /** Read-only until the next edit. Never expose an overview still being filled. */
  get completedOverview(): HTMLCanvasElement | null {
    return this.overview?.plan === this.plan && this.overview?.missing === 0 ? this.overview.canvas : null;
  }

  /** Draws the ground. True while some of it still has to be painted: draw again next frame. */
  draw(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: GroundSource): boolean {
    if (!this.source || !this.plan || !sameGround(this.source, layout)) { this.source = layout; this.plan = this.pictures.show(withSurroundings(layout)); this.ordered.clear(); }
    this.pictures.startFrame();
    this.drawOverview(ctx, p, this.plan);
    const pending = p.pxPerM >= SHARP_FROM_PX_PER_M && this.drawTiles(ctx, p, this.plan);
    // The sharp squares on the screen come first, because the picture of a large map takes longer than all of them.
    return pending || this.orderOverview(this.plan, p.center);
  }

  /** Orders the small picture piece by piece, so that a large map does not hold up the page. True until it is complete. */
  private orderOverview(plan: GroundPlan, middle: { x: number; z: number }): boolean {
    if (this.overview?.plan !== plan) {
      const pxPerM = overviewPxPerM(plan.widthPx / ART_VOXELS_PER_M, plan.depthPx / ART_VOXELS_PER_M), { width, height } = groundOverviewSize(plan, pxPerM), known = this.overview?.canvas;
      // After an edit the new pieces replace those of the old picture.
      this.overview = { canvas: known?.width === width && known.height === height ? known : newCanvas(width, height), plan, pxPerM, pieces: overviewPieces(width, height, pxPerM), missing: width * height };
    }
    const overview = this.overview, { canvas, pxPerM, pieces, missing } = overview;
    while (pieces.length && this.pictures.mayOrder) {
      const { rows, columns } = takeNextPiece(pieces, middle)!, width = columns[1] - columns[0];
      this.pictures.order({ kind: "overview", pxPerM, rows, columns }, (picture) => { putPicture(canvas, picture, columns[0], rows[0], width); overview.missing -= width * (rows[1] - rows[0]); });
    }
    // Pieces that come at once, without the painting thread, are not on the screen yet either.
    return missing > 0;
  }

  private drawOverview(ctx: CanvasRenderingContext2D, p: Map2dProjection, plan: GroundPlan): void {
    ctx.fillStyle = rgbHex(plan.ground(0, 0));
    ctx.fillRect(0, 0, p.widthPx, p.heightPx);
    if (!this.overview) return;
    const widthM = plan.widthPx / ART_VOXELS_PER_M, depthM = plan.depthPx / ART_VOXELS_PER_M;
    ctx.imageSmoothingEnabled = true;
    const { canvas } = this.overview, left = p.widthPx / 2 - (p.center.x + widthM / 2) * p.pxPerM, top = p.heightPx / 2 - (p.center.z + depthM / 2) * p.pxPerM;
    for (const column of stretchesAcross(left, widthM, p.pxPerM, p.widthPx)) for (const row of stretchesAcross(top, depthM, p.pxPerM, p.heightPx)) {
      // Whole pixels of the screen, so that no line shows between two pieces.
      const x = onScreenPixel(p, column.startPx), y = onScreenPixel(p, row.startPx);
      ctx.drawImage(canvas, column.from * canvas.width, row.from * canvas.height, (column.to - column.from) * canvas.width, (row.to - row.from) * canvas.height, x, y, onScreenPixel(p, column.endPx) - x, onScreenPixel(p, row.endPx) - y);
    }
  }

  private drawTiles(ctx: CanvasRenderingContext2D, p: Map2dProjection, plan: GroundPlan): boolean {
    const { west, north, column, row } = tileGrid(plan), start = screenToWorld(p, { x: 0, y: 0 }), end = screenToWorld(p, { x: p.widthPx, y: p.heightPx });
    const middle = { x: (p.center.x + west) / GROUND_TILE_M - 0.5, z: (p.center.z + north) / GROUND_TILE_M - 0.5 };
    const wanted: { column: number; row: number; away: number }[] = [];
    for (let tz = row(start.z); tz <= row(end.z); tz += 1) for (let tx = column(start.x); tx <= column(end.x); tx += 1) wanted.push({ column: tx, row: tz, away: Math.hypot(tx - middle.x, tz - middle.z) });
    wanted.sort((a, b) => a.away - b.away);
    let pending = false;
    ctx.imageSmoothingEnabled = smoothsArt(p);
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
    const { west, north } = tileGrid(plan), left = (index: number) => onScreenPixel(p, p.widthPx / 2 + (index * GROUND_TILE_M - west - p.center.x) * p.pxPerM), top = (index: number) => onScreenPixel(p, p.heightPx / 2 + (index * GROUND_TILE_M - north - p.center.z) * p.pxPerM);
    const x = left(column), y = top(row);
    ctx.drawImage(tile.canvas, x, y, left(column + 1) - x, top(row + 1) - y);
  }

  dispose(): void { this.pictures.dispose(); this.tiles.clear(); this.ordered.clear(); this.overview = null; this.source = null; this.plan = null; }
}
