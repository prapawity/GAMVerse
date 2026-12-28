import { pairedRows } from "./tenTeams/pairedRows.js";
import { TEAM_ROOMS_VARIANT, TEN_TEAM_VILLAGE_VARIANT } from "./tenTeams/definition.js";
import { teamCompoundSize } from "./tenTeams/compound.js";
import type { Area } from "./mapPen.js";
import { seededPick, type SeededPick } from "./seededPick.js";
import { lineAt, lineBetween, type Level, lineThrough, type SoftLine } from "./softLine.js";
import { detailFor, type Detail } from "./villageDetail.js";
import { besideSquare, GARDEN_M, PARK_M, placeOpenGround, placeRows, rowEndGardens, SQUARE_BESIDE_STREET_M, SQUARE_DEPTH_M, VIEW_M, withEnds } from "./villageEdges.js";
import { EDGE_GREEN_M, FOOT_GREEN_M, GREEN_M, LEVELS_M, northLevel, WALK_M, type VillageDraft, type VillageFrame, type VillagePlan } from "./villageFrame.js";
import { planMounds, planTerraces } from "./villageLand.js";
import { between, LANE_M, onGrid, SHARED_HOUSE_DEPTH_M, teamHouseSize, type VillageNeeds } from "./villageMeasures.js";
import { bridgesOf, planRiver, springOf } from "./villageRiver.js";
import { growRows, type RowItem, type VillageRow } from "./villageRows.js";
import { behindRow, climbOf, HILL_EDGE_M, LEVEL, rowNorthOf, rowSouthOf, streetRow } from "./villageStrips.js";
import { planWays } from "./villageWays.js";
export * from "./villageMeasures.js";
export { LEVELS_M, type VillagePlan } from "./villageFrame.js";

const SQUARE_M = { small: 15.5, middle: 19, wide: 22 } as const, SQUARE_WAY_M = 2.2;
/** People arrive this far north of the middle of the square and look at the fountain. */
const ARRIVAL_M = 4.1, SQUARE_MIDDLE_M = 0.2;
const WOOD_M = { small: 3, big: 7 } as const, HILLTOP_M = 9, FAR_BANK_M = 9.5, GATE_M = 5;
/** Without houses on the hill the look-out lies this far behind its edge. */
const LOOKOUT_BACK_M = 3.75;
/** The first green lies among the first houses; the next ones wait until EARLY_PEOPLE and FIRST_PEOPLE have their desks near the square. One garden for this many teams, and one small green or court between two houses for so many: there the row opens and the wood comes down to the lane. */
const FIRST_SHARED = 2, FIRST_PEOPLE = 100, OPEN_PER_TEAM = 2, GREEN_AFTER = 2, GREENS_FROM_TEAMS = 5, EARLY_PEOPLE = 40, SMALL_COMPANY = 12, SMALL_LESS_M = 8, BIG_COMPANY = 60;
const MIN_SIZE_M = 40, EDGE_SWING_M = [0, 0.5, 1, 1.5] as const, SPRING_LEVEL_M = 4;
/** In a large village also every third row leaves the parallel. */
const CLIMB_EVERY = 3;
/** A river longer than this to one side gets more bridges, at the gaps between the gardens. */
const SIDE_BRIDGE_M = { from: 42, apart: 42 } as const, BESIDE_BRIDGE_M = 1.6;

/** Places the houses, shared rooms, ways, terraces and the river of a village. Lengths are in metres; the middle of the map is 0, 0. */
export function planVillage(needs: VillageNeeds): VillagePlan {
  const { seed = 1 } = needs, pick = seededPick(seed * 31 + 5), { frame, glades } = frameOf(needs, pick), { squareTop, squareBottom, flank, gardens, riverRows, river, riverEdge, springX } = frame;
  const draft: VillageDraft = { spawn: { x: 0, z: (squareTop + squareBottom) / 2 + SQUARE_MIDDLE_M - ARRIVAL_M }, plaza: between(-flank + 0.2, flank - 0.2, squareTop - 1, squareBottom), lots: [], ways: [], lanes: [], ends: [], courts: [], crossings: [], terraces: [], ledges: [], mounds: [], steps: [], clearings: [] };
  placeRows(draft, frame.strips);
  placeOpenGround(draft, frame, glades);
  const reach = riverRows.length ? { west: Math.min(...riverRows.map((row) => row.west)), east: Math.max(...riverRows.map((row) => row.east)) } : { west: 0, east: 0 }, sideWays: number[] = [];
  for (const side of [-1, 1]) for (const x of gardens.map((garden) => besideGarden(garden)[side < 0 ? 0 : 1]).filter((x) => x * side > SIDE_BRIDGE_M.from && x > reach.west && x < reach.east).sort((a, b) => (a - b) * side)) if (sideWays.every((other) => Math.abs(other - x) > SIDE_BRIDGE_M.apart)) sideWays.push(onGrid(x));
  planWays(draft, frame, sideWays);
  planTerraces(draft, frame);
  draft.mounds.push(...planMounds(draft, frame));
  return centred({ ...draft, detail: frame.detail, river: { ...river, places: river.places.filter(({ x, width }) => sideWays.every((bridge) => Math.abs(bridge - x) > width / 2 + BESIDE_BRIDGE_M)), bridges: bridgesOf(river, sideWays), spring: springOf(riverEdge, river.north, springX) } }, frame);
}

/** The gaps west and east of a garden, where side ways lead to the river. */
const besideGarden = ({ x, width }: Area): [west: number, east: number] => [x - (width + GARDEN_M.gap) / 2, x + (width + GARDEN_M.gap) / 2];

/** The shared rooms that everybody needs come first, so that they stand nearest to the square, then the houses of the first teams. Other shared rooms, gardens and greens follow between the houses of later teams, or around the village when there are no more. */
function itemsOf({ teamCount, peoplePerTeam, sharedWidths, sharedSizes, teamSize, variant }: VillageNeeds, { teamsPerPark, teamsPerGreen }: Detail, pick: SeededPick): RowItem[] {
  const { width, depth } = teamSize ?? (variant ? teamCompoundSize(peoplePerTeam) : teamHouseSize(peoplePerTeam)), shared = sharedWidths.map((wide, index): RowItem => ({ kind: "shared", index, width: sharedSizes?.[index]?.width ?? wide, depth: sharedSizes?.[index]?.depth ?? SHARED_HOUSE_DEPTH_M })), items = shared.slice(0, FIRST_SHARED), open: RowItem[] = [], later = shared.slice(FIRST_SHARED);
  for (let index = 0; index < teamCount; index += 1) {
    items.push({ kind: "team", index, width, depth });
    if (index % teamsPerGreen === GREEN_AFTER && teamCount >= GREENS_FROM_TEAMS) (index * peoplePerTeam < EARLY_PEOPLE ? items : open).push({ kind: "green", index, ...GREEN_M });
    if (later.length) open.push(later.shift()!);
    if ((index + 1) % teamsPerPark === 0) open.push({ kind: "park", index, width: pick.between(PARK_M.least, PARK_M.most), depth });
    if ((index + 1) * peoplePerTeam >= FIRST_PEOPLE) items.push(...open.splice(0, OPEN_PER_TEAM));
  }
  return [...items, ...open, ...later];
}

/** Where everything lies, and how large the map has to be. First from west to east, then from the street to the north and to the south. */
function frameOf(needs: VillageNeeds, pick: SeededPick): { frame: VillageFrame; glades: { from: number; to: number }[] } {
  const people = needs.teamCount * needs.peoplePerTeam, small = people <= SMALL_COMPANY;
  const detail = detailFor(people, needs.teamCount, needs.variant === TEAM_ROOMS_VARIANT);
  const items = itemsOf(needs, detail, pick);
  const grown = needs.variant === TEN_TEAM_VILLAGE_VARIANT ? pairedRows(items, pick) : growRows(items, pick, detail.growth);
  const streetGrown = grown.find(({ row }) => row === 0)!;
  const half = (small ? SQUARE_M.small : people < BIG_COMPANY ? SQUARE_M.middle : SQUARE_M.wide) / 2, flank = half + SQUARE_WAY_M;
  // Also the smallest village has a garden beside its square.
  const westEnd = Math.min(streetGrown.west - 1, -flank - GARDEN_M.least), springX = Math.max(streetGrown.east - 4, flank + 4.5), beside = besideSquare(westEnd, springX - 5, flank, detail.squareGardens / 2);
  const wood = small ? WOOD_M.small : WOOD_M.big, reachWest = Math.min(westEnd, streetGrown.west - (small ? 0 : GATE_M), ...grown.map((row) => row.west)), reachEast = Math.max(...grown.map((row) => row.east), springX + 4);
  const even = (value: number) => Math.max(MIN_SIZE_M, Math.ceil(value / 2) * 2), width = even(reachEast - reachWest + 2 * wood), west = onGrid((reachWest + reachEast - width) / 2), east = west + width;
  const endGardens = rowEndGardens(beside.gardens.length + grown.flatMap((row) => row.places).filter(({ kind }) => kind === "park").length), rows = grown.map((row) => withEnds(row, west, east, endGardens, detail.gladeFromM));
  let team = 0;
  for (const place of rows.flatMap((row) => row.places)) if (place.kind === "team") { place.bay = needs.variant ? 0 : needs.bays?.(team) ?? 0; team += 1; }

  const street = streetRow(rows.find(({ row }) => row === 0)!, LEVELS_M.middle, flank + 2, pick), hillRows: VillageFrame["hillRows"] = [], riverRows: VillageFrame["riverRows"] = [];
  const upper = rows.filter((item) => item.row < 0).reverse(), lower = rows.filter((item) => item.row > 0), climb = (row: VillageRow, last: VillageRow | undefined) => row === last || row.row % CLIMB_EVERY === 0 ? climbOf(row, pick) : LEVEL;
  for (const row of upper) hillRows.push(rowNorthOf(hillRows.at(-1) ?? street, row, northLevel(detail), hillRows.length ? 0 : HILL_EDGE_M, detail.levelFor, pick, climb(row, upper.at(-1))));
  const hillEdge = hillEdgeOf(street, hillRows[0], west, east);
  const squareTop = SQUARE_BESIDE_STREET_M, squareBottom = squareTop + SQUARE_DEPTH_M;
  const gardens = beside.gardens.map(({ from, to }) => { const top = lineBetween(street.lane, from, to).south + SQUARE_BESIDE_STREET_M; return between(from, to, top, top + SQUARE_DEPTH_M); });
  const edges: Level[] = [{ west: -flank, east: flank, z: squareBottom + EDGE_GREEN_M }, ...gardens.map(({ x, z, width: wide, depth }) => ({ west: x - wide / 2 + 1, east: x + wide / 2 - 1, z: z + depth / 2 + EDGE_GREEN_M + pick.from(EDGE_SWING_M) })), { west: springX - SPRING_LEVEL_M, east: springX + SPRING_LEVEL_M, z: squareBottom + EDGE_GREEN_M + pick.from(EDGE_SWING_M) }];
  const riverEdge = lineThrough(edges), { walk, ...river } = planRiver(riverEdge, { west, springX, flank }, gardens.flatMap((garden) => besideGarden(garden)), pick, detail.water.long);
  let way: SoftLine = walk, wayM = WALK_M;
  for (const row of lower) { const placed = rowSouthOf(way, wayM, row, LEVELS_M.river, detail.levelFor, pick, climb(row, lower.at(-1))); riverRows.push(placed); way = placed.lane; wayM = LANE_M; }

  const lastNorth = hillRows.at(-1) ?? street, hilltop = hillRows.length ? behindRow(lastNorth, lastNorth.axisX - VIEW_M.width / 2, lastNorth.axisX + VIEW_M.width / 2) : lineAt(hillEdge, 0) - LOOKOUT_BACK_M, north = Math.min(...lastNorth.places.map((place) => place.north), hilltop) - (small ? HILLTOP_M - 1 : HILLTOP_M);
  const south = lineBetween(way, west, east).south, southEnd = riverRows.length ? south + LANE_M / 2 : south + FAR_BANK_M, depth = even(southEnd - north + 2 * wood - (small ? SMALL_LESS_M : 6)), top = onGrid((north + southEnd - depth) / 2);
  return { glades: beside.glades, frame: { pick, detail, strips: [...[...hillRows].reverse(), street, ...riverRows], street, hillRows, riverRows, hillEdge, riverEdge, river, walk, hilltop, southEnd, squareTop, squareBottom, half, flank, springX, gardens, west, east, top, bottom: top + depth } };
}

/** The edge of the hill runs between the houses of the main street and the lane above them, and bends with both. */
function hillEdgeOf(street: VillageFrame["street"], above: VillageFrame["street"] | undefined, west: number, east: number): SoftLine {
  const STEP_M = 2, points: { x: number; z: number }[] = [];
  for (let x = west; x <= east; x += STEP_M) points.push({ x, z: Math.min(behindRow(street, x - 0.5, x + 0.5) - FOOT_GREEN_M, above ? lineAt(above.lane, x) + LANE_M / 2 + EDGE_GREEN_M : Infinity) });
  return points;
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
