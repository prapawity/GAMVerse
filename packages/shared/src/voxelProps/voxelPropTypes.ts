import type { RoomPropDefinition, RoomPropEditorRole } from "../roomPropTypes.js";
import { VOXELS_PER_M, VoxelGrid, voxelBoxes, type VoxelBox } from "./voxelGrid.js";

/** One voxel prop: its grid size (voxels), catalog data, and the code that draws it. Front faces +z. */
export type VoxelPropDef = {
  asset: string;
  label: string;
  group: string;
  size: readonly [nx: number, ny: number, nz: number];
  collision: boolean;
  /** Tables, desks and counters that hold tabletop items. */
  surface?: boolean;
  /** Bookcases and cabinets whose top holds decor. */
  shelf?: boolean;
  /** Small items that stand on a surface. */
  small?: boolean;
  editorRole?: RoomPropEditorRole;
  /** Hangs on a wall at a set height: mirrors, pictures, signs. */
  wallMounted?: boolean;
  /** Seat height in voxels: the prop offers "sit". Seats are drawn facing +z and turned to face -z, as seating expects. */
  seat?: number;
  build: (grid: VoxelGrid) => void;
  /** Fine visual details narrower than one voxel, in local metres. */
  details?: () => VoxelBox[];
};

export function buildVoxelProp(def: VoxelPropDef): VoxelGrid {
  const grid = new VoxelGrid(...def.size);
  def.build(grid);
  return grid;
}

/** The prop's boxes in metres, centred, front facing the way the rest of the game expects (seats turned to -z). */
export function voxelPropBoxes(def: VoxelPropDef): VoxelBox[] {
  const boxes = voxelBoxes(buildVoxelProp(def));
  if (def.details) boxes.push(...def.details());
  return def.seat === undefined ? boxes : boxes.map(([x, y, z, w, h, d, c, a]) => [-x, y, -z, w, h, d, c, a]);
}

export function voxelPropCatalogEntry(def: VoxelPropDef): RoomPropDefinition {
  const [nx, ny, nz] = def.size;
  return {
    asset: def.asset, label: def.label, group: def.group,
    width: nx / VOXELS_PER_M, depth: nz / VOXELS_PER_M, height: ny / VOXELS_PER_M, collision: def.collision,
    ...(def.surface ? { placementClass: "surface" as const, supportsPlacement: "tabletop" as const } : def.shelf ? { placementClass: "shelf" as const, supportsPlacement: "shelf-top" as const, stackable: true } : def.small ? { placementClass: "small" as const } : {}),
    ...(def.seat !== undefined ? { interaction: "sit" as const, placementClass: "seat" as const, seatHeight: def.seat / VOXELS_PER_M } : {}),
    ...(def.editorRole ? { editorRole: def.editorRole } : {}),
    ...(def.wallMounted ? { wallMounted: true } : {}),
  };
}
