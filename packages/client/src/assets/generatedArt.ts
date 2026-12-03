import type { RoomPropDefinition } from "@gammyverse/shared";
import { pixelSpriteEntry } from "./pixelSprites/pixelSprites";
import { voxelEntry } from "./voxels/voxelModels";
import { boxModelFor } from "./boxModels/boxModels";

/**
 * True when a catalog item renders from GAMVerse's own art: a hand-authored box model, a generated pixel sprite or voxel model, or procedural
 * geometry. The editors offer only these (spaceship theme); third-party models stay in the catalog so props already
 * placed in saved offices keep rendering.
 */
export function hasGeneratedArt(item: Pick<RoomPropDefinition, "asset" | "geometry">): boolean {
  return Boolean(item.geometry || boxModelFor(item.asset) || pixelSpriteEntry(item.asset) || voxelEntry(item.asset));
}
