import type { Area } from "./mapPen.js";
import { lineAt, lineBetween } from "./softLine.js";
import { END_M, GLADE_M, GREEN_M, LEVELS_M, WALK_M, type RowStrip, type VillageDraft, type VillageFrame } from "./villageFrame.js";
import { between, LANE_M, STREET_M, VILLAGE_FRONT_M, type VillageLot } from "./villageMeasures.js";
import type { RowPlace, VillageRow } from "./villageRows.js";

export const SQUARE_DEPTH_M = 15, SQUARE_BESIDE_STREET_M = STREET_M / 2 + 0.4;
export const GARDEN_M = { least: 16, most: 24, gap: 2.5 } as const;
/** More gardens than MOST_GARDENS would look alike. */
export const MOST_GARDENS = 12, PARK_M = { least: 16, most: 18 } as const;
const PARK_BEHIND_M = 1.6, ROW_END_GARDENS = 3, ROW_END_M = 2.8, WOOD_EDGE_M = 5;
/** The look-out at the top of the avenue. */
export const VIEW_M = { width: 10, depth: 6.5 } as const;
const FIRE_M = { width: 10, depth: 6.5, below: 1.4 } as const;

/** Gardens on both sides of the square, from west to east, with the free ground that is left at their outer ends. */
export function besideSquare(westEnd: number, eastEnd: number, flank: number, most: number): { gardens: { from: number; to: number }[]; glades: { from: number; to: number }[] } {
  const gardens: { from: number; to: number }[] = [], glades: { from: number; to: number }[] = [];
  for (const [side, free] of [[-1, -flank - westEnd], [1, eastEnd - flank]] as const) {
    const count = Math.max(0, Math.min(most, Math.floor((free + GARDEN_M.gap) / (GARDEN_M.least + GARDEN_M.gap)))), wide = count ? Math.min(GARDEN_M.most, (free + GARDEN_M.gap) / count - GARDEN_M.gap) : 0, rest = free - count * (wide + GARDEN_M.gap);
    const piece = (near: number, width: number) => side < 0 ? { from: -flank - near - width, to: -flank - near } : { from: flank + near, to: flank + near + width };
    for (let i = 0; i < count; i += 1) gardens.push(piece(i * (wide + GARDEN_M.gap), wide));
    if (rest > GLADE_M.least) glades.push(piece(free - rest + 0.5, Math.min(rest - 1, GLADE_M.most)));
  }
  return { gardens, glades };
}

/** What stands at both ends of a row: a garden or a glade when the ground is free, else a small round place with a bench. Every lane leads to it. */
export function withEnds(row: VillageRow, west: number, east: number, gardens: { left: number }, gladeFromM: number): VillageRow {
  if (row.row === 0) return row;
  const depth = Math.max(...row.places.map((place) => place.depth)), ends = ([-1, 1] as const).map((side): RowPlace => {
    const near = side < 0 ? -row.west + ROW_END_M : row.east + ROW_END_M, free = (side < 0 ? -west : east) - WOOD_EDGE_M - near;
    const kind = free >= PARK_M.least && gardens.left > 0 ? "park" : free >= gladeFromM ? "glade" : "end", width = kind === "end" ? END_M : Math.min(free, kind === "park" ? GARDEN_M.most : GLADE_M.most);
    if (kind === "park") gardens.left -= 1;
    return { kind, index: 0, row: row.row, width, depth: kind === "park" ? depth : kind === "end" ? END_M : GLADE_M.depth, x: side * (near + width / 2 - (kind === "end" ? 0.8 : 0)) };
  });
  return { ...row, places: [ends[0]!, ...row.places, ends[1]!] };
}
export const rowEndGardens = (gardens: number) => ({ left: Math.max(0, Math.min(ROW_END_GARDENS, MOST_GARDENS - gardens)) });

/** Houses, gardens between them, and the small open places of the rows. */
export function placeRows(draft: VillageDraft, strips: readonly RowStrip[]): void {
  for (const row of strips) for (const { kind, index, x, width, depth, south, laneZ } of row.places) {
    const lot = { index, row: row.row, level: row.level, laneZ, area: { x, z: south - depth / 2, width, depth } };
    if (kind === "team" || kind === "shared" || kind === "park") draft.lots.push({ ...lot, kind });
    else if (kind !== "end") draft.clearings.push({ kind, laneZ, area: { x, z: laneZ - LANE_M / 2 - (kind === "green" ? GREEN_M : GLADE_M).depth / 2 - 0.2, width, depth: (kind === "green" ? GREEN_M : GLADE_M).depth } });
  }
}
/** The square and the gardens beside it, the view at the top of the avenue and the fire at its other end. */
export function placeOpenGround(draft: VillageDraft, frame: VillageFrame, glades: readonly { from: number; to: number }[]): void {
  const { half, gardens, squareTop, squareBottom, street, hillRows, riverRows, hilltop, walk } = frame, lot = (kind: "square" | "garden", area: Area) => draft.lots.push({ kind, index: 0, row: 0, level: LEVELS_M.middle, laneZ: lineAt(street.lane, area.x), area });
  lot("square", between(-half, half, squareTop, squareBottom));
  for (const garden of gardens) lot("garden", garden);
  for (const { from, to } of glades) { const top = lineBetween(street.lane, from, to).south + SQUARE_BESIDE_STREET_M; draft.clearings.push({ kind: "glade", laneZ: lineAt(street.lane, (from + to) / 2), area: between(from, to, top, top + GLADE_M.depth) }); }
  const axisX = (hillRows.at(-1) ?? street).axisX, fire = lineAt(walk, 0) + WALK_M / 2 + FIRE_M.below;
  draft.clearings.push({ kind: "view", laneZ: hilltop, area: between(axisX - VIEW_M.width / 2, axisX + VIEW_M.width / 2, hilltop - VIEW_M.depth, hilltop) });
  if (!riverRows.length) draft.clearings.push({ kind: "fire", laneZ: lineAt(walk, 0), area: between(-FIRE_M.width / 2, FIRE_M.width / 2, fire, fire + FIRE_M.depth) });
}
/** The whole ground of a garden. In a row it also has the strips that houses keep free in front of them and behind them. */
export const gardenGround = ({ kind, area }: VillageLot): Area => kind === "park" ? { ...area, z: area.z + (VILLAGE_FRONT_M - PARK_BEHIND_M) / 2, depth: area.depth + VILLAGE_FRONT_M + PARK_BEHIND_M } : area;
