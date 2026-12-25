import type { Area } from "./mapPen.js";

/** Largest team of the office form. */
export const MAX_TEAM_PEOPLE = 16;
/** One person's place in a team house. */
export const NOOK = { widthM: 3, depthM: 3.1 } as const;
const AISLE_M = 2.6, CORNER_WIDTH_M = 5.2, ONE_ROW_PEOPLE = 3;
/** Teams this narrow share a block of two houses. */
const NARROW_HOUSE_M = 14.5, PAIR_GAP_M = 1.6;
/** A wall on the south side of a place hides this much ground north of it on the 2D map. */
const BEHIND_WALLS_M = 2.8;
const FRONT_GARDEN_M = 2.4, LANE_M = 3.2, AVENUE_M = 2.8, AVENUE_GREEN_M = 1;
const COMMONS_HOUSE_DEPTH_M = 9, SQUARE_DEPTH_M = 15, EDGE_M = 7;
/** Between two terraces: the height of the edge, and the ground its steps need. */
const TERRACE_STEP_M = 0.75, TERRACE_GROUND_M = 1.6, TOP_TERRACE_M = 1.5;
/** Team rows between two commons. */
const ROWS_PER_COMMONS = 5;
const MIN_SIZE_M = 40, SIZE_STEP_M = 2, WIDE_PENALTY = 0.35;

export type VillageLot = { kind: "team" | "commons" | "square" | "park"; row: number; column: number; area: Area; level: number };
export type VillageLane = { area: Area; level: number };
export type VillageTerrace = { area: Area; rise: number };
export type VillageSteps = { area: Area; from: number; rise: number };
export type VillagePlan = {
  width: number; depth: number; columns: number;
  lots: VillageLot[]; lanes: VillageLane[]; avenues: Area[]; terraces: VillageTerrace[]; steps: VillageSteps[];
  spawn: { x: number; z: number };
};

/** Inner size of the house of a team. */
export function teamHouseSize(people: number): { width: number; depth: number; nookColumns: number; nookRows: 1 | 2 } {
  const nookRows = people <= ONE_ROW_PEOPLE ? 1 : 2, nookColumns = Math.ceil(people / nookRows);
  return { width: nookColumns * NOOK.widthM + CORNER_WIDTH_M, depth: nookRows * NOOK.depthM + AISLE_M, nookColumns, nookRows };
}
export const TEAM_CORNER_WIDTH_M = CORNER_WIDTH_M, TEAM_AISLE_M = AISLE_M;
export const VILLAGE_FRONT_M = FRONT_GARDEN_M, VILLAGE_BEHIND_M = BEHIND_WALLS_M;

/** House front that the shared rooms of a company need, in metres: large companies share them better. */
export const commonsFrontM = (people: number) => 12 + 0.95 * Math.min(people, 100) + 0.6 * Math.max(0, people - 100);

type Strip = { kind: "row" | "commons" | "square" | "ledge"; depth: number };

/** Places the houses, shared rooms, paths and terraces of a village. Every length is in metres, the middle of the map is 0, 0. */
export function planVillage(teamCount: number, peoplePerTeam: number): VillagePlan {
  const house = teamHouseSize(peoplePerTeam), pair = house.width < NARROW_HOUSE_M, perBlock = pair ? 2 : 1;
  const block = perBlock * house.width + (perBlock - 1) * PAIR_GAP_M, blocks = Math.ceil(teamCount / perBlock), shared = Math.max(1, Math.round(commonsFrontM(teamCount * peoplePerTeam) / block));
  const between = AVENUE_M + 2 * AVENUE_GREEN_M, rowDepth = BEHIND_WALLS_M + house.depth + FRONT_GARDEN_M + LANE_M, commonsDepth = BEHIND_WALLS_M + COMMONS_HOUSE_DEPTH_M + FRONT_GARDEN_M + LANE_M;
  const layoutFor = (columns: number) => {
    let commons = 1, rows = 0;
    for (;;) { rows = Math.ceil((blocks + Math.max(0, shared - commons * columns)) / columns); const needed = Math.max(1, Math.ceil(rows / ROWS_PER_COMMONS)); if (needed <= commons) break; commons = needed; }
    const width = columns * block + (columns - 1) * between + 2 * EDGE_M, depth = rows * rowDepth + commons * (commonsDepth + SQUARE_DEPTH_M) + 2 * EDGE_M;
    return { columns, rows, commons, width, depth };
  };
  const options = Array.from({ length: Math.min(24, blocks + shared) }, (_, i) => layoutFor(i + 1)), cost = (o: (typeof options)[number]) => Math.hypot(o.width, o.depth) + WIDE_PENALTY * Math.abs(o.width - o.depth * 1.25);
  const best = options.reduce((a, b) => cost(b) < cost(a) ? b : a), { columns, rows, commons } = best;

  // From north to south: groups of team rows with the shared rooms and their square between them.
  const strips: Strip[] = [], perGroup = Array.from({ length: commons + 1 }, (_, i) => Math.floor(rows / (commons + 1)) + (i < rows % (commons + 1) ? 1 : 0));
  perGroup.forEach((count, group) => {
    for (let i = 0; i < count; i += 1) strips.push({ kind: "row", depth: rowDepth });
    if (group === commons) return;
    if (count) strips.push({ kind: "ledge", depth: TERRACE_GROUND_M });
    strips.push({ kind: "commons", depth: commonsDepth }, { kind: "square", depth: SQUARE_DEPTH_M });
    if (perGroup[group + 1]) strips.push({ kind: "ledge", depth: TERRACE_GROUND_M });
  });
  const drops = strips.filter((strip) => strip.kind === "ledge").length;
  let level = Math.min(TOP_TERRACE_M, drops * TERRACE_STEP_M);

  const inner = columns * block + (columns - 1) * between, even = (value: number) => Math.max(MIN_SIZE_M, Math.ceil(value / SIZE_STEP_M) * SIZE_STEP_M);
  const content = strips.reduce((sum, strip) => sum + strip.depth, 0), width = even(inner + 2 * EDGE_M), depth = even(content + 2 * EDGE_M);
  const plan: VillagePlan = { width, depth, columns, lots: [], lanes: [], avenues: [], terraces: [], steps: [], spawn: { x: 0, z: 0 } };
  const columnX = (column: number) => -inner / 2 + block / 2 + column * (block + between), avenueX = (gap: number) => -inner / 2 + block + between / 2 + gap * (block + between), gaps = Math.max(1, columns - 1);
  let z = -content / 2, row = 0;
  const top = z, places: VillageLot[] = [];
  let groundFrom = -depth / 2;
  for (const strip of strips) {
    if (strip.kind === "ledge") {
      if (level > 0) {
        const lower = Math.max(0, level - TERRACE_STEP_M);
        plan.terraces.push({ area: { x: 0, z: (groundFrom + z) / 2, width, depth: z - groundFrom }, rise: level });
        for (let gap = 0; gap < gaps; gap += 1) plan.steps.push({ area: { x: columns > 1 ? avenueX(gap) : 0, z: z + 0.6, width: AVENUE_M, depth: 1.2 }, from: lower, rise: level });
        groundFrom = z; level = lower;
      }
      z += strip.depth; continue;
    }
    if (strip.kind === "square") {
      for (let column = 0; column < columns; column += 1) plan.lots.push({ kind: "square", row, column, area: { x: columnX(column), z: z + strip.depth / 2, width: block, depth: strip.depth }, level });
      if (!plan.spawn.z) plan.spawn = { x: columns % 2 ? columnX((columns - 1) / 2) : avenueX(columns / 2 - 1), z: z + 1.2 };
      z += strip.depth; row += 1; continue;
    }
    const houseDepth = strip.kind === "row" ? house.depth : COMMONS_HOUSE_DEPTH_M, middle = z + BEHIND_WALLS_M + houseDepth / 2;
    for (let column = 0; column < columns; column += 1) places.push({ kind: strip.kind === "row" ? "park" : "commons", row, column, area: { x: columnX(column), z: middle, width: block, depth: houseDepth }, level });
    plan.lanes.push({ area: { x: 0, z: z + strip.depth - LANE_M / 2, width: inner + 2 * AVENUE_GREEN_M, depth: LANE_M }, level });
    z += strip.depth; row += 1;
  }
  if (groundFrom > -depth / 2 && level > 0) plan.terraces.push({ area: { x: 0, z: (groundFrom + depth / 2) / 2, width, depth: depth / 2 - groundFrom }, rise: level });
  for (let gap = 0; gap < gaps; gap += 1) if (columns > 1) plan.avenues.push({ x: avenueX(gap), z: (top + z) / 2, width: AVENUE_M, depth: z - top });

  // The free places of the team rows: the nearest ones to the square hold the shared rooms that found no room beside it, the farthest ones become parks.
  const free = places.filter((lot) => lot.kind === "park").sort((a, b) => distance(a, plan.spawn) - distance(b, plan.spawn)), extra = Math.max(0, shared - places.filter((lot) => lot.kind === "commons").length);
  free.slice(0, extra).forEach((lot) => { lot.kind = "commons"; });
  free.slice(extra, extra + blocks).forEach((lot) => { lot.kind = "team"; });
  for (const lot of places) {
    if (lot.kind !== "team" || !pair) { plan.lots.push(lot); continue; }
    for (const side of [-1, 1]) plan.lots.push({ ...lot, area: { ...lot.area, x: lot.area.x + side * (house.width + PAIR_GAP_M) / 2, width: house.width } });
  }
  return plan;
}
const distance = (lot: VillageLot, to: { x: number; z: number }) => Math.hypot(lot.area.x - to.x, lot.area.z - to.z);
