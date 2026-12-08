import { drawMap2dCivicLots } from "./map2dCivicLots";
import { SHIP_PALETTE } from "../shipPalette";
import { type RoomLayout, type RoomLayoutZone, type RoomLayoutRoadway } from "@gammyverse/shared";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
import { MAP2D_DETAIL_PALETTE } from "./map2dStaticDetail";
import { nightFloorColor } from "./map2dPalette";
import { drawRoomShading } from "./map2dRoomShading";
import { floorFinishCanvas, floorFinishFor, FLOOR_PX_PER_M } from "../floorFinish";

/** Below this zoom the floor pattern turns to noise, so rooms keep their flat colour. */
const FLOOR_PATTERN_MIN_PX_PER_M = 8;

/** Generated rooms get the same pixel floor tile as in 3D, anchored to the room corner. */
function drawFloorFinish(ctx: CanvasRenderingContext2D, zone: RoomLayoutZone, x: number, y: number, w: number, h: number, pxPerM: number): void {
  if (pxPerM < FLOOR_PATTERN_MIN_PX_PER_M) return;
  // The pixel floor tile, tinted with the 2D night palette (map2dPalette.ts) instead of the 3D floor colour.
  const canvas = floorFinishCanvas(floorFinishFor(zone), nightFloorColor(zone));
  const pattern = canvas && ctx.createPattern(canvas, "repeat");
  if (!pattern) return;
  const scale = pxPerM / FLOOR_PX_PER_M;
  pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, x, y]));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

const OUTLINE_WIDTH_PX = 1;
const ROAD_DASH_LENGTH_M = 2;
const ROAD_DASH_GAP_M = 1;
const ROAD_CURB_WIDTH_M = 0.12;
const ROAD_CURB_MIN_WIDTH_PX = 1;
const ROAD_CURB_COLOR = SHIP_PALETTE.corridorEdge;
const GROUND_DEPTH_MIN_SCALE_PX_PER_M = 6;
const GROUND_DEPTH_MAX_PX = 4;
const ROAD_FACE_COLOR = SHIP_PALETTE.corridorFace;
const FLOOR_FACE_COLOR = "rgba(65, 53, 95, 0.14)";
const ZONE_EDGE_COLOR = "rgba(84, 109, 106, 0.22)";

function groundDepthPx(p: Map2dProjection): number {
  return p.pxPerM < GROUND_DEPTH_MIN_SCALE_PX_PER_M
    ? 0
    : Math.min(GROUND_DEPTH_MAX_PX, p.pxPerM * 0.14);
}

function drawGroundSides(ctx: CanvasRenderingContext2D, widthPx: number, depthPx: number, extrusionPx: number, color: string): void {
  if (!extrusionPx) return;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-widthPx / 2, depthPx / 2);
  ctx.lineTo(widthPx / 2, depthPx / 2);
  ctx.lineTo(widthPx / 2, depthPx / 2 + extrusionPx);
  ctx.lineTo(-widthPx / 2, depthPx / 2 + extrusionPx);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(widthPx / 2, -depthPx / 2);
  ctx.lineTo(widthPx / 2, depthPx / 2);
  ctx.lineTo(widthPx / 2 + extrusionPx, depthPx / 2 + extrusionPx);
  ctx.lineTo(widthPx / 2 + extrusionPx, -depthPx / 2 + extrusionPx);
  ctx.closePath();
  ctx.fill();
}

/** Skip geometry outside a detail tile before creating paths or floor patterns. */
export function map2dStaticFootprintVisible(p: Map2dProjection, item: { x: number; z: number; width: number; depth: number }): boolean {
  const marginM = 1;
  return Math.abs(item.x - p.center.x) <= item.width / 2 + p.widthPx / (2 * p.pxPerM) + marginM &&
    Math.abs(item.z - p.center.z) <= item.depth / 2 + p.heightPx / (2 * p.pxPerM) + marginM;
}

/**
 * Roads are drawn in three passes over the whole network (side faces and curb, then surface, then centre lines), so
 * crossing and touching roads merge into one surface instead of stacking outlined rectangles at every junction.
 */
function drawRoads(ctx: CanvasRenderingContext2D, p: Map2dProjection, roads: readonly RoomLayoutRoadway[]): void {
  const extrusionPx = groundDepthPx(p);
  const curbPx = Math.max(ROAD_CURB_MIN_WIDTH_PX, ROAD_CURB_WIDTH_M * p.pxPerM);
  const rects = roads.filter(road => map2dStaticFootprintVisible(p, road)).map((road) => {
    const screen = worldToScreen(p, road);
    const widthPx = road.width * p.pxPerM;
    const depthPx = road.depth * p.pxPerM;
    return { road, x: screen.x - widthPx / 2, y: screen.y - depthPx / 2, widthPx, depthPx };
  });
  for (const rect of rects) {
    ctx.save();
    ctx.translate(rect.x + rect.widthPx / 2, rect.y + rect.depthPx / 2);
    drawGroundSides(ctx, rect.widthPx, rect.depthPx, extrusionPx, ROAD_FACE_COLOR);
    ctx.restore();
  }
  ctx.fillStyle = ROAD_CURB_COLOR;
  for (const rect of rects) ctx.fillRect(rect.x - curbPx, rect.y - curbPx, rect.widthPx + curbPx * 2, rect.depthPx + curbPx * 2);
  ctx.fillStyle = MAP2D_DETAIL_PALETTE.asphalt;
  for (const rect of rects) ctx.fillRect(rect.x, rect.y, rect.widthPx, rect.depthPx);
  // Corridors are ship deck plating, anchored to the map origin so plates line up across junctions.
  const deck = p.pxPerM >= FLOOR_PATTERN_MIN_PX_PER_M ? floorFinishCanvas("deck", MAP2D_DETAIL_PALETTE.asphalt) : null;
  const pattern = deck && ctx.createPattern(deck, "repeat");
  if (pattern) {
    const origin = worldToScreen(p, { x: 0, z: 0 });
    const scale = p.pxPerM / FLOOR_PX_PER_M;
    pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, origin.x, origin.y]));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = pattern;
    for (const rect of rects) ctx.fillRect(rect.x, rect.y, rect.widthPx, rect.depthPx);
    ctx.restore();
  }
  ctx.save();
  ctx.strokeStyle = MAP2D_DETAIL_PALETTE.roadLine;
  ctx.lineWidth = OUTLINE_WIDTH_PX;
  ctx.setLineDash([ROAD_DASH_LENGTH_M * p.pxPerM, ROAD_DASH_GAP_M * p.pxPerM]);
  ctx.beginPath();
  for (const { road, x, y, widthPx, depthPx } of rects) {
    if (road.kind !== "major") continue;
    if (widthPx >= depthPx) { ctx.moveTo(x, y + depthPx / 2); ctx.lineTo(x + widthPx, y + depthPx / 2); }
    else { ctx.moveTo(x + widthPx / 2, y); ctx.lineTo(x + widthPx / 2, y + depthPx); }
  }
  ctx.stroke();
  ctx.restore();
}

function drawZone(ctx: CanvasRenderingContext2D, p: Map2dProjection, zone: RoomLayoutZone, hasRoadways: boolean): void {
  const screen = worldToScreen(p, zone);
  const widthPx = zone.width * p.pxPerM;
  const depthPx = zone.depth * p.pxPerM;
  const extrusionPx = groundDepthPx(p);
  ctx.save();
  ctx.translate(screen.x, screen.y);
  drawGroundSides(ctx, widthPx, depthPx, extrusionPx, FLOOR_FACE_COLOR);
  ctx.fillStyle = nightFloorColor(zone);
  ctx.fillRect(-widthPx / 2, -depthPx / 2, widthPx, depthPx);
  drawFloorFinish(ctx, zone, -widthPx / 2, -depthPx / 2, widthPx, depthPx, p.pxPerM);
  drawRoomShading(ctx, -widthPx / 2, -depthPx / 2, widthPx, depthPx, p.pxPerM);
  ctx.strokeStyle = ZONE_EDGE_COLOR;
  ctx.lineWidth = OUTLINE_WIDTH_PX;
  ctx.strokeRect(-widthPx / 2, -depthPx / 2, widthPx, depthPx);
  ctx.restore();
}

export function drawMap2dStaticDetail(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout): void {
  drawRoads(ctx, p, layout.roadways ?? []);
  drawMap2dCivicLots(ctx, p, layout);
  for (const zone of layout.zones) if (map2dStaticFootprintVisible(p, zone)) drawZone(ctx, p, zone, Boolean(layout.roadways?.length));
}
