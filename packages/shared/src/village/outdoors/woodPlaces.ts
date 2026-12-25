import { RoomPen } from "../roomPen.js";
import type { SeededPick } from "../seededPick.js";
import type { VillagePlan } from "../villagePlan.js";
import { FreeGround, OPEN, TAKEN, WATER, WAY } from "./freeGround.js";
import type { Scene } from "./glades.js";

/** Small places in the wood, 5.4 m wide and 4.4 m deep: somebody was here before. */
const SIZE_M = { width: 5.4, depth: 4.4 } as const, TRIES = 14, FREE_M = 1, FAR_FROM_WAYS_M = 1.5;
const EARTHY = ["soil", "#7a5a36"] as const, MOSSY = ["soil", "#4d6f30"] as const, ROUND = { shape: "round" } as const;
const mushroomLog: Scene = (pen) => { pen.rug(MOSSY, 2.7, 2.3, 4.6, 3.4, ROUND); pen.put("gv-fallen-log", 2.4, 1.9); pen.put("gv-mushrooms-brown", 1.1, 3); pen.put("gv-mushrooms-brown", 2.6, 3.4); pen.put(pen.pick.from(["gv-squirrel", "gv-hedgehog"]), 3.9, 2.7); pen.put(pen.pick.from(["gv-bush-berries-blue", "gv-bush-berries-red"]), 4.4, 0.6); };
const stoneRing: Scene = (pen) => { pen.rug(["flowers"], 2.7, 2.3, 5, 4, ROUND); for (const [x, z] of [[1, 1.9], [2.7, 0.75], [4.5, 1.7]] as const) pen.put("gv-rocks-big", x, z); pen.put("gv-rocks-small", 1.4, 3.5); pen.put("gv-rocks-small", 4.1, 3.4); pen.put(pen.pick.from(["gv-flowers-lavender", "gv-flowers-meadow"]), 2.7, 2.4); };
const woodcutter: Scene = (pen) => { pen.rug(EARTHY, 2.7, 2.4, 4.4, 3.2, ROUND); pen.put("gv-log-basket-honey", 1.4, 1.2); pen.put("gv-log-basket-walnut", 2.8, 1.1); pen.put("gv-tree-stump", 2.2, 2.7); pen.put("gv-tree-stump", 4.1, 2.2); if (pen.pick.chance(0.5)) pen.put("gv-rabbit-brown", 3.2, 3.6); };
const shrine: Scene = (pen) => { pen.rug(["slabs", "#b3a9a0"], 2.7, 2.2, 3.2, 2.6, ROUND); pen.put("gv-spirit-house-white", 2.7, 1.8); for (const x of [1.3, 4.1]) { pen.put("gv-stone-lantern", x, 1.6); pen.put("gv-flowers-marigolds-orange", x, 3); } };
/** A bench under an old tree. */
const oldTree: Scene = (pen) => { pen.rug(MOSSY, 2.7, 2.2, 5, 3.6, ROUND); pen.put("gv-tree-round-gold", 1.7, 1.2); pen.put(pen.pick.from(["gv-bench-park-honey", "gv-bench-park-teal"]), 3.6, 1.8); pen.put("gv-flowers-daisies-white", 1.5, 3); pen.put("gv-flowers-daisies-white", 4.4, 3.3); pen.put("gv-bush-round-deep", 4.6, 0.7); };
/** Two stumps to sit and watch the birds. */
const birdWatch: Scene = (pen) => { pen.rug(["flowers"], 2.7, 2.3, 4.8, 3.6, ROUND); pen.put(pen.pick.from(["gv-bird-house-mustard", "gv-bird-house-teal", "gv-bird-house-coral"]), 2.7, 1); pen.put("gv-bird-bath", 4.3, 1.5); pen.put("gv-tree-stump", 1.4, 2.6); pen.put("gv-tree-stump", 3, 3.2); pen.put("gv-bush-berries-red", 0.9, 1); };
/** Water comes out of the ground between ferns. */
const spring: Scene = (pen) => { pen.rug(["water"], 2.7, 2.2, 2.6, 1.7, ROUND); pen.put("gv-rocks-big", 1.6, 0.8); pen.put("gv-rocks-small", 3.3, 0.8); pen.put("gv-reeds", 4.4, 1.6); pen.put("gv-tall-grass-green", 0.9, 2.6, 0); pen.put("gv-flowers-lavender", 3.9, 3.5); };
/** A fallen birch in the light that it left. */
const clearing: Scene = (pen) => { pen.rug(["flowers"], 2.7, 2.3, 5.2, 4, ROUND); pen.put("gv-fallen-log", 2.7, 2); pen.put("gv-tree-birch-spring", 0.9, 0.9); pen.put("gv-tree-birch-green", 4.7, 1); for (const [x, z] of [[1.2, 3.2], [2.8, 3.6], [4.3, 3.1]] as const) pen.put(pen.pick.from(["gv-flowers-meadow", "gv-flowers-daisies-yellow", "gv-flowers-daisies-violet"]), x, z); };
const beehives: Scene = (pen) => { pen.rug(["flowers"], 2.7, 2.4, 5.2, 4, ROUND); pen.put("gv-beehive", 1.6, 1); pen.put("gv-beehive", 3.7, 1.1); for (const [x, z] of [[1, 2.5], [2.7, 2.7], [4.4, 2.6], [1.9, 3.7], [3.6, 3.8]] as const) pen.put(x < 2.5 ? "gv-flowers-lavender" : "gv-flowers-meadow", x, z); };
/** The shrine is one of a kind; the others may come again far away. */
const PLACES: readonly Scene[] = [mushroomLog, stoneRing, woodcutter, oldTree, birdWatch, spring, clearing, beehives], SAME_AWAY_M = 60;

const AISLE_M = { width: 1.7, step: 0.5, from: 1, most: 60, open: 0.6 } as const;
/** An aisle of grass from a place to the nearest open ground, so that the wood never closes around it. Straight, in the direction where it is shortest. */
function openAisle(ground: FreeGround, x: number, z: number, away: (x: number, z: number) => number): void {
  const free = (px: number, pz: number) => Math.abs(px) < ground.width / 2 && Math.abs(pz) < ground.depth / 2, ways = Array.from({ length: 16 }, (_, i) => {
    const dx = Math.cos((i / 8) * Math.PI), dz = Math.sin((i / 8) * Math.PI);
    let far = AISLE_M.from;
    while (far < AISLE_M.most && free(x + dx * far, z + dz * far) && away(x + dx * far, z + dz * far) > AISLE_M.open) far += AISLE_M.step;
    return { dx, dz, far: free(x + dx * far, z + dz * far) ? far : Infinity };
  }), { dx, dz, far } = ways.reduce((a, b) => b.far < a.far ? b : a);
  for (let at = 0; far < Infinity && at <= far; at += AISLE_M.step) ground.mark({ x: x + dx * at, z: z + dz * at, width: AISLE_M.width, depth: AISLE_M.width }, OPEN);
}

/** Opens small places deep in the wood, one for a stretch of the wood. */
export function openWoodPlaces(ground: FreeGround, plan: VillagePlan, pick: SeededPick, away: (x: number, z: number) => number): void {
  const { width, depth, map } = ground, everyM = plan.detail.woodPlaceEveryM, order = [...pick.shuffled(PLACES), shrine], made: { x: number; z: number; scene: Scene }[] = [], onMound = (x: number, z: number) => plan.mounds.some(({ area }) => Math.abs(area.x - x) < (area.width + SIZE_M.width) / 2 && Math.abs(area.z - z) < (area.depth + SIZE_M.depth) / 2), onEdge = (x: number, z: number) => plan.ledges.some((ledge) => Math.abs(ledge.x - x) < (ledge.width + SIZE_M.width) / 2 && Math.abs(ledge.z - z) < SIZE_M.depth / 2 + 1);
  for (let left = -width / 2; left < width / 2; left += everyM) for (let top = -depth / 2; top < depth / 2; top += everyM) for (let i = 0; i < TRIES; i += 1) {
    const x = left + pick.between(SIZE_M.width / 2 + 0.5, everyM), z = top + pick.between(SIZE_M.depth / 2 + 0.5, everyM), area = { x, z, width: SIZE_M.width + FREE_M, depth: SIZE_M.depth + FREE_M };
    if (Math.abs(x) + area.width / 2 > width / 2 || Math.abs(z) + area.depth / 2 > depth / 2 || away(x, z) < FAR_FROM_WAYS_M + SIZE_M.depth / 2 || !ground.isFree(area, TAKEN | WAY | WATER | OPEN) || onMound(x, z) || onEdge(x, z) || made.some((other) => Math.hypot(other.x - x, other.z - z) < everyM * 0.7)) continue;
    const from = map.props.length, turn = made.length % order.length, scene = [...order.slice(turn), ...order.slice(0, turn)].find((one) => made.every((other) => other.scene !== one || (one !== shrine && Math.hypot(other.x - x, other.z - z) > SAME_AWAY_M)));
    if (!scene) break;
    scene(new RoomPen(map, `wood-${made.length + 1}`, { x, z, ...SIZE_M }, pick, pick.chance(0.5)));
    ground.mark({ x, z, ...SIZE_M }, TAKEN); ground.markPropsFrom(from); openAisle(ground, x, z, away); made.push({ x, z, scene });
    break;
  }
}
