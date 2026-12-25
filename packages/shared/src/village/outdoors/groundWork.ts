import type { Area, FloorLook, FloorOptions, MapPen } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import { LEVELS_M } from "../villageFrame.js";
import { inRows } from "../floorRows.js";
import { gardenGround } from "../villageEdges.js";
import { AVENUE_M, between, type VillagePlan } from "../villagePlan.js";
import { drawRiver, type LayFloor } from "./riverGround.js";

export const GRASS: FloorLook = ["grass"], PAVING: FloorLook = ["paving"];
/** The wide ways are paved, the lanes and trails are packed earth: one sees at once where the middle of the village is. */
export const EARTH: FloorLook = ["sand", "#cba66d"];
const STONE: FloorLook = ["slabs", "#c9bca6"], COBBLES: FloorLook = ["cobbles", "#b9a583"], WATER: FloorLook = ["water"], BOARDS: FloorLook = ["deck"], MEADOW: FloorLook = ["flowers"], WILD: FloorLook = ["grass", "#58993f"];
const ROUND: FloorOptions = { shape: "round" };
/** A band of round stones in the middle of the avenue. */
const BAND_M = 1;
/** The dry stone wall lies on the edge of a terrace and stands a little in front of it. */
const WALL_BACK_M = 0.35, WALL_FRONT_M = 0.25, WALL_END_M = 0.3;

/** Everything one walks on or looks at from above: terraces, stairs, ways, the river. Drawn before the houses. */
export function drawGround(map: MapPen, plan: VillagePlan, pick: SeededPick): void {
  let count = 0;
  const floor: LayFloor = (area, look, options = {}) => { count += 1; map.floor(`ground-${count}`, options.shape ? inRows(area) : area, look, options); };
  const each = (kind: VillagePlan["ways"][number]["kind"], look: FloorLook) => plan.ways.forEach(({ kind: own, area, round }) => { if (own === kind) floor(area, look, round ? ROUND : {}); });
  plan.terraces.forEach(({ area, rise }) => floor(area, GRASS, { rise }));
  // Hills and hollows of a garden count from the ground under it, so that ground is one piece.
  for (const lot of plan.lots) if (lot.level && lot.kind !== "team" && lot.kind !== "shared") { const ground = gardenGround(lot); floor({ ...ground, width: ground.width + 0.2, depth: ground.depth + 0.2 }, GRASS, { rise: lot.level }); }
  drawRiver(floor, plan, pick);
  plan.mounds.forEach(({ area, rise }) => floor(area, WILD, { ...ROUND, rise }));
  plan.clearings.forEach(({ area }) => floor(area, MEADOW, ROUND));
  for (const { x, z, width, rise, walled } of plan.ledges) if (walled) floor({ x, z: z + (WALL_FRONT_M - WALL_BACK_M) / 2, width: width - 2 * WALL_END_M, depth: WALL_FRONT_M + WALL_BACK_M }, STONE, { rise });
  floor(plan.plaza, PAVING);
  each("trail", EARTH); each("lane", EARTH);
  // Lanes have round ends, also where they lead to a garden or a glade.
  if (plan.detail.fineWays) { plan.ends.forEach(({ x, z }) => floor({ x, z, width: 3.8, depth: 3.4 }, EARTH, ROUND)); for (const { kind, line, width } of plan.lanes) if (kind === "lane") for (const { x, z } of [line[0]!, line.at(-1)!]) floor({ x, z, width: width * 1.25, depth: width }, EARTH, ROUND); }
  each("avenue", PAVING); each("street", PAVING);
  if (plan.detail.fineWays) for (const { kind, area } of plan.ways) if (kind === "avenue" && area.width < area.depth && area.width > AVENUE_M - 0.01) floor(between(area.x - BAND_M / 2, area.x + BAND_M / 2, area.z - area.depth / 2 + 0.3, area.z + area.depth / 2 - 0.3), COBBLES);
  for (const { x, z, size } of plan.crossings) floor({ x, z, width: size, depth: size * 0.92 }, PAVING, ROUND);
  const { spring } = plan.river, middle = LEVELS_M.middle;
  floor(spring.pool, WATER, { ...ROUND, rise: middle }); floor(spring.channel, WATER, { rise: middle }); floor(spring.fall, WATER, { rise: middle, steps: "north" });
  plan.steps.forEach(({ area, rise, from, up }) => floor(area, STONE, { rise, ...(from ? { from } : {}), steps: up ?? "north" }));
  plan.river.bridges.forEach(({ area }) => floor(area, BOARDS));
}
