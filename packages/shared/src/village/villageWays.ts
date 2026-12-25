import { lineAt, lineBetween, lineFrom, type SoftLine } from "./softLine.js";
import type { Detail } from "./villageDetail.js";
import { AXIS_STAIR_M, LEVELS_M, STAIRS_M, WALK_M, type RowStrip, type VillageDraft, type VillageFrame, type VillageLane } from "./villageFrame.js";
import { AVENUE_M, BEYOND_M, between, LANE_M, onGrid, STREET_M, TRAIL_M, type VillageSteps, type VillageWay } from "./villageMeasures.js";
import { AXIS_GAP_M } from "./villageRows.js";
import { walkedLane } from "./villageStrips.js";

const LEVEL_M = 0.08, OVERLAP_M = 0.4, ONE_PIECE_M = 3;
const TRAIL_STAIR_M = 2.5, SIDE_STAIR_M = 2.5, FIRE_WAY_M = 1.2;
/** A trail that has no row behind it ends between its two houses, a little north of their side doors. */
const GAP_REACH_M = 4, COURT_M = 1.6;
/** The way around a small green leaves the lane beside it and comes back on the other side: half of its width, how far it goes to the north, and the distance of its round pieces. */
const LOOP_M = { half: 5.2, deep: 9.1, step: 0.95 } as const;
/** Where the avenue steps aside it follows the lane between its two halves. */
const STEP_ASIDE_M = 2.5;
/** Places where ways cross. */
const ROUND_M = { main: 8, avenue: 6.4, bridge: 5.2 } as const;

/** The pieces of a way along a bending line. */
export function piecesAlong(line: SoftLine, width: number, kind: VillageWay["kind"], bend: Detail["bend"]): (VillageWay & { round?: boolean })[] {
  // Straight stretches are one piece, however many houses stand along them.
  const stops = line.filter(({ z }, i) => i === 0 || i === line.length - 1 || Math.abs(z - line[i - 1]!.z) >= LEVEL_M || Math.abs(z - line[i + 1]!.z) >= LEVEL_M);
  return stops.slice(1).flatMap((to, i) => {
    const from = stops[i]!;
    if (to.x - from.x < 0.05) return [];
    if (Math.abs(to.z - from.z) < LEVEL_M) return [{ kind, area: between(from.x - OVERLAP_M, to.x + OVERLAP_M, (from.z + to.z - width) / 2, (from.z + to.z + width) / 2) }];
    if (!bend) return [{ kind, round: true, area: { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, width: to.x - from.x + ONE_PIECE_M, depth: width + Math.abs(to.z - from.z) } }];
    const { step, long } = bend, count = Math.max(2, Math.ceil((to.x - from.x) / step));
    return Array.from({ length: count + 1 }, (_, n) => { const x = from.x + ((to.x - from.x) * n) / count; return { kind, round: true, area: { x, z: lineAt([from, to], x), width: width * long, depth: width } }; });
  });
}
/** The middles of the gaps between the houses of a row, without the avenue. */
export const gapsOf = (row: RowStrip) => row.places.slice(1).flatMap((place, i) => { const before = row.places[i]!, x = (before.x + before.width / 2 + place.x - place.width / 2) / 2; return Math.abs(x - row.axisX) < AXIS_GAP_M / 2 || [before, place].some(({ kind }) => kind === "end" || kind === "green") ? [] : [x]; });

/** Pieces lie as close on the steep sides of the way around a green as at its top. */
const softShare = (share: number) => share + Math.sin(share * 2 * Math.PI) * -0.045;
/** The lane forks: a trodden path runs around the green. */
function loopAround(x: number, laneZ: number): (VillageWay & { round: true })[] {
  const { half, deep, step } = LOOP_M, count = Math.round((Math.PI * (half + deep)) / 2 / step);
  return Array.from({ length: count + 1 }, (_, i) => { const turn = Math.PI * softShare(i / count); return { kind: "trail", round: true, area: { x: x - half * Math.cos(turn), z: laneZ - LANE_M / 4 - (deep - LANE_M / 4) * Math.sin(turn), width: TRAIL_M * 1.1, depth: TRAIL_M } }; });
}
/** Stairs in front of an edge; they stand on the grid on which steps are checked. */
function stairs(edge: SoftLine, x: number, width: number, rise: number, from: number): VillageSteps {
  const middle = onGrid(x), half = onGrid(width / 2), z = onGrid(lineBetween(edge, middle - half, middle + half).north);
  return { area: { x: middle, z: z + STAIRS_M / 2, width: 2 * half, depth: STAIRS_M }, rise, from };
}

/** The main street from edge to edge, the avenue through the middle of everything, a lane in front of every row and trails between the houses. */
export function planWays(draft: VillageDraft, frame: VillageFrame, sideWays: readonly number[]): void {
  const { street, hillRows, riverRows, hillEdge, riverEdge, hilltop, walk, west, east, squareBottom, river, detail: { hill, bend, trailEvery } } = frame, uphill = (x: number, width: number): VillageSteps => hill ? stairs(hillEdge, x, width, LEVELS_M.hill, LEVELS_M.middle) : { ...stairs(hillEdge, x, width, LEVELS_M.middle, LEVELS_M.river), up: "south" }, trailsOf = (row: RowStrip) => gapsOf(row).filter((_, i) => i % trailEvery === 0);
  const upright = (kind: VillageWay["kind"], x: number, north: number, south: number, width: number) => { if (south > north) draft.ways.push({ kind, area: between(x - width / 2, x + width / 2, north, south) }); };
  const lane = (kind: VillageLane["kind"], line: SoftLine, width: number, row: number) => { draft.lanes.push({ kind, line, width, row }); draft.ways.push(...piecesAlong(line, width, kind === "street" ? "street" : "lane", bend)); };
  const round = (x: number, z: number, size: number, main = false) => draft.crossings.push({ x, z, size, main });
  lane("street", lineFrom(street.lane, west - BEYOND_M, east + BEYOND_M), STREET_M, 0);
  round(0, 0, ROUND_M.main, true);

  // Up the hill.
  draft.steps.push(uphill(0, AXIS_STAIR_M));
  let axisX = 0, from = 0;
  // The avenue crosses the lane at one round place, or it follows the lane from one half to the other.
  const cross = (x: number, z: number) => { if (Math.abs(x - axisX) < STEP_ASIDE_M) round((axisX + x) / 2, z, ROUND_M.avenue); else { round(axisX, z, ROUND_M.avenue); draft.ways.push({ kind: "avenue", area: between(Math.min(axisX, x), Math.max(axisX, x) + AVENUE_M / 2, z - LANE_M / 2, z + LANE_M / 2) }); } };
  for (const row of hillRows) { const z = lineAt(row.lane, row.axisX); upright("avenue", axisX, z, from, AVENUE_M); cross(row.axisX, z); axisX = row.axisX; from = z; }
  upright("avenue", axisX, hilltop - 1, from, AVENUE_M);
  const above = hillRows[0];
  const intoGap = (row: RowStrip, x: number) => { const north = Math.max(...row.places.filter((place) => Math.abs(place.x - x) < place.width / 2 + GAP_REACH_M).map((place) => (place.north + place.south) / 2)) - COURT_M; upright("trail", x, north, lineAt(row.lane, x), TRAIL_M); draft.courts.push({ x, z: north }); };
  for (const x of trailsOf(street)) if (!above || x <= above.west || x >= above.east) intoGap(street, x); else { draft.steps.push(uphill(x, TRAIL_STAIR_M)); upright("trail", x, lineAt(above.lane, x), lineAt(street.lane, x) - 1, TRAIL_M); }
  hillRows.forEach((row, i) => { const next = hillRows[i + 1]; for (const x of trailsOf(row)) if (next && x > next.west - 1 && x < next.east + 1) upright("trail", x, lineAt(next.lane, x), lineAt(row.lane, x), TRAIL_M); else intoGap(row, x); });

  // Down from the square: stair, bridge and avenue in one line with the fountain.
  const edge = stairs(riverEdge, 0, AXIS_STAIR_M, LEVELS_M.middle, LEVELS_M.river), shore = lineAt(river.north, 0);
  draft.steps.push(edge);
  upright("avenue", 0, squareBottom - 0.2, edge.area.z - STAIRS_M / 2 + 0.2, AVENUE_M); upright("avenue", 0, edge.area.z + STAIRS_M / 2 - 0.2, shore, AVENUE_M);
  for (const x of sideWays) {
    const side = stairs(riverEdge, x, SIDE_STAIR_M, LEVELS_M.middle, LEVELS_M.river);
    draft.steps.push(side); upright("trail", x, lineAt(street.lane, x), side.area.z - STAIRS_M / 2 + 0.2, TRAIL_M); upright("trail", x, side.area.z + STAIRS_M / 2 - 0.2, lineAt(river.north, x), TRAIL_M);
    upright("trail", x, lineAt(river.south, x), lineAt(walk, x), TRAIL_M);
  }
  const walkZ = lineAt(walk, 0), last = riverRows.at(-1), fire = draft.clearings.find(({ kind }) => kind === "fire");
  upright("avenue", 0, lineAt(river.south, 0), walkZ, AVENUE_M); round(0, walkZ, ROUND_M.bridge);
  if (fire) upright("avenue", 0, walkZ, fire.area.z - fire.area.depth / 2 + FIRE_WAY_M, TRAIL_M + 0.5);
  axisX = 0; from = walkZ;
  riverRows.forEach((row, i) => {
    const z = lineAt(row.lane, row.axisX), before = riverRows[i - 1]?.lane ?? walk;
    upright("avenue", row.axisX, from, z, AVENUE_M); cross(row.axisX, z); axisX = row.axisX; from = z;
    for (const x of trailsOf(row)) upright("trail", x, lineAt(before, x), lineAt(row.lane, x), TRAIL_M);
  });

  for (const row of [...hillRows, ...riverRows]) {
    const line = walkedLane(row);
    lane("lane", line, LANE_M, row.row);
    for (const [side, place] of [[-1, row.places[0]!], [1, row.places.at(-1)!]] as const) if (place.kind === "end") draft.ends.push({ x: place.x, z: place.laneZ, side });
  }
  for (const row of [...hillRows, ...riverRows]) for (const place of row.places) if (place.kind === "green") draft.ways.push(...loopAround(place.x, place.laneZ));
  // The walk along the river goes as far as the houses beyond it, or from the bridge to a bench.
  const walkWest = last ? Math.max(west + 6, Math.min(...riverRows.map((row) => row.west)) - 1) : -9, walkEast = last ? Math.min(east - 6, Math.max(...riverRows.map((row) => row.east)) + 1) : 12;
  lane("walk", lineFrom(walk, walkWest, walkEast), WALK_M, 0);
  draft.ends.push({ x: walkWest, z: lineAt(walk, walkWest), side: -1 }, { x: walkEast, z: lineAt(walk, walkEast), side: 1 });
}
