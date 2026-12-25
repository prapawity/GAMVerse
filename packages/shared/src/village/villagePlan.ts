import type { Area } from "./mapPen.js";
import { seededPick, type SeededPick } from "./seededPick.js";
import { planRiver, planTerraces } from "./villageLand.js";
import { between, LANE_M, LEVELS_M, onGrid, RIVER_STRIP_M, SHARED_HOUSE_DEPTH_M, STREET_M, teamHouseSize, VILLAGE_BEHIND_M, VILLAGE_FRONT_M, type RowStrip, type VillageDraft, type VillageFrame, type VillageNeeds, type VillagePlan } from "./villageMeasures.js";
import { growRows, type RowItem, type VillageRow } from "./villageRows.js";
import { planWays } from "./villageWays.js";
export * from "./villageMeasures.js";

const SETBACKS_M = [0, 0.4, 0.75, 1.1] as const, SETBACK_MOST_M = 1.1;
const STREET_STRIP_M = 5, LANE_STRIP_M = 3.2;
const SQUARE = { depthM: 15, smallM: 15.5, middleM: 19, wideM: 22 } as const, SQUARE_WAY_M = 3.4, GARDEN_M = { least: 16, most: 24, gap: 2.5 } as const;
/** Green along the upper side of an edge; the edge, its stairs and the green below it. */
const EDGE_GREEN_M = 0.75, LEDGE_M = 2.25;
const WOOD_M = { small: 5, big: 7 } as const, HILLTOP_M = 6.5, VIEW_M = 5, FAR_BANK_M = 6.5, GLADE_M = { least: 8, most: 12 } as const, ROW_END_M = 2.5;
/** One garden between the houses for this many teams, and a few at the ends of the rows. More than MOST_GARDENS would look alike. */
const TEAMS_PER_PARK = 5, MOST_GARDENS = 12, ROW_END_GARDENS = 3, PARK_M = { least: 16, most: 18 } as const, SMALL_COMPANY = 12, BIG_COMPANY = 60;
const MIN_SIZE_M = 40;

/** Places the houses, shared rooms, ways, terraces and the river of a village. Lengths are in metres; the middle of the map is 0, 0. */
export function planVillage(needs: VillageNeeds): VillagePlan {
  const { teamCount, peoplePerTeam, seed = 1 } = needs, pick = seededPick(seed * 31 + 5), house = teamHouseSize(peoplePerTeam), people = teamCount * peoplePerTeam;
  const rows = growRows(itemsOf(needs, pick), pick), { strips, frame } = frameOf(rows, house.depth, people, pick);
  const draft: VillageDraft = { spawn: { x: 0, z: STREET_M / 4 }, plaza: between(-frame.flank + 0.3, frame.flank - 0.3, frame.squareTop - 1, frame.squareBottom), lots: [], ways: [], crossings: [], terraces: [], ledges: [], steps: [], clearings: [] };
  placeBuildings(draft, strips, pick);
  placeGardens(draft, frame, 2 * frame.half);
  placeEdges(draft, strips, frame);
  planWays(draft, frame);
  planTerraces(draft, frame);
  const river = planRiver(frame);
  return centred({ ...draft, river }, frame);
}

/** Shared rooms come first, so that they stand nearest to the square; gardens lie between the houses. */
function itemsOf({ teamCount, peoplePerTeam, sharedWidths }: VillageNeeds, pick: SeededPick): RowItem[] {
  const { width, depth } = teamHouseSize(peoplePerTeam), items: RowItem[] = sharedWidths.map((shared, index) => ({ kind: "shared", index, width: shared, depth: SHARED_HOUSE_DEPTH_M }));
  for (let index = 0; index < teamCount; index += 1) {
    items.push({ kind: "team", index, width, depth });
    if ((index + 1) % TEAMS_PER_PARK === 0) items.push({ kind: "park", index, width: pick.between(PARK_M.least, PARK_M.most), depth });
  }
  return items;
}

/** Where everything lies from north to south, and how large the map has to be. */
function frameOf(rows: readonly VillageRow[], houseDepth: number, people: number, pick: SeededPick): { strips: RowStrip[]; frame: VillageFrame } {
  const small = people <= SMALL_COMPANY, strips: RowStrip[] = [], reachOf = (row: VillageRow) => SETBACK_MOST_M + VILLAGE_FRONT_M + Math.max(houseDepth, ...row.places.map((place) => place.depth)) + VILLAGE_BEHIND_M;
  let z = -STREET_STRIP_M / 2, hillEdge = 0;
  for (const row of rows.filter((item) => item.row <= 0).reverse()) {
    if (row.row === 0) { strips.push({ ...row, level: LEVELS_M.middle, front: z, laneZ: 0 }); hillEdge = onGrid(z - reachOf(row) - LEDGE_M); z = hillEdge - EDGE_GREEN_M; continue; }
    strips.unshift({ ...row, level: LEVELS_M.hill, front: z - LANE_STRIP_M, laneZ: z - LANE_STRIP_M / 2 }); z -= LANE_STRIP_M + reachOf(row);
  }
  const hilltop = z, squareTop = STREET_STRIP_M / 2, squareBottom = squareTop + SQUARE.depthM, riverEdge = onGrid(squareBottom + EDGE_GREEN_M), riverZ = riverEdge + LEDGE_M + RIVER_STRIP_M / 2, walkZ = riverZ + RIVER_STRIP_M / 2 + LANE_M / 2;
  z = walkZ + LANE_M / 2;
  for (const row of rows.filter((item) => item.row > 0)) { const front = z + reachOf(row); strips.push({ ...row, level: LEVELS_M.river, front, laneZ: front + LANE_STRIP_M / 2 }); z = front + LANE_STRIP_M; }
  const riverRows = strips.filter((row) => row.row > 0), hillRows = strips.filter((row) => row.row < 0).reverse(), street = strips.find((row) => row.row === 0)!, southEnd = riverRows.length ? z : z + FAR_BANK_M;
  const half = (small ? SQUARE.smallM : people < BIG_COMPANY ? SQUARE.middleM : SQUARE.wideM) / 2, flank = half + SQUARE_WAY_M, springX = Math.max(street.east - 4, flank + 4.5);
  // Around everything lies a belt of wood.
  const wood = small ? WOOD_M.small : WOOD_M.big, reachWest = Math.min(...strips.map((row) => row.west), -flank - 4), reachEast = Math.max(...strips.map((row) => row.east), springX + 4), north = hilltop - (small ? HILLTOP_M - 2 : HILLTOP_M);
  const even = (value: number) => Math.max(MIN_SIZE_M, Math.ceil(value / 2) * 2), width = even(reachEast - reachWest + 2 * wood), depth = even(southEnd - north + 2 * wood - 3), west = onGrid((reachWest + reachEast - width) / 2), top = onGrid((north + southEnd - depth) / 2);
  return { strips, frame: { pick, street, hillRows, riverRows, hillEdge, hilltop, squareTop, squareBottom, riverEdge, riverZ, walkZ, southEnd, half, sideWay: half + SQUARE_WAY_M / 2, flank, springX, west, east: west + width, top, bottom: top + depth } };
}

/** The buildings stand a little forward or back. Gardens need no room for walls and reach from behind the houses beside them to the lane. */
function placeBuildings(draft: VillageDraft, strips: readonly RowStrip[], pick: SeededPick): void {
  for (const row of strips) for (const { kind, index, x, width, depth } of row.places) {
    const setback = kind === "park" ? 0 : pick.from(SETBACKS_M);
    draft.lots.push({ kind, index, row: row.row, level: row.level, laneZ: row.laneZ, area: { x, z: row.front - setback - VILLAGE_FRONT_M - depth / 2, width, depth } });
  }
}

/** The square, and gardens on both sides of it as far as the row of houses across the street reaches. */
function placeGardens(draft: VillageDraft, { street, flank, springX, squareTop, squareBottom }: VillageFrame, squareWidth: number): void {
  const lot = (kind: "square" | "garden", area: Area) => draft.lots.push({ kind, index: 0, row: 0, level: LEVELS_M.middle, laneZ: 0, area });
  lot("square", between(-squareWidth / 2, squareWidth / 2, squareTop, squareBottom));
  for (const [from, to] of [[street.west - 1, -flank], [flank, springX - 5]] as const) {
    // Gardens from the square outward; what is left at the end becomes a glade.
    const free = to - from, count = Math.floor((free + GARDEN_M.gap) / (GARDEN_M.least + GARDEN_M.gap)), wide = Math.min(GARDEN_M.most, (free + GARDEN_M.gap) / count - GARDEN_M.gap), rest = free - count * (wide + GARDEN_M.gap), side = from < 0 ? -1 : 1;
    const area = (near: number, width: number) => between(side < 0 ? to - near - width : from + near, side < 0 ? to - near : from + near + width, squareTop, squareBottom);
    for (let i = 0; i < count; i += 1) lot("garden", area(i * (wide + GARDEN_M.gap), wide));
    if (rest > GLADE_M.least) draft.clearings.push({ kind: "glade", area: area(free - rest + 0.5, rest - 1), laneZ: 0 });
  }
}

/** Free ground at the ends of the rows becomes a garden or, when it is small, a glade in the wood. */
function placeEdges(draft: VillageDraft, strips: readonly RowStrip[], frame: VillageFrame): void {
  const { west, east, hilltop, walkZ, southEnd, riverRows, hillRows, street } = frame, axisX = (hillRows.at(-1) ?? street).axisX;
  draft.clearings.push({ kind: "view", area: between(axisX - 5, axisX + 5, hilltop - VIEW_M - 0.5, hilltop - 0.5), laneZ: hilltop });
  if (!riverRows.length) draft.clearings.push({ kind: "fire", area: between(-5, 5, walkZ + LANE_M / 2 + 0.2, southEnd + 0.5), laneZ: walkZ });
  let gardens = Math.max(0, draft.lots.filter(({ kind }) => kind === "garden" || kind === "park").length + ROW_END_GARDENS - MOST_GARDENS);
  for (const row of strips) for (const side of [-1, 1]) {
    const near = side < 0 ? -row.west + ROW_END_M : row.east + ROW_END_M, free = (side < 0 ? -west : east) - WOOD_M.small - near;
    if (row.row === 0 || free < GLADE_M.least) continue;
    const garden = free >= PARK_M.least && gardens < ROW_END_GARDENS, wide = Math.min(free, garden ? GARDEN_M.most : GLADE_M.most), depth = Math.max(...row.places.map((place) => place.depth)), x = side * (near + wide / 2);
    if (garden) gardens += 1;
    if (garden) draft.lots.push({ kind: "park", index: 0, row: row.row, level: row.level, laneZ: row.laneZ, area: { x, z: row.front - VILLAGE_FRONT_M - depth / 2, width: wide, depth } });
    else draft.clearings.push({ kind: "glade", area: { x, z: row.laneZ - LANE_M / 2 - 3.8, width: wide, depth: 7.5 }, laneZ: row.laneZ });
  }
}

/** Moves everything so that the middle of the map is 0, 0. */
function centred(plan: Omit<VillagePlan, "width" | "depth">, { west, east, top, bottom }: VillageFrame): VillagePlan {
  const dx = (west + east) / 2, dz = (top + bottom) / 2, moved = <T>(value: T): T => {
    if (Array.isArray(value)) return value.map(moved) as T;
    if (typeof value !== "object" || value === null) return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, key === "x" ? (item as number) - dx : key === "z" || key === "laneZ" || key === "walkZ" ? (item as number) - dz : moved(item)])) as T;
  };
  return { width: east - west, depth: bottom - top, ...moved(plan) };
}
