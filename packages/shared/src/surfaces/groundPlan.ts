import { artNoise as noise, hexRgb, type Rgb } from "../voxelArt/artColour.js";
import { ART_VOXELS_PER_M } from "../voxelArt/artGrid.js";
import { roomWallSolidSegments } from "../roomWallSegments.js";
import type { FloorStepsSide, RoomLayout, RoomLayoutFloor } from "../roomLayout.js";
import { FLOOR_LOOKS, type FloorEdge, type FloorLookId, type FloorSide, type GroundPaint } from "./floorLooks.js";

export const DEFAULT_MAP_SIZE_M = { width: 200, depth: 250 } as const;
/** The ground is painted this far beyond the map. */
const OUTSIDE_PX = 64 * 256;
/** Above this height a wall throws its full contact shadow; low walls throw half of it. */
const TALL_WALL_M = 1.4;
/** Height of one step of a stairway, in cubes. */
const STEP_CUBES = 5;
/** Raised earth has no ruler-straight front: it bulges toward the south by up to this many pixels. */
export const BULGE_PX = 6;
/** A gentle wave along the front of a hill, in whole pixels; looked up, because every pixel of a hill asks for it. */
const WAVE_PX = 10, WAVE_REPEAT_PX = 5120;
const WAVE = Uint8Array.from({ length: WAVE_REPEAT_PX }, (_, x) => {
  const cell = Math.floor(x / WAVE_PX), part = (x % WAVE_PX) / WAVE_PX, end = (i: number) => noise(i % (WAVE_REPEAT_PX / WAVE_PX), 0, 21);
  return Math.round((end(cell) * (1 - part) + end(cell + 1) * part) * BULGE_PX);
});
const bulge = (x: number) => WAVE[((x % WAVE_REPEAT_PX) + WAVE_REPEAT_PX) % WAVE_REPEAT_PX]!;

export type FloorPlan = {
  look: FloorLookId; edge: FloorEdge; side: FloorSide; colour: Rgb; paint: GroundPaint; round: boolean; bulges: boolean;
  left: number; top: number; right: number; bottom: number;
  /** Cubes above the ground around it. */
  relief: number;
  /** Height of its surface in cubes; null when it lies on whatever is below it. */
  rise: number | null;
  steps?: FloorStepsSide; from: number;
  /** Other pieces of the same floor that touch this one or nearly do: only they can go on where it ends. */
  mates: readonly FloorPlan[];
};
/** A strip beside a wall: `alpha` by distance from the wall. */
export type ContactShadow = { left: number; top: number; right: number; bottom: number; from: "north" | "south" | "west" | "east"; alpha: readonly number[]; slant: boolean };
export type GroundPlan = {
  widthPx: number; depthPx: number; ground: GroundPaint; groundSide: FloorSide; groundColour: Rgb;
  floors: readonly FloorPlan[]; shadows: readonly ContactShadow[];
};

const band = (strengths: readonly [alpha: number, rows: number][]) => strengths.flatMap(([alpha, rows]) => Array<number>(rows).fill(alpha));
const SOUTH_OF_WALL = band([[0.46, 4], [0.36, 5], [0.24, 6], [0.12, 7]]), EAST_OF_WALL = band([[0.4, 3], [0.29, 4], [0.18, 5], [0.09, 6]]), LIT_SIDE = band([[0.2, 2], [0.1, 3]]);

const cubes = (metres: number) => Math.round(metres * ART_VOXELS_PER_M);

/** How high a floor lies and how it ends, in cubes: all that decides where one can walk. */
export type FloorLevels = Pick<FloorPlan, "edge" | "relief" | "rise" | "steps" | "from">;
export function floorLevels(floor: RoomLayoutFloor): FloorLevels {
  const { edge, relief } = FLOOR_LOOKS[floor.look], raised = floor.rise !== undefined && edge !== "shore";
  return { edge: raised ? "plain" : edge, relief: raised ? 0 : relief, rise: floor.rise === undefined ? null : cubes(floor.rise), from: cubes(floor.from ?? 0), ...(floor.steps ? { steps: floor.steps } : {}) };
}

/** Everything the painter needs, in pixels from the north-west corner. */
export function planGround(layout: Pick<RoomLayout, "dimensions" | "ground" | "floors" | "walls" | "doors">): GroundPlan {
  const { width, depth } = layout.dimensions ?? DEFAULT_MAP_SIZE_M, px = ART_VOXELS_PER_M;
  const column = (x: number) => Math.round((x + width / 2) * px), row = (z: number) => Math.round((z + depth / 2) * px);
  // The patterns count from zero up, while the ground goes on to the north and west of the map.
  const painter = (id: FloorLookId, colour: Rgb): GroundPaint => { const paint = FLOOR_LOOKS[id].paint(colour); return (x, y) => paint(x + OUTSIDE_PX, y + OUTSIDE_PX); };
  const floors = withMates((layout.floors ?? []).map((floor: RoomLayoutFloor): FloorPlan => {
    const look = FLOOR_LOOKS[floor.look], colour = hexRgb(floor.color ?? look.colour);
    return {
      ...floorLevels(floor), look: floor.look, side: look.side, colour, paint: painter(floor.look, colour), round: floor.shape === "round",
      bulges: floor.rise !== undefined && look.side === "turf" && !floor.steps,
      left: column(floor.x - floor.width / 2), right: column(floor.x + floor.width / 2), top: row(floor.z - floor.depth / 2), bottom: row(floor.z + floor.depth / 2), mates: [],
    };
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
  const ground = layout.ground?.look ?? "grass", groundColour = hexRgb(layout.ground?.color ?? FLOOR_LOOKS[ground].colour);
  return { widthPx: Math.round(width * px), depthPx: Math.round(depth * px), ground: painter(ground, groundColour), groundSide: FLOOR_LOOKS[ground].side, groundColour, floors, shadows };
}

/** Pixels from the nearest edge of the floor, negative outside of it. */
export function depthInside(floor: FloorPlan, x: number, y: number): number {
  if (x < floor.left || x >= floor.right || y < floor.top || y >= reachesSouth(floor)) return -1;
  const bottom = floor.bottom + (floor.bulges ? bulge(x) : 0);
  if (!floor.round) return Math.min(x - floor.left, floor.right - 1 - x, y - floor.top, bottom - 1 - y);
  const rx = (floor.right - floor.left) / 2, ry = (bottom - floor.top) / 2;
  const nx = (x + 0.5 - floor.left - rx) / rx, ny = (y + 0.5 - floor.top - ry) / ry;
  return Math.floor((1 - Math.sqrt(nx * nx + ny * ny)) * Math.min(rx, ry));
}

/** Water farther than this from its shore is the same everywhere. No question about a neighbour reaches farther. */
export const MIDDLE_PX = 30;
/** Finds the mates of every floor once, because every pixel of an edge asks for them. */
function withMates(floors: readonly FloorPlan[]): FloorPlan[] {
  const copies = floors.map((floor) => ({ ...floor }));
  for (const floor of copies) floor.mates = copies.filter((other) => other !== floor && other.look === floor.look && other.rise === floor.rise
    && other.left <= floor.right + MIDDLE_PX && other.right >= floor.left - MIDDLE_PX && other.top <= reachesSouth(floor) + MIDDLE_PX && reachesSouth(other) >= floor.top - MIDDLE_PX);
  return copies;
}

/** True where another piece of the same floor goes on, so that joined paths and ponds show no edge between them. */
export function continues(floor: FloorPlan, x: number, y: number, reach: number): boolean {
  if (!floor.mates.length) return false;
  if (floor.round) return floor.mates.some((other) => depthInside(other, x, y) >= reach);
  const edges = [x - floor.left, floor.right - 1 - x, y - floor.top, floor.bottom - 1 - y], nearest = edges.indexOf(Math.min(...edges));
  const outX = x + (nearest === 0 ? -reach : nearest === 1 ? reach : 0), outY = y + (nearest === 2 ? -reach : nearest === 3 ? reach : 0);
  return floor.mates.some((other) => depthInside(other, outX, outY) >= 0);
}

/** Water has a stone rim this wide that lies a little above the grass. */
export const RIM_PX = 5, RIM_RELIEF = 1;

/** Height of the tread one stands on after this share of the way up a flight of steps, from 0 to 1. */
export function treadAt({ rise, from }: FloorLevels, climbed: number): number {
  const climb = (rise ?? 0) - from, count = Math.max(1, Math.round(Math.abs(climb) / STEP_CUBES)), tread = Math.max(1, Math.min(count, Math.floor(climbed * count) + 1));
  return Math.round(from + (climb * tread) / count);
}
/** Height of the floor's own surface at a point inside of it, in cubes; steps climb from tread to tread. */
export function riseAt(floor: FloorPlan, x: number, y: number): number {
  if (!floor.steps) return floor.rise ?? 0;
  const climbed = floor.steps === "north" ? (floor.bottom - 1 - y) / (floor.bottom - floor.top) : floor.steps === "south" ? (y - floor.top) / (floor.bottom - floor.top)
    : floor.steps === "west" ? (floor.right - 1 - x) / (floor.right - floor.left) : (x - floor.left) / (floor.right - floor.left);
  return treadAt(floor, climbed);
}

/** First row south of the floor. */
export const reachesSouth = (floor: FloorPlan): number => floor.bottom + (floor.bulges ? BULGE_PX : 0);

/** From this relief on a floor carries what lies on it: a rug on a deck lies on its boards, a bridge does not lie on the water. */
const CARRIES_CUBES = 3;
export const liftsOthers = (floor: FloorLevels): boolean => floor.rise !== null || floor.relief >= CARRIES_CUBES;
/** Height in cubes that the floors below number `above` give a floor at this place. */
export function levelBelow(floors: readonly FloorPlan[], above: number, x: number, y: number): number {
  for (let i = above - 1; i >= 0; i -= 1) {
    const floor = floors[i]!;
    if (!liftsOthers(floor) || depthInside(floor, x, y) < 0) continue;
    return floor.rise === null ? floor.relief + levelBelow(floors, i, x, y) : riseAt(floor, x, y);
  }
  return 0;
}
/** Height of floor number `i` without its relief. */
export const levelOf = (floors: readonly FloorPlan[], i: number, x: number, y: number): number => (floors[i]!.rise === null ? levelBelow(floors, i, x, y) : riseAt(floors[i]!, x, y));

/** Relief that one can stand on. The ragged edge of a path or bed is only painted: a real step along it would draw a hard line beside the grass. */
export const standRelief = (floor: Pick<FloorPlan, "edge" | "relief">): number => (floor.edge === "fringe" ? 0 : floor.relief);
/** Most floors are flat: where there are only such floors, nobody has to ask for the height of the ground. */
export const changesHeight = (floor: RoomLayoutFloor): boolean => floor.rise !== undefined || standRelief(FLOOR_LOOKS[floor.look]) !== 0;

/** Height in metres of the ground at a place of the map, on which people and things stand. */
export type GroundHeight = (x: number, z: number) => number;
/** Level for something that stands as a whole, like a wall along the edge of a hill: the highest ground it touches. */
export function standingLevel(heightAt: GroundHeight, { x, z }: { x: number; z: number }, reachM: number): number {
  return Math.max(heightAt(x, z), heightAt(x - reachM, z), heightAt(x + reachM, z), heightAt(x, z - reachM), heightAt(x, z + reachM));
}
/** How far from its middle a wall looks for the ground it stands on. */
export const WALL_REACH_M = 0.15;
const FLAT: GroundHeight = () => 0;
/** Height in cubes on which one stands at a pixel: that of the floor on top. */
export function levelAt(floors: readonly FloorPlan[], px: number, py: number): number {
  for (let i = floors.length - 1; i >= 0; i -= 1) {
    const floor = floors[i]!, inside = depthInside(floor, px, py);
    if (inside < 0) continue;
    const rim = floor.edge === "shore" && inside < RIM_PX && !continues(floor, px, py, MIDDLE_PX);
    return levelOf(floors, i, px, py) + (rim ? RIM_RELIEF : standRelief(floor));
  }
  return 0;
}
/** The map is looked up in squares of this size: a village has hundreds of floors, but only a few of them in one place. */
const PLACE_PX = 128;
/** The floors that may lie at a pixel, lowest first. A square is looked at when somebody first asks for it, so a huge map costs no more than the part in use. */
function floorsByPlace(floors: readonly FloorPlan[]): (px: number, py: number) => readonly FloorPlan[] {
  const places = new Map<number, readonly FloorPlan[]>(), side = (px: number) => Math.floor(px / PLACE_PX);
  return (px, py) => {
    const tx = side(px), ty = side(py), key = ty * 65536 + tx, known = places.get(key);
    if (known) return known;
    const left = tx * PLACE_PX, top = ty * PLACE_PX, there = floors.filter((floor) => floor.left < left + PLACE_PX && floor.right > left && floor.top < top + PLACE_PX && reachesSouth(floor) > top);
    places.set(key, there);
    return there;
  };
}
/** Costs nothing for maps without any height: the same function every time, which always says 0. */
export function groundHeight(layout: Pick<RoomLayout, "dimensions" | "ground" | "floors">): GroundHeight {
  if (!layout.ground || !layout.floors?.length) return FLAT;
  const { floors: painted, widthPx, depthPx } = planGround({ ...layout, walls: [], doors: [] });
  // The wave along the front of a hill is only painted: whoever walks there is still on the low ground.
  const floorsAt = floorsByPlace(withMates(painted.map((floor) => ({ ...floor, bulges: false }))));
  return (x, z) => { const px = Math.floor(x * ART_VOXELS_PER_M + widthPx / 2), py = Math.floor(z * ART_VOXELS_PER_M + depthPx / 2); return levelAt(floorsAt(px, py), px, py) / ART_VOXELS_PER_M; };
}
