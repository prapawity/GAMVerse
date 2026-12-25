import type { RoomLayoutFloor } from "../roomLayout.js";
import { FLOOR_LOOKS } from "./floorLooks.js";
import { groundBudget, groundRows, isSpent, STEPS_PER_PIECE, type GroundPiece } from "./groundRows.js";

type Area = { west: number; east: number; north: number; south: number };
/** `edgeClearanceM`: how close the middle of a person may come. */
export type FloorBlocker = { x: number; z: number; width: number; depth: number; edgeClearanceM: number };

/** Round floors are cut into strips of this depth. */
const STRIP_M = 0.5;
/** People may walk up to the shore: their feet stay dry, their shoulders may lean over the water. */
const SHORE_CLEARANCE_M = 0.12;
const MIN_SIZE_M = 0.05;

const areaOf = ({ x, z, width, depth }: RoomLayoutFloor): Area => ({ west: x - width / 2, east: x + width / 2, north: z - depth / 2, south: z + depth / 2 });
const overlap = (a: Area, b: Area) => a.west < b.east && b.west < a.east && a.north < b.south && b.north < a.south;
const stripsIn = (floor: RoomLayoutFloor) => (floor.shape === "round" ? Math.max(1, Math.round(floor.depth / STRIP_M)) : 1);
function strip(floor: RoomLayoutFloor, i: number, strips: number): Area {
  const middle = floor.shape === "round" ? ((i + 0.5) / strips) * 2 - 1 : 0, half = (floor.width / 2) * Math.sqrt(1 - middle * middle), north = floor.z - floor.depth / 2;
  return { west: floor.x - half, east: floor.x + half, north: north + (i / strips) * floor.depth, south: north + ((i + 1) / strips) * floor.depth };
}

/** Ground nobody can walk on, such as water. A floor laid over it later, such as a bridge, can be walked on. */
export function floorBlockers(floors: readonly RoomLayoutFloor[] | undefined, budget = groundBudget()): FloorBlocker[] {
  const all = floors ?? [], water = all.filter(({ look }) => FLOOR_LOOKS[look].blocks).map(areaOf), pieces: (GroundPiece & { wet: boolean })[] = [], areas: Area[] = [];
  if (!water.length) return [];
  for (const [layer, floor] of all.entries()) {
    const wet = Boolean(FLOOR_LOOKS[floor.look].blocks), area = areaOf(floor), strips = stripsIn(floor);
    if (!wet && !water.some((pond) => overlap(pond, area))) continue;
    budget.steps -= strips * STEPS_PER_PIECE;
    if (isSpent(budget)) return [];
    for (let i = 0; i < strips; i += 1) pieces.push({ layer, wet, ...strip(floor, i, strips) });
  }
  let above = new Map<number, Area>();
  groundRows(pieces, budget, (stack) => Boolean(stack.at(-1)?.wet), (north, south, runs) => {
    const row = new Map<number, Area>();
    for (const { west, east, view: wet } of runs) {
      if (!wet) continue;
      let area = above.get(west);
      if (area?.east === east) area.south = south; else { areas.push(area = { west, east, north, south }); budget.blockers -= 1; }
      row.set(west, area);
    }
    above = row;
  });
  return areas.filter(({ west, east, north, south }) => east - west > MIN_SIZE_M && south - north > MIN_SIZE_M)
    .map(({ west, east, north, south }) => ({ x: (west + east) / 2, z: (north + south) / 2, width: east - west, depth: south - north, edgeClearanceM: SHORE_CLEARANCE_M }));
}
