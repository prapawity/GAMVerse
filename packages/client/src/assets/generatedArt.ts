import type { RoomPropDefinition } from "@gammyverse/shared";
import { boxModelFor } from "./boxModels/modelGrids";

/** True when a catalog item has art to draw: a voxel/box model or procedural geometry. */
export function hasGeneratedArt(item: Pick<RoomPropDefinition, "asset" | "geometry">): boolean {
  return Boolean(item.geometry || boxModelFor(item.asset));
}
