import type { HouseCorner, HouseDesign } from "../designTypes.js";
import { MapPen } from "../mapPen.js";
import type { RoomPen } from "../roomPen.js";
import { drawPortrait, dress, scatter, type Loose, type Portrait } from "./portrait.js";

/** Where somebody puts a cup or a snack: beside the keyboard, at the front edge of the desk. */
const TREAT_SIDE_M = 0.56, TREAT_FRONT_M = 0.24;
/** Ground before the door to the deck. */
const DECK_WAY_M = { west: 0.7, south: 2.7 } as const;

/** What stands farther south than this in a corner moves down with a bay. */
const SOUTH_FROM_M = 6;
/** The counter with the coffee machine in the south of a deep corner. */
export function coffeeCounter(pen: RoomPen, { bay }: HouseCorner, counter: string, x: number, z: number, things: readonly string[]): void { dress(pen, pen.put(counter, x, z + bay), things); }

/** The places of a house whose north and south rows have portraits of their own. Everybody also gets one of the `treats` (an even number) on the desk: neighbours never the same one, and two houses of a design differ. */
export const places = (north: readonly Portrait[], south: readonly Portrait[], treats: readonly string[]): HouseDesign["place"] => (pen, place) => {
  const { pick } = pen, treat: Loose = [treats[(2 * place.index + (pick.chance(0.5) ? 1 : 0)) % treats.length]!, pick.chance(0.5) ? TREAT_SIDE_M : -TREAT_SIDE_M, TREAT_FRONT_M];
  drawPortrait(pen, place, (place.side === "south" ? south : north).map((portrait) => ({ ...portrait, onDesk: [...(portrait.onDesk ?? []), treat] })));
};

/** Chairs on the north, east, south and west side of a table 2.9 m long for a team of this size. In a small corner people need the space around it to walk. */
export function teamSeats(people: number, { deep }: HouseCorner): readonly [number, number, number, number] {
  return people > 4 && !deep ? [3, 0, 3, 0] : people <= 2 ? [1, 0, 1, 0] : people <= 4 ? [2, 0, 2, 0] : people <= 8 ? [2, 1, 2, 1] : [3, 1, 3, 1];
}

/** Pictures on the east wall of a corner, from north to south. One sees them in 3D only. A corner in the middle of the house has no wall there. */
export function eastWall(pen: RoomPen, { open }: HouseCorner, things: readonly (readonly [asset: string, z: number])[]): void {
  if (!open.includes("east")) for (const [asset, z] of things) pen.hang(asset, z, "east");
}
/** What stands in a corner beside the table. The way to the door of the deck stays free. */
export function cornerThings(pen: RoomPen, { deck, bay }: HouseCorner, things: readonly Loose[]): void {
  scatter(pen, things.map(([asset, x, z, turn]) => [asset, x, z > SOUTH_FROM_M ? z + bay : z, turn] as const).filter(([asset, x, z, turn]) => { const { width, depth } = MapPen.size(asset, turn); return !deck || x - width / 2 > DECK_WAY_M.west || z + depth / 2 < pen.depth - DECK_WAY_M.south; }));
}
/** Things in the south corners of a small corner room. Where people walk through on both sides, there is no space for them. */
export function southCorners(pen: RoomPen, { deep, open }: HouseCorner, draw: () => void): void {
  if (!deep && open.length < 2) draw();
}
