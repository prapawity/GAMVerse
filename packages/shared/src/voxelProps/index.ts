import { SAMPLE_VOXEL_PROPS } from "./samplesFurniture.js";
import { HOME_FAMILIES } from "./familiesHome.js";
import { WORK_FAMILIES } from "./familiesWork.js";
import { NATURE_FAMILIES } from "./familiesNature.js";
import { FUN_FAMILIES } from "./familiesFun.js";
import { EXTRA_FAMILIES } from "./familiesExtra.js";
import { CITY_FAMILIES } from "./familiesCity.js";
import { ACTIVITY_VOXEL_PROPS } from "./activities.js";
import { voxelPropCatalogEntry, type VoxelPropDef } from "./voxelPropTypes.js";

export const VOXEL_PROPS: readonly VoxelPropDef[] = [...SAMPLE_VOXEL_PROPS, ...HOME_FAMILIES, ...WORK_FAMILIES, ...NATURE_FAMILIES, ...FUN_FAMILIES, ...EXTRA_FAMILIES, ...CITY_FAMILIES, ...ACTIVITY_VOXEL_PROPS];
export const VOXEL_PROP_CATALOG = VOXEL_PROPS.map(voxelPropCatalogEntry);
export const voxelPropDef = (asset: string): VoxelPropDef | undefined => BY_ASSET.get(asset);
const BY_ASSET = new Map(VOXEL_PROPS.map((def) => [def.asset, def]));
export { VOXEL_ANIM, VOXELS_PER_M, VoxelGrid, voxelBoxes, voxelNoise, type VoxelAnim, type VoxelBox } from "./voxelGrid.js";
export { buildVoxelProp, voxelPropBoxes, voxelPropCatalogEntry, type VoxelPropDef } from "./voxelPropTypes.js";
