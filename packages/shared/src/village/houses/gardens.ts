import type { Bed, HouseEntrance, HouseFront, HouseYard } from "../designTypes.js";
import { MapPen, type FloorLook } from "../mapPen.js";
import type { RoomPen } from "../roomPen.js";
import { scatter, type Loose } from "./portrait.js";

/** Ends of a garden strip that stay free, and the air between two things. Every second thing stands this much farther from the wall, so that they do not look like soldiers. */
const STRIP_END_M = 0.1, STRIP_AIR_M = 0.15, STAGGER_M = 0.3;
/** One garden scene, what stands on the short side of the way, and the least width of a bed that holds more than that. */
const SCENE_M = 2.7, BESIDE_M = 1.4, LEAST_BED_M = 0.4;
/** From the door to the gate, the door mat before the door, and the lights beside the gate. */
const GATE_Z_M = 1.2, GATE_END_M = 0.4, MAT_Z_M = 0.48, LIGHT_X_M = 1.3, LIGHT_Z_M = 0.42;

export type FrontGarden = {
  /** Ground on both sides of the way; without it the grass stays. */
  ground?: FloorLook;
  /** West of the way, seen from far. Its x counts from its own west edge. */
  landmark: { width: number; draw(pen: RoomPen, x: number): void };
  /** East of the way, 1.4 m wide. */
  beside: readonly Loose[];
  /** Small scenes, up to 2.7 m wide, along the rest of the house. */
  scenes: readonly (readonly Loose[])[];
};
const bedsOf = ({ west, east }: HouseFront): Bed[] => [west, ...(east ? [east] : [])].filter(([from, to]) => to - from > LEAST_BED_M);
const mirrorScene = ([asset, x, z, turn = 0]: Loose): Loose => [asset, SCENE_M - x, z, turn % 2 ? (turn === 1 ? 3 : 1) : turn];

export function frontGarden(pen: RoomPen, front: HouseFront, { ground, landmark, beside, scenes }: FrontGarden): void {
  const { west, east } = front, order = pen.pick.shuffled(scenes), marked = west[1] - west[0] >= landmark.width;
  const shifted = (things: readonly Loose[], by: number) => scatter(pen, things.map(([asset, x, z, turn]) => [asset, x + by, z, turn] as const));
  if (ground) beds(pen, front, ground, 0, pen.depth);
  if (marked) landmark.draw(pen, west[1] - landmark.width);
  if (east) shifted(beside, east[0]);
  let next = 0;
  for (const [from, to] of [[west[0], west[1] - (marked ? landmark.width : 0)], ...(east ? [[east[0] + BESIDE_M, east[1]] as const] : [])] as const) {
    if (to - from < LEAST_BED_M) continue;
    const count = Math.max(1, Math.floor((to - from) / SCENE_M)), step = (to - from) / count;
    for (let i = 0; i < count; i += 1, next += 1) {
      const scene = order[next % order.length]!, seen = pen.pick.chance(0.5) ? scene.map(mirrorScene) : scene;
      shifted(seen.filter(([asset, x, , turn]) => x + MapPen.size(asset, turn).width / 2 <= step), from + i * step + Math.max(0, (step - SCENE_M) / 2));
    }
  }
}

/** Ground of the garden on both sides of the way to the door, from `z` on. It is one piece that runs on under the way: a map may have only so many floors. */
export function beds(pen: RoomPen, front: HouseFront, look: FloorLook, z: number, depth: number): void {
  const all = bedsOf(front).flat(), from = Math.min(...all), to = Math.max(...all);
  if (all.length) pen.rug(look, (from + to) / 2, z + depth / 2, to - from, depth);
}
/** Single things near the way. Their x counts from the edge of the way outward: to the west for the first list, to the east for the second. What finds no space in the bed stays away. */
export function besideWay(pen: RoomPen, { west, east }: HouseFront, toWest: readonly Loose[], toEast: readonly Loose[] = []): void {
  const reach = (asset: string, x: number, turn = 0) => x + MapPen.size(asset, turn as Loose[3]).width / 2 - STRIP_END_M;
  scatter(pen, toWest.filter(([asset, x, , turn]) => reach(asset, x, turn) <= west[1] - west[0]).map(([asset, x, z, turn]) => [asset, west[1] - x, z, turn] as const));
  if (east) scatter(pen, toEast.filter(([asset, x, , turn]) => reach(asset, x, turn) <= east[1] - east[0]).map(([asset, x, z, turn]) => [asset, east[0] + x, z, turn] as const));
}
/** Things side by side along the garden, taken in turn; `z` is their middle. `scene` metres west of the way and `sceneEast` metres east of it stay free. */
export function alongGarden(pen: RoomPen, { west, east }: HouseFront, z: number, assets: readonly string[], { air = STRIP_AIR_M, scene = 0, sceneEast = BESIDE_M }: { air?: number; scene?: number; sceneEast?: number } = {}): void {
  let next = air ? Math.floor(pen.pick.number() * assets.length) : 0;
  for (const [from, to, toWay] of [[west[0] + STRIP_END_M, west[1] - scene, true], ...(east ? [[east[0] + sceneEast, east[1] - STRIP_END_M, false] as const] : [])] as const) {
    const fitting: { asset: string; width: number }[] = [];
    let free = to - from;
    for (;;) { const asset = assets[next % assets.length]!, { width } = MapPen.size(asset); if (width > free) break; fitting.push({ asset, width }); free -= width + air; next += 1; }
    // What is left over goes between the things, so that the row reaches from end to end. A fence has no gaps and starts at the way.
    const more = air && fitting.length > 1 ? (free + air) / (fitting.length - 1) : 0;
    let x = from + (air ? (fitting.length === 1 ? (free + air) / 2 : 0) : toWay ? free : 0);
    fitting.forEach(({ asset, width }, i) => { pen.put(asset, x + width / 2, z + (air && i % 2 ? STAGGER_M : 0)); x += width + air + more; });
  }
}

/** A court has two sides, each 1.4 m wide and 3.1 m deep; on the `deck` x counts from its west end. */
export type YardThings = { ground?: FloorLook; west: readonly Loose[]; east: readonly Loose[]; boards?: FloorLook; deck: readonly Loose[] };
/** From the east end of a deck this much stays free for the door. */
const DECK_DOOR_M = 1.3;
export function drawYard(pen: RoomPen, { kind }: HouseYard, { ground, west, east, boards = ["deck"], deck }: YardThings): void {
  if (kind === "deck") { pen.rug(boards, pen.width / 2, pen.depth / 2, pen.width, pen.depth); scatter(pen, deck.filter(([asset, x, , turn]) => x + MapPen.size(asset, turn).width / 2 <= pen.width - DECK_DOOR_M)); return; }
  if (ground) pen.rug(ground, pen.width / 2, pen.depth / 2, pen.width, pen.depth);
  scatter(pen, west); scatter(pen, east.map(([asset, x, z, turn]) => [asset, pen.width - x, z, turn] as const));
}

/** The gate over the way to the door, a mat before the door and a light on each side. */
export type Gateway = { gate: string; mat: string; light: string };
export function gateway(pen: RoomPen, { doorZ }: HouseEntrance, { gate, mat, light }: Gateway): void {
  const x = pen.width / 2, z = Math.min(GATE_Z_M, pen.depth - GATE_END_M);
  pen.put(mat, x, doorZ + MAT_Z_M);
  pen.put(gate, x, z);
  for (const side of [-1, 1]) pen.put(light, x + side * LIGHT_X_M, z + LIGHT_Z_M);
}
