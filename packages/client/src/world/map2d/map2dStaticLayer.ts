import { personSettings } from "../../settings/browserSettings";
import { type RoomLayout } from "@gammyverse/shared";
import {
  MAP2D_BITMAP_MAX_EDGE_PX,
} from "./constants";
import { type Map2dProjection } from "./map2dProjection";
import { drawMap2dStaticDetail } from "./map2dStaticDrawing";
import { Map2dSurfaces } from "./map2dSurfaceDrawing";
import { drawMap2dSimplified } from "./map2dSimplifiedDrawing";
import type { Map2dPresentation } from "./map2dPresentation";
const HASH_OFFSET = 2166136261;
const HASH_MULTIPLIER = 16777619;
export function map2dStaticCacheKey(
  layout: RoomLayout | null,
  configVersion: number,
  _pxPerM: number,
  presentation: Map2dPresentation = "immersive",
): string {
  let hash = HASH_OFFSET;
  const staticLayout = layout ? { ...layout, props: [] } : null;
  for (const character of JSON.stringify(staticLayout))
    hash = Math.imul(hash ^ character.charCodeAt(0), HASH_MULTIPLIER);
  return `${presentation}:${hash >>> 0}:${configVersion}${presentation === "simplified" ? `:${personSettings.shown().language}` : ""}`;
}
export class Map2dStaticLayer {
  readonly canvas: HTMLCanvasElement;
  private cacheKey = "";
  private scalePxPerM = 0;
  /** Identity of the static content, so higher-resolution tiles know when to drop their cache. */
  get contentKey() { return this.cacheKey; }
  /** Resolution of the whole-map bitmap, in px per metre. */
  get bitmapPxPerM() { return this.scalePxPerM; }
  private previousLayout: RoomLayout | null | undefined;
  private previousInputs = "";
  constructor() {
    this.canvas = document.createElement("canvas");
  }
  update(
    layout: RoomLayout | null,
    widthM: number,
    depthM: number,
    configVersion: number,
    pxPerM: number,
    presentation: Map2dPresentation = "immersive",
  ): void {
    const inputs = `${presentation}:${configVersion}:${widthM}:${depthM}${presentation === "simplified" ? `:${personSettings.shown().language}` : ""}`;
    if (layout === this.previousLayout && inputs === this.previousInputs)
      return;
    this.previousLayout = layout;
    this.previousInputs = inputs;
    const key = `${map2dStaticCacheKey(layout, configVersion, pxPerM, presentation)}:${widthM}:${depthM}`;
    if (key === this.cacheKey) return;
    this.cacheKey = key;
    // Rasterize the static map once at the largest useful backing size. Zoom
    // only scales this bitmap during blit; rebuilding the whole map on every
    // wheel step made large office layouts visibly hitch.
    this.scalePxPerM = MAP2D_BITMAP_MAX_EDGE_PX / Math.max(widthM, depthM);
    this.canvas.width = Math.max(1, Math.ceil(widthM * this.scalePxPerM));
    this.canvas.height = Math.max(1, Math.ceil(depthM * this.scalePxPerM));
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const p = {
      center: { x: 0, z: 0 },
      pxPerM: this.scalePxPerM,
      widthPx: this.canvas.width,
      heightPx: this.canvas.height,
      dpr: 1,
    };
    ctx.save();
    ctx.translate(this.canvas.width / 2, this.canvas.height / 2);
    if (presentation === "immersive") new Map2dSurfaces(ctx, this.scalePxPerM).fill(this.canvas.width, this.canvas.height, null, Boolean(layout?.roadways?.length));
    else { ctx.fillStyle = "#e9f0ed"; ctx.fillRect(-this.canvas.width / 2, -this.canvas.height / 2, this.canvas.width, this.canvas.height); }
    ctx.restore();
    if (!layout) return;
    if (presentation === "simplified") drawMap2dSimplified(ctx, p, layout);
    else drawMap2dStaticDetail(ctx, p, layout);
  }
  /** Gives the memory back until it is needed: painted maps have a ground of their own. */
  release(): void {
    if (!this.cacheKey) return;
    this.cacheKey = this.previousInputs = "";
    this.previousLayout = undefined;
    this.canvas.width = this.canvas.height = 0;
  }
  blit(ctx: CanvasRenderingContext2D, p: Map2dProjection): void {
    const factor = p.pxPerM / this.scalePxPerM;
    const left =
      p.widthPx / 2 - p.center.x * p.pxPerM - (this.canvas.width * factor) / 2;
    const top =
      p.heightPx / 2 -
      p.center.z * p.pxPerM -
      (this.canvas.height * factor) / 2;
    ctx.drawImage(
      this.canvas,
      left,
      top,
      this.canvas.width * factor,
      this.canvas.height * factor,
    );
  }
  dispose(): void {
    this.canvas.width = 0;
    this.canvas.height = 0;
  }
}
