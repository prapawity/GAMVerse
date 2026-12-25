import type { FloorLook } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import { AVENUE_M, type VillagePlan } from "../villagePlan.js";
import { FreeGround, OPEN, TAKEN, WAY } from "./freeGround.js";

/** What people meet at where the avenue crosses a lane, with its flowers and the colour of the ring on the ground. */
const MEETINGS = [
  { asset: "gv-tree-cherry-pink", flowers: ["gv-flowers-daisies-white", "gv-flowers-tulips-red"], ring: "#b05a6e" },
  { asset: "gv-well", flowers: ["gv-flowers-marigolds-orange", "gv-flowers-daisies-yellow"], ring: "#b56a4a" },
  { asset: "gv-tree-golden-shower", flowers: ["gv-flowers-lavender", "gv-flowers-daisies-violet"], ring: "#7a68a6" },
  { asset: "gv-statue-cat-gold", flowers: ["gv-flowers-roses-red", "gv-flowers-tulips-yellow"], ring: "#bd8a33" },
  { asset: "gv-tree-maple-orange", flowers: ["gv-flowers-meadow", "gv-flowers-marigolds-yellow"], ring: "#b9632f" },
  { asset: "gv-wishing-well-teal", flowers: ["gv-flowers-roses-pink", "gv-flowers-daisies-white"], ring: "#4f8f86" },
] as const;
/** A compass where the avenue crosses the main street: shares of its size from west to east and from north to south. The same terracotta as the ring of the square. */
const TERRACOTTA: FloorLook = ["cobbles", "#b56a4a"], PALE: FloorLook = ["slabs", "#dcc79c"], ROUND = { shape: "round" } as const;
const ROSETTE: readonly (readonly [across: number, along: number, look: FloorLook])[] = [[0.8, 0.74, TERRACOTTA], [0.64, 0.59, PALE], [0.13, 0.56, TERRACOTTA], [0.61, 0.12, TERRACOTTA], [0.24, 0.22, TERRACOTTA], [0.1, 0.092, PALE]];
/** A signpost beside the avenue: its arms reach over the grass, only its foot needs room. */
const SIGN = { crown: 0.3, hides: 0.7 } as const, SIGN_ASIDE_M = AVENUE_M / 2 + 0.55;
const MAP_ASIDE_M = [3.9, 4.5, 5.2, 6] as const, MAP_NORTH_M = 2.6;
const BED_M = 2.7, FREE = { crown: 0.5, hides: 1, over: TAKEN } as const, BED_FROM_M = 6;
/** The ring in the middle of a crossing, as shares of its size, and the meeting point in one of its corners. */
const RING = [0.62, 0.48] as const, CORNERS_M = [[1.7, 2.1], [1.9, 2.7], [2.3, 2.1], [1.8, -2.4], [2.4, -2.4], [2.8, 2.9]] as const, BESIDE = { crown: 0.7, hides: 0.8 } as const;
const BENCHES = ["gv-bench-park-honey", "gv-bench-park-teal", "gv-bench-park-coral"] as const;

type Meeting = (typeof MEETINGS)[number];
type Place = { x: number; z: number; size: number };
/** One bed with a tree in the whole village: at the first crossing on the way up. */
function bed(ground: FreeGround, { x, z }: Place, { asset, flowers }: Meeting): void {
  ground.map.floor("bed-1", { x, z, width: BED_M, depth: BED_M * 0.92 }, ["soil"], ROUND);
  // A tree that would hide somebody at the lane gives way to a well.
  if (!ground.put(asset, x, z - 0.1, 0, FREE)) ground.put("gv-well", x, z - 0.1, 0, FREE);
  [[-0.75, 0.75], [0.75, 0.75], [-0.95, -0.55], [0.95, -0.55]].forEach(([dx, dz], n) => ground.map.prop(flowers[n % 2]!, x + dx!, z + dz!));
}
/** The other crossings are open: people walk straight on over a ring in the colour of this stretch, and meet at a tree or a well in one corner. */
function openCorner(ground: FreeGround, { x, z, size }: Place, { asset, flowers, ring }: Meeting, side: 1 | -1, number: number): void {
  RING.forEach((share, i) => ground.map.floor(`ring-${number}-${i + 1}`, { x, z, width: size * share, depth: size * share * 0.92 }, i ? PALE : ["cobbles", ring], ROUND));
  for (const to of [side, -side]) for (const [dx, dz] of CORNERS_M) {
    const px = x + to * (size / 2 + dx - 0.6), pz = z + dz, placed = ground.put(asset, px, pz, 0, BESIDE);
    if (!placed) continue;
    flowers.forEach((flower, i) => ground.putNear(flower, [[px + (i ? 1 : -1) * 1.1, pz + 0.75], [px + (i ? 1 : -1) * 1.5, pz + 0.2]], 0, { hides: 1 }));
    ground.putNear(BENCHES[number % BENCHES.length]!, [[px + to * 2.3, pz + 0.3], [px + to * 2.6, pz - 0.4], [px + to * 2.3, pz + 0.9]], 0, { hides: 1, over: TAKEN | OPEN | WAY });
    return;
  }
}

/** The round places where the avenue meets a lane: each has something else to meet at. */
export function dressCrossings(ground: FreeGround, plan: VillagePlan, pick: SeededPick): void {
  const meetings = pick.shuffled(MEETINGS), middle = plan.crossings.find(({ main }) => main), others = plan.crossings.filter(({ main, size }) => !main && size > BED_FROM_M), first = others.find(({ z }) => middle && z < middle.z);
  others.forEach((place, i) => {
    const meeting = meetings[i % meetings.length]!, side = i % 2 ? 1 : -1;
    if (place === first) bed(ground, place, meeting); else openCorner(ground, place, meeting, side, i);
    signpost(ground, place.x, [place.z - 2.9, place.z - 3.4, place.z + 3.4, place.z + 4], side);
    if (place === first) { const corner = place.size / 2 + 0.25; ground.putNear(BENCHES[0], [[place.x + corner, place.z + 2.4], [place.x - corner, place.z + 2.4], [place.x + corner + 0.4, place.z - 2.3]]); }
  });
  if (!middle) return;
  // Laid after the square, whose paving would cut it.
  ROSETTE.forEach(([across, along, look], i) => ground.map.floor(`rosette-${i + 1}`, { x: middle.x, z: middle.z, width: middle.size * across, depth: middle.size * along }, look, ROUND));
  for (const side of [-1, 1] as const) signpost(ground, middle.x, [middle.z - 4.4, middle.z - 5], side);
  // Whoever arrives finds a map of the village on the way to the houses.
  ground.putNear("gv-village-map", [-1, 1].flatMap((side) => MAP_ASIDE_M.flatMap((dx) => [0, 0.4, 0.8].map((dz) => [middle.x + side * dx, middle.z - MAP_NORTH_M - dz] as const))), 0, { hides: 0.6 });
}

/** On the given side of the avenue, or on the other one. */
function signpost(ground: FreeGround, x: number, rows: readonly number[], side: 1 | -1): void {
  ground.putNear("gv-signpost", [side, -side].flatMap((to) => [0, 0.2, -0.2].flatMap((more) => rows.map((z) => [x + to * (SIGN_ASIDE_M + more), z] as const))), 0, SIGN);
}
