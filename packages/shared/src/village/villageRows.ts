import type { SeededPick } from "./seededPick.js";

/** A building or garden that needs a place in one of the rows of the village. */
export type RowItem = { kind: "team" | "shared" | "park"; index: number; width: number; depth: number };
/** Row 0 stands on the north side of the main street; rows with negative numbers lie north of it, positive ones south of the square. `x` is the middle, 0 is the avenue. */
export type RowPlace = RowItem & { row: number; x: number };
export type VillageRow = { row: number; axisX: number; west: number; east: number; places: RowPlace[] };

/** Room for the avenue between the two halves of a row. */
export const AXIS_GAP_M = 6.5;
const GAP_M = { least: 3.2, most: 5.6 } as const, AXIS_WANDER_M = 1.2;
/** Walk from the arrival square to the doors of a row, straight north or south. */
const WALK_M = { street: 5, firstNorth: 22, firstSouth: 41, nextRow: 18.5 } as const;
/** Between a diamond (1), which has the shortest walks, and a circle (2), which has the shortest wood around it. */
const ROUNDNESS = 1.2;
/** Share of the metres by which a place makes the village wider or deeper: a compact village needs less wood around it. */
const GROWTH_COST = 0.4, ROW_DEPTH_M = 18.5;
/** Shared rooms line the main street before they go elsewhere. */
const STREET_BONUS = 0.55;

const walkTo = (row: number) => row === 0 ? WALK_M.street : row < 0 ? WALK_M.firstNorth + (-row - 1) * WALK_M.nextRow : WALK_M.firstSouth + (row - 1) * WALK_M.nextRow;

/** Villages grow from their middle: every building takes the free place from which people walk least. */
export function growRows(items: readonly RowItem[], pick: SeededPick): VillageRow[] {
  const rows = new Map<number, VillageRow>();
  const open = (row: number): VillageRow => { const axisX = row ? pick.between(-AXIS_WANDER_M, AXIS_WANDER_M) : 0, made = { row, axisX, west: axisX - AXIS_GAP_M / 2, east: axisX + AXIS_GAP_M / 2, places: [] }; rows.set(row, made); return made; };
  open(0);
  for (const item of items) {
    const north = Math.min(...rows.keys()) - 1, south = Math.max(...rows.keys()) + 1;
    const widest = { "-1": Math.max(...[...rows.values()].map((used) => -used.west)), "1": Math.max(...[...rows.values()].map((used) => used.east)) };
    let best = { cost: Infinity, row: 0, side: 1 };
    for (let row = north; row <= south; row += 1) for (const side of [-1, 1] as const) {
      const used = rows.get(row);
      // A garden belongs between houses: it never opens a row of its own.
      if (item.kind === "park" && !used?.places.length) continue;
      const from = used ? (side < 0 ? -used.west : used.east) : AXIS_GAP_M / 2, across = from + item.width / 2, along = walkTo(row);
      const grows = Math.max(0, from + item.width - widest[side]) + (used?.places.length ? 0 : ROW_DEPTH_M);
      const cost = ((across ** ROUNDNESS + along ** ROUNDNESS) ** (1 / ROUNDNESS) + grows * GROWTH_COST) * (row === 0 && item.kind === "shared" ? STREET_BONUS : 1);
      if (cost < best.cost - 0.01) best = { cost, row, side };
    }
    const row = rows.get(best.row) ?? open(best.row), first = !row.places.some((place) => (place.x - row.axisX) * best.side > 0), gap = first ? 0 : pick.between(GAP_M.least, GAP_M.most);
    const edge = (best.side < 0 ? row.west : row.east) + best.side * gap;
    row.places.push({ ...item, row: best.row, x: edge + (best.side * item.width) / 2 });
    if (best.side < 0) row.west = edge - item.width; else row.east = edge + item.width;
  }
  for (const row of rows.values()) row.places.sort((a, b) => a.x - b.x);
  return [...rows.values()].sort((a, b) => a.row - b.row);
}
