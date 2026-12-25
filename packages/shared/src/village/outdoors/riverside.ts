import type { SeededPick } from "../seededPick.js";
import type { VillagePlan } from "../villagePlan.js";
import { FreeGround, OPEN, TAKEN, WATER, WAY } from "./freeGround.js";
import { lineUp } from "./wayside.js";

const NORTH_BANK = ["gv-reeds", "gv-rocks-mossy", "gv-reeds", "gv-bush-flowers-violet", "gv-rocks-small", "gv-flowers-meadow", "gv-reeds", "gv-bush-wide-spring", "gv-flowers-tulips-yellow"] as const;
/** Low, so that one sees the water over them. */
const SOUTH_BANK = ["gv-flowers-daisies-white", "gv-reeds", "gv-rocks-small", "gv-flowers-lavender", "gv-flowers-marigolds-yellow", "gv-reeds", "gv-stepping-stones"] as const;
const ON_WATER = ["gv-lily-pads", "gv-lotus-pink", "gv-lily-pads", "gv-lotus-white"] as const, DUCKS = ["gv-duck-mallard", "gv-duck-white", "gv-duck-mallard", "gv-duck-yellow"] as const;
const CORNERS = ["gv-rocks-mossy", "gv-bush-round-green", "gv-rocks-big", "gv-bush-flowers-pink", "gv-reeds"] as const;
const BANK_STEP_M = { least: 1.3, most: 3 } as const, BANK_M = 0.35, SWIM_M = 0.9;
const NOT_LAND = TAKEN | WAY | OPEN;

/** Plants and rocks along the shores, lotus and ducks on the water, willows and benches beside it. */
export function dressRiver(ground: FreeGround, plan: VillagePlan, pick: SeededPick): void {
  const { pools, runs, spring, bridges } = plan.river, afloat = (asset: string, x: number, z: number) => { if (ground.share({ x, z, width: 1.5, depth: SWIM_M }, WATER) > 0.95) ground.put(asset, x, z, 0, { over: NOT_LAND, hides: 1 }); };
  for (const { area, wide } of bridges) for (const side of [-1, 1]) {
    // Rails along the bridge and a stone lantern on every corner.
    for (const dz of [-1, 1]) ground.map.prop("gv-fence-picket-straight-oak", area.x + side * (area.width / 2 - 0.1), area.z + dz * 1.02, 1);
    if (wide) for (const dz of [-1, 1]) ground.put(dz < 0 ? "gv-stone-lantern" : "gv-planter-square-grass-clay", area.x + side * (area.width / 2 + 0.75), area.z + dz * (area.depth / 2 - 0.35), 0, { over: TAKEN | WAY, hides: 1 });
  }
  for (const [i, pool] of [...pools, spring.pool].entries()) {
    ON_WATER.forEach((asset, n) => { const angle = n * 1.7 + i; afloat(asset, pool.x + Math.cos(angle) * pool.width * 0.3, pool.z + Math.sin(angle) * pool.depth * 0.27); });
    // Bushes and rocks where the round pool meets the straight run.
    for (const side of [-1, 1]) { ground.put(side < 0 ? "gv-tree-willow-spring" : "gv-rocks-mossy", pool.x + side * pool.width * 0.52, pool.z - pool.depth / 2 - 0.2, 0, { crown: 0.55, hides: 0.6 }); ground.put("gv-reeds", pool.x + side * pool.width * 0.42, pool.z - pool.depth * 0.36, 0, { over: NOT_LAND, hides: 1 }); }
    if (i < 2) for (let n = 0; n < 2; n += 1) afloat(DUCKS[(i * 2 + n) % DUCKS.length]!, pool.x - 1.1 + n * 1.6, pool.z + 0.7 - n * 0.5);
  }
  runs.forEach((run, i) => {
    // The river steps aside where two runs meet: stones and bushes round these corners off.
    const next = runs[i + 1], side = next && next.z > run.z ? 1 : -1, joint = run.x + run.width / 2;
    if (next) { ground.put(pick.from(CORNERS), joint + side * 0.95, Math.max(run.z, next.z) - run.depth / 2 - 0.55, 0, { over: NOT_LAND, hides: 0.6 }); ground.put(pick.from(CORNERS), joint - side * 0.95, Math.min(run.z, next.z) + run.depth / 2 + 0.55, 0, { over: NOT_LAND, hides: 1 }); }
    for (let x = run.x - run.width / 2 + pick.between(0.3, 1.5); x < run.x + run.width / 2; x += pick.between(BANK_STEP_M.least, BANK_STEP_M.most)) {
      ground.put(pick.from(NORTH_BANK), x, run.z - run.depth / 2 - BANK_M - pick.between(0, 0.35), 0, { over: NOT_LAND, hides: 0.6 });
      if (pick.chance(0.6)) ground.put(pick.from(SOUTH_BANK), x + 0.5, run.z + run.depth / 2 + BANK_M, 0, { over: NOT_LAND, hides: 1 });
    }
    if (pick.chance(0.55)) afloat(pick.from(ON_WATER), run.x + pick.between(-2, 2), run.z + pick.between(-0.3, 0.3));
  });
}

const TOP_FENCES: readonly (readonly string[])[] = [["gv-fence-rail-straight-honey"], ["gv-hedge-low-straight-green", "gv-hedge-low-straight-white-flowers"], ["gv-fence-picket-straight-white"], ["gv-planter-long-mixed-oak", "gv-planter-long-lavender-oak"], ["gv-hedge-low-straight-pink-flowers", "gv-hedge-low-straight-deep"]];
const FOOT = ["gv-flowers-meadow", "gv-bush-round-green", "gv-flowers-roses-pink", "gv-rocks-small", "gv-bush-berries-red", "gv-flowers-daisies-yellow", "gv-bush-flowers-white", "gv-rocks-mossy", "gv-flowers-lavender", "gv-bush-hydrangea-violet", "gv-flowers-tulips-red", "gv-mushrooms"] as const;
const TOP_BACK_M = 0.55, FOOT_M = 0.3, TOP_PIECE_M = 8;

/** A railing on top of every terrace edge and flowers, bushes and stones along its foot. */
export function dressLedges(ground: FreeGround, plan: VillagePlan, pick: SeededPick): void {
  for (const { x, z, width, walled } of plan.ledges) {
    const west = x - width / 2, east = x + width / 2;
    if (walled) for (let at = west + 0.5, i = pick.number() * TOP_FENCES.length | 0; at < east; at += TOP_PIECE_M, i += 1) lineUp(ground, TOP_FENCES[i % TOP_FENCES.length]!, 0.02, at, Math.min(east, at + TOP_PIECE_M + 0.1), z - TOP_BACK_M);
    // Plants stand in small groups with grass between them.
    for (let at = west + pick.between(0, 1.5); at < east; at += pick.between(1.5, 4)) for (let n = 0, size = pick.from([1, 2, 2, 3]); n < size; n += 1, at += 1.5) { const asset = pick.from(FOOT); ground.put(asset, at, z + FOOT_M + 0.55 + pick.between(0, 0.25)); }
  }
}
