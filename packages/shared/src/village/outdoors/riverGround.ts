import type { Area, FloorLook, FloorOptions } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import { lineAt } from "../softLine.js";
import type { VillagePlan } from "../villagePlan.js";
import { inRows } from "../floorRows.js";
import { BEYOND_M, between } from "../villageMeasures.js";

export type LayFloor = (area: Area, look: FloorLook, options?: FloorOptions) => void;
const WATER: FloorLook = ["water"], BEACH: FloorLook = ["sand", "#d9b26a"];
const ROUND: FloorOptions = { shape: "round" };
/** Long round pieces of water overlap and make one soft river; so much wider than the river is each of them, because they are narrower at their ends. */
const MORE_M = 0.35;
/** Where the river bends more than this from piece to piece they lie closer together. */
const STEEP_M = 0.9;
/** The plain water in the middle lies this far inside the shore. */
const CORE_IN_M = 0.22, CORE_GRID_M = 0.25;
/** A beach is sand under the edge of the water: how far it reaches onto the land, its length, and how far it stays away from a jetty. */
const BEACH_M = { reach: 1.1, long: 8, every: 9, fromPlace: 7 } as const;

/** How far the round pieces together reach to the north and to the south at x, or null beside them. */
function reachOf(pieces: readonly Area[], x: number): { north: number; south: number } | null {
  const over = pieces.flatMap((piece) => { const off = (x - piece.x) / (piece.width / 2), half = (piece.depth / 2) * Math.sqrt(Math.max(0, 1 - off * off)); return Math.abs(off) < 1 ? [{ north: piece.z - half, south: piece.z + half }] : []; });
  return over.length ? { north: Math.min(...over.map(({ north }) => north)), south: Math.max(...over.map(({ south }) => south)) } : null;
}
/** Plain water along the middle of the river. Where the edges of two round pieces cross one would see lines on the water without it. */
function coreOf(pieces: readonly Area[], west: number, east: number, long: number): Area[] {
  const core: Area[] = [], inward = (value: number, side: number) => (side * Math.ceil((side * value + CORE_IN_M) / CORE_GRID_M)) * CORE_GRID_M;
  for (let x = west; x < east; x += long) {
    const reach = [0, 0.2, 0.4, 0.6, 0.8, 1].map((share) => reachOf(pieces, x + share * long));
    if (reach.some((at) => !at)) continue;
    const north = inward(Math.max(...reach.map((at) => at!.north)), 1), south = inward(Math.min(...reach.map((at) => at!.south)), -1);
    if (south > north) core.push(between(x, x + long, north, south));
  }
  return core;
}

/** The river: nothing covers it but bridges and steps, so that it needs few pieces. */
export function drawRiver(floor: LayFloor, { width, river: { north, south, spring, places }, detail: { water: { long, step }, beaches } }: VillagePlan, pick: SeededPick): void {
  const west = -width / 2, east = north.at(-1)!.x;
  const middle = (x: number) => (lineAt(north, x) + lineAt(south, x)) / 2, wide = (x: number) => lineAt(south, x) - lineAt(north, x);
  const shore = (x: number, side: number) => lineAt(side < 0 ? north : south, x);
  for (const side of [-1, 1]) for (let x = west + pick.between(0, BEACH_M.every); x < east - BEACH_M.long; x += BEACH_M.every * pick.between(0.8, 1.6)) if (pick.chance(beaches) && places.every((place) => Math.abs(place.x - x) > BEACH_M.fromPlace)) floor({ x, z: shore(x, side), width: BEACH_M.long, depth: 2 * BEACH_M.reach }, BEACH, ROUND);
  // It flows on beyond the edge of the map.
  floor(between(west - BEYOND_M, west + 1, middle(west) - wide(west) / 2, middle(west) + wide(west) / 2), WATER);
  const pieces: Area[] = [];
  for (let x = west; x < east;) {
    const piece = inRows({ x, z: middle(x), width: Math.min(long, 2 * (east - x) + 1), depth: wide(x) + MORE_M });
    pieces.push(piece); floor(piece, WATER, ROUND);
    let far = step;
    while (far > 1 && Math.abs(middle(x + far) - middle(x)) > STEEP_M) far -= 0.5;
    x += far;
  }
  coreOf(pieces, west, east, step).forEach((area) => floor(area, WATER));
  floor(spring.run, WATER);
}
