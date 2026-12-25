import type { SeededPick } from "./seededPick.js";
import type { Detail } from "./villageDetail.js";
import { onGrid } from "./villageMeasures.js";

/** What stands in a row: houses, gardens and small greens between them, and at its ends a garden, a glade in the wood or a small round place with a bench. */
export type RowItem = { kind: "team" | "shared" | "park" | "green" | "glade" | "end"; index: number; width: number; depth: number };
/** Row 0 stands on the north side of the main street; rows with negative numbers lie north of it, positive ones south of the river. `x` is the middle, 0 is the avenue. */
/** `bay`: how far a house stands out behind its lot. */
export type RowPlace = RowItem & { row: number; x: number; bay?: number };
export type VillageRow = { row: number; axisX: number; west: number; east: number; places: RowPlace[] };

/** Room for the avenue with its trees, lamps and flowers between the two halves of a row. */
export const AXIS_GAP_M = 10;
const GAP_M = { least: 3.2, most: 4.7 } as const, AXIS_WANDER_M = 1;
/** Where the avenue crosses the first lane on the hill, and then every third lane, it steps aside by this much, now to one side and now to the other: nobody looks along a ruler. */
const AXIS_STEP_M = { least: 4, most: 4.4 } as const, STEP_EVERY = 3;
/** The walk from the arrival point to a desk, measured on real paths: so far for the row itself, and so much for each metre along it. Beyond the river people have to go round more corners than on the hill. */
const WALK_M = { street: { start: 6, along: 1, nextRow: 0 }, north: { start: 28, along: 0.85, nextRow: 21 }, south: { start: 26, along: 1.2, nextRow: 29 } } as const;
const ROW_DEPTH_M = 19;
/** The most needed shared rooms line the main street before they go elsewhere; more of them would only make the street long. */
const STREET_BONUS = 0.55, STREET_BUILDINGS = 2;

const walkTo = (row: number, along: number) => { const way = row === 0 ? WALK_M.street : row < 0 ? WALK_M.north : WALK_M.south; return way.start + Math.max(0, Math.abs(row) - 1) * way.nextRow + along * way.along; };
/** Open ground belongs between houses: it never starts a row, and the main street has its gardens on the other side. */
const mayStand = (item: RowItem, row: number, side: -1 | 1, used: VillageRow | undefined) => item.kind === "park" ? Boolean(used?.places.length) : item.kind !== "green" || (row !== 0 && Boolean(used?.places.some((place) => (place.x - used.axisX) * side > 0)) && !used!.places.some(({ kind }) => kind === "green"));

/** Villages grow from their middle: every building takes the free place from which people walk least. They walk along lanes, so its way is the one north or south plus the one along its row. */
export function growRows(items: readonly RowItem[], pick: SeededPick, growth: Detail["growth"]): VillageRow[] {
  const rows = new Map<number, VillageRow>();
  // The first row beyond the river keeps to the axis of the square, so that fountain, bridge and avenue lie in one line.
  const side = pick.chance(0.5) ? 1 : -1, stepOf = (row: number) => Math.ceil((row < 0 ? -row : row - 1) / STEP_EVERY) % 2 ? side * pick.between(AXIS_STEP_M.least, AXIS_STEP_M.most) : 0;
  const open = (row: number): VillageRow => { const before = rows.get(row < 0 ? row + 1 : row - 1)?.axisX ?? 0, moved = stepOf(row), axisX = row === 0 || row === 1 ? 0 : onGrid(moved && Math.abs(before) >= AXIS_STEP_M.least - AXIS_WANDER_M ? before + pick.between(-AXIS_WANDER_M, AXIS_WANDER_M) / 2 : moved), made = { row, axisX, west: axisX - AXIS_GAP_M / 2, east: axisX + AXIS_GAP_M / 2, places: [] }; rows.set(row, made); return made; };
  open(0);
  for (const item of items) {
    const north = Math.min(...rows.keys()) - 1, south = Math.max(...rows.keys()) + 1;
    const widest = { "-1": Math.max(...[...rows.values()].map((used) => -used.west)), "1": Math.max(...[...rows.values()].map((used) => used.east)) };
    let best = { cost: Infinity, row: 0, side: 1 };
    for (let row = north; row <= south; row += 1) for (const side of [-1, 1] as const) {
      const used = rows.get(row);
      if (!mayStand(item, row, side, used)) continue;
      const from = used ? (side < 0 ? -used.west : used.east) : AXIS_GAP_M / 2, walk = walkTo(row, from + (from > AXIS_GAP_M ? GAP_M.least : 0) + item.width);
      const grows = Math.max(0, from + item.width - widest[side]) + (used?.places.length ? 0 : ROW_DEPTH_M);
      const cost = (walk + grows * growth[item.kind === "team" ? "desks" : "others"]) * (row === 0 && item.kind === "shared" && item.index < STREET_BUILDINGS ? STREET_BONUS : 1);
      if (cost < best.cost - 0.01) best = { cost, row, side };
    }
    if (best.cost === Infinity) continue;
    const row = rows.get(best.row) ?? open(best.row), first = !row.places.some((place) => (place.x - row.axisX) * best.side > 0), gap = first ? 0 : pick.between(GAP_M.least, GAP_M.most);
    const edge = (best.side < 0 ? row.west : row.east) + best.side * gap;
    row.places.push({ ...item, row: best.row, x: edge + (best.side * item.width) / 2 });
    if (best.side < 0) row.west = edge - item.width; else row.east = edge + item.width;
  }
  for (const row of rows.values()) row.places.sort((a, b) => a.x - b.x);
  return [...rows.values()].sort((a, b) => a.row - b.row);
}
