import type { SeededPick } from "../seededPick.js";
import { lineAt } from "../softLine.js";
import type { VillagePlan } from "../villagePlan.js";
import { roomPropDefinition } from "../../roomLayout.js";
import { LEVELS_M } from "../villageFrame.js";
import { shoreAt } from "./riverPlaces.js";
import { FreeGround, OPEN, TAKEN, WATER, WAY } from "./freeGround.js";
import { lineUp } from "./lineUp.js";
import { drawRiverPlaces } from "./riverPlaces.js";

/** Plants grow in small groups along the water, with open shore between them. Reeds and rocks frame them, flowers fill them. */
const NORTH_GROUPS: readonly (readonly string[])[] = [["gv-reeds", "gv-reeds", "gv-rocks-small"], ["gv-bush-flowers-violet", "gv-flowers-lavender"], ["gv-rocks-big", "gv-reeds"], ["gv-reeds", "gv-flowers-meadow"], ["gv-bush-wide-spring", "gv-flowers-tulips-yellow"]];
/** Low, so that one sees the water over them. */
const SOUTH_GROUPS: readonly (readonly string[])[] = [["gv-flowers-daisies-white", "gv-flowers-daisies-white"], ["gv-rocks-small", "gv-flowers-marigolds-yellow"], ["gv-flowers-lavender", "gv-rocks-small"], ["gv-flowers-meadow"], ["gv-flowers-tulips-pink", "gv-flowers-tulips-pink"]];
const ON_WATER = ["gv-lily-pads", "gv-lotus-pink", "gv-lily-pads", "gv-lotus-white"] as const;
const GROUP_M = { least: 2.5, most: 6.5 } as const, SHORE_M = 0.35, SWIM_M = { width: 1.6, depth: 1 } as const, FLOAT_SHARE = 0.4, FLOAT_EVERY_M = 4.5;
const JUMP_M = 0.6, BUSH_M = 0.4, BANK_WAY_M = { deep: 2.9, far: 6, half: 2.5 } as const, isSolid = (asset: string) => Boolean(roomPropDefinition(asset)?.collision);
const NOT_LAND = TAKEN | WAY | OPEN, RAIL_M = 2, SHORT_RAIL_M = 1.02;

/** Rails along every bridge, and lanterns at the corners of the wide one. */
function dressBridges(ground: FreeGround, { river: { bridges } }: VillagePlan): void {
  const from = ground.map.props.length;
  for (const { area, wide } of bridges) for (const side of [-1, 1]) {
    const x = area.x + side * (area.width / 2 - 0.1), count = Math.max(1, Math.round((area.depth - 0.8) / SHORT_RAIL_M / 2));
    for (let i = 0; i < count; i += 1) ground.map.prop("gv-fence-picket-straight-oak", x, area.z + (i - (count - 1) / 2) * RAIL_M, 1);
    if (wide) for (const dz of [-1, 1]) ground.put(dz < 0 ? "gv-stone-lantern" : "gv-planter-square-grass-clay", area.x + side * (area.width / 2 + 0.7), area.z + dz * (area.depth / 2 - 0.3), 0, { over: TAKEN | WAY, hides: 1 });
  }
  ground.markPropsFrom(from);
}

/** Rails and lanterns of the bridges, and scenes where people like to stay. They come before all plants. */
export function furnishRiver(ground: FreeGround, plan: VillagePlan): void {
  dressBridges(ground, plan);
  drawRiverPlaces(ground, plan);
}

/** Plants and rocks along the shores, and lotus on the water. */
export function dressRiver(ground: FreeGround, plan: VillagePlan, pick: SeededPick): void {
  const { north, south, spring } = plan.river, west = -ground.width / 2 + 1, east = north.at(-1)!.x - 1;
  const afloat = (asset: string, x: number, z: number) => { if (ground.share({ x, z, ...SWIM_M }, WATER) > 0.97) ground.put(asset, x, z, 0, { over: NOT_LAND, hides: 1 }); };
  for (const [dx, dz, asset] of [[-1.9, 0.3, "gv-lotus-pink"], [1.7, -0.6, "gv-lily-pads"], [1.5, 0.9, "gv-lotus-white"], [-0.2, -1.1, "gv-lily-pads"]] as const) afloat(asset, spring.pool.x + dx, spring.pool.z + dz);
  for (const side of [-1, 1]) { ground.put(side < 0 ? "gv-tree-willow-green" : "gv-rocks-big", spring.pool.x + side * 4, spring.pool.z - 1.7, 0, { crown: 0.55, hides: 0.6 }); ground.put("gv-reeds", spring.pool.x + side * 2.7, spring.pool.z - 1.6, 0, { over: NOT_LAND, hides: 1 }); ground.put("gv-rocks-small", spring.run.x + side * 1.9, spring.run.z - 0.6, 0, { hides: 1 }); }
  for (const [line, side, groups] of [[north, -1, NORTH_GROUPS], [south, 1, SOUTH_GROUPS]] as const) for (let x = west + pick.between(0, 3); x < east; x += pick.between(GROUP_M.least, GROUP_M.most)) for (const asset of pick.from(groups)) {
    if (side < 0 && isSolid(asset) && plan.ledges.some((ledge) => ledge.rise === LEVELS_M.middle && Math.abs(ledge.x - x) <= ledge.width / 2 + 1 && !wayBelow(ground, x, ledge.z + BUSH_M))) continue;
    ground.put(asset, x, lineAt(line, x) + side * (SHORE_M + pick.between(0.1, 0.45)), 0, { over: NOT_LAND | WATER, hides: side < 0 ? 0.6 : 1 });
    x += pick.between(0.9, 1.5);
  }
  for (let x = west + 3; x < east; x += FLOAT_EVERY_M * pick.between(0.7, 1.3)) if (pick.chance(FLOAT_SHARE)) afloat(pick.from(ON_WATER), x, (lineAt(north, x) + lineAt(south, x)) / 2 + pick.between(-0.4, 0.4));
}

const TOP_FENCES: readonly (readonly string[])[] = [["gv-fence-rail-straight-honey"], ["gv-hedge-low-straight-green", "gv-hedge-low-straight-white-flowers"], ["gv-fence-picket-straight-white"], ["gv-planter-long-mixed-oak", "gv-planter-long-lavender-oak"], ["gv-hedge-low-straight-pink-flowers", "gv-hedge-low-straight-deep"]];
const FOOT_GROUPS: readonly (readonly string[])[] = [["gv-flowers-meadow", "gv-bush-round-green"], ["gv-rocks-big", "gv-rocks-small"], ["gv-flowers-roses-pink", "gv-flowers-roses-pink", "gv-bush-flowers-white"], ["gv-bush-berries-red", "gv-flowers-daisies-yellow"], ["gv-flowers-lavender", "gv-flowers-lavender", "gv-bush-hydrangea-violet"], ["gv-bush-round-spring", "gv-rocks-small"]];
const TOP_BACK_M = 0.55, FOOT_M = 0.85, FOOT_GAP_M = { least: 3, most: 8 } as const;

const CORNER_GROUPS: readonly (readonly (readonly [asset: string, dx: number, dz: number])[])[] = [
  [["gv-rocks-big", 0, 0.85], ["gv-bush-round-deep", 1.6, 0.8], ["gv-flowers-daisies-white", -1.4, 0.95]], [["gv-bush-wide-green", 0, 0.8], ["gv-rocks-small", 1.6, 0.85], ["gv-flowers-lavender", -1.5, 0.9]], [["gv-rocks-big", 0, 0.85], ["gv-flowers-meadow", 1.5, 0.95], ["gv-bush-berries-red", -1.6, 0.8]],
];
/** On the narrow bank between an edge and the river people must get past whatever stands there. */
const wayBelow = (ground: FreeGround, x: number, z: number) => shoreAt(ground.map, z + BANK_WAY_M.far, x - BANK_WAY_M.half, x + BANK_WAY_M.half) >= z + BANK_WAY_M.deep;
/** A railing on top of the straight parts of every terrace edge, and flowers, bushes and stones in groups along its foot. */
export function dressLedges(ground: FreeGround, plan: VillagePlan, pick: SeededPick): void {
  let next = pick.number() * TOP_FENCES.length | 0;
  for (const { x, z, width, walled } of plan.ledges) if (walled) { lineUp(ground, TOP_FENCES[next % TOP_FENCES.length]!, 0.02, x - width / 2 + 0.3, x + width / 2 - 0.2, z - TOP_BACK_M); next += 1; }
  // Where the edge steps aside or a wall ends, a rock and a bush cover the corner.
  plan.ledges.forEach((ledge, i) => {
    const next = plan.ledges[i + 1];
    if (!next || next.rise !== ledge.rise || Math.abs(next.x - next.width / 2 - ledge.x - ledge.width / 2) > 0.1 || (Math.abs(next.z - ledge.z) < JUMP_M && next.walled === ledge.walled)) return;
    const x = ledge.x + ledge.width / 2, z = Math.max(ledge.z, next.z);
    if (!wayBelow(ground, x, z)) return;
    CORNER_GROUPS[i % CORNER_GROUPS.length]!.forEach(([asset, dx, dz]) => ground.put(asset, x + dx, z + dz, 0, { hides: 1 }));
  });
  const edgeAt = (rise: number, x: number) => plan.ledges.find((ledge) => ledge.rise === rise && Math.abs(ledge.x - x) <= ledge.width / 2)?.z;
  for (const rise of new Set(plan.ledges.map((ledge) => ledge.rise))) for (let x = -ground.width / 2 + 1; x < ground.width / 2 - 1; x += pick.between(FOOT_GAP_M.least, FOOT_GAP_M.most)) for (const asset of pick.from(FOOT_GROUPS)) {
    const z = edgeAt(rise, x);
    if (z !== undefined && edgeAt(rise, x - 0.7) === z && edgeAt(rise, x + 0.7) === z && (!isSolid(asset) || wayBelow(ground, x, z))) ground.put(asset, x, z + FOOT_M + pick.between(0, 0.25));
    x += 1.5;
  }
}
