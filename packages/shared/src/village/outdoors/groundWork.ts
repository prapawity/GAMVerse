import type { Area, FloorLook, FloorOptions, MapPen } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import type { VillagePlan } from "../villagePlan.js";

export const GRASS: FloorLook = ["grass"], PAVING: FloorLook = ["paving"];
/** The wide ways are paved, the lanes are packed earth: one sees at once where the middle of the village is. */
const LANE: FloorLook = ["sand", "#cba66d"], TRAIL: FloorLook = ["sand", "#bf9860"];
const STONE: FloorLook = ["slabs", "#b9ad9c"], COBBLES: FloorLook = ["cobbles"], WATER: FloorLook = ["water"], BOARDS: FloorLook = ["deck"], MOSS: FloorLook = ["soil", "#4d7a34"], MEADOW: FloorLook = ["flowers"];
/** Rings in the pavement where everybody arrives, each a share of the crossing. */
const ROSETTE: readonly (readonly [share: number, look: FloorLook])[] = [[0.72, COBBLES], [0.5, PAVING], [0.24, COBBLES]];
const ROUND: FloorOptions = { shape: "round" };
/** The dry stone wall lies on the edge of a terrace and stands a little in front of it. Now and then a piece of it is missing. */
const WALL_BACK_M = 0.35, WALL_FRONT_M = 0.25, WALL_PIECE_M = { least: 12, most: 24 } as const, WALL_GAP_M = { least: 1.5, most: 5 } as const;
/** Moss under the trees of the outer wood: round pieces that overlap, so that its edge is uneven. */
const MOSS_LONG_M = { least: 15, most: 24 } as const, MOSS_DEEP_M = { least: 8, most: 12 } as const;

/** Everything one walks on or looks at from above: terraces, stairs, ways, the river. Drawn before the houses. */
export function drawGround(map: MapPen, plan: VillagePlan, pick: SeededPick): void {
  let count = 0;
  const floor = (area: Area, look: FloorLook, options: FloorOptions = {}) => { count += 1; map.floor(`ground-${count}`, area, look, options); };
  const each = (kind: VillagePlan["ways"][number]["kind"], look: FloorLook) => plan.ways.forEach((way) => { if (way.kind === kind) floor(way.area, look); });
  plan.terraces.forEach(({ area, rise }) => floor(area, GRASS, { rise }));
  mossOf(plan, pick).forEach((area) => floor(area, MOSS, ROUND));
  plan.clearings.forEach(({ area }) => floor(area, MEADOW, ROUND));
  for (const { x, z, width, rise } of plan.ledges.filter(({ walled }) => walled)) for (let at = x - width / 2 + pick.between(0, 2), end = x + width / 2; at < end - 2;) {
    const long = Math.min(end - at, pick.between(WALL_PIECE_M.least, WALL_PIECE_M.most));
    floor({ x: at + long / 2, z: z + (WALL_FRONT_M - WALL_BACK_M) / 2, width: long, depth: WALL_FRONT_M + WALL_BACK_M }, STONE, { rise });
    at += long + pick.between(WALL_GAP_M.least, WALL_GAP_M.most);
  }
  floor(plan.plaza, PAVING);
  each("trail", TRAIL); each("lane", LANE); each("avenue", PAVING); each("street", PAVING);
  for (const { x, z, size, main } of plan.crossings) { floor({ x, z, width: size, depth: size * 0.92 }, PAVING, ROUND); if (main) for (const [share, look] of ROSETTE) floor({ x, z, width: size * share, depth: size * share * 0.92 }, look, ROUND); }
  const { pools, runs, spring, bridges } = plan.river;
  pools.forEach((area) => floor(area, WATER, ROUND)); floor(spring.run, WATER); runs.forEach((area) => floor(area, WATER));
  floor(spring.pool, WATER, { ...ROUND, rise: 1 }); floor(spring.channel, WATER, { rise: 1 }); floor(spring.fall, WATER, { rise: 1, steps: "north" });
  plan.steps.forEach(({ area, rise, from }) => floor(area, STONE, { rise, ...(from ? { from } : {}), steps: "north" }));
  bridges.forEach(({ area }) => floor(area, BOARDS));
}

function mossOf({ width, depth }: VillagePlan, pick: SeededPick): Area[] {
  const pieces: Area[] = [], along = (length: number, place: (at: number, long: number, deep: number) => void) => { for (let at = -length / 2; at < length / 2;) { const long = pick.between(MOSS_LONG_M.least, MOSS_LONG_M.most); place(at + long / 2, long + 3, pick.between(MOSS_DEEP_M.least, MOSS_DEEP_M.most)); at += long; } };
  for (const side of [-1, 1]) { along(width, (x, long, deep) => pieces.push({ x, z: side * (depth / 2 - 0.5), width: long, depth: deep })); along(depth, (z, long, deep) => pieces.push({ x: side * (width / 2 - 0.5), z, width: deep, depth: long })); }
  return pieces;
}
