import type { RoomPropDefinition } from "@gammyverse/shared";

/** Props at most this tall on the floor (rugs, mats, floor tiles) are ground cover in the 2D map. */
const FLAT_PROP_MAX_HEIGHT_M = 0.08;
/** Props no larger than this across draw up to SMALL_PROP_EMPHASIS times bigger in 2D, fading to 1× at 1 m. */
const SMALL_PROP_FULL_M = 0.4, SMALL_PROP_NONE_M = 1, SMALL_PROP_EMPHASIS = 1.4;

/** True for ground cover that the 2D map paints before every standing prop and person. */
export function isFlatGroundProp(definition: Pick<RoomPropDefinition, "height" | "group"> | undefined, elevationM = 0) {
  if (!definition || elevationM > 0) return false;
  return definition.group === "Floor tiles" || definition.height <= FLAT_PROP_MAX_HEIGHT_M;
}

/** Half the ground depth (along z) of a prop at its rotation, for sorting by its near edge. */
export function map2dHalfDepthM(prop: { width: number; depth: number; rotation: number }) {
  return (Math.abs(Math.sin(prop.rotation)) * prop.width + Math.abs(Math.cos(prop.rotation)) * prop.depth) / 2;
}

/** 2D draw scale for small props: 1.4× up to 0.4 m across, easing to 1× at 1 m and above. */
export function smallPropEmphasis(definition: Pick<RoomPropDefinition, "width" | "depth"> & { collisionWidth?: number; collisionDepth?: number } | undefined) {
  if (!definition) return 1;
  const size = Math.max(definition.collisionWidth ?? definition.width, definition.collisionDepth ?? definition.depth);
  const t = Math.min(1, Math.max(0, (size - SMALL_PROP_FULL_M) / (SMALL_PROP_NONE_M - SMALL_PROP_FULL_M)));
  return SMALL_PROP_EMPHASIS + (1 - SMALL_PROP_EMPHASIS) * t;
}

/** Walk-on platforms (a stage, a landing pad): low, non-blocking and large. People stand on them, so 2D draws them as
 * ground, under everyone, instead of sorting them by their front edge (which hid whoever was on the stage). */
export function isWalkOnPlatform(definition: Pick<RoomPropDefinition, "collision" | "height" | "width" | "depth"> | undefined) {
  return Boolean(definition && !definition.collision && definition.height <= 0.7 && definition.height > FLAT_PROP_MAX_HEIGHT_M && Math.max(definition.width, definition.depth) >= 1.5);
}
