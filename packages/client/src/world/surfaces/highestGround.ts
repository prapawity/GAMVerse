import type { GroundHeight, RoomLayout } from "@gammyverse/shared";

export type MapArea = { x: number; z: number; width: number; depth: number };
/** Where a floor is looked at: in the middle and near its corners, because steps are not level. */
const PLACES = [[0, 0], [-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]] as const;

/** The highest ground under a rectangle of the map, for things that lie on it as a whole: the frame of a room, or its roof. */
export function highestGround(layout: Pick<RoomLayout, "ground" | "floors"> | null, heightAt: GroundHeight): (area: MapArea) => number {
  const floors = (layout?.ground && layout.floors) || [];
  return (area) => {
    let highest = heightAt(area.x, area.z);
    for (const floor of floors) {
      const left = Math.max(area.x - area.width / 2, floor.x - floor.width / 2), right = Math.min(area.x + area.width / 2, floor.x + floor.width / 2);
      const far = Math.max(area.z - area.depth / 2, floor.z - floor.depth / 2), near = Math.min(area.z + area.depth / 2, floor.z + floor.depth / 2);
      if (left >= right || far >= near) continue;
      for (const [u, v] of PLACES) highest = Math.max(highest, heightAt((left + right + u * (right - left)) / 2, (far + near + v * (near - far)) / 2));
    }
    return highest;
  };
}
