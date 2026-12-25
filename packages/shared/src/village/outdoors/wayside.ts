import { MapPen, type Turn } from "../mapPen.js";
import type { SeededPick } from "../seededPick.js";
import { lineAt } from "../softLine.js";
import type { VillageLane } from "../villageFrame.js";
import type { VillageLot, VillagePlan } from "../villagePlan.js";
import { FreeGround, OPEN, TAKEN } from "./freeGround.js";
import type { FrontDoor } from "./frontYards.js";
export type { FrontDoor } from "./frontYards.js";

const GAP_MOST_M = 9, HOUSE_WALL_M = 0.2;
/** Lamps stand on the south side of a way: seen from the south they cover nothing but the way itself. */
const LAMP_OFF_M = 0.35, LAMP = { hides: 1, crown: 0.35, over: TAKEN | OPEN } as const, LAMP_TRIES_M = [0, 1.2, -1.2, 2.4, -2.4, 3.6] as const;
/** Beside the trails between two houses. */
const GAP_THINGS = ["gv-planter-square-topiary-clay", "gv-bird-house-coral", "gv-lotus-jar-green", "gv-planter-square-grass-clay", "gv-tree-young-spring", "gv-bird-house-teal", "gv-lotus-jar-brown", "gv-tree-cypress-green", "gv-stone-lantern", "gv-tree-young-pink", "gv-log-basket-honey"] as const;
const BICYCLES = ["gv-bicycle-teal", "gv-bicycle-coral", "gv-bicycle-mustard", "gv-scooter-coral", "gv-bicycle-navy"] as const;
/** Beside the walk along the river: people sit with their back to the houses and look over the water. */
const WALK_SCENES: readonly (readonly (readonly [asset: string, turn: Turn])[])[] = [
  [["gv-flowers-meadow", 0], ["gv-bench-park-honey", 2], ["gv-park-bin-teal", 0]], [["gv-bush-hydrangea-pink", 0], ["gv-flowers-roses-pink", 0]], [["gv-deck-chair-coral", 2], ["gv-deck-chair-teal", 2], ["gv-flowers-daisies-yellow", 0]],
  [["gv-bush-berries-blue", 0], ["gv-flowers-lavender", 0]], [["gv-bench-park-teal", 2], ["gv-flowers-tulips-red", 0]], [["gv-planter-square-grass-clay", 0], ["gv-flowers-daisies-white", 0]],
];
const WALK_GAP_M = { least: 4, most: 9 } as const;
const PETS = ["gv-cat-sitting-ginger", "gv-cat-sleeping-grey", "gv-cat-stretching-calico", "gv-cat-sitting-tuxedo", "gv-rabbit-brown", "gv-squirrel"] as const, PET_EVERY = 3;
const COURT_THINGS = ["gv-bird-bath", "gv-lotus-jar-green", "gv-planter-square-topiary-clay", "gv-stone-lantern", "gv-planter-square-grass-clay"] as const;
const END_BENCHES = ["gv-bench-park-honey", "gv-bench-park-coral", "gv-bench-park-teal"] as const;

/** A lamp this near to the middle of a shared door would stand in front of the board with the picture of the room. */
const BOARD_KEEP_M = 2.8, SAME_LANE_M = 2;

function lamps(ground: FreeGround, { line, width, kind }: VillageLane, everyM: number, doors: readonly FrontDoor[]): void {
  const shared = doors.filter(({ team, x, laneZ }) => !team && Math.abs(laneZ - lineAt(line, x)) < SAME_LANE_M);
  const west = Math.max(line[0]!.x, -ground.width / 2), east = Math.min(line.at(-1)!.x, ground.width / 2), count = Math.max(1, Math.round((east - west) / everyM)), asset = kind === "street" ? "gv-street-lamp-black" : "gv-lantern-post";
  for (let i = 0; i < count; i += 1) { const at = west + ((i + 0.5) * (east - west)) / count; LAMP_TRIES_M.some((dx) => !shared.some(({ x }) => Math.abs(x - at - dx) < BOARD_KEEP_M) && ground.put(asset, at + dx, lineAt(line, at + dx) + width / 2 + LAMP_OFF_M, 0, LAMP)); }
}
/** Pots, bird houses and bicycles beside the trail between two houses. */
function dressGap(ground: FreeGround, pick: SeededPick, west: number, east: number, front: number): void {
  for (const [side, dz] of [[1, 0.6], [-1, -1.4], [1, -6.2], [-1, -7]] as const) { const asset = pick.from(GAP_THINGS); ground.put(asset, (side > 0 ? west : east) + side * (MapPen.size(asset).width / 2 + 0.1), front + dz, 0, { hides: 1 }); }
  const asset = pick.from(BICYCLES), { width } = MapPen.size(asset);
  ground.putNear(asset, [[west + width / 2 + 0.15, front + 1.7], [east - width / 2 - 0.15, front + 1.7]]);
}
function dressGaps(ground: FreeGround, pick: SeededPick, lots: readonly VillageLot[]): void {
  const buildings = lots.filter(({ kind }) => kind === "team" || kind === "shared").sort((a, b) => a.row - b.row || a.area.x - b.area.x);
  buildings.slice(1).forEach((next, i) => {
    const { area, row } = buildings[i]!, west = area.x + area.width / 2 + HOUSE_WALL_M, east = next.area.x - next.area.width / 2 - HOUSE_WALL_M;
    if (next.row === row && east - west < GAP_MOST_M) dressGap(ground, pick, west, east, Math.min(area.z + area.depth / 2, next.area.z + next.area.depth / 2));
  });
}
function dressWalk(ground: FreeGround, pick: SeededPick, { line, width }: VillageLane): void {
  for (let x = line[0]!.x + 2.5, i = pick.number() * WALK_SCENES.length | 0; x < line.at(-1)!.x - 3; x += pick.between(WALK_GAP_M.least, WALK_GAP_M.most), i += 1) for (const [asset, turn] of WALK_SCENES[i % WALK_SCENES.length]!) {
    const size = MapPen.size(asset, turn);
    ground.put(asset, x + size.width / 2, lineAt(line, x + size.width / 2) + width / 2 + size.depth / 2 + 0.15, turn, { hides: 1 }); x += size.width + 0.2;
  }
}
/** Every way ends at something: a round place with a bench, a lamp and flowers. */
function dressEnds(ground: FreeGround, { ends }: VillagePlan): void {
  ends.forEach(({ x, z, side }, i) => {
    ground.putNear(END_BENCHES[i % END_BENCHES.length]!, [0.4, -0.4, 1.2, -1.2, 2].flatMap((aside) => [1.5, 1.9].map((back) => [x + side * aside, z - back] as const)), 0, { hides: 1, over: TAKEN }); ground.put("gv-lantern-post", x + side * 2.1, z - 1.1, 0, LAMP);
    ground.put("gv-flowers-roses-red", x + side * 2.6, z + 0.5, 0, { hides: 1 }); ground.put("gv-flowers-roses-red", x + side * 1.6, z + 1.75, 0, { hides: 1 });
  });
}

/** A trail between two houses that goes no further ends at something to look at. */
function dressCourts(ground: FreeGround, { courts }: VillagePlan): void {
  courts.forEach(({ x, z }, i) => { const asset = COURT_THINGS[i % COURT_THINGS.length]!, back = z - MapPen.size(asset).depth / 2; ground.putNear(asset, [[x, back - 0.1], [x, back - 0.5], [x + 0.3, back - 0.2], [x - 0.3, back - 0.2]], 0, { hides: 1 }); });
}

/** What stands beside the streets, lanes and trails. */
export function dressWaysides(ground: FreeGround, plan: VillagePlan, pick: SeededPick, doors: readonly FrontDoor[]): void {
  dressEnds(ground, plan); dressCourts(ground, plan);
  plan.lanes.forEach((lane) => lamps(ground, lane, plan.detail.lampEveryM, doors));
  if (!plan.detail.planted) return;
  dressGaps(ground, pick, plan.lots);
  plan.lanes.forEach((lane) => { if (lane.kind === "walk") dressWalk(ground, pick, lane); });
  // Somebody's cat is always about.
  doors.forEach(({ x, laneZ }, i) => { if (i % PET_EVERY === 0) ground.put(pick.from(PETS), x + pick.from([-3, 3]), laneZ + pick.between(0.2, 0.9), 0, { hides: 1, over: TAKEN | OPEN }); });
}
