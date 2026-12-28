import type { HouseDesign, HouseMiddle } from "../designTypes.js";
import { MapPen } from "../mapPen.js";
import type { RoomPen } from "../roomPen.js";
import { NOOK } from "../villageMeasures.js";
import { TEN_TEAM_PEOPLE } from "../tenTeams/definition.js";
import { drawPortrait, scatter, type Loose, type Portrait, type Standing } from "./portrait.js";

/** The middle of a runner lies this far from the north edge of an aisle. A picture is deeper and lies further north, where the shelves of the south row do not hide its lower edge. */
const AISLE_Z_M = 0.85, PICTURE_Z_M = 0.62;
/** The same in a small house, where low things stand along the south wall. */
const NARROW_Z_M = 0.55;
/** Between the things along a wall and the runner beside them. */
const STRIP_SOUTH_M = 0.55;
/** Only a wide aisle has space for a group: 1.4 m deep, and a way of 1.2 m beside it. */
const GROUP_AISLE_M = 2.5;
/** The group stands this much further from the north row, so that people get past a locked desk place to the next one. */
const GROUP_SOUTH_M = 0.4;
/** A side entrance and the turn into the next desk row stay clear beyond every group. */
const GROUP_END_PASSAGE_M = 0.9;

/** The middle of a house: a long runner leads through it, a picture lies on the floor, and in a wide aisle a few low seats stand together. */
export type AisleScene = {
  /** A runner 3 m long, or a band painted on the floor with a quiet line along both edges. */
  runner: string | { band: string; line: string };
  /** A picture about 2 m wide. */
  picture: string;
  /** Low things for a short talk, at most 2.8 m wide; z from 0.2 to 1.4. */
  group: readonly Loose[];
};
/** What lies before each pair of desks in a wide aisle, from one end to the other. */
const ORDER = ["runner", "group", "runner", "picture"] as const;

const BAND_M = { deep: 0.95, line: 0.25, in: 0.125 } as const;
function layRunner(pen: RoomPen, runner: AisleScene["runner"], x: number, z: number): void {
  if (typeof runner === "string") { pen.put(runner, x, z); return; }
  pen.rug(["concrete", runner.band], x, z, NOOK.widthM, BAND_M.deep);
  for (const side of [-1, 1]) pen.rug(["concrete", runner.line], x, z + side * (BAND_M.deep / 2 - BAND_M.in), NOOK.widthM, BAND_M.line);
}

export function aisleScene(pen: RoomPen, { kind, walls, housePeople = TEN_TEAM_PEOPLE }: HouseMiddle, { runner, picture, group }: AisleScene): void {
  if (kind === "spare") return;
  const fields = Math.max(1, Math.round(pen.width / NOOK.widthM)), step = pen.width / fields, talks = fields > 2 && pen.depth > GROUP_AISLE_M && !walls.length;
  const groupWestM = Math.min(...group.map(([asset, dx, , turn]) => dx - MapPen.size(asset, turn).width / 2));
  const groupEastM = Math.max(...group.map(([asset, dx, , turn]) => dx + MapPen.size(asset, turn).width / 2));
  for (let i = 0; i < fields; i += 1) {
    const x = (i + 0.5) * step, field = talks ? ORDER[i % ORDER.length]! : i === fields >> 1 ? "picture" : "runner";
    // Beside islands one way is marked, the one along the north wall; two of them would only make the room restless.
    if (kind === "strip") { if (walls.includes("north")) layRunner(pen, runner, x, pen.depth - STRIP_SOUTH_M); continue; }
    if (field === "group") {
      // Small teams retain their existing seeded geometry.
      const groupX = housePeople < TEN_TEAM_PEOPLE ? x : Math.max(GROUP_END_PASSAGE_M - groupWestM, Math.min(x, pen.width - GROUP_END_PASSAGE_M - groupEastM));
      scatter(pen, group.map(([asset, dx, z, turn]) => [asset, groupX + dx, z + GROUP_SOUTH_M, turn] as const));
    }
    else if (field === "picture") pen.put(picture, x, walls.length ? NARROW_Z_M : PICTURE_Z_M);
    else layRunner(pen, runner, x, walls.length ? NARROW_Z_M : AISLE_Z_M);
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
