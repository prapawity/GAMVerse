import type { SeededPick } from "./seededPick.js";
import { AVENUE_M, between, LANE_M, LEVELS_M, onGrid, STREET_M, TRAIL_M, type RowStrip, type VillageDraft, type VillageFrame, type VillageWay } from "./villageMeasures.js";
import { AXIS_GAP_M } from "./villageRows.js";

/** Ways step aside by up to this much, in pieces of this length, as trodden ways do. A map holds a limited number of floors, so the pieces of a large village are longer. */
const WINDING_M = 0.3, PIECE_M = { least: 7, most: 13 } as const, BIG_MAP_M = 110, BIG_PIECE = 1.7, OVERLAP_M = 0.5;
export const STAIRS_M = 1.5;
const TRAIL_STAIRS_M = 2.5, SIDE_WAY_M = 2.6, WALK_M = 2.2;

function winding(pick: SeededPick, from: number, to: number, z: number, width: number, kind: VillageWay["kind"], stretch: number): VillageWay[] {
  const ways: VillageWay[] = [], least = PIECE_M.least * stretch;
  for (let start = from, side = pick.chance(0.5) ? 1 : -1; start < to; side = -side) {
    let end = start + pick.between(PIECE_M.least, PIECE_M.most) * stretch;
    if (to - end < least) end = to;
    const middle = z + side * pick.between(0.1, 1) * WINDING_M;
    ways.push({ kind, area: between(start - (start > from ? OVERLAP_M : 0), end, middle - width / 2, middle + width / 2) });
    start = end;
  }
  return ways;
}
/** The middles of the gaps between the houses of a row, without the avenue. */
const gapsOf = (row: RowStrip) => row.places.slice(1).flatMap((place, i) => { const before = row.places[i]!, x = (before.x + before.width / 2 + place.x - place.width / 2) / 2; return Math.abs(x - row.axisX) < AXIS_GAP_M / 2 ? [] : [x]; });

/** The main street from edge to edge, the avenue up the hill and down to the river, a lane in front of every row and trails between the houses. */
export function planWays(draft: VillageDraft, { pick, street, hillRows, riverRows, hillEdge, hilltop, riverEdge, walkZ, sideWay, flank, west, east }: VillageFrame): void {
  const stretch = east - west > BIG_MAP_M ? BIG_PIECE : 1, upright = (kind: VillageWay["kind"], x: number, north: number, south: number, width: number) => draft.ways.push({ kind, area: between(x - width / 2, x + width / 2, north, south) });
  const stairs = (x: number, width: number, edge: number, rise: number, from: number) => draft.steps.push({ area: { x: onGrid(x), z: edge + STAIRS_M / 2, width: onGrid(width / 2) * 2, depth: STAIRS_M }, rise, from });
  draft.ways.push(...winding(pick, west, east, 0, STREET_M, "street", stretch));
  draft.crossings.push({ x: 0, z: 0, size: 8, main: true });
  stairs(street.axisX, AVENUE_M + 1, hillEdge, LEVELS_M.hill, LEVELS_M.middle);
  let { axisX } = street, from = 0;
  for (const row of hillRows) { upright("avenue", axisX, row.laneZ, from, AVENUE_M); draft.crossings.push({ x: (axisX + row.axisX) / 2, z: row.laneZ, size: 6.4, main: false }); axisX = row.axisX; from = row.laneZ; }
  upright("avenue", axisX, hilltop - 1, from, AVENUE_M);
  for (const row of [...hillRows, ...riverRows]) draft.ways.push(...winding(pick, row.west - 1, row.east + 1, row.laneZ, LANE_M, "lane", stretch));
  const above = hillRows[0];
  if (above) for (const x of gapsOf(street)) if (x > above.west && x < above.east) { stairs(x, TRAIL_STAIRS_M, hillEdge, LEVELS_M.hill, LEVELS_M.middle); upright("trail", x, above.laneZ, -1, TRAIL_M); }
  hillRows.forEach((row, i) => { const next = hillRows[i + 1]; if (next) for (const x of gapsOf(row)) if (x > next.west - 1 && x < next.east + 1) upright("trail", x, next.laneZ, row.laneZ, TRAIL_M); });
  riverRows.forEach((row, i) => {
    const before = riverRows[i - 1]?.laneZ ?? walkZ;
    upright("avenue", row.axisX, before, row.laneZ, AVENUE_M); draft.crossings.push({ x: row.axisX, z: row.laneZ, size: 6.2, main: false });
    for (const x of gapsOf(row)) upright("trail", x, before, row.laneZ, TRAIL_M);
  });
  // Beside the square down to the bridges and the walk along the river.
  for (const side of riverRows.length ? [-1, 1] : [-1]) {
    const x = side * sideWay;
    stairs(x, SIDE_WAY_M + (side < 0 ? 1.4 : 0.4), riverEdge, LEVELS_M.middle, LEVELS_M.river);
    upright("avenue", x, 1, riverEdge + 0.3, SIDE_WAY_M); upright("avenue", x, riverEdge + STAIRS_M - 0.3, walkZ, SIDE_WAY_M);
  }
  const first = riverRows[0];
  draft.ways.push(...winding(pick, Math.min(first ? first.west - 1 : 0, -flank - 6), Math.max(first ? first.east + 1 : 0, 9), walkZ, WALK_M, "lane", stretch));
  for (const { area, laneZ, kind } of draft.clearings) if (kind === "glade" && laneZ) { const inner = Math.abs(area.x) - area.width / 2, side = Math.sign(area.x); draft.ways.push({ kind: "trail", area: between(Math.min(side * (inner - 3), side * (inner + 3)), Math.max(side * (inner - 3), side * (inner + 3)), laneZ - TRAIL_M / 2, laneZ + TRAIL_M / 2) }); }
}
