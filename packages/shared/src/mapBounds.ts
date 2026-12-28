type Rectangle = { x: number; z: number; width: number; depth: number };
type MapSize = { width: number; depth: number };

/** Painted ground can overhang an office, but every saved floor must overlap its interior. */
export function isFloorOutsideMap(floor: Rectangle, dimensions: MapSize): boolean {
  return Math.abs(floor.x) - floor.width / 2 >= dimensions.width / 2 || Math.abs(floor.z) - floor.depth / 2 >= dimensions.depth / 2;
}
