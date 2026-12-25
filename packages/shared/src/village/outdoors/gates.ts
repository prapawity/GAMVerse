import { STREET_M, type VillagePlan } from "../villagePlan.js";
import { lineAt } from "../softLine.js";
import { FreeGround, TAKEN } from "./freeGround.js";

const FREE = { crown: 0.5, hides: 1, over: TAKEN } as const, POST = { crown: 0.8, hides: 1, over: TAKEN } as const;
/** The gate stands this far inside the map; the trees behind its southern post leave it in sight. */
const GATE_IN_M = 3, PILLAR_M = 0.7, TREES_M = { north: 1.5, south: 2.8, step: 1.7 } as const;
/** The bus stop and the taxi stand in a bay on the north side of the street, on ground that the plan keeps free. */
const BUS_IN_M = 3.3, TAXI_IN_M = 2.9;

/** The shelter is as high as a room: whoever sits this far north of it would seem to sit at the bus stop. */
const BUS_M = { width: 3.7, free: 3.4 } as const;
/** The bus stops on the side of the street where nothing stands behind its shelter. */
function busStop(ground: FreeGround, places: readonly (readonly [x: number, z: number])[]): void {
  const clear = places.filter(([x, z]) => ground.isFree({ x, z: z - 0.6 - BUS_M.free / 2, width: BUS_M.width, depth: BUS_M.free }, TAKEN));
  const stop = ground.putNear("gv-bus-stop-teal", clear, 0, { hides: 1 });
  if (stop) ground.putNear("gv-park-bin-teal", [[stop.x + 2.3, stop.z + 0.3], [stop.x - 2.3, stop.z + 0.3], [stop.x + 3, stop.z + 0.3]]);
}

/** Where the main street leaves the village: a gate of two tall posts, a stop for the bus on one side and a taxi on the other. */
export function dressGates(ground: FreeGround, plan: VillagePlan): void {
  const street = plan.lanes.find(({ kind }) => kind === "street");
  if (!street) return;
  for (const side of [-1, 1] as const) {
    const gate = side * (plan.width / 2 - GATE_IN_M), middle = lineAt(street.line, gate), north = middle - STREET_M / 2 - PILLAR_M, south = middle + STREET_M / 2 + PILLAR_M, inside = (metres: number) => gate - side * metres;
    for (const z of [north, south]) ground.put("gv-gate-post-coral", gate, z, 0, POST);
    for (let i = 0; i < 2; i += 1) { ground.put("gv-tree-cypress-deep", gate, north - TREES_M.north - i * TREES_M.step, 0, FREE); ground.put("gv-tree-cypress-deep", gate, south + TREES_M.south + i * TREES_M.step, 0, FREE); }
    if (side < 0) busStop(ground, [...[0, 0.8, 1.6].map((more) => [inside(BUS_IN_M + more), north - 0.3] as const), ...[0, 0.8, 1.6, 2.6].flatMap((more) => [south + 0.6, south + 1.2].map((z) => [inside(BUS_IN_M + more), z] as const))]);
    else { ground.putNear("gv-tuk-tuk-teal", [[inside(TAXI_IN_M), north - 0.3], [inside(TAXI_IN_M), south + 0.7]], 0, { hides: 1 }); ground.putNear("gv-bike-rack", [[inside(5.2), north], [inside(5), south + 0.4]]); }
  }
}
