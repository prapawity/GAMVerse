import type { HouseDesign } from "../designTypes.js";
import { MapPen, type FloorLook } from "../mapPen.js";
import type { RoomPen } from "../roomPen.js";
import { NOOK } from "../villagePlan.js";
import { drawPortrait, scatter, type Loose, type Portrait } from "./portrait.js";

/** Where somebody puts a cup or a snack: beside the keyboard, at the front edge of the desk. */
const TREAT_SIDE_M = 0.56, TREAT_FRONT_M = 0.24, WALL_GAP_M = 0.06;
/** Things across the aisle stand this much further east than the desks, to keep the side door free. */
const SIDE_DOOR_M = 0.3;

/** The places of a house. Everybody also gets one of the `treats` (an even number) on the desk: neighbours never the same one, and two houses of a design differ. */
export const places = (north: readonly Portrait[], south: readonly Portrait[], treats: readonly string[]): HouseDesign["nook"] => (pen, place) => {
  const { pick } = pen, treat: Loose = [treats[(2 * place.index + (pick.chance(0.5) ? 1 : 0)) % treats.length]!, pick.chance(0.5) ? TREAT_SIDE_M : -TREAT_SIDE_M, TREAT_FRONT_M];
  drawPortrait(pen, place, (place.south ? south : north).map((portrait) => ({ ...portrait, onDesk: [...(portrait.onDesk ?? []), treat] })));
};

/** A house with two rows of desks is deep enough for a second sitting corner beside the front door. */
const DEEP_M = 7;
export const isDeep = (corner: RoomPen): boolean => corner.depth > DEEP_M;

/** Chairs on the north, east, south and west side of a table 2.9 m long for a team of this size. */
export function teamSeats(people: number): readonly [number, number, number, number] {
  return people <= 2 ? [1, 0, 1, 0] : people <= 4 ? [2, 0, 2, 0] : people <= 8 ? [2, 1, 2, 1] : [3, 1, 3, 1];
}

/** A small team has one row of desks. This fills the south wall across the aisle from them, one thing for each desk; they show their back or look the same from all sides. */
export function acrossTheAisle(corner: RoomPen, people: number, things: readonly string[]): void {
  for (let i = 0; i < people; i += 1) { const thing = things[i % things.length]!; corner.put(thing, SIDE_DOOR_M - (i + 0.5) * NOOK.widthM, corner.depth - MapPen.size(thing).depth / 2 - WALL_GAP_M); }
}

/** Half of the way to the door with some air beside it, and the room one garden scene gets. */
const WAY_HALF_M = 1.15, SCENE_M = 2.7;
export type FrontGarden = {
  /** Ground on both sides of the way; without it the grass stays. */
  ground?: FloorLook;
  /** Left of the way, seen from far. Its x counts from its own west edge. */
  landmark: { width: number; draw(pen: RoomPen, x: number): void };
  /** Right of the way, 1.4 m wide. */
  beside: readonly Loose[];
  /** Small scenes, up to 2.7 m wide, along the rest of the house. */
  scenes: readonly (readonly Loose[])[];
};
const mirrorScene = ([asset, x, z, turn = 0]: Loose): Loose => [asset, SCENE_M - x, z, turn % 2 ? (turn === 1 ? 3 : 1) : turn];
export function frontGarden(pen: RoomPen, pathX: number, { ground, landmark, beside, scenes }: FrontGarden): void {
  const west = pathX - WAY_HALF_M, east = pathX + WAY_HALF_M, rest = west - landmark.width, count = Math.max(1, Math.floor(rest / SCENE_M)), step = rest / count, order = pen.pick.shuffled(scenes);
  if (ground) for (const [from, to] of [[0, west], [east, pen.width]] as const) pen.rug(ground, (from + to) / 2, pen.depth / 2, to - from, pen.depth);
  const shifted = (things: readonly Loose[], by: number) => scatter(pen, things.map(([asset, x, z, turn]) => [asset, x + by, z, turn] as const));
  landmark.draw(pen, west - landmark.width);
  shifted(beside, east);
  for (let i = 0; i < count; i += 1) {
    const fits = ([asset, x, , turn]: Loose) => x + MapPen.size(asset, turn).width / 2 <= step;
    const scene = order[i % order.length]!, seen = pen.pick.chance(0.5) ? scene.map(mirrorScene) : scene;
    shifted(seen.filter(fits), i * step + Math.max(0, (step - SCENE_M) / 2));
  }
}
