import type { RoomLayout } from "../roomLayout.js";
import { floorBlockers, type FloorBlocker } from "./floorBlockers.js";
import { groundBudget, isSpent } from "./groundRows.js";
import { levelBlockers } from "./levelBlockers.js";

type Ground = Pick<RoomLayout, "ground" | "floors">;
/** Everything about the ground of a map that stops people: water and heights. */
export const terrainBlockers = (layout: Ground, budget = groundBudget()): FloorBlocker[] => [...floorBlockers(layout.floors, budget), ...levelBlockers(layout, budget)];

/** True for floors that would take the server too long each time somebody changes the map. Maps like this are not saved. */
export function isTerrainTooDetailed(layout: Ground): boolean {
  const budget = groundBudget();
  terrainBlockers(layout, budget);
  return isSpent(budget);
}
