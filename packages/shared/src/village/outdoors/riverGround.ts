import type { Area, FloorLook, FloorOptions } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import { lineAt, lineBetween, type SoftLine } from "../softLine.js";
import type { VillagePlan } from "../villagePlan.js";
import { between } from "../villageMeasures.js";

export type LayFloor = (area: Area, look: FloorLook, options?: FloorOptions) => void;
const WATER: FloorLook = ["water"], GRASS: FloorLook = ["grass"], BEACH: FloorLook = ["sand", "#d9b26a"];
const ROUND: FloorOptions = { shape: "round" };
/** The water is laid in pieces that are a little too wide; round pieces of the banks on top of them give the river its soft shores. */
const WATER_MORE_M = 0.5, BANK_DEEP_M = 4.6;
/** Where a shore moves by more than STEEP_M along one piece of water the piece is halved, down to WATER_LEAST_M. A bank may reach MAY_REACH_M over the water. */
const STEEP_M = 2.2, WATER_LEAST_M = 1.5, MAY_REACH_M = 0.3;
/** A beach is a piece of sand under the bank that looks out from it. */
const BEACH_M = { reach: 0.8, long: 9, fromPlace: 7 } as const;

/** How far a shore moves to the north or south between two places. */
const rangeOf = (line: SoftLine, from: number, to: number): number => { const { north, south } = lineBetween(line, from, to); return south - north; };
/** How far a round piece of bank at `x` would reach over its own shore where the river bends. It steps back that far, so that it never covers the water. */
function intrusionOf(line: SoftLine, side: number, x: number, wide: number): number {
  let most = 0;
  for (let part = -0.9; part <= 0.91; part += 0.3) { const curve = (BANK_DEEP_M / 2) * (1 - Math.sqrt(1 - part * part)); most = Math.max(most, side * (lineAt(line, x + part * wide / 2) - lineAt(line, x)) - curve - MAY_REACH_M); }
  return most;
}

const PLACE_BANK_M = { long: 4.6, aside: 1.6 } as const;
/** The river with its banks. */
export function drawRiver(floor: LayFloor, { river: { north, south, spring, places }, detail: { bank: { long, step }, waterM, beaches } }: VillagePlan, pick: SeededPick): void {
  const west = north[0]!.x, east = north.at(-1)!.x;
  for (let x = west, to = x; x < east; x = to) {
    to = Math.min(east, x + waterM);
    while (to - x > WATER_LEAST_M && Math.max(rangeOf(north, x, to), rangeOf(south, x, to)) > STEEP_M) to = x + (to - x) / 2;
    floor(between(x, to, lineBetween(north, x, to).north - WATER_MORE_M, lineBetween(south, x, to).south + WATER_MORE_M), WATER);
  }
  const count = Math.ceil((east - west) / step), at = (i: number) => west + i * step;
  for (const [line, side] of [[north, -1], [south, 1]] as const) {
    const bank = (x: number, reach: number, look: FloorLook, wide: number = long) => floor({ x, z: lineAt(line, x) + side * (BANK_DEEP_M / 2 - reach + intrusionOf(line, side, x, wide)), width: wide, depth: BANK_DEEP_M }, look, ROUND);
    for (let x = west + pick.between(0, BEACH_M.long); x < east; x += BEACH_M.long * pick.between(0.8, 1.6)) if (pick.chance(beaches) && places.every((place) => Math.abs(place.x - x) > BEACH_M.fromPlace)) for (const dx of [-2.2, 0, 2.2]) bank(x + dx, BEACH_M.reach - Math.abs(dx) * 0.14, BEACH, 6);
    for (let i = 0; i <= count; i += 1) bank(at(i), 0, GRASS);
  }
  // The long pieces of large villages step back at bends; at a jetty or a ford the land still has to reach the shore.
  for (const { x } of places) for (const dx of [-PLACE_BANK_M.aside, 0, PLACE_BANK_M.aside]) floor({ x: x + dx, z: lineAt(north, x + dx) - BANK_DEEP_M / 2, width: PLACE_BANK_M.long, depth: BANK_DEEP_M }, GRASS, ROUND);
  // The river begins at the spring: its eastern end lies under a bank as well.
  floor({ x: east + 0.6, z: (lineAt(north, east) + lineAt(south, east)) / 2, width: 4, depth: 7 }, GRASS, ROUND);
  floor(spring.run, WATER);
}

