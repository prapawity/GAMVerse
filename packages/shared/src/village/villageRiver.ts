import type { Area } from "./mapPen.js";
import type { SeededPick } from "./seededPick.js";
import { lineAt, lineBetween, type SoftLine } from "./softLine.js";
import { AXIS_BRIDGE_M, STAIRS_M, WALK_M, type RiverPlace, type VillageFrame, type VillageRiver } from "./villageFrame.js";
import { onGrid, type VillageBridge } from "./villageMeasures.js";

/** Distance from the terrace edge to the nearest shore, and how much the shore swings away from there. */
const BANK_M = 2.3, SWING_M = 1.6, SWING_LONG_M = { least: 26, most: 34 } as const;
/** Below the stairs on the middle axis people turn to both sides, so the bank is wider there, and a little wider below the stairs of side ways. */
const HEAD_M = 1.5, HEAD_LONG_M = 6, SIDE_HEAD_M = 1, SIDE_HEAD_LONG_M = 4.5;
/** Width of the water. */
const WATER_M = { least: 2.5, most: 4.2 } as const, WATER_LONG_M = 19, POND_M = 1.3;
/** At a scene the river steps back and leaves more grass on its north bank; behind it the water is wider. */
const KNEE_M = 1.9, KNEE_LONG_M = 5.2, PLACE_M = 8, PLACES = { near: 8.5, apart: 27, most: 6 } as const;
/** The shores are drawn from points this far apart. */
const SHORE_STEP_M = 1.5, SHORE_GREEN_M = 0.7, WALK_STEP_M = 3.5;
/** At the spring the river begins narrow and round. */
const ROUND_END_M = 5;
const OUTSIDE_M = 4, BRIDGE_ENDS_M = 0.7, SMALL_BRIDGE_M = 2.4;
const CHANNEL_M = 2.5, SPRING_M = { width: 7, depth: 4.5, back: 4.25 } as const;

const FULL_TURN = Math.PI * 2;
/** A soft hill of height 1 around `middle`. */
const hill = (x: number, middle: number, long: number) => Math.exp(-(((x - middle) / long) ** 2));
const samples = (west: number, east: number, step: number) => Array.from({ length: Math.ceil((east - west) / step) + 1 }, (_, i) => Math.min(east, west + i * step));

/** Where scenes lie at the water: one on each side of the stairs, more of them along a long river. */
function placesAt(west: number, east: number, flank: number): number[] {
  const places: number[] = [];
  for (const side of [-1, 1]) for (let x = side * (flank + PLACES.near); x > west + PLACE_M && x < east - PLACE_M - 1 && places.length < PLACES.most; x += side * PLACES.apart) places.push(x);
  return places;
}

/** The water lies in long straight pieces, so where the edge of the terrace steps to the south the river does so earlier: by this share of a piece. */
const PIECE_REACH = 0.3;
/** The river bends between the terrace and the walk. It begins at the spring and leaves the map in the west. */
export function planRiver(edge: SoftLine, { west, springX, flank }: Pick<VillageFrame, "west" | "springX" | "flank">, sideWays: readonly number[], pick: SeededPick, pieceM: number): VillageFrame["river"] & { walk: SoftLine } {
  const long = pick.between(SWING_LONG_M.least, SWING_LONG_M.most), start = pick.number() * FULL_TURN, widthStart = pick.number() * FULL_TURN, xs = placesAt(west, springX, flank), east = springX + OUTSIDE_M;
  const north: SoftLine = samples(west - OUTSIDE_M, east, SHORE_STEP_M).map((x) => ({ x, z: lineBetween(edge, x - pieceM * PIECE_REACH, x + pieceM * PIECE_REACH).south + BANK_M + (1 + Math.sin((x / long) * FULL_TURN + start)) * (SWING_M / 2) + HEAD_M * hill(x, 0, HEAD_LONG_M) + SIDE_HEAD_M * Math.max(0, ...sideWays.map((at) => hill(x, at, SIDE_HEAD_LONG_M))) + xs.reduce((sum, at) => sum + KNEE_M * hill(x, at, KNEE_LONG_M), 0) }));
  const half = (WATER_M.most - WATER_M.least) / 2, south: SoftLine = north.map(({ x, z }) => ({ x, z: z + Math.sqrt(Math.max(0, Math.min(1, (east - x) / ROUND_END_M))) * (WATER_M.least + half * (1 + Math.sin((x / WATER_LONG_M) * FULL_TURN + widthStart)) + (xs[0] === undefined ? 0 : POND_M * hill(x, xs[0], KNEE_LONG_M))) }));
  const walk: SoftLine = samples(west, Math.max(east, -west), WALK_STEP_M).map((x) => ({ x, z: lineBetween(south, x - WALK_STEP_M, x + WALK_STEP_M).south + SHORE_GREEN_M + WALK_M / 2 }));
  const places: RiverPlace[] = xs.map((x) => ({ x, z: lineAt(north, x), width: PLACE_M }));
  return { north, south, places, walk, walkZ: lineAt(walk, 0) };
}

/** Bridges: the wide one in line with the fountain, and small ones at `sideWays`. */
export const bridgesOf = ({ north, south }: Pick<VillageRiver, "north" | "south">, sideWays: readonly number[]): VillageBridge[] => [0, ...sideWays].map((x) => {
  const width = x ? SMALL_BRIDGE_M : AXIS_BRIDGE_M, top = lineBetween(north, x - width / 2, x + width / 2).north - BRIDGE_ENDS_M, bottom = lineBetween(south, x - width / 2, x + width / 2).south + BRIDGE_ENDS_M;
  return { wide: x === 0, area: { x, z: (top + bottom) / 2, width, depth: bottom - top } };
});

/** The spring on the terrace, the fall over its edge and the run to the river. */
export function springOf(edgeLine: SoftLine, north: SoftLine, springX: number): VillageRiver["spring"] {
  const x = onGrid(springX), edge = onGrid(lineAt(edgeLine, x)), channel = (from: number, to: number): Area => ({ x, z: (from + to) / 2, width: CHANNEL_M, depth: to - from });
  return { pool: { x, z: edge - SPRING_M.back, width: SPRING_M.width, depth: SPRING_M.depth }, channel: channel(edge - SPRING_M.back + 0.25, edge), fall: channel(edge, edge + STAIRS_M), run: channel(edge + STAIRS_M, lineAt(north, x) + CHANNEL_M / 2) };
}
