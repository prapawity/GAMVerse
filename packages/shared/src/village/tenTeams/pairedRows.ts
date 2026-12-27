import type { SeededPick } from "../seededPick.js";
import { AXIS_GAP_M, type RowItem, type VillageRow } from "../villageRows.js";
import { TEN_TEAM_COUNT } from "./definition.js";

const PAIR_ROWS = [-2, -1, 0, 1, 2] as const;
const SHARED_ROW_ORDER = [0, -1, 1, -2, 2] as const;
const BETWEEN_LOTS_M = 3.5;
const LOT_GAP_JITTER_M = [0, 0.25, 0.5] as const;

/** Five pairs flank the public avenue. Shared buildings and gardens stay outside each team's reserved compound. */
export function pairedRows(items: readonly RowItem[], pick: SeededPick): VillageRow[] {
  const teams = items.filter((item) => item.kind === "team").sort((a, b) => a.index - b.index);
  if (teams.length !== TEN_TEAM_COUNT) throw new RangeError("The paired village needs exactly ten teams.");
  const rows = new Map<number, VillageRow>();
  const append = (row: VillageRow, item: RowItem, side: -1 | 1) => {
    const edge = side < 0 ? row.west : row.east;
    const occupied = row.places.some((place) => place.x * side > 0);
    const gap = occupied ? BETWEEN_LOTS_M + pick.from(LOT_GAP_JITTER_M) : 0;
    const x = edge + side * (gap + item.width / 2);
    row.places.push({ ...item, row: row.row, x });
    if (side < 0) row.west = x - item.width / 2;
    else row.east = x + item.width / 2;
  };
  for (const [pair, number] of PAIR_ROWS.entries()) {
    const row: VillageRow = { row: number, axisX: 0, west: -AXIS_GAP_M / 2, east: AXIS_GAP_M / 2, places: [] };
    append(row, teams[pair * 2]!, -1);
    append(row, teams[pair * 2 + 1]!, 1);
    rows.set(number, row);
  }
  items
    .filter((item) => item.kind !== "team")
    .forEach((item, index) => {
      const row = rows.get(SHARED_ROW_ORDER[Math.floor(index / 2) % SHARED_ROW_ORDER.length]!)!;
      append(row, item, index % 2 ? 1 : -1);
    });
  for (const row of rows.values()) row.places.sort((a, b) => a.x - b.x);
  return [...rows.values()].sort((a, b) => a.row - b.row);
}
