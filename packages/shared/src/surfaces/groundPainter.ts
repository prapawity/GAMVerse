import { artNoise as noise, hexRgb, mixRgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { GROUND_SHADOW } from "../voxelArt/spriteBake.js";
import { roomWallSolidSegments } from "../roomWallSegments.js";
import type { RoomLayout } from "../roomLayout.js";
import { FLOOR_LOOKS, type FloorEdge, type FloorLookId, type GroundPaint } from "./floorLooks.js";

/** The ground is painted in square pictures, one art pixel per 1/32 m. Both views of the map show the same pictures. */
export const GROUND_TILE_PX = 256;
export const GROUND_TILE_M = GROUND_TILE_PX / ART_VOXELS_PER_M;
export const DEFAULT_MAP_SIZE_M = { width: 200, depth: 250 } as const;

/** The ground is painted this far beyond the map. */
const OUTSIDE_PX = 64 * GROUND_TILE_PX;
const FRINGE_PX = 5, RIM_PX = 5, SHALLOW_PX = 4, RAISED_PX = 4;
/** Above this height a wall throws its full contact shadow; low walls throw half of it. */
const TALL_WALL_M = 1.4;

type FloorPlan = {
  look: FloorLookId; edge: FloorEdge; paint: GroundPaint; round: boolean;
  left: number; top: number; right: number; bottom: number;
};
/** A strip beside a wall: `alpha` by distance from the wall. */
type ContactShadow = { left: number; top: number; right: number; bottom: number; from: "north" | "south" | "west" | "east"; alpha: readonly number[]; slant: boolean };
export type GroundPlan = { widthPx: number; depthPx: number; ground: GroundPaint; floors: readonly FloorPlan[]; shadows: readonly ContactShadow[] };

const band = (strengths: readonly [alpha: number, rows: number][]) => strengths.flatMap(([alpha, rows]) => Array<number>(rows).fill(alpha));
const SOUTH_OF_WALL = band([[0.34, 4], [0.2, 4], [0.1, 3]]), EAST_OF_WALL = band([[0.3, 3], [0.18, 3], [0.08, 3]]), LIT_SIDE = band([[0.14, 2], [0.07, 2]]);

/** Everything the painter needs, in pixels from the north-west corner. */
export function planGround(layout: Pick<RoomLayout, "dimensions" | "ground" | "floors" | "walls" | "doors">): GroundPlan {
  const { width, depth } = layout.dimensions ?? DEFAULT_MAP_SIZE_M, px = ART_VOXELS_PER_M;
  const column = (x: number) => Math.round((x + width / 2) * px), row = (z: number) => Math.round((z + depth / 2) * px);
  // The patterns count from zero up, while the ground goes on to the north and west of the map.
  const painter = (id: FloorLookId, colour?: string): GroundPaint => {
    const paint = FLOOR_LOOKS[id].paint(hexRgb(colour ?? FLOOR_LOOKS[id].colour));
    return (x, y) => paint(x + OUTSIDE_PX, y + OUTSIDE_PX);
  };
  const floors = (layout.floors ?? []).map((floor): FloorPlan => ({
    look: floor.look, edge: FLOOR_LOOKS[floor.look].edge, paint: painter(floor.look, floor.color), round: floor.shape === "round",
    left: column(floor.x - floor.width / 2), right: column(floor.x + floor.width / 2), top: row(floor.z - floor.depth / 2), bottom: row(floor.z + floor.depth / 2),
  }));
  const shadows = layout.walls.flatMap((wall) => roomWallSolidSegments(wall, layout.doors).flatMap((segment): ContactShadow[] => {
    const reach = (alpha: readonly number[]) => (wall.height >= TALL_WALL_M ? alpha : alpha.filter((_, i) => i % 2 === 0));
    const south = reach(SOUTH_OF_WALL), east = reach(EAST_OF_WALL), lit = reach(LIT_SIDE), half = wall.thickness / 2;
    if (wall.axis === "horizontal") {
      const left = column(wall.x + segment.start), right = column(wall.x + segment.end), near = row(wall.z + half), far = row(wall.z - half);
      return [{ left, right: right + (south.length >> 1), top: near, bottom: near + south.length, from: "north", alpha: south, slant: true }, { left, right, top: far - lit.length, bottom: far, from: "south", alpha: lit, slant: false }];
    }
    const top = row(wall.z + segment.start), bottom = row(wall.z + segment.end), near = column(wall.x + half), far = column(wall.x - half);
    return [{ left: near, right: near + east.length, top, bottom, from: "west", alpha: east, slant: false }, { left: far - lit.length, right: far, top, bottom, from: "east", alpha: lit, slant: false }];
  }));
  return { widthPx: Math.round(width * px), depthPx: Math.round(depth * px), ground: painter(layout.ground?.look ?? "grass", layout.ground?.color), floors, shadows };
}

/** Pixels from the nearest edge of the floor, negative outside of it. */
function depthInside(floor: FloorPlan, x: number, y: number): number {
  if (!floor.round) return Math.min(x - floor.left, floor.right - 1 - x, y - floor.top, floor.bottom - 1 - y);
  const rx = (floor.right - floor.left) / 2, ry = (floor.bottom - floor.top) / 2;
  const nx = (x + 0.5 - floor.left - rx) / rx, ny = (y + 0.5 - floor.top - ry) / ry;
  return Math.floor((1 - Math.sqrt(nx * nx + ny * ny)) * Math.min(rx, ry));
}

/** True where another piece of the same floor continues, so that joined paths and ponds show no edge between them. */
function continues(floors: readonly FloorPlan[], floor: FloorPlan, x: number, y: number, reach: number): boolean {
  if (floor.round) return floors.some((other) => other !== floor && other.look === floor.look && depthInside(other, x, y) >= reach);
  const edges = [x - floor.left, floor.right - 1 - x, y - floor.top, floor.bottom - 1 - y], nearest = edges.indexOf(Math.min(...edges));
  const outX = x + (nearest === 0 ? -reach : nearest === 1 ? reach : 0), outY = y + (nearest === 2 ? -reach : nearest === 3 ? reach : 0);
  return floors.some((other) => other !== floor && other.look === floor.look && depthInside(other, outX, outY) >= 0);
}

const RIM_STONE: Rgb = 0xb9b2bf;
/** Colour of the floor at this pixel, or -1 where something below shows through its edge. */
function floorPixel(floors: readonly FloorPlan[], floor: FloorPlan, x: number, y: number): Rgb | -1 {
  const inside = depthInside(floor, x, y);
  if (inside < 0) return -1;
  switch (floor.edge) {
    case "fringe": {
      if (inside > FRINGE_PX || continues(floors, floor, x, y, FRINGE_PX + 1)) return floor.paint(x, y);
      const overgrown = noise(x >> 1, y >> 1, 11) * FRINGE_PX;
      return inside < overgrown ? -1 : inside < overgrown + 1 ? tone(floor.paint(x, y), 0.78) : floor.paint(x, y);
    }
    case "shore": {
      if (inside >= RIM_PX + SHALLOW_PX || continues(floors, floor, x, y, RIM_PX + SHALLOW_PX)) return floor.paint(x, y);
      if (inside >= RIM_PX) return inside === RIM_PX ? tone(floor.paint(x, y), 0.68) : inside === RIM_PX + 1 && (x + y) % 9 < 5 ? 0xe6f8ff : tone(floor.paint(x, y), 0.92);
      const stone = noise(Math.floor((x + y) / 9), Math.floor((x - y + 65536) / 9), 12);
      return (x + y) % 9 === 0 || (x - y + 65536) % 9 === 0 ? tone(RIM_STONE, 0.78) : tone(RIM_STONE, (inside === 0 ? 0.86 : inside < 3 ? 1.08 : 0.96) + (stone - 0.5) * 0.14);
    }
    case "raised": {
      const fromSouth = floor.bottom - 1 - y;
      if (fromSouth < RAISED_PX && !floor.round && !continues(floors, floor, x, y, RAISED_PX)) return tone(floor.paint(x, floor.bottom - 1 - RAISED_PX), fromSouth === 0 ? 0.5 : 0.66);
      return inside < 1 && !continues(floors, floor, x, y, 1) ? tone(floor.paint(x, y), 0.76) : floor.paint(x, y);
    }
    case "bound": return inside < 2 ? tone(floor.paint(x, y), inside === 0 ? 0.8 : 0.9) : floor.paint(x, y);
    case "plain": return floor.paint(x, y);
  }
}

function pixelOf(plan: GroundPlan, floors: readonly FloorPlan[], x: number, y: number): Rgb {
  // The last floor of the list lies on top.
  for (let i = floors.length - 1; i >= 0; i -= 1) { const colour = floorPixel(floors, floors[i]!, x, y); if (colour !== -1) return colour; }
  return plan.ground(x, y);
}
const touches = (area: { left: number; right: number; top: number; bottom: number }, left: number, top: number, size: number) => area.left < left + size && area.right > left && area.top < top + size && area.bottom > top;

/** Paints tile (column, row) as 0xRRGGBB pixels. Outside of the map the ground continues. */
export function paintGroundTile(plan: GroundPlan, column: number, row: number): Uint32Array {
  const size = GROUND_TILE_PX, left = column * size, top = row * size, pixels = new Uint32Array(size * size);
  // Neighbours just outside still matter: a path next door decides whether an edge is drawn.
  const reach = RIM_PX + SHALLOW_PX, floors = plan.floors.filter((floor) => touches(floor, left - reach, top - reach, size + reach * 2));
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) pixels[y * size + x] = pixelOf(plan, floors, left + x, top + y);
  for (const shadow of plan.shadows) if (touches(shadow, left, top, size)) darken(pixels, shadow, left, top);
  return pixels;
}

function darken(pixels: Uint32Array, shadow: ContactShadow, left: number, top: number): void {
  const size = GROUND_TILE_PX;
  for (let y = Math.max(shadow.top, top); y < Math.min(shadow.bottom, top + size); y += 1) for (let x = Math.max(shadow.left, left); x < Math.min(shadow.right, left + size); x += 1) {
    const away = shadow.from === "north" ? y - shadow.top : shadow.from === "south" ? shadow.bottom - 1 - y : shadow.from === "west" ? x - shadow.left : shadow.right - 1 - x;
    if (shadow.slant && (x < shadow.left + (away >> 1) || x >= shadow.right - (shadow.alpha.length >> 1) + (away >> 1))) continue;
    const at = (y - top) * size + x - left;
    pixels[at] = mixRgb(pixels[at]!, GROUND_SHADOW.colour, shadow.alpha[away]!);
  }
}

/** A small picture of the whole map, `pxPerM` pixels per metre: for far away ground, the minimap and as a stand-in. */
export function groundOverviewSize(plan: Pick<GroundPlan, "widthPx" | "depthPx">, pxPerM: number): { width: number; height: number } {
  const step = ART_VOXELS_PER_M / pxPerM;
  return { width: Math.max(1, Math.round(plan.widthPx / step)), height: Math.max(1, Math.round(plan.depthPx / step)) };
}
/** Rows `from` to `to` of the small picture, so that a large map can be painted over several frames. */
export function paintGroundOverview(plan: GroundPlan, pxPerM: number, from = 0, to = groundOverviewSize(plan, pxPerM).height): { width: number; height: number; pixels: Uint32Array } {
  const step = ART_VOXELS_PER_M / pxPerM, { width } = groundOverviewSize(plan, pxPerM), height = to - from, pixels = new Uint32Array(width * height);
  const samples = [[0.2, 0.3], [0.7, 0.15], [0.35, 0.8], [0.85, 0.65]] as const;
  for (let line = 0; line < height; line += 1) {
    const y = from + line, near = plan.floors.filter((floor) => floor.top <= (y + 1) * step && floor.bottom >= y * step);
    for (let x = 0; x < width; x += 1) {
      let r = 0, g = 0, b = 0;
      for (const [dx, dy] of samples) { const colour = pixelOf(plan, near, Math.floor((x + dx) * step), Math.floor((y + dy) * step)); r += colour >> 16; g += (colour >> 8) & 255; b += colour & 255; }
      pixels[line * width + x] = (Math.round(r / 4) << 16) | (Math.round(g / 4) << 8) | Math.round(b / 4);
    }
  }
  return { width, height, pixels };
}
