import {
  GOLF_WIDTH_M,
  GOLF_DEPTH_M,
  GOLF_CUP_Z_M,
  GOLF_TEE_Z_M,
  GOLF_CUP_RADIUS_M,
} from "../golf.js";
import { VOXELS_PER_M as V } from "./voxelGrid.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";
const W = GOLF_WIDTH_M * V,
  D = GOLF_DEPTH_M * V;
export const GOLF_COURSE: VoxelPropDef = {
  asset: "activity-golf",
  label: "Mini golf",
  group: "Activities",
  size: [W, 40, D],
  collision: false,
  editorRole: "map-component",
  build(g) {
    g.box(0, 0, 0, W, 1, D, (x, _, z) =>
      Math.hypot((x - W / 2 + 0.5) / V, (z - D / 2 + 0.5) / V - GOLF_CUP_Z_M) <
      GOLF_CUP_RADIUS_M
        ? "#142b2b"
        : Math.floor(z / 16) % 2
          ? "#4b9856"
          : "#519f5c",
    );
    for (const x of [0, W - 3]) g.box(x, 1, 0, x + 3, 5, D, "#ae7850");
    for (const z of [0, D - 3]) g.box(0, 1, z, W, 5, z + 3, "#ae7850");
    const teeZ = Math.round(D / 2 + GOLF_TEE_Z_M * V);
    g.box(W / 2 - 8, 1, teeZ, W / 2 + 8, 2, teeZ + 1, "#f2e7ba");
    const cupZ = Math.round(D / 2 + GOLF_CUP_Z_M * V);
    // Offset the flag mast so it does not conceal the cup or rolling ball.
    g.box(W / 2 + 7, 1, cupZ, W / 2 + 8, 40, cupZ + 1, "#f6f3e5");
    g.box(W / 2 + 8, 30, cupZ, W / 2 + 23, 40, cupZ + 1, "#ec664d");
  },
};
