import type { RoomLayoutProp, RoomPropDefinition } from "@gammyverse/shared";
import { quarterTurn } from "./artSprites";

/** Props at most this tall on the floor (rugs, mats, floor tiles) are ground cover in the 2D map. */
const FLAT_PROP_MAX_HEIGHT_M = 0.08;

/** True for ground cover that the 2D map paints before every standing prop and person. */
export function isFlatGroundProp(definition: Pick<RoomPropDefinition, "height" | "group"> | undefined, elevationM = 0) {
  if (!definition || elevationM > 0) return false;
  return definition.group === "Floor tiles" || definition.height <= FLAT_PROP_MAX_HEIGHT_M;
}

/** Half the ground depth (along z) of a prop at its rotation, for sorting by its near edge. */
export function map2dHalfDepthM(prop: { width: number; depth: number; rotation: number }) {
  return (Math.abs(Math.sin(prop.rotation)) * prop.width + Math.abs(Math.cos(prop.rotation)) * prop.depth) / 2;
}

/** Walk-on platforms (a stage, a landing pad): low, non-blocking and large. People stand on them, so 2D draws them as
 * ground, under everyone, instead of sorting them by their front edge (which hid whoever was on the stage). */
export function isWalkOnPlatform(definition: Pick<RoomPropDefinition, "collision" | "height" | "width" | "depth"> | undefined) {
  return Boolean(definition && !definition.collision && definition.height <= 0.7 && definition.height > FLAT_PROP_MAX_HEIGHT_M && Math.max(definition.width, definition.depth) >= 1.5);
}

/** Windows, pictures and shelves on a wall that looks at the viewer. They belong to the wall, so everybody in front of it is in front of them. */
export function hangsOnFarWall(prop: Pick<RoomLayoutProp, "rotation">, definition: Pick<RoomPropDefinition, "wallMounted"> | undefined) {
  return Boolean(definition?.wallMounted && quarterTurn(prop.rotation) === 0);
}

/** Things on a side wall or on the near wall. From the south one would see only their edge or their back, right through the wall, so 2D leaves them out. */
export function hangsOutOfSight(prop: Pick<RoomLayoutProp, "rotation">, definition: Pick<RoomPropDefinition, "wallMounted"> | undefined) {
  return Boolean(definition?.wallMounted && quarterTurn(prop.rotation) !== 0);
}
