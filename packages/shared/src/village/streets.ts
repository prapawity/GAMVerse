import type { LocalText } from "../artLibrary/index.js";
import type { MapPen } from "./mapPen.js";
import { drawClearings } from "./outdoors/clearings.js";
import { dressCrossings, dressGates } from "./outdoors/crossings.js";
import { FreeGround, OPEN, SEEN, TAKEN, WATER, WAY } from "./outdoors/freeGround.js";
import { dressLedges, dressRiver } from "./outdoors/riverside.js";
import { dressWaysides, type FrontDoor } from "./outdoors/wayside.js";
import { plantWood } from "./outdoors/wood.js";
import type { SeededPick } from "./seededPick.js";
import { VILLAGE_FRONT_M, type VillagePlan } from "./villagePlan.js";
export { drawGround } from "./outdoors/groundWork.js";

/** Things keep this far from the edge of a terrace, and from doors in the side walls of houses. */
const LEDGE_KEEP_M = 1.2, DOOR_KEEP_M = 1.3, WALL_M = 0.4, PATH_M = 2.2;

/** Lamps, benches and trees along the ways, the banks of the river, clearings and the wood around the village. Drawn after the houses, on ground that they left free. */
export function drawStreets(map: MapPen, plan: VillagePlan, pick: SeededPick, doors: readonly FrontDoor[], language: keyof LocalText): void {
  const ground = groundOf(map, plan, doors);
  dressLedges(ground, plan, pick);
  for (const { x, z, width } of plan.ledges) ground.mark({ x, z, width, depth: LEDGE_KEEP_M }, TAKEN);
  drawClearings(ground, plan, pick, language);
  dressCrossings(ground, plan, pick);
  dressGates(ground, plan);
  dressRiver(ground, plan, pick);
  dressWaysides(ground, plan, pick, doors);
  // Lamps and benches may line the paving of the square, wild plants may not.
  ground.mark(plan.plaza, WAY);
  plantWood(ground, pick);
}

/** What the houses, gardens, ways and the river already use. */
function groundOf(map: MapPen, plan: VillagePlan, doors: readonly FrontDoor[]): FreeGround {
  const ground = new FreeGround(map, plan.width, plan.depth), { pools, runs, spring, bridges } = plan.river;
  ground.markPropsFrom(0);
  for (const { area, kind } of plan.lots) { const front = kind === "square" || kind === "garden" ? 0 : VILLAGE_FRONT_M; ground.mark({ ...area, z: area.z + front / 2, width: area.width + WALL_M, depth: area.depth + front + WALL_M }, TAKEN | SEEN); }
  for (const { area } of plan.ways) ground.mark(area, WAY | SEEN);
  for (const area of [...pools, ...runs, ...Object.values(spring)]) ground.mark(area, WATER);
  for (const { area } of [...plan.steps, ...bridges]) ground.mark({ ...area, depth: area.depth + 1 }, OPEN | SEEN);
  for (const { x, z, size } of plan.crossings) for (const [across, along] of [[1, 0.5], [0.8, 0.75], [0.5, 1]] as const) ground.mark({ x, z, width: size * across, depth: size * along }, OPEN | SEEN);
  for (const { x, laneZ, lot } of doors) { const south = lot.z + lot.depth / 2; ground.mark({ x, z: (south + laneZ) / 2, width: PATH_M, depth: laneZ - south }, OPEN | SEEN); }
  for (const { wallId, offset, width } of map.doors) { const wall = map.walls.find(({ id }) => id === wallId); if (wall?.axis === "vertical") ground.mark({ x: wall.x, z: wall.z + offset, width: 2 * DOOR_KEEP_M, depth: width + WALL_M }, OPEN); }
  return ground;
}
