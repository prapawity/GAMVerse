import type { RoomLayout } from "../roomLayout.js";
import { isTerrainTooDetailed } from "../surfaces/terrainBlockers.js";

const DECORATION_BATCH_COUNT = 8;
/** Keep rivers, terraces and paths while reducing only loose floor decorations when the terrain budget fills. */
export function fitVillageTerrain(layout: Pick<RoomLayout, "ground" | "floors">): boolean {
  if (!isTerrainTooDetailed(layout)) return true;
  const floors = layout.floors ?? [];
  const optional = floors.filter(floor => /-rug\d*$/.test(floor.id) && floor.rise === undefined && !floor.steps && floor.look !== "water").sort((a, b) => a.width * a.depth - b.width * b.depth);
  const removed = new Set<typeof optional[number]>();
  for (let index = 0; index < optional.length; index += DECORATION_BATCH_COUNT) {
    for (const floor of optional.slice(index, index + DECORATION_BATCH_COUNT)) removed.add(floor);
    layout.floors = floors.filter(floor => !removed.has(floor));
    if (!isTerrainTooDetailed(layout)) return true;
  }
  return false;
}
