import { artModelDef } from "../../artLibrary/index.js";
import { ART_VOXELS_PER_M } from "../../voxelArt/artGrid.js";
import type { HousePlace } from "../designTypes.js";
import { MapPen, type Placed, type Turn } from "../mapPen.js";
import { RoomPen } from "../roomPen.js";
import { NOOK } from "../villageMeasures.js";

/** From the wall to the desk, and from the desk to the chair. */
const DESK_GAP_M = 0.12, CHAIR_GAP_M = 0.08;
/** A desk that stands sideways: its middle from the west edge and from the wall. The wall furniture of the north row is deeper than the low one of the south row. */
const SIDE_DESK_X_M = 0.55, SIDE_DESK_NORTH_M = 1.95, SIDE_DESK_SOUTH_M = 1.45;
/** A cup or a snack lies at the front edge of the desk, east of the keyboard. */
const TREAT_X_M = 0.55, TREAT_Z_M = 0.22, TREAT_SHARE = 0.5;
/** Between the aisle and the low furniture behind somebody of the south row. */
const LOW_GAP_M = 0.06;
/** In an island: between two desks, between a desk and the one behind it, and the highest thing beside them. */
const ISLAND_SIDE_M = 0.02, ISLAND_BACK_M = 0.02, ISLAND_HIGHEST_M = 1.1;
/** People step over things that are not higher. */
const FLAT_M = 0.1;

/** An object, its middle along the wall, and the small things on top of it from west to east. */
export type Standing = readonly [asset: string, x: number, ...tops: string[]];
/** An object anywhere: `d` is its distance from the wall behind the desk (in a corner or garden: from the north edge). */
export type Loose = readonly [asset: string, x: number, d: number, turn?: Turn];

/** One person's place. Lengths in metres; x counts from the west edge of the place. */
export type Portrait = {
  /** The desk and its middle (the middle of the place when left out). A desk `aside` stands along the west edge, and we see its sitter from the side. */
  desk: string; at?: number; aside?: boolean; chair: string;
  /** Small things on the desk, from its middle. */
  onDesk?: readonly Loose[];
  /** Hangs on the wall of the north row. On the 2D map, pictures on the south wall would lie over the desks. */
  wall?: readonly (readonly [asset: string, x: number])[];
  /** Stands at the wall of the north row, where one sees it from the front. */
  tall?: readonly Standing[];
  /** Stands behind the sitter of the south row and shows us its front. At most about 1.1 m high, so that the aisle stays visible. */
  low?: readonly Standing[];
  /** On the floor in both rows. */
  near?: readonly Loose[];
  /** On the floor beside the desk of the south row, where the north row has its tall things. Low, because we look over it. */
  beside?: readonly Loose[];
};

/** Puts small things on an object, spread evenly from west to east. */
export function dress(pen: RoomPen, base: Placed, tops: readonly string[]): Placed {
  tops.forEach((asset, i) => pen.on(base, asset, ((i + 0.5) / tops.length - 0.5) * base.width));
  return base;
}
export const scatter = (pen: RoomPen, things: readonly Loose[]): Placed[] => things.map(([asset, x, z, turn]) => pen.put(asset, x, z, turn));
/** Height of a model in metres. */
export const heightOf = (asset: string): number => (artModelDef(asset)?.size[1] ?? 0) / ART_VOXELS_PER_M;

/** The same person in an island of desks. No wall is there, so pictures and high things stay away; the desk moves to the next one, and what is in its way goes. */
function inIsland({ at = NOOK.widthM / 2, tall = [], near = [], beside = [], ...portrait }: Portrait, passage: boolean): Portrait & { at: number } {
  const half = MapPen.size(portrait.desk).width / 2 + ISLAND_SIDE_M, desk = at > NOOK.widthM / 2 ? NOOK.widthM - half : half;
  const free = (asset: string, x: number, turn: Turn = 0) => heightOf(asset) <= (passage ? FLAT_M : ISLAND_HIGHEST_M) && Math.abs(x - desk) >= half + MapPen.size(asset, turn).width / 2;
  return { ...portrait, aside: false, at: desk, wall: [], low: [], tall: tall.filter(([asset, x]) => free(asset, x)).map(([asset, x]) => [asset, x]), near: near.filter(([asset, x, , turn]) => free(asset, x, turn)), beside: beside.filter(([asset, x, , turn]) => free(asset, x, turn)) };
}

/** Draws the portrait of this person. When all have had their turn, they come again the other way round. One of the `treats` lies on the desk, so that two houses of a design differ. */
export function drawPortrait(room: RoomPen, { person, side, island, passage }: HousePlace, portraits: readonly Portrait[], treats: readonly string[] = []): void {
  const own = portraits[person % portraits.length]!, { desk, at = NOOK.widthM / 2, aside, chair, onDesk = [], wall = [], tall = [], low = [], near = [], beside = [] } = island ? inIsland(own, passage) : own, south = side === "south";
  const again = island ? (at > NOOK.widthM / 2) !== (island === "east") : Math.floor(person / portraits.length) % 2 === 1, behind = island ? ISLAND_BACK_M : DESK_GAP_M;
  const pen = again ? new RoomPen(room.map, `${room.id}-again`, room.area, room.pick, !room.mirrored) : room, away = (d: number) => (south ? pen.depth - d : d), seat = MapPen.size(chair);
  let table: Placed;
  if (aside) {
    const z = away(south ? SIDE_DESK_SOUTH_M : SIDE_DESK_NORTH_M);
    table = pen.put(desk, SIDE_DESK_X_M, z, 1);
    pen.put(chair, SIDE_DESK_X_M + (table.width + seat.depth) / 2 + CHAIR_GAP_M, z, 3);
  } else {
    table = pen.against(south ? "south" : "north", desk, at, behind);
    pen.put(chair, at, away(behind + DESK_GAP_M + table.depth + seat.depth / 2), south ? 0 : 2);
  }
  // Nothing stays on the sloping top of a drawing desk.
  if (artModelDef(desk)?.top !== undefined) for (const [asset, dx, dz, turn] of onDesk) pen.on(table, asset, dx, south ? -dz : dz, turn);
  if (treats.length && artModelDef(desk)?.top !== undefined && pen.pick.chance(TREAT_SHARE)) pen.on(table, pen.pick.from(treats), TREAT_X_M * (aside ? 0 : 1), south ? -TREAT_Z_M : TREAT_Z_M);
  if (!south) for (const [asset, x] of wall) pen.hang(asset, x);
  for (const [asset, x, ...tops] of south ? low : tall) dress(pen, pen.against("north", asset, x, south ? LOW_GAP_M : 0), tops);
  for (const [asset, x, d, turn] of south ? [...near, ...beside] : near) pen.put(asset, x, away(d), turn);
}
