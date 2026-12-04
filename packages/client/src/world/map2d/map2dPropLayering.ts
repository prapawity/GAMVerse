import type { RoomPropDefinition } from "@gammyverse/shared";

/** Props at most this tall on the floor (rugs, mats, floor tiles) are ground cover in the 2D map. */
const FLAT_PROP_MAX_HEIGHT_M = 0.08;

/** True for ground cover that the 2D map paints before every standing prop and person. */
export function isFlatGroundProp(definition: Pick<RoomPropDefinition, "height" | "group"> | undefined, elevationM = 0) {
  if (!definition || elevationM > 0) return false;
  return definition.group === "Floor tiles" || definition.height <= FLAT_PROP_MAX_HEIGHT_M;
}
