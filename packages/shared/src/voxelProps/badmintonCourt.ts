import { BADMINTON_DEPTH_M, BADMINTON_NET_HEIGHT_M, BADMINTON_WIDTH_M } from "../badminton.js";
import { VOXELS_PER_M as V, type VoxelBox } from "./voxelGrid.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

const WIDTH = BADMINTON_WIDTH_M * V;
const DEPTH = BADMINTON_DEPTH_M * V;
const MID = DEPTH / 2;
const NET = Math.round(BADMINTON_NET_HEIGHT_M * V);
const SERVICE_LINE_M = 2;
const WHITE = "#f6f8eb";
const CORD = "#203646";
const CORD_M = 0.012;
const MESH_STEP_VOXELS = 4;
const NET_BOTTOM_VOXELS = 13;

export const BADMINTON_COURT: VoxelPropDef = {
  asset: "activity-badminton", label: "Badminton court", group: "Activities",
  size: [WIDTH, NET + 2, DEPTH], collision: false, editorRole: "map-component",
  build(g) {
    g.box(0, 0, 0, WIDTH, 1, DEPTH, (x, _, z) => {
      const end = Math.min(z, DEPTH - 1 - z);
      const edge = Math.min(x, WIDTH - 1 - x);
      if (end < 2 || edge < 2 || end === 12 || edge === 7) return WHITE;
      if (end === MID - SERVICE_LINE_M * V || (end < MID - SERVICE_LINE_M * V && x === WIDTH / 2)) return WHITE;
      if (end < 12 && edge > 7) return z < MID ? "#e58a43" : "#3879c8";
      return edge < 7 ? "#14605e" : (Math.floor(z / 16) % 2 ? "#218574" : "#238b79");
    });
    for (const x of [0, WIDTH - 3]) {
      g.box(x, 1, MID - 3, x + 3, 4, MID + 3, CORD);
      g.box(x, 4, MID - 1, x + 3, NET + 2, MID + 1, "#f4b743");
    }
    g.box(1, NET - 1, MID - 1, WIDTH - 1, NET + 1, MID + 1, WHITE);
  },
  details() {
    const mesh: VoxelBox[] = [];
    for (let y = NET_BOTTOM_VOXELS; y < NET - 1; y += MESH_STEP_VOXELS)
      mesh.push([0, y / V, 0, (WIDTH - 6) / V, CORD_M, CORD_M, CORD, 0]);
    for (let x = MESH_STEP_VOXELS; x < WIDTH - 3; x += MESH_STEP_VOXELS)
      mesh.push([(x - WIDTH / 2) / V, NET_BOTTOM_VOXELS / V, 0, CORD_M, (NET - NET_BOTTOM_VOXELS) / V, CORD_M, CORD, 0]);
    return mesh;
  },
};
