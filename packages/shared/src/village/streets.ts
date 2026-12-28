import type { LocalText } from "../artLibrary/index.js";
import { MAP_LIMITS } from "../mapLimits.js";
import type { MapPen } from "./mapPen.js";
import { dressAvenue, dressStairHeads, dressStairs } from "./outdoors/avenue.js";
import { dressBacks } from "./outdoors/backs.js";
import { drawClearings } from "./outdoors/clearings.js";
import { dressCrossings } from "./outdoors/crossings.js";
import { FreeGround, OPEN, SEEN, TAKEN, WATER, WAY } from "./outdoors/freeGround.js";
import { dressDoors, dressFrontYards, plantCorners } from "./outdoors/frontYards.js";
import { joinGardens } from "./outdoors/gardenWays.js";
import { dressGates } from "./outdoors/gates.js";
import { dressLanes } from "./outdoors/laneMarks.js";
import { dressLedges, dressRiver, furnishRiver } from "./outdoors/riverside.js";
import { dressWaysides, type FrontDoor } from "./outdoors/wayside.js";
import { plantWood } from "./outdoors/wood.js";
import type { SeededPick } from "./seededPick.js";
import { lineAt } from "./softLine.js";
import { LEFT_FOR_PEOPLE, mostProps, thinDecoration, thinRugs } from "./villageLimits.js";
import { HOUSE_FLOOR } from "./teamHouses.js";
import { TEAM_ROOMS_VARIANT, type VillageVariant } from "./tenTeams/definition.js";
import { VILLAGE_FRONT_M, type VillagePlan } from "./villagePlan.js";
export { drawGround } from "./outdoors/groundWork.js";

/** Things keep this far from the edge of a terrace, and from doors in the side walls of houses. */
const LEDGE_KEEP_M = 1.2, DOOR_KEEP_M = 1.3, WALL_M = 0.4, PATH_M = 2.2, BANK_KEEP_M = 2.4, WILD_KEEP_M = 1;

/** Everything along the ways: the avenue, front gardens, lamps and benches, the banks of the river, clearings and the wood around the village. Drawn after the houses, on ground that they left free. */
export function drawStreets(map: MapPen, plan: VillagePlan, pick: SeededPick, doors: readonly FrontDoor[], language: keyof LocalText, variant?: VillageVariant): void {
  const joined = joinGardens(map, plan), ground = groundOf(map, plan, doors, variant === TEAM_ROOMS_VARIANT);
  for (const area of joined) ground.mark(area, OPEN | SEEN);
  dressStairs(ground, plan);
  furnishRiver(ground, plan);
  dressLedges(ground, plan, pick);
  for (const { x, z, width } of plan.ledges) ground.mark({ x, z, width, depth: LEDGE_KEEP_M }, TAKEN);
  drawClearings(ground, plan, pick, language);
  dressStairHeads(ground, plan);
  dressCrossings(ground, plan, pick);
  dressGates(ground, plan);
  dressAvenue(ground, plan);
  dressRiver(ground, plan, pick);
  if (plan.detail.planted) dressFrontYards(ground, plan, pick);
  dressDoors(ground, doors);
  if (plan.detail.planted) plantCorners(ground, plan, pick);
  dressBacks(ground, plan, pick);
  dressWaysides(ground, plan, pick, doors);
  dressLanes(ground, plan, pick);
  // Lamps and benches may line the paving of the square, wild plants keep away from it.
  ground.mark({ ...plan.plaza, width: plan.plaza.width + 2 * WILD_KEEP_M }, WAY);
  // People walk along the river, so no tree or bush of the wood grows on the narrow bank.
  for (let x = -plan.width / 2 + 0.5; x < plan.river.north.at(-1)!.x; x += 1) ground.mark({ x, z: lineAt(plan.river.north, x) - BANK_KEEP_M / 2, width: 1, depth: BANK_KEEP_M }, WAY);
  thinDecoration(map, mostProps(!plan.detail.planted) - plan.detail.woodLeast);
  plantWood(ground, pick, plan);
  thinRugs(map, MAP_LIMITS.floors - LEFT_FOR_PEOPLE.floors);
}

/** What the houses, gardens, ways and the river already use. */
function groundOf(map: MapPen, plan: VillagePlan, doors: readonly FrontDoor[], catalogBounds: boolean): FreeGround {
  const ground = new FreeGround(map, plan.width, plan.depth, catalogBounds), { north, south, spring, bridges } = plan.river, STEP_M = 0.5;
  ground.markPropsFrom(0);
  for (const { area, kind } of plan.lots) { const front = kind === "square" || kind === "garden" ? 0 : VILLAGE_FRONT_M; ground.mark({ ...area, z: area.z + front / 2, width: area.width + WALL_M, depth: area.depth + front + WALL_M }, TAKEN | SEEN); }
  // Some houses stand out behind their lot.
  for (const floor of map.floors) if (HOUSE_FLOOR.test(floor.id)) ground.mark({ ...floor, depth: floor.depth + WALL_M }, TAKEN | SEEN);
  for (const { area } of plan.ways) ground.mark(area, WAY | SEEN);
  for (const { x, z } of plan.ends) ground.mark({ x, z, width: 3.4, depth: 3 }, WAY | SEEN);
  for (let x = -plan.width / 2; x < north.at(-1)!.x; x += STEP_M) { const from = lineAt(north, x), to = lineAt(south, x); ground.mark({ x: x + STEP_M / 2, z: (from + to) / 2, width: STEP_M, depth: to - from }, WATER); }
  for (const area of Object.values(spring)) ground.mark(area, WATER);
  for (const { area } of [...plan.steps, ...bridges]) ground.mark({ ...area, depth: area.depth + 1 }, OPEN | SEEN);
  for (const { x, z, size } of plan.crossings) for (const [across, along] of [[1, 0.5], [0.8, 0.75], [0.5, 1]] as const) ground.mark({ x, z, width: size * across, depth: size * along }, OPEN | SEEN);
  for (const { x, laneZ, lot } of doors) { const top = lot.z + lot.depth / 2; ground.mark({ x, z: (top + laneZ) / 2, width: PATH_M, depth: laneZ - top }, OPEN | SEEN); }
  for (const { wallId, offset, width } of map.doors) { const wall = map.walls.find(({ id }) => id === wallId); if (wall?.axis === "vertical") ground.mark({ x: wall.x, z: wall.z + offset, width: 2 * DOOR_KEEP_M, depth: width + WALL_M }, OPEN); }
  return ground;
}
