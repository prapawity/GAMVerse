import type { Bed, HouseCorner, HouseForm, HouseMiddle, HousePlace, HouseYard } from "../designTypes.js";
import { NOOK, TEAM_AISLE_M, TEAM_CORNER_WIDTH_M, teamHouseSize, VILLAGE_FRONT_M } from "../villageMeasures.js";

/** A rectangle by its north-west corner, in metres from the north-west corner inside the house. */
export type Rect = { x: number; z: number; width: number; depth: number };
/** Pieces of a house side by side, from `north` (0, or less for a bay) to `depth`. Where these differ, the outline has a step. */
export type HousePart = { x: number; width: number; north: number; depth: number };
/** An opening in an outer wall: `at` is its middle along the wall. `terrace` is the step beside the deck. */
export type HouseSideDoor = { side: "west" | "east"; at: number };
export type HousePlan = {
  parts: readonly HousePart[];
  places: readonly (Rect & Omit<HousePlace, "index" | "person">)[];
  corner: Rect & HouseCorner;
  middles: readonly (Rect & HouseMiddle)[];
  yard?: Rect & HouseYard;
  front: Rect & { west: Bed; east: Bed | null };
  door: { x: number; z: number };
  /** The door from the corner to the deck: x of the wall, z of the middle. */
  terrace?: { x: number; z: number };
  /** Where a side door may be, when a trail passes there. */
  sideDoors: readonly HouseSideDoor[];
};

/** An outer wall: half of it belongs to the house, the free ground begins behind all of it. */
export const OUTER_WALL_M = 0.2;
/** Half of the way to the front door with its gate. */
export const WAY_HALF_M = 1.25;
const STEP_AISLE_M = 2, STEP_M = 2, DECK_M = { least: 3, most: 6.5, share: 0.45, depth: 2.2 } as const;
const COURT_CORNER_DEPTH_M = NOOK.depthM + TEAM_AISLE_M, DEEP_CORNER_M = 8;
/** Places in an island; the way north of them, and the wider one south of them, because the south wall hides what stands close to it. */
const ISLAND_M = { place: 2.45, north: 1.75 } as const;

/** How far the corner of these plans stands out behind the house. One sees from afar where the landmark of the team is. */
export const BAY_M = 1.5;
const WITH_BAY: ReadonlySet<HouseForm> = new Set(["row", "middle"]);
export const bayOf = (form: HouseForm, people: number): number => WITH_BAY.has(form) && teamHouseSize(people).nookRows > 1 ? BAY_M : 0;

/** The floor plan of a house for this many people. */
export function housePlan(form: HouseForm, people: number): HousePlan {
  const { nookColumns, nookRows } = teamHouseSize(people), middle = Math.ceil(nookColumns / 2);
  if (form === "islands" && nookRows > 1) return islands(people);
  if (form === "step") return wings(people, { west: nookColumns, aisle: STEP_AISLE_M, corner: nookRows * NOOK.depthM + STEP_AISLE_M + STEP_M });
  if (form === "court" && nookRows > 1) return wings(people, { west: middle, aisle: TEAM_AISLE_M, corner: COURT_CORNER_DEPTH_M });
  return wings(people, { west: form === "middle" || form === "court" ? middle : nookColumns, aisle: TEAM_AISLE_M, bay: bayOf(form, people) });
}

/** Rows of desks along the north and the south wall with an aisle between them. `west` columns stand west of the corner, the others east of it. */
function wings(people: number, { west, aisle, corner: cornerDepth, bay = 0 }: { west: number; aisle: number; corner?: number; bay?: number }): HousePlan {
  const { width, depth: lotDepth, nookColumns, nookRows } = teamHouseSize(people), depth = nookRows * NOOK.depthM + aisle, southZ = NOOK.depthM + aisle, deepest = cornerDepth ?? depth;
  const columnX = (column: number) => column * NOOK.widthM + (column < west ? 0 : TEAM_CORNER_WIDTH_M), cornerX = west * NOOK.widthM, cornerEnd = cornerX + TEAM_CORNER_WIDTH_M, door = { x: cornerX + TEAM_CORNER_WIDTH_M / 2, z: deepest };
  const sides = [{ side: "west" as const, x: 0, width: cornerX }, { side: "east" as const, x: cornerEnd, width: width - cornerEnd }].filter((wing) => wing.width > 0);
  const middles: (Rect & HouseMiddle)[] = sides.map((wing) => ({ kind: "aisle", x: wing.x, z: NOOK.depthM, width: wing.width, depth: aisle, walls: nookRows > 1 ? [] : ["south"] }));
  for (let place = people; place < nookColumns * nookRows; place += 1) middles.push({ kind: "spare", x: columnX(place % nookColumns), z: southZ, width: NOOK.widthM, depth: NOOK.depthM, walls: ["south"] });
  const parts: HousePart[] = [...sides.slice(0, 1).map((wing) => ({ x: wing.x, width: wing.width, north: 0, depth })), { x: cornerX, width: TEAM_CORNER_WIDTH_M, north: -bay, depth: deepest }, ...sides.slice(1).map((wing) => ({ x: wing.x, width: wing.width, north: 0, depth }))];
  const plan = {
    parts, middles, door, corner: { x: cornerX, z: -bay, width: TEAM_CORNER_WIDTH_M, depth: deepest + bay, bay, deep: deepest > DEEP_CORNER_M, open: sides.map(({ side }) => side), deck: deepest > depth },
    places: Array.from({ length: people }, (_, i) => ({ x: columnX(i % nookColumns), z: i < nookColumns ? 0 : southZ, width: NOOK.widthM, depth: NOOK.depthM, side: i < nookColumns ? "north" as const : "south" as const, island: null, passage: false })),
    sideDoors: sides.map(({ side }) => ({ side, at: NOOK.depthM + aisle / 2 })),
  };
  if (deepest > depth) {
    // The corner reaches into the garden; the deck lies beside it, and the garden before the rest of the desks.
    const long = Math.min(cornerX, Math.max(DECK_M.least, Math.min(DECK_M.most, cornerX * DECK_M.share))), z = depth + OUTER_WALL_M, from = cornerX - long;
    return { ...plan, yard: { kind: "deck", x: from, z, width: long - OUTER_WALL_M, depth: DECK_M.depth }, terrace: { x: cornerX, z: depth + (STEP_M + OUTER_WALL_M) / 2 }, front: { x: 0, z, width: cornerX, depth: VILLAGE_FRONT_M, west: [0, from], east: null } };
  }
  const yard = deepest < depth ? { yard: { kind: "court" as const, x: cornerX + OUTER_WALL_M, z: deepest + OUTER_WALL_M, width: TEAM_CORNER_WIDTH_M - 2 * OUTER_WALL_M, depth: depth - deepest } } : {};
  return { ...plan, ...yard, front: { x: 0, z: lotDepth + OUTER_WALL_M, width, depth: VILLAGE_FRONT_M, west: [0, door.x - WAY_HALF_M], east: [door.x + WAY_HALF_M, width] } };
}

/** Desks in blocks of four, back to back in the middle of the room. The ways run along the walls. */
function islands(people: number): HousePlan {
  const plan = wings(people, { west: teamHouseSize(people).nookColumns, aisle: TEAM_AISLE_M }), { nookColumns, depth } = teamHouseSize(people), width = nookColumns * NOOK.widthM, south = ISLAND_M.north + 2 * ISLAND_M.place;
  const at = (i: number) => ({ x: (i % nookColumns) * NOOK.widthM, z: ISLAND_M.north + (i < nookColumns ? 0 : ISLAND_M.place), width: NOOK.widthM, depth: ISLAND_M.place }), strip = { kind: "strip" as const, x: 0, width };
  const middles: (Rect & HouseMiddle)[] = [{ ...strip, z: 0, depth: ISLAND_M.north, walls: ["north"] }, { ...strip, z: south, depth: depth - south, walls: ["south"] }];
  for (let place = people; place < 2 * nookColumns; place += 1) middles.push({ kind: "spare", ...at(place), walls: [] });
  return { ...plan, middles, places: plan.places.map((_, i) => { const column = i % nookColumns, last = nookColumns - 1; return { ...at(i), side: i < nookColumns ? "south" : "north", island: column % 2 === 0 && column < last ? "east" : "west", passage: column === 0 || column === last }; }), sideDoors: [{ side: "west", at: (south + depth) / 2 }] };
}
