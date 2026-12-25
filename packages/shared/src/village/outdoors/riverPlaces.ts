import type { FloorLook, MapPen } from "../mapPen.js";
import { EARTH } from "./groundWork.js";
import { lineAt } from "../softLine.js";
import type { RiverPlace } from "../villageFrame.js";
import type { VillagePlan } from "../villagePlan.js";
import { FreeGround, OPEN, SEEN, TAKEN, WATER } from "./freeGround.js";

const BOARDS: FloorLook = ["deck"], STEP_STONES: readonly FloorLook[] = [["slabs", "#cbc1b6"], ["slabs", "#98897c"]], SAND: FloorLook = ["sand", "#d9b26a"];
/** Stones across the water, near enough for a step. */
const STONES_M = { size: 1.15, step: 0.75, aside: 0.14 } as const;
/** The jetty reaches from the bank over the water. */
const JETTY_M = { width: 4.6, east: 0.35, land: 1.1, water: 1.7 } as const;
/** The boat lies beside the jetty where the water is wide enough. */
const BOAT_M = { width: 3, depth: 1.25 } as const, BOAT_PLACES = [[4.5, 1.5], [4.8, 1.3], [-3.7, 1.6], [-4.2, 1.4], [4.6, 1.1], [-4.4, 1.1], [5.4, 1.3], [-5.2, 1.3]] as const;
const SCENE_HALF_M = 2.6, AFLOAT = { over: TAKEN | OPEN, hides: 1 } as const, PLACE_DEPTH_M = 4.4;
/** A narrow trodden path leads from the stairs to the nearest scene on each side: where it begins, how far it stays from the water, and its round pieces. */
const PATH_M = { width: 1.1, long: 2.6, step: 1.3, from: 2, back: 1.35, before: 1.2 } as const;

type Scene = (ground: FreeGround, plan: VillagePlan, place: RiverPlace) => void;
/** Sun chairs and a fishing rod on a jetty, a boat beside it. */
const jetty: Scene = (ground, plan, { x, z }) => {
  const { map } = ground;
  map.floor(`jetty-${Math.round(x)}`, { x: x + JETTY_M.east, z: z + (JETTY_M.water - JETTY_M.land) / 2, width: JETTY_M.width, depth: JETTY_M.water + JETTY_M.land }, BOARDS);
  map.prop("gv-deck-chair-coral", x - 1.2, z + 0.35); map.prop("gv-deck-chair-teal", x + 0.1, z + 0.35); map.prop("gv-fishing-place", x + 1.75, z + 0.95);
  const berth = BOAT_PLACES.find(([dx, dz]) => ground.share({ x: x + dx, z: z + dz, ...BOAT_M }, WATER) > 0.9 && plan.river.bridges.every(({ area }) => Math.abs(area.x - x - dx) > (area.width + BOAT_M.width) / 2 + 0.3));
  if (berth) map.prop("gv-rowing-boat-coral", x + berth[0], z + berth[1]);
  map.prop("gv-lantern-post", x - 2.5, z - 1.1); map.prop("gv-flowers-meadow", x + 3.2, z - 1.3); map.prop("gv-bush-hydrangea-blue", x - 3.7, z - 1.7);
};
/** A bench under a willow, and ducks that hope for bread. */
const willow: Scene = (ground, _plan, { x, z }) => {
  const { map } = ground;
  map.prop("gv-tree-willow-spring", x - 1.9, z - 1.5); map.prop("gv-bench-park-honey", x + 0.6, z - 1.6); map.prop("gv-flowers-daisies-white", x + 2.7, z - 1.4); map.prop("gv-street-library-teal", x + 3.6, z - 2.2);
  ["gv-duck-mallard", "gv-duck-white", "gv-duck-yellow", "gv-duck-yellow"].forEach((duck, i) => ground.put(duck, x + [0.2, 1.4, 2.1, 2.7][i]!, z + [1.3, 1.6, 1.2, 1.8][i]!, i === 0 ? 1 : 0, AFLOAT));
};
/** Stones across the water, and a blanket for those who came over. */
const stones: Scene = ({ map }, plan, { x, z }) => {
  const from = z - 0.15, to = lineAt(plan.river.south, x) + 0.15, count = Math.max(2, Math.round((to - from) / STONES_M.step));
  map.floor(`beach-${Math.round(x)}`, { x, z: z - 0.7, width: 5, depth: 2.2 }, SAND, { shape: "round" });
  for (let i = 0; i <= count; i += 1) map.floor(`stone-${Math.round(x)}-${i}`, { x: x + (i % 2 ? STONES_M.aside : -STONES_M.aside), z: from + ((to - from) * i) / count, width: STONES_M.size, depth: STONES_M.size * 0.86 }, STEP_STONES[i % 2]!, { shape: "round" });
  map.prop("gv-picnic-blanket-coral", x - 2.2, z - 1.7); map.prop("gv-dog-sitting-shiba", x - 3.8, z - 1.4); map.prop("gv-rocks-small", x + 2.1, z - 0.9); map.prop("gv-bush-flowers-pink", x + 3.2, z - 1.8);
};
const SCENES: readonly Scene[] = [jetty, willow, stones];

/** Where the water really begins between these two places. The long pieces of a wide river reach a little beyond its line, and a jetty must not begin in the water. */
export function shoreAt({ floors }: Pick<MapPen, "floors">, line: number, from: number, to: number): number {
  const STEP_M = 0.5, FAR_SHORE_M = 5;
  let shore = line;
  for (const { x, z, width, depth, look, shape } of floors) if (look === "water" && z + depth / 2 > line - FAR_SHORE_M && z - depth / 2 < line + depth && Math.abs(x - (from + to) / 2) < (width + to - from) / 2) for (let at = from; at <= to; at += STEP_M) {
    const off = (at - x) / (width / 2);
    if (Math.abs(off) < 1) shore = Math.min(shore, z - (depth / 2) * (shape === "round" ? Math.sqrt(1 - off * off) : 1));
  }
  return shore;
}
/** Scenes at the water on the north bank, and paths that lead there from the stairs. */
export function drawRiverPlaces(ground: FreeGround, plan: VillagePlan): void {
  const { places } = plan.river, middle = plan.river.bridges[0]!.area.x, order = [...places].sort((a, b) => Math.abs(a.x - middle) - Math.abs(b.x - middle));
  order.forEach((planned, i) => {
    const place = { ...planned, z: shoreAt(ground.map, planned.z, planned.x - SCENE_HALF_M, planned.x + SCENE_HALF_M) };
    const from = ground.map.props.length;
    SCENES[i % SCENES.length]!(ground, plan, place);
    ground.markPropsFrom(from); ground.mark({ x: place.x, z: place.z - PLACE_DEPTH_M / 2 + 0.4, width: place.width, depth: PLACE_DEPTH_M }, TAKEN | SEEN);
  });
  for (const side of [-1, 1] as const) pathAlong(ground, plan, middle, side);
}
/** The path ends in the grass beside its scene. It is left out when it cannot reach it. */
function pathAlong(ground: FreeGround, { river: { places, north } }: VillagePlan, middle: number, side: -1 | 1): void {
  const near = places.filter(({ x }) => (x - middle) * side > 0).map(({ x, width }) => Math.abs(x - middle) - width / 2).sort((a, b) => a - b)[0];
  if (near === undefined) return;
  const count = Math.floor((near + PATH_M.before - PATH_M.from) / PATH_M.step), pieces = Array.from({ length: count + 1 }, (_, i) => { const x = middle + side * (PATH_M.from + i * PATH_M.step); return { x, z: lineAt(north, x) - PATH_M.back, width: PATH_M.long, depth: PATH_M.width }; });
  if (pieces.slice(2, -2).some((piece) => ground.share({ ...piece, width: PATH_M.step }, TAKEN | WATER) > 0)) return;
  pieces.forEach((piece, i) => ground.map.floor(`river-path-${side < 0 ? "w" : "e"}${i + 1}`, piece, EARTH, { shape: "round" }));
  for (const piece of pieces) ground.mark(piece, OPEN | SEEN);
}
