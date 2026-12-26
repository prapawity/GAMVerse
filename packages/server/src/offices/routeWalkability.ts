import { isPositionWalkable, type Position, type WorldConfig } from "@gammyverse/shared";
const ROUTE_SAMPLE_SPACING_M = 0.2;

export function routeIsWalkable(start: Position, points: readonly Position[], world: WorldConfig) {
  let previous = start;
  for (const point of points) {
    const distance = Math.hypot(point.x - previous.x, point.z - previous.z);
    const samples = Math.max(1, Math.ceil(distance / ROUTE_SAMPLE_SPACING_M));
    for (let index = 1; index <= samples; index += 1) {
      const ratio = index / samples;
      if (!isPositionWalkable({ x: previous.x + (point.x - previous.x) * ratio, z: previous.z + (point.z - previous.z) * ratio }, world))
        return false;
    }
    previous = point;
  }
  return true;
}
