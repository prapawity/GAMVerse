import type { HouseMiddle } from "../designTypes.js";
import { MapPen, type FloorLook } from "../mapPen.js";
import type { RoomPen } from "../roomPen.js";
import { inLine } from "../scenes.js";
import { scatter, type Loose } from "./portrait.js";

/** Where an aisle looks free on the map, because the furniture south of it hides a part: this much north of its middle. The distance and the width of the lines beside it. */
const SEEN_NORTH_M = 0.4, AISLE_LINES_M = 1.6, LINE_M = 0.25;
/** The carpet in the aisle, its border, and how far it stays away from a door and the corner. */
const CARPET_M = 0.95, CARPET_BORDER_M = 0.1, CARPET_END_M = 0.7;
/** Both ends of a way stay free for doors. One thing stands on about this many metres of a wall. */
const END_M = 0.9, THING_EVERY_M = 1.9;
/** The south wall hides what stands close to it, so things keep away from it where the way is wide enough. */
const WAY_M = 1.25, SOUTH_GAP_M = 0.4;
/** Lower things leave the wall above them free for a picture. */
const LOW_M = 1.05;

const seenMiddle = (pen: RoomPen) => pen.depth / 2 - SEEN_NORTH_M;
/** Long rugs along the aisle that lead from the side door to the table. */
export function aisleRunner(pen: RoomPen, { kind }: HouseMiddle, rug: string): void {
  if (kind !== "aisle") return;
  const { width } = MapPen.size(rug), count = Math.max(1, Math.floor(pen.width / width));
  for (let i = 0; i < count; i += 1) pen.put(rug, pen.width / 2 + (i - (count - 1) / 2) * width, seenMiddle(pen));
}
/** A carpet with a border along the aisle. */
export function aisleCarpet(pen: RoomPen, { kind }: HouseMiddle, colour: string, border: string): void {
  if (kind !== "aisle") return;
  for (const [tone, edge] of [[border, CARPET_BORDER_M], [colour, 0]] as const) pen.rug(["plush", tone], pen.width / 2, seenMiddle(pen), pen.width - 2 * CARPET_END_M + 2 * edge, CARPET_M + 2 * edge);
}
/** Lines painted on both sides of the aisle, as in a workshop. */
export function aisleLines(pen: RoomPen, { kind }: HouseMiddle, look: FloorLook): void {
  if (kind === "aisle") for (const side of [-1, 1]) pen.rug(look, pen.width / 2, seenMiddle(pen) + (side * AISLE_LINES_M) / 2, pen.width, LINE_M);
}

/** What stands along the walls beside a way: pictures and things of any height on the north wall, things up to about 1.1 m high on the south wall, which show their back or look the same from all sides. `spare` fills a place that nobody needs, 3 x 2.45 m. */
export type WallThings = { pictures?: readonly string[]; north: readonly string[]; south: readonly string[]; spare: readonly Loose[] };
export function alongWalls(pen: RoomPen, { kind, walls }: HouseMiddle, { pictures = [], north, south, spare }: WallThings): void {
  if (kind === "spare") { scatter(pen, spare); return; }
  const count = Math.max(1, Math.round((pen.width - 2 * END_M) / THING_EVERY_M)), first = pen.pick.number() * north.length | 0, taken = (things: readonly string[], from = 0) => Array.from({ length: things.length ? count : 0 }, (_, i) => things[(i + from) % things.length]!);
  if (walls.includes("south")) {
    const things = taken(south, first), deep = Math.max(...things.map((thing) => MapPen.size(thing).depth)), gap = Math.max(0.05, Math.min(SOUTH_GAP_M, pen.depth - WAY_M - deep));
    inLine(pen, END_M, pen.width - END_M, things, pen.depth - gap - deep / 2);
  }
  if (!walls.includes("north")) return;
  // A picture hangs above each low thing.
  let next = first;
  for (const { x, placed } of inLine(pen, END_M, pen.width - END_M, taken(north, first), "north")) if (pictures.length && placed.top < LOW_M) { pen.hang(pictures[next % pictures.length]!, x); next += 1; }
}
