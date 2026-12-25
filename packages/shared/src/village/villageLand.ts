import type { Area } from "./mapPen.js";
import type { SeededPick } from "./seededPick.js";
import { lineAt, lineBetween, type SoftLine } from "./softLine.js";
import { LEVELS_M, STAIRS_M, type VillageDraft, type VillageFrame, type VillageMound } from "./villageFrame.js";
import { BEYOND_M, between, onGrid, VILLAGE_FRONT_M, type VillageSteps } from "./villageMeasures.js";

/** In the wood an edge swings back to the north by up to this much, changes after so many metres, and moves by EASE_M on each metre: from strip to strip it never jumps, or it would look torn. */
const SWING_M = { least: 0.5, most: 3 } as const, SWING_LONG_M = { least: 8, most: 15 } as const, EASE_M = 0.33;
/** A piece of the edge gets a dry stone wall when it is long enough, but not all of them. */
const WALL_FROM_M = 4.5, WALL_SHARE = 0.75, STAIR_KEEP_M = 0.5;
/** The middle terrace reaches this far under the hill. */
const UNDER_HILL_M = 1.5;
/** Mounds in the wood, so that the ground there is not flat either. */
const MOUND = { rise: 0.5, width: { least: 7, most: 12 }, depth: 0.62, keepM: 2, clearM: 0.8 } as const;

type Edge = { line: SoftLine; rise: number; /** The village lies between these; beyond them the wood begins. */ west: number; east: number };

/** The edge as people see it: level at stairs, wild in the wood, and always on the grid on which steps are checked. */
function edgeLine({ line, west, east }: Edge, map: { west: number; east: number }, stairs: readonly VillageSteps[], pick: SeededPick): (x: number) => number {
  const wild = new Map<number, number>();
  for (const [from, to, step] of [[west, map.west - 1, -1], [east, map.east + 1, 1]] as const) for (let x = from, swing = 0; (to - x) * step > 0;) {
    const goal = pick.between(SWING_M.least, SWING_M.most), long = pick.between(SWING_LONG_M.least, SWING_LONG_M.most);
    for (let i = 0; i < long; i += 1) { swing += Math.max(-EASE_M, Math.min(EASE_M, goal - swing)); wild.set(Math.round(x + i * step), swing); }
    x += long * step;
  }
  return (x) => {
    const stair = stairs.find(({ area }) => Math.abs(area.x - x) <= area.width / 2 + STAIR_KEEP_M);
    return stair ? stair.area.z - stair.area.depth / 2 : onGrid(lineAt(line, x) - (wild.get(Math.round(x)) ?? 0));
  };
}

/** The hill and the middle terrace, in strips from north to south, each with its own piece of the edge. Their edges bend with the lanes and swing away where the wood begins. */
export function planTerraces(draft: VillageDraft, frame: VillageFrame): void {
  const { pick, west, east, top, hillEdge, riverEdge, strips, flank, springX, detail: { stripM: step } } = frame;
  const ends = draft.ends.map(({ x }) => x), villageWest = Math.min(...strips.map((row) => row.west), ...ends, -flank) - 3, villageEast = Math.max(...strips.map((row) => row.east), ...ends, springX + 3) + 3;
  let above = false, lowest = top;
  for (const { line, rise } of [{ line: hillEdge, rise: LEVELS_M.hill }, { line: riverEdge, rise: LEVELS_M.middle }]) {
    const stairs = draft.steps.filter((stair) => stair.rise === rise), edge = edgeLine({ line, rise, west: villageWest, east: villageEast }, { west, east }, stairs, pick);
    // Stairs begin and end between two strips.
    const cuts = [...new Set([west, east, ...stairs.flatMap(({ area }) => [area.x - area.width / 2 - STAIR_KEEP_M, area.x + area.width / 2 + STAIR_KEEP_M]), ...Array.from({ length: Math.floor((east - west) / step) }, (_, i) => onGrid(west + i * step))])].filter((x) => x >= west && x <= east).sort((a, b) => a - b);
    const pieces: { from: number; to: number; z: number }[] = [];
    cuts.slice(1).forEach((to, i) => { const from = cuts[i]!, z = edge((from + to) / 2), last = pieces.at(-1); if (last?.z === z) last.to = to; else pieces.push({ from, to, z }); });
    // The middle terrace begins under the edge of the hill, so the hill is laid on top of it.
    // Its body is one piece and only the bends of its edge are strips: the fewer pieces, the less work for the server.
    const body = Math.min(...pieces.map(({ z }) => z)), under = above ? onGrid(lowest - UNDER_HILL_M) : top - BEYOND_M;
    draft.terraces.unshift({ area: between(west - BEYOND_M, east + BEYOND_M, under, body), rise }, ...pieces.filter(({ z }) => z > body).map(({ from, to, z }) => ({ area: between(from <= west ? west - BEYOND_M : from, to >= east ? east + BEYOND_M : to, body, z), rise })));
    lowest = body;
    draft.ledges.push(...pieces.map(({ from, to, z }) => ({ x: (from + to) / 2, z, width: to - from, rise, walled: to - from >= WALL_FROM_M && from > villageWest && to < villageEast && pick.chance(WALL_SHARE) })));
    above = true;
  }
}

/** Low mounds in the wood around the village. None reaches under a house, a garden or a way: its slope would stop people there. */
export function planMounds({ lots, ways }: Pick<VillageDraft, "lots" | "ways">, { pick, west, east, top, bottom, strips, hilltop, southEnd, hillEdge, riverEdge, detail: { moundEveryM } }: VillageFrame): VillageMound[] {
  const mounds: VillageMound[] = [], inWest = Math.min(...strips.flatMap(({ places }) => places.map((place) => place.x - place.width / 2))), inEast = Math.max(...strips.flatMap(({ places }) => places.map((place) => place.x + place.width / 2)));
  const add = (x: number, z: number) => {
    const width = onGrid(pick.between(MOUND.width.least, MOUND.width.most)), depth = onGrid(width * MOUND.depth), level = (edge: SoftLine) => { const { north, south } = lineBetween(edge, x - width / 2, x + width / 2); return z + depth / 2 < north - MOUND.keepM - SWING_M.most ? 1 : z - depth / 2 > south + STAIRS_M ? -1 : 0; };
    const hill = level(hillEdge), middle = level(riverEdge);
    const area = { x: onGrid(x), z: onGrid(z), width, depth }, meets = (other: Area, front = 0) => Math.abs(other.x - area.x) < (other.width + width) / 2 + MOUND.clearM && Math.abs(other.z + front / 2 - area.z) < (other.depth + front + depth) / 2 + MOUND.clearM;
    if (hill && middle && !lots.some((lot) => meets(lot.area, VILLAGE_FRONT_M)) && !ways.some((way) => meets(way.area))) mounds.push({ area, rise: (hill > 0 ? LEVELS_M.hill : middle > 0 ? LEVELS_M.middle : LEVELS_M.river) + MOUND.rise });
  };
  for (let x = west + pick.between(4, 12); x < east - 4; x += moundEveryM * pick.between(0.7, 1.3)) { if (Math.abs(x) > 9) add(x, (top + hilltop) / 2 + pick.between(-1, 1)); add(x + 6, (southEnd + bottom) / 2 + 1.5); }
  for (let z = top + 10; z < bottom - 8; z += moundEveryM * pick.between(0.7, 1.3)) { if (inWest - west > MOUND.width.least) add((west + inWest) / 2, z); if (east - inEast > MOUND.width.least) add((east + inEast) / 2, z + 6); }
  return mounds;
}
