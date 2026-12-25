import { ART_VOXELS_PER_M, groundOverviewSize, rgbHex, wallPieces, type GroundPlan, type RoomLayout } from "@gammyverse/shared";
import { GroundPictures } from "../surfaces/groundPictures";
import { putPicture } from "./map2dGround";
import type { Map2dProjection } from "./map2dProjection";

/** Enough for the minimap, which shows about 4 px per metre. */
const PX_PER_M = 6;
const WALL_MIN_PX = 2;
const THING_COLOUR = "rgba(58, 38, 84, 0.34)", THING_LIGHT = "rgba(255, 248, 236, 0.45)";

/** A small still picture of a painted map: ground, furniture as simple shapes, and walls. */
export class Map2dMiniature {
  private readonly canvas = document.createElement("canvas");
  private readonly pictures = new GroundPictures("above");
  private painted: RoomLayout | null = null;

  update(layout: RoomLayout): void {
    if (this.painted === layout) return;
    this.painted = layout;
    const plan = this.pictures.show(layout), { width, height } = groundOverviewSize(plan, PX_PER_M), ctx = this.canvas.getContext("2d");
    this.canvas.width = width; this.canvas.height = height;
    if (!ctx) return;
    // Rooms and furniture are there at once; the ground under them follows when it is painted.
    ctx.fillStyle = rgbHex(plan.ground(0, 0));
    ctx.fillRect(0, 0, width, height);
    this.drawThings(ctx, layout, plan);
    this.pictures.order({ kind: "overview", pxPerM: PX_PER_M }, (picture) => { putPicture(this.canvas, picture); this.drawThings(ctx, layout, plan); });
  }

  private drawThings(ctx: CanvasRenderingContext2D, layout: RoomLayout, plan: Pick<GroundPlan, "widthPx" | "depthPx">): void {
    const middleX = plan.widthPx / ART_VOXELS_PER_M / 2, middleZ = plan.depthPx / ART_VOXELS_PER_M / 2;
    const box = (x: number, z: number, w: number, d: number, least = 1) => {
      const wide = Math.max(least, Math.round(w * PX_PER_M)), deep = Math.max(least, Math.round(d * PX_PER_M));
      ctx.fillRect(Math.round((x + middleX) * PX_PER_M - wide / 2), Math.round((z + middleZ) * PX_PER_M - deep / 2), wide, deep);
    };
    for (const prop of layout.props) {
      if (!prop.collision || prop.elevation) continue;
      const turned = Math.abs(Math.sin(prop.rotation)) > 0.7, w = turned ? prop.depth : prop.width, d = turned ? prop.width : prop.depth;
      ctx.fillStyle = THING_COLOUR; box(prop.x, prop.z, w, d);
      ctx.fillStyle = THING_LIGHT; box(prop.x, prop.z, w * 0.6, d * 0.6);
    }
    for (const piece of wallPieces(layout)) {
      ctx.fillStyle = rgbHex(piece.cap);
      if (piece.axis === "horizontal") box(piece.x, piece.z, piece.length, piece.thickness, WALL_MIN_PX); else box(piece.x, piece.z, piece.thickness, piece.length, WALL_MIN_PX);
    }
  }

  blit(ctx: CanvasRenderingContext2D, p: Map2dProjection): void {
    const width = (this.canvas.width / PX_PER_M) * p.pxPerM, height = (this.canvas.height / PX_PER_M) * p.pxPerM;
    ctx.drawImage(this.canvas, p.widthPx / 2 - p.center.x * p.pxPerM - width / 2, p.heightPx / 2 - p.center.z * p.pxPerM - height / 2, width, height);
  }

  dispose(): void { this.pictures.dispose(); this.canvas.width = this.canvas.height = 0; this.painted = null; }
}
