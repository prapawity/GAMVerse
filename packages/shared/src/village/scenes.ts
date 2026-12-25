import { MapPen, type Placed, type Side, type Turn } from "./mapPen.js";
import type { RoomPen } from "./roomPen.js";
import { VILLAGE_FRONT_M } from "./villagePlan.js";

/** Between a table and the chairs pushed up to it. */
const CHAIR_GAP_M = 0.03;
const FACING = { north: 0, west: 1, south: 2, east: 3 } as const satisfies Record<Side, Turn>;

/** A table with chairs that all face it. `seats` counts the chairs on its north, east, south and west side, `step` is the distance between two of them. */
export function tableWithSeats(pen: RoomPen, table: string, x: number, z: number, chairs: readonly string[], seats: readonly [north: number, east: number, south: number, west: number], { turn = 0, step = 0.95 }: { turn?: Turn; step?: number } = {}): Placed {
  const placed = pen.put(table, x, z, turn);
  let next = 0;
  (["north", "east", "south", "west"] as const).forEach((side, i) => {
    const facing = FACING[side], upright = side === "east" || side === "west", sign = side === "north" || side === "west" ? -1 : 1;
    for (let seat = 0; seat < seats[i]!; seat += 1) {
      const chair = chairs[next % chairs.length]!, size = MapPen.size(chair, facing), along = (seat - (seats[i]! - 1) / 2) * step;
      const off = sign * ((upright ? placed.width + size.width : placed.depth + size.depth) / 2 + CHAIR_GAP_M);
      pen.put(chair, x + (upright ? off : along), z + (upright ? along : off), facing);
      next += 1;
    }
  });
  return placed;
}

/** Things on a table, each with its place from the middle. A laptop with turn 0 is used from the south side. */
export type OnTable = readonly [asset: string, dx: number, dz: number, turn?: Turn];
export function lay(pen: RoomPen, table: Placed, things: readonly OnTable[]): void { for (const [asset, dx, dz, turn = 0] of things) pen.on(table, asset, dx, dz, turn); }

/** A shelf, cupboard or counter against a wall with things spread evenly along its top. What finds no space there stays away. */
export function laden(pen: RoomPen, side: Side, base: string, at: number, things: readonly string[], gap = 0): Placed {
  const placed = pen.against(side, base, at, gap), length = MapPen.size(base).width, upright = side === "east" || side === "west";
  const widths = things.map((thing) => MapPen.size(thing).width), fits = things.filter((_, i) => widths.slice(0, i + 1).reduce((sum, width) => sum + width, 0) <= length);
  const space = (length - fits.reduce((sum, _, i) => sum + widths[i]!, 0)) / (fits.length + 1);
  let from = -length / 2;
  fits.forEach((thing, i) => { const middle = from + space + widths[i]! / 2; pen.on(placed, thing, upright ? 0 : middle, upright ? middle : 0, FACING[side]); from = middle + widths[i]! / 2; });
  return placed;
}

/** Things side by side between two places along x, evenly spaced: at a wall, or with their middles at a depth `z`. The first ones matter most: what finds no space stays away. Gives each thing with its middle. */
export function inLine(pen: RoomPen, from: number, to: number, things: readonly string[], z: number | "north" | "south"): { placed: Placed; x: number }[] {
  const fits: { thing: string; width: number }[] = [];
  let free = to - from;
  for (const thing of things) { const { width } = MapPen.size(thing); if (width <= free) { fits.push({ thing, width }); free -= width; } }
  const space = free / (fits.length + 1);
  let left = from;
  return fits.map(({ thing, width }) => { const x = left + space + width / 2; left = x + width / 2; return { x, placed: typeof z === "number" ? pen.put(thing, x, z) : pen.against(z, thing, x) }; });
}

const HALF_WAY_M = 1.35, FRONT_GAP_M = 0.25;
/** Things side by side in a front garden, from the way to the door outward on both sides, as many as fit. */
export function alongFront(pen: RoomPen, pathX: number, z: number, things: readonly string[], gap = FRONT_GAP_M): void {
  for (const side of [-1, 1]) {
    const end = side < 0 ? pathX : pen.width - pathX;
    let at = HALF_WAY_M;
    for (let i = 0; ; i += 1) {
      const thing = things[i % things.length]!, { width } = MapPen.size(thing);
      if (at + width > end) break;
      pen.put(thing, pathX + side * (at + width / 2), z);
      at += width + gap;
    }
  }
}

/** Between the inside of a room and the garden in front of it. */
const OUTER_WALL_M = 0.2, WALL_BED_Z = 0.74, LANE_BED_Z = 1.85;
/** The mat lies inside the door; the board with the picture stands outside, always on the same side of the way. */
const MAT_Z = 8.4, SIGN_X = 1.58, SIGN_Z = 0.62;
/** How far from the middle of the way the board beside the door reaches. */
export const SIGN_END_M = 2.15;
export type DoorPicture = "cup" | "book" | "toilet" | "note" | "table" | "letter" | "talk" | "sofa" | "dice" | "stage" | "weights";
export type DoorColour = "teal" | "coral" | "navy" | "moss" | "plum" | "walnut";
/** What tells people which room this is before they read its name: a board with one big picture beside the door, and a calm mat in the same colour. A room with two uses shows a `second` picture across the way. */
export function entrance(pen: RoomPen, doorX: number, picture: DoorPicture, colour: DoorColour, second?: DoorPicture): void {
  pen.put(`gv-doormat-plain-${colour}`, doorX, MAT_Z);
  const board = (shown: DoorPicture, side: number) => pen.put(`gv-door-sign-${shown}-${colour}`, doorX + side * SIGN_X, pen.depth + OUTER_WALL_M + SIGN_Z);
  board(picture, 1); if (second) board(second, -1);
}
/** What stands before a door: low things at the wall in the west and in the east, and flowers toward the lane. */
export type DoorGarden = readonly [west: readonly string[], east: readonly string[], flowers: readonly string[]];
/** The garden before the door of a room, in the style of the room. The board of `entrance` stands in it; `westEnd` keeps free a place for another one. */
export function doorGarden(pen: RoomPen, doorX: number, [west, east, flowers]: DoorGarden, westEnd = HALF_WAY_M): void {
  const garden = pen.part("garden", 0, pen.depth + OUTER_WALL_M, pen.width, VILLAGE_FRONT_M);
  inLine(garden, 0, doorX - westEnd, west, WALL_BED_Z); inLine(garden, doorX + SIGN_END_M, garden.width, east, WALL_BED_Z);
  alongFront(garden, doorX, LANE_BED_Z, flowers, 0.1);
}
