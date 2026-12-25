import type { HouseCorner, HouseInfo } from "../designTypes.js";
import type { RoomPen } from "../roomPen.js";
import { lay, tableWithSeats } from "../scenes.js";
import { tableSeats } from "./aisleScenes.js";
import { coffeeCounter, cornerThings, southCorners } from "./houseParts.js";
import { dress, type Loose } from "./portrait.js";

/** The landmark stands in the north corner on the side of the team, the screen hangs beside it. */
const SCREEN_X_M = 3.98;
/** The middle of the table, from the north wall. In a small house the chairs come close to the door. */
const TABLE_Z_M = { small: 3.25, deep: 3.9 } as const;
const CARPET_M = { width: 4.4, depth: 3.2 } as const;
const COFFEE_M = { small: [4.65, 5.28], deep: [4.1, 6.55] } as const;
/** On a counter under the screen, the machine stands at the end, so that the screen stays visible. */
const COFFEE_ASIDE_M = 0.5;

/** What stands around the table of a team. All houses keep the same order, so that one finds screen, table and coffee in each of them; what they look like belongs to the house. */
export type TeamCorner = {
  landmark(pen: RoomPen): void;
  /** Low shelf under the screen. */
  shelf: string;
  /** Colour of the counter, and the machine on it. */
  kitchen: string; coffee: string;
  table: string; chairs: readonly string[];
  /** What this team works on, from the middle of the table. */
  work: readonly Loose[];
  /** Stand in the south of a large room: an armchair, a board, a plant. */
  things: readonly Loose[];
};

export function teamCorner(pen: RoomPen, corner: HouseCorner, { people, style }: HouseInfo, { landmark, shelf, kitchen, coffee, table, chairs, work, things }: TeamCorner): void {
  const { deep, open } = corner, x = pen.width / 2, z = deep ? TABLE_Z_M.deep : TABLE_Z_M.small, counter = (wide: boolean) => `gv-kitchen-counter-${wide ? "wide-" : ""}${kitchen}`, treats = [coffee, "gv-food-fruit-bowl"];
  landmark(pen);
  pen.hang("gv-wall-tv-chart", SCREEN_X_M);
  // Where people walk through on both sides, the coffee stands under the screen; elsewhere it has a place of its own in the south.
  if (!deep && open.length > 1) pen.on(pen.against("north", counter(true), SCREEN_X_M), coffee, COFFEE_ASIDE_M); else pen.against("north", shelf, SCREEN_X_M);
  pen.rug(["plush", style.carpet], x, z, CARPET_M.width, CARPET_M.depth);
  lay(pen, tableWithSeats(pen, table, x, z, chairs, tableSeats(people, deep)), work);
  if (!deep) { southCorners(pen, corner, () => { dress(pen, pen.put(counter(false), ...COFFEE_M.small), [coffee]); }); return; }
  coffeeCounter(pen, corner, counter(true), ...COFFEE_M.deep, treats);
  cornerThings(pen, corner, things);
}
