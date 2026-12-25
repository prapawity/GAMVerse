import { MapPen, type FloorLook, type Placed, type Turn } from "../mapPen.js";
import { RoomPen } from "../roomPen.js";
import { NOOK, TEAM_AISLE_M, teamHouseSize } from "../villagePlan.js";

/** From the wall to the desk, and from the desk to the chair. */
const DESK_GAP_M = 0.12, CHAIR_GAP_M = 0.08;
/** A desk that stands sideways: its middle from the west edge and from the wall. The wall furniture of the north row is deeper than the low one of the south row. */
const SIDE_DESK_X_M = 0.55, SIDE_DESK_NORTH_M = 1.95, SIDE_DESK_SOUTH_M = 1.45;
/** A cup or a snack lies at the front edge of the desk, east of the keyboard. */
const TREAT_X_M = 0.55, TREAT_Z_M = 0.22, TREAT_SHARE = 0.5;
/** Between the aisle and the low furniture behind somebody of the south row. */
const LOW_GAP_M = 0.06;
/** Where the aisle looks free on the map, because the furniture south of it hides a part; the distance and the width of the lines beside it. */
const AISLE_MIDDLE_M = 4, AISLE_LINES_M = 1.6, LINE_M = 0.25;
/** The carpet in the aisle, its border, and how far it stays away from the door and the corner. */
const CARPET_M = 0.95, CARPET_BORDER_M = 0.1, CARPET_END_M = 0.7;
/** Ends of a garden strip that stay free, and the way to the door with some air beside it. */
const STRIP_END_M = 0.1, WAY_HALF_M = 1.12, STRIP_AIR_M = 0.15;
/** Every second thing in a garden stands this much farther from the wall, so that they do not look like soldiers. */
const STAGGER_M = 0.3;
/** Houses deeper than this have two rows of desks, and a corner with room for more than the table. */
const TWO_ROWS_M = 2 * NOOK.depthM + TEAM_AISLE_M / 2;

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

export const hasTwoRows = (corner: RoomPen): boolean => corner.depth > TWO_ROWS_M;

/** Puts small things on an object, spread evenly from west to east. */
export function dress(pen: RoomPen, base: Placed, tops: readonly string[]): Placed {
  tops.forEach((asset, i) => pen.on(base, asset, ((i + 0.5) / tops.length - 0.5) * base.width));
  return base;
}
export const scatter = (pen: RoomPen, things: readonly Loose[]): Placed[] => things.map(([asset, x, z, turn]) => pen.put(asset, x, z, turn));

/** Draws the portrait for this index. When all have had their turn, they come again the other way round. One of the `treats` lies on the desk, so that two houses of a design differ. */
export function drawPortrait(room: RoomPen, { index, south }: { index: number; south: boolean }, portraits: readonly Portrait[], treats: readonly string[] = []): void {
  const { desk, at = NOOK.widthM / 2, aside, chair, onDesk = [], wall = [], tall = [], low = [], near = [], beside = [] } = portraits[index % portraits.length]!, again = Math.floor(index / portraits.length) % 2 === 1;
  const pen = again ? new RoomPen(room.map, `${room.id}-again`, room.area, room.pick, !room.mirrored) : room, away = (d: number) => (south ? pen.depth - d : d), seat = MapPen.size(chair);
  let table: Placed;
  if (aside) {
    const z = away(south ? SIDE_DESK_SOUTH_M : SIDE_DESK_NORTH_M);
    table = pen.put(desk, SIDE_DESK_X_M, z, 1);
    pen.put(chair, SIDE_DESK_X_M + (table.width + seat.depth) / 2 + CHAIR_GAP_M, z, 3);
  } else {
    table = pen.against(south ? "south" : "north", desk, at, DESK_GAP_M);
    pen.put(chair, at, away(2 * DESK_GAP_M + table.depth + seat.depth / 2), south ? 0 : 2);
  }
  for (const [asset, dx, dz, turn] of onDesk) pen.on(table, asset, dx, south ? -dz : dz, turn);
  if (treats.length && pen.pick.chance(TREAT_SHARE)) pen.on(table, pen.pick.from(treats), TREAT_X_M * (aside ? 0 : 1), south ? -TREAT_Z_M : TREAT_Z_M);
  if (!south) for (const [asset, x] of wall) pen.hang(asset, x);
  for (const [asset, x, ...tops] of south ? low : tall) dress(pen, pen.against("north", asset, x, south ? LOW_GAP_M : 0), tops);
  for (const [asset, x, d, turn] of south ? [...near, ...beside] : near) pen.put(asset, x, away(d), turn);
}

/** The length of the aisle, from the side door to the team's corner whose pen this is. */
const aisleLength = (people: number): number => teamHouseSize(people).nookColumns * NOOK.widthM;
/** Long rugs along the aisle that lead from the side door to the table. */
export function aisleRunner(corner: RoomPen, people: number, rug: string): void {
  const length = aisleLength(people), { width } = MapPen.size(rug), count = Math.max(1, Math.floor(length / width));
  for (let i = 0; i < count; i += 1) corner.put(rug, -length / 2 + (i - (count - 1) / 2) * width, AISLE_MIDDLE_M);
}
/** A carpet with a border along the aisle. */
export function aisleCarpet(corner: RoomPen, people: number, colour: string, border: string): void {
  const length = aisleLength(people) - 2 * CARPET_END_M;
  for (const [tone, edge] of [[border, CARPET_BORDER_M], [colour, 0]] as const) corner.rug(["plush", tone], -length / 2 - CARPET_END_M, AISLE_MIDDLE_M, length + 2 * edge, CARPET_M + 2 * edge);
}
/** Pictures on the east wall of a corner, from north to south. One sees them in 3D only. */
export const eastWall = (corner: RoomPen, things: readonly (readonly [asset: string, z: number])[]): void => { for (const [asset, z] of things) corner.hang(asset, z, "east"); };
/** Lines painted on both sides of the aisle, as in a workshop. */
export function aisleLines(corner: RoomPen, people: number, look: FloorLook): void {
  const length = aisleLength(people);
  for (const side of [-1, 1]) corner.rug(look, -length / 2, AISLE_MIDDLE_M + (side * AISLE_LINES_M) / 2, length, LINE_M);
}

/** Ground of the garden on both sides of the way to the door, from `z` on. */
export function beds(pen: RoomPen, pathX: number, look: FloorLook, z: number, depth: number): void {
  for (const [from, to] of [[0, pathX - 1], [pathX + 1, pen.width]] as const) pen.rug(look, (from + to) / 2, z + depth / 2, to - from, depth);
}

/** Things side by side along the garden, taken in turn; `z` is their middle. The way to the door stays free, and so do `scene` metres west of it and, unless `east`, everything east of it. */
export function alongGarden(pen: RoomPen, pathX: number, z: number, assets: readonly string[], { air = STRIP_AIR_M, scene = 0, east = true }: { air?: number; scene?: number; east?: boolean } = {}): void {
  let next = air ? Math.floor(pen.pick.number() * assets.length) : 0;
  for (const [from, to] of [[STRIP_END_M, pathX - WAY_HALF_M - scene], ...(east ? [[pathX + WAY_HALF_M, pen.width - STRIP_END_M] as const] : [])] as const) {
    const fitting: { asset: string; width: number }[] = [];
    let free = to - from;
    for (;;) { const asset = assets[next % assets.length]!, { width } = MapPen.size(asset); if (width > free) break; fitting.push({ asset, width }); free -= width + air; next += 1; }
    // What is left over goes between the things, so that the row reaches from end to end. A fence has no gaps and starts at the way.
    const more = air && fitting.length > 1 ? (free + air) / (fitting.length - 1) : 0;
    let x = from + (air ? (fitting.length === 1 ? (free + air) / 2 : 0) : to < pathX ? free : 0);
    fitting.forEach(({ asset, width }, i) => { pen.put(asset, x + width / 2, z + (air && i % 2 ? STAGGER_M : 0)); x += width + air + more; });
  }
}
