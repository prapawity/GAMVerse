import { GARDEN_BASE_COLOR, gardenGroundCover, gardenIslands } from "../civicGardenDesign";
import { AIRFIELD_PAD_RADIUS_M, CIVIC_TRACK_WIDTH_M, campusCivicDesign, type RoomLayout } from "@gammyverse/shared";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";

/** Draw the same civic lot footprints and landing stands as the 3D scene. */
export function drawMap2dCivicLots(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout): void {
  const design = campusCivicDesign(layout);
  if (!design) return;
  const visible = (x: number, z: number, width: number, depth: number) =>
    Math.abs(x - p.center.x) <= width / 2 + p.widthPx / (2 * p.pxPerM) + 1 &&
    Math.abs(z - p.center.z) <= depth / 2 + p.heightPx / (2 * p.pxPerM) + 1;
  const rect = (x: number, z: number, width: number, depth: number, color: string) => {
    if (!visible(x, z, width, depth)) return;
    const point = worldToScreen(p, { x, z });
    ctx.fillStyle = color;
    ctx.fillRect(point.x - width * p.pxPerM / 2, point.y - depth * p.pxPerM / 2, width * p.pxPerM, depth * p.pxPerM);
  };
  const garden = design.garden;
  rect(garden.x, 0, garden.width - 2, garden.depth - 2, GARDEN_BASE_COLOR);
  for (const island of gardenIslands(garden.width, garden.depth)) {
    if (!visible(garden.x + island.x, island.z, island.rx * 2, island.rz * 2)) continue;
    const point = worldToScreen(p, { x: garden.x + island.x, z: island.z });
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, island.rx * p.pxPerM, island.rz * p.pxPerM, 0, 0, Math.PI * 2);
    ctx.fillStyle = island.color;
    ctx.fill();
  }
  for (const patch of gardenGroundCover(garden.width, garden.depth))
    rect(garden.x + patch.x, patch.z, patch.width, 0.12, patch.color);
  const parking = design.parking;
  rect(parking.x, 0, parking.width - 2, parking.depth - 2, "#53636a");
  for (const spot of design.parkingSpots) {
    for (const side of [-1, 1]) rect(spot.x + side * 1.65, spot.z, 0.1, 3.4, "#e5eadf");
    rect(spot.x, spot.z + Math.sign(spot.z) * 1.7, 3.3, 0.1, "#e5eadf");
  }
  const field = design.airfield;
  rect(field.x, 0, field.width - 2, field.depth - 2, "#354650");
  const football = design.football;
  const pitchWidth = football.width - 2, pitchDepth = football.depth - 2;
  rect(football.x, 0, pitchWidth, pitchDepth, "#528b60");
  for (const side of [-1, 1]) {
    rect(football.x, side * pitchDepth / 2, pitchWidth, 0.12, "#f3f6df");
    rect(football.x + side * pitchWidth / 2, 0, 0.12, pitchDepth, "#f3f6df");
    rect(football.x + side * (pitchWidth / 2 - 0.2), 0, 0.12, 2.9, "#f3f6df");
  }
  rect(football.x, 0, 0.12, pitchDepth, "#f3f6df");
  const centre = worldToScreen(p, football);
  if (visible(football.x, 0, 4.8, 4.8)) {
    ctx.beginPath(); ctx.arc(centre.x, centre.y, Math.min(2.4, pitchDepth / 4) * p.pxPerM, 0, Math.PI * 2);
    ctx.strokeStyle = "#f3f6df"; ctx.lineWidth = Math.max(1, 0.12 * p.pxPerM); ctx.stroke();
  }
  for (const pad of design.pads) {
    if (!visible(pad.x, pad.z, AIRFIELD_PAD_RADIUS_M * 2, AIRFIELD_PAD_RADIUS_M * 2)) continue;
    const point = worldToScreen(p, pad);
    ctx.beginPath(); ctx.arc(point.x, point.y, AIRFIELD_PAD_RADIUS_M * p.pxPerM, 0, Math.PI * 2);
    ctx.strokeStyle = "#79dce8"; ctx.lineWidth = Math.max(1, 0.16 * p.pxPerM); ctx.stroke();
    for (const side of [-1, 1]) rect(pad.x + side * 0.85, pad.z, 0.18, 3, "#eaf6ff");
    rect(pad.x, pad.z, 1.85, 0.18, "#eaf6ff");
  }
  const track = design.track;
  for (const side of [-1, 1]) {
    rect(track.x, side * (track.depth - CIVIC_TRACK_WIDTH_M) / 2, track.width, CIVIC_TRACK_WIDTH_M, "#a9564d");
    rect(track.x + side * (track.width - CIVIC_TRACK_WIDTH_M) / 2, 0, CIVIC_TRACK_WIDTH_M, track.depth, "#a9564d");
    rect(track.x, side * (track.depth - CIVIC_TRACK_WIDTH_M) / 2, track.width - 0.5, 0.08, "#f5e8d3");
    rect(track.x + side * (track.width - CIVIC_TRACK_WIDTH_M) / 2, 0, 0.08, track.depth - 0.5, "#f5e8d3");
  }
}
