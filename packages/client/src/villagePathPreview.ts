import { isVillagePathFloor, type RoomLayout } from "@gammyverse/shared";

/** Both small maps use top-left positions in world metres. Some generated roads
 * continue on past the map, so end their visible portion at the village edge. */
export function villagePathPreview({ floors = [], dimensions }: Pick<RoomLayout, "floors" | "dimensions">) {
  const east = dimensions ? dimensions.width / 2 : Infinity;
  const south = dimensions ? dimensions.depth / 2 : Infinity;
  return floors.filter(isVillagePathFloor).flatMap(floor => {
    const x = Math.max(-east, floor.x - floor.width / 2);
    const z = Math.max(-south, floor.z - floor.depth / 2);
    const width = Math.min(east, floor.x + floor.width / 2) - x;
    const depth = Math.min(south, floor.z + floor.depth / 2) - z;
    return width > 0 && depth > 0 ? [{ id: floor.id, x, z, width, depth, round: floor.shape === "round" }] : [];
  });
}
