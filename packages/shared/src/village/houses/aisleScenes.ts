import type { HouseDesign, HouseMiddle } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { NOOK } from "../villageMeasures.js";
import { drawPortrait, scatter, type Loose, type Portrait, type Standing } from "./portrait.js";

/** The middle of a picture lies this far from the north edge of an aisle, where the furniture of the south row does not hide it. */
const AISLE_Z_M = 0.85;
/** The same in a small house, where low things stand along the south wall. */
const NARROW_Z_M = 0.55;
/** Between the things along a wall and the runner beside them. */
const STRIP_SOUTH_M = 0.55;
/** Only a wide aisle has space for a group: 1.4 m deep, and a way of 1.2 m beside it. */
const GROUP_AISLE_M = 2.5;

/** The middle of a house: a long runner leads through it, a picture lies on the floor, and in a wide aisle a few low seats stand together. */
export type AisleScene = {
  /** A runner 3 m long. */
  runner: string;
  /** A picture about 2 m wide. */
  picture: string;
  /** Low things for a short talk, at most 2.8 m wide; z from 0.2 to 1.4. */
  group: readonly Loose[];
};
/** What lies before each pair of desks in a wide aisle, from one end to the other. */
const ORDER = ["runner", "group", "runner", "picture"] as const;

export function aisleScene(pen: RoomPen, { kind, walls }: HouseMiddle, { runner, picture, group }: AisleScene): void {
  if (kind === "spare") return;
  const fields = Math.max(1, Math.round(pen.width / NOOK.widthM)), step = pen.width / fields, talks = fields > 2 && pen.depth > GROUP_AISLE_M && !walls.length;
  for (let i = 0; i < fields; i += 1) {
    const x = (i + 0.5) * step, field = talks ? ORDER[i % ORDER.length]! : i === fields >> 1 ? "picture" : "runner";
    // Beside islands one way is marked, the one along the north wall; two of them would only make the room restless.
    if (kind === "strip") { if (walls.includes("north")) pen.put(runner, x, pen.depth - STRIP_SOUTH_M); continue; }
    if (field === "group") scatter(pen, group.map(([asset, dx, z, turn]) => [asset, x + dx, z, turn] as const));
    else pen.put(field === "picture" ? picture : runner, x, walls.length ? NARROW_Z_M : AISLE_Z_M);
  }
}

/** The places of a house: other people in the north row than in the south row, and a cup or a snack on every second desk. */
export const people = (north: readonly Portrait[], south: readonly Portrait[], treats: readonly string[]): HouseDesign["place"] => (pen, place) => drawPortrait(pen, place, place.side === "south" ? south : north, treats);

/** The same people with furniture of another wood and chairs of another colour: a dark floor needs light things, a light floor dark ones. */
export function repaint(portraits: readonly Portrait[], colours: Readonly<Record<string, string>>): readonly Portrait[] {
  const paint = (asset: string) => { const cut = asset.lastIndexOf("-"), other = colours[asset.slice(cut + 1)]; return other ? asset.slice(0, cut + 1) + other : asset; };
  const standing = (things: readonly Standing[] = []) => things.map(([asset, x, ...tops]): Standing => [paint(asset), x, ...tops]);
  return portraits.map((portrait) => ({ ...portrait, desk: paint(portrait.desk), chair: paint(portrait.chair), tall: standing(portrait.tall), low: standing(portrait.low) }));
}

/** Up to three chairs on each long side of the team's table, so that people pass on both ends of it. In a shallow house only two stand on the north side, where the landmark leaves less space. */
export const tableSeats = (count: number, deep = true): readonly [number, number, number, number] => { const side = count <= 2 ? 1 : count <= 4 ? 2 : 3; return [deep ? side : Math.min(2, side), 0, side, 0]; };
