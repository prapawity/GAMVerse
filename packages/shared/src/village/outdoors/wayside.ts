import type { Area, Turn } from "../mapPen.js";
import { MapPen } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import { LANE_M, VILLAGE_BEHIND_M, type VillageLot, type VillagePlan } from "../villagePlan.js";
import type { FreeGround } from "./freeGround.js";
import { CELL_M, OPEN, TAKEN } from "./freeGround.js";

export type FrontDoor = { x: number; laneZ: number; lot: Area; team: boolean };
const GAP_MOST_M = 9, LAMP_EVERY_M = 9, LAMP_OFF_M = 0.3, HOUSE_WALL_M = 0.2;

/** What grows or stands along the back of a house, beside the lane behind it: one kind per house, so that neighbours differ. */
type Edging = { pieces: readonly string[]; gap: number; trees: readonly string[] };
const EDGINGS: readonly Edging[] = [
  { pieces: ["gv-hedge-low-straight-green"], gap: 0, trees: ["gv-tree-round-green", "gv-tree-round-spring"] },
  { pieces: ["gv-fence-picket-straight-white", "gv-fence-picket-straight-white", "gv-flowers-tulips-mixed"], gap: 0.05, trees: ["gv-tree-fruit-red", "gv-tree-round-spring"] },
  { pieces: ["gv-bush-hydrangea-blue", "gv-bush-round-deep", "gv-bush-hydrangea-pink", "gv-flowers-daisies-white"], gap: 0.35, trees: ["gv-tree-round-deep", "gv-tree-cypress-green"] },
  { pieces: ["gv-fence-rail-straight-honey", "gv-fence-rail-straight-honey", "gv-flowers-marigolds-orange"], gap: 0.05, trees: ["gv-tree-fruit-orange", "gv-tree-leaning-green"] },
  { pieces: ["gv-hedge-low-straight-pink-flowers"], gap: 0, trees: ["gv-tree-frangipani-pink", "gv-tree-round-green"] },
  { pieces: ["gv-stone-wall-straight", "gv-stone-wall-straight", "gv-bush-wide-green"], gap: 0.1, trees: ["gv-tree-cypress-deep", "gv-tree-round-deep"] },
  { pieces: ["gv-flowers-lavender", "gv-flowers-lavender", "gv-bush-round-spring"], gap: 0.3, trees: ["gv-tree-cypress-green", "gv-tree-frangipani-white"] },
  { pieces: ["gv-fence-bamboo-straight", "gv-fence-bamboo-straight", "gv-bush-hibiscus-red"], gap: 0.05, trees: ["gv-tree-round-green", "gv-tree-fruit-green"] },
];
/** Beside the trails between two houses. */
const GAP_THINGS = ["gv-planter-square-topiary-clay", "gv-bird-house-coral", "gv-lotus-jar-green", "gv-planter-square-grass-clay", "gv-tree-young-spring", "gv-bird-house-teal", "gv-lotus-jar-brown", "gv-tree-cypress-green", "gv-stone-lantern", "gv-tree-young-pink", "gv-log-basket-honey"] as const;
const BICYCLES = ["gv-bicycle-teal", "gv-bicycle-coral", "gv-bicycle-mustard", "gv-scooter-coral", "gv-bicycle-navy"] as const;
/** Along both sides of the avenue, from north to south. */
const AVENUE_THINGS: readonly (readonly [asset: string, sideways: boolean])[] = [["gv-flowers-tulips-mixed", false], ["gv-bench-park-honey", true], ["gv-flowers-roses-pink", false], ["gv-topiary-spiral-green", false], ["gv-flowers-lavender", false], ["gv-street-lamp-black", false], ["gv-bush-hydrangea-blue", false], ["gv-bench-park-teal", true], ["gv-flowers-marigolds-orange", false], ["gv-planter-square-topiary-white", false]];
/** Beside the walk along the river: seats look at the water, flowers and small trees stand between them. */
const WALK_THINGS: readonly (readonly [asset: string, turn: Turn])[] = [["gv-bench-park-honey", 2], ["gv-bush-hydrangea-pink", 0], ["gv-flowers-meadow", 0], ["gv-tree-young-pink", 0], ["gv-picnic-table-honey", 0], ["gv-flowers-daisies-white", 0], ["gv-bench-swing-teal", 0], ["gv-bush-flowers-yellow", 0], ["gv-park-bin-teal", 0], ["gv-bench-park-teal", 2], ["gv-planter-square-grass-clay", 0], ["gv-flowers-lavender", 0], ["gv-deck-chair-coral", 2], ["gv-deck-chair-teal", 2], ["gv-bush-berries-blue", 0]];
const PETS = ["gv-cat-sitting-ginger", "gv-cat-sleeping-grey", "gv-cat-stretching-calico", "gv-cat-sitting-tuxedo", "gv-rabbit-brown", "gv-squirrel"] as const;
const MAILBOXES = ["gv-mailbox-coral", "gv-mailbox-teal", "gv-mailbox-mustard"] as const;

/** Puts things side by side from west to east wherever the ground is free. */
export function lineUp(ground: FreeGround, pieces: readonly string[], gap: number, from: number, to: number, z: number): void {
  const onCell = (value: number) => Math.ceil(value / CELL_M - 0.01) * CELL_M;
  for (let x = onCell(from), i = 0; x < to; i += 1) {
    const asset = pieces[i % pieces.length]!, { width } = MapPen.size(asset);
    if (x + width > to) return;
    ground.put(asset, x + width / 2, z); x = onCell(x + width + gap);
  }
}

/** The strip between the back of a house and the lane behind it. The wall hides its southern part, but crowns of trees look over the roof line. */
function backOf(ground: FreeGround, pick: SeededPick, lot: VillageLot, edging: Edging): void {
  const { x, z, width, depth } = lot.area, wall = z - depth / 2 - HOUSE_WALL_M, west = x - width / 2, east = x + width / 2;
  lineUp(ground, edging.pieces, edging.gap, west + pick.between(0, 0.8), east, wall - VILLAGE_BEHIND_M + 0.75);
  for (let at = west + pick.between(1, 3); at < east - 0.8; at += pick.between(2.2, 5.5)) ground.put(pick.from(edging.trees), at, wall - 0.95, 0, { crown: 0.5, hides: 0.3, over: TAKEN | OPEN });
}

/** Lamps beside a way from west to east, in turn on its north and south side. */
function lamps(ground: FreeGround, { x, z, width, depth }: Area, asset: string): void {
  for (let i = 0, count = Math.max(1, Math.round(width / LAMP_EVERY_M)); i < count; i += 1) {
    const at = x - width / 2 + ((i + 0.5) * width) / count, off = depth / 2 + LAMP_OFF_M, sides = i % 2 ? [-off, off] : [off, -off];
    for (const side of sides) if ([0, 1.2, -1.2, 2.4].some((dx) => ground.put(asset, at + dx, z + side, 0, { hides: 1, crown: 0.35, over: TAKEN | OPEN }))) break;
  }
}

/** Pots, bird houses and bicycles beside the trail between two houses. */
function dressGap(ground: FreeGround, pick: SeededPick, west: number, east: number, front: number): void {
  for (const [side, dz] of [[1, 0.6], [-1, -1.4], [1, -6.2], [-1, -7]] as const) { const asset = pick.from(GAP_THINGS); ground.put(asset, (side > 0 ? west : east) + side * (MapPen.size(asset).width / 2 + 0.1), front + dz, 0, { hides: 1 }); }
  const asset = pick.from(BICYCLES), { width } = MapPen.size(asset);
  ground.putNear(asset, [[west + width / 2 + 0.15, front + 1.7], [east - width / 2 - 0.15, front + 1.7]]);
}
/** Benches, flowers and lamps on the green on both sides of the avenue. */
function dressAvenue(ground: FreeGround, pick: SeededPick, { x, z, width, depth }: Area): void {
  for (const side of [-1, 1]) for (let at = z - depth / 2 + pick.between(0.5, 1.5), i = pick.number() * AVENUE_THINGS.length | 0; at < z + depth / 2 - 0.6; i += 1) {
    const [asset, sideways] = AVENUE_THINGS[i % AVENUE_THINGS.length]!, turn: Turn = sideways ? (side < 0 ? 1 : 3) : 0, size = MapPen.size(asset, turn);
    ground.put(asset, x + side * (width / 2 + size.width / 2 + 0.12), at + size.depth / 2, turn, { hides: 1 }); at += size.depth + pick.between(0.3, 1.4);
  }
}

function dressWalk(ground: FreeGround, pick: SeededPick, { x, z, width, depth }: Area): void {
  for (let at = x - width / 2 + pick.between(0, 1.5), i = pick.number() * WALK_THINGS.length | 0; at < x + width / 2 - 1; i += 1) {
    const [asset, turn] = WALK_THINGS[i % WALK_THINGS.length]!, size = MapPen.size(asset, turn);
    ground.put(asset, at + size.width / 2, z + depth / 2 + size.depth / 2 + 0.15, turn, { hides: 1 }); at += size.width + pick.between(0.3, 1.8);
  }
}

export function dressWaysides(ground: FreeGround, plan: VillagePlan, pick: SeededPick, doors: readonly FrontDoor[]): void {
  const buildings = plan.lots.filter(({ kind }) => kind === "team" || kind === "shared").sort((a, b) => a.row - b.row || a.area.x - b.area.x), styles = pick.shuffled(EDGINGS);
  doors.forEach(({ x, laneZ, team }, i) => { if (team) for (const dx of [1.6, -1.6, 2.4, -2.4]) if (ground.put(MAILBOXES[i % MAILBOXES.length]!, x + dx, laneZ - LANE_M / 2 - 0.12, 0, { hides: 1, over: TAKEN | OPEN })) return; });
  plan.ways.forEach(({ kind, area }) => { if (kind === "street") lamps(ground, area, "gv-street-lamp-black"); if (kind === "lane") lamps(ground, area, "gv-lantern-post"); });
  buildings.forEach((lot, i) => {
    const { area, row } = lot, next = buildings[i + 1], west = area.x + area.width / 2 + HOUSE_WALL_M, east = next ? next.area.x - next.area.width / 2 - HOUSE_WALL_M : west;
    backOf(ground, pick, lot, styles[i % styles.length]!);
    if (next?.row === row && east - west < GAP_MOST_M) dressGap(ground, pick, west, east, area.z + area.depth / 2);
  });
  plan.ways.forEach(({ kind, area }) => { if (kind === "avenue" && area.depth > 6) dressAvenue(ground, pick, area); });
  plan.ways.forEach(({ kind, area }) => { if (kind === "lane" && Math.abs(area.z - plan.river.walkZ) < 1) dressWalk(ground, pick, area); });
  // Somebody's cat is always about.
  doors.forEach(({ x, laneZ }, i) => { if (i % 3 === 0) ground.put(pick.from(PETS), x + pick.from([-3, 3]), laneZ + pick.between(0.2, 0.9), 0, { hides: 1, over: TAKEN | OPEN }); });
}
