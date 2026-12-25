import type { SeededPick } from "./seededPick.js";
import { calmed, lineBetween, lineFrom, lineThrough, type SoftLine } from "./softLine.js";
import { EDGE_GREEN_M, FOOT_GREEN_M, type PlacedLot, type RowStrip } from "./villageFrame.js";
import { LANE_M, STREET_M, VILLAGE_BEHIND_M, VILLAGE_FRONT_M } from "./villageMeasures.js";
import type { RowPlace, VillageRow } from "./villageRows.js";

/** How far a house stands back from its garden toward the wood; neighbours differ by at least DIFFERENT_M, so that one sees it from afar. */
const SETBACKS_M = [0, 0.7, 1.4, 2.3] as const, DIFFERENT_M = 0.7;
/** The main street steps aside by this much where it leaves the square. */
const SWINGS_M = [-1.4, -0.8, 0.6, 1.2] as const;
/** A lane bends by at most this much between two houses. In front of a house it lies level, but for the last bit at the corners. */
const BEND_MOST_M = 2.7, CORNER_M = 0.8, AXIS_LEVEL_M = 3.4;
const LANE_GREEN_M = 0.3, UNEVEN_M = 0.5;
/** The outer lanes leave the parallel: toward one end the highest one climbs, and the lowest one goes down, by this much in all. */
const CLIMB_M = { least: 4, most: 5.5 } as const;
/** How far a row steps out at a place: nothing on one side of the avenue, more and more on the other. */
export type Climb = (x: number) => number;
export const LEVEL: Climb = () => 0;
export function climbOf({ axisX, west, east, places }: VillageRow, pick: SeededPick): Climb {
  const side = pick.chance(0.5) ? 1 : -1, first = places.filter((place) => (place.x - axisX) * side > 0).sort((a, b) => (a.x - b.x) * side)[0], from = first?.x ?? axisX, to = side > 0 ? east : west, most = pick.between(CLIMB_M.least, CLIMB_M.most);
  return (x) => most * Math.max(0, Math.min(1, (x - from) / (to - from || side)));
}
/** Half of a gap between two houses, where a lane bends. */
const HALF_GAP_M = 2.8;

const neat = (value: number) => Math.round(value * 20) / 20;
const isOpen = ({ kind }: RowPlace) => kind === "green" || kind === "glade" || kind === "end";
const westOf = ({ x, width }: RowPlace) => x - width / 2, eastOf = ({ x, width }: RowPlace) => x + width / 2;

function setbacksFor(places: readonly RowPlace[], pick: SeededPick): number[] {
  let before = -DIFFERENT_M;
  return places.map((place) => isOpen(place) || place.kind === "park" ? 0 : (before = pick.from(SETBACKS_M.filter((setback) => Math.abs(setback - before) >= DIFFERENT_M))));
}
/** Puts the buildings of a row behind its way, whose middle lies at `laneZ` in front of each of them. */
function strip(row: VillageRow, level: number, laneZ: readonly number[], axisZ: number, setbacks: readonly number[], half: number): RowStrip {
  const places = row.places.map((place, i): PlacedLot => {
    const z = neat(laneZ[i]!), south = z - half - setbacks[i]! - (isOpen(place) ? 0 : VILLAGE_FRONT_M);
    return { ...place, laneZ: z, south, north: south - place.depth - (place.bay ?? 0) };
  });
  const levels = places.map((place) => ({ west: westOf(place) + CORNER_M, east: eastOf(place) - CORNER_M, z: place.laneZ }));
  return { ...row, level, places, lane: lineThrough([...levels, { west: row.axisX - AXIS_LEVEL_M, east: row.axisX + AXIS_LEVEL_M, z: neat(axisZ) }]) };
}

/** The row on the north side of the main street, which lies level at z = 0 as far as `calmTo` on both sides. */
export function streetRow(row: VillageRow, level: number, calmTo: number, pick: SeededPick): RowStrip {
  const laneZ = row.places.map(({ x, width }) => Math.abs(x) - width / 2 < calmTo ? 0 : pick.from(SWINGS_M));
  return strip(row, level, laneZ, 0, setbacksFor(row.places, pick), STREET_M / 2);
}
/** The free line behind the houses of a row between two places, seen from the north. */
export function behindRow({ places }: RowStrip, west: number, east: number): number {
  const near = places.filter((place) => westOf(place) < east + HALF_GAP_M && eastOf(place) > west - HALF_GAP_M), middle = (west + east) / 2;
  const nearest = near.length ? near : [...places].sort((a, b) => Math.abs(a.x - middle) - Math.abs(b.x - middle)).slice(0, 1);
  return Math.min(...nearest.map(({ north }) => north)) - VILLAGE_BEHIND_M;
}
/** Ground between the lane of the first row on the hill and the houses at its foot. */
export const HILL_EDGE_M = EDGE_GREEN_M + FOOT_GREEN_M;

/** `values` for the places of a row, and one more for its avenue, without bends that are too strong. In a large village a few neighbours share one place of the lane. */
function bent(row: VillageRow, value: (west: number, east: number) => number, side: -1 | 1, levelFor: number): { laneZ: number[]; axisZ: number } {
  const stops = [...row.places.map((place, i) => ({ i, x: place.x, z: value(westOf(place), eastOf(place)) })), { i: -1, x: row.axisX, z: value(row.axisX - AXIS_LEVEL_M, row.axisX + AXIS_LEVEL_M) }].sort((a, b) => a.x - b.x);
  const groups = Array.from({ length: Math.ceil(stops.length / levelFor) }, (_, n) => stops.slice(n * levelFor, (n + 1) * levelFor).map(({ z }) => z)), levels = calmed(groups.map((zs) => side < 0 ? Math.min(...zs) : Math.max(...zs)), BEND_MOST_M, side), calm = stops.map((_, n) => levels[Math.floor(n / levelFor)]!), laneZ: number[] = [];
  let axisZ = 0;
  stops.forEach(({ i }, n) => { if (i < 0) axisZ = calm[n]!; else laneZ[i] = calm[n]!; });
  return { laneZ, axisZ };
}
/** A row on the hill, north of `before`. Its lane follows the backs of the houses south of it. */
export function rowNorthOf(before: RowStrip, row: VillageRow, level: number, keep: number, levelFor: number, pick: SeededPick, climb = LEVEL): RowStrip {
  const { laneZ, axisZ } = bent(row, (west, east) => behindRow(before, west, east) - climb((west + east) / 2) - keep - LANE_GREEN_M - LANE_M / 2 - pick.between(0, UNEVEN_M), -1, levelFor);
  return strip(row, level, laneZ, axisZ, setbacksFor(row.places, pick), LANE_M / 2);
}
/** A row south of a way. The backs of its houses follow that way, and its own lane follows their fronts. */
export function rowSouthOf(way: SoftLine, wayM: number, row: VillageRow, level: number, levelFor: number, pick: SeededPick, climb = LEVEL): RowStrip {
  const setbacks = setbacksFor(row.places, pick), depthAt = (x: number) => { const i = row.places.findIndex((place) => westOf(place) <= x && eastOf(place) >= x), place = row.places[i]; return place ? place.depth + setbacks[i]! + (isOpen(place) ? 0 : VILLAGE_FRONT_M) : 0; };
  const { laneZ, axisZ } = bent(row, (west, east) => lineBetween(way, west - 1, east + 1).south + wayM / 2 + LANE_GREEN_M + VILLAGE_BEHIND_M + depthAt((west + east) / 2) + climb((west + east) / 2) + LANE_M / 2, 1, levelFor);
  return strip(row, level, laneZ, axisZ, setbacks, LANE_M / 2);
}
/** The part of the way in front of a row on which people walk: to the middle of the garden, glade or bench at each end. */
export const walkedLane = ({ lane, places }: RowStrip): SoftLine => lineFrom(lane, places[0]!.x, places.at(-1)!.x);
