import {
  PINGPONG_WIDTH_M,
  PINGPONG_DEPTH_M,
  PINGPONG_TABLE_WIDTH_M,
  PINGPONG_TABLE_DEPTH_M,
  PINGPONG_TABLE_HEIGHT_M,
  PINGPONG_NET_HEIGHT_M,
} from "../pingpong.js";
import { VOXELS_PER_M as V, type VoxelBox } from "./voxelGrid.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";
const W = PINGPONG_WIDTH_M * V,
  D = PINGPONG_DEPTH_M * V;
const TW = Math.round(PINGPONG_TABLE_WIDTH_M * V),
  TD = Math.round(PINGPONG_TABLE_DEPTH_M * V),
  H = Math.round(PINGPONG_TABLE_HEIGHT_M * V);
const X = (W - TW) / 2,
  Z = (D - TD) / 2,
  NET = Math.round(PINGPONG_NET_HEIGHT_M * V);
export const PINGPONG_TABLE: VoxelPropDef = {
  asset: "activity-pingpong",
  label: "Table tennis",
  group: "Activities",
  size: [W, NET + 1, D],
  collision: false,
  editorRole: "map-component",
  build(g) {
    g.box(0, 0, 0, W, 1, D, "#497373");
    g.box(X, H - 2, Z, X + TW, H, Z + TD, "#2468a2");
    for (const x of [X, X + TW - 1])
      g.box(x, H - 1, Z, x + 1, H, Z + TD, "#f5f5e5");
    for (const z of [Z, Z + TD - 1])
      g.box(X, H - 1, z, X + TW, H, z + 1, "#f5f5e5");
    g.box(W / 2, H - 1, Z, W / 2 + 1, H, Z + TD, "#f5f5e5");
    for (const x of [X + 3, X + TW - 5])
      for (const z of [Z + 7, Z + TD - 9])
        g.box(x, 1, z, x + 2, H - 2, z + 2, "#233549");
    for (const x of [X - 1, X + TW])
      g.box(x, H - 1, D / 2 - 1, x + 1, NET, D / 2 + 1, "#233549");
    g.box(X, NET, D / 2, X + TW, NET + 1, D / 2 + 1, "#f5f5e5");
    for (const [from, to, color] of [
      [Z - 5, Z - 3, "#e58a43"],
      [Z + TD + 3, Z + TD + 5, "#3879c8"],
    ] as const)
      g.box(X, 1, from, X + TW, 2, to, color);
  },
  details() {
    const boxes: VoxelBox[] = [];
    for (
      let y = PINGPONG_TABLE_HEIGHT_M + 0.04;
      y < PINGPONG_NET_HEIGHT_M;
      y += 0.04
    )
      boxes.push([0, y, 0, PINGPONG_TABLE_WIDTH_M, 0.008, 0.008, "#253946", 0]);
    for (
      let x = -PINGPONG_TABLE_WIDTH_M / 2;
      x < PINGPONG_TABLE_WIDTH_M / 2;
      x += 0.14
    )
      boxes.push([
        x,
        PINGPONG_TABLE_HEIGHT_M,
        0,
        0.008,
        PINGPONG_NET_HEIGHT_M - PINGPONG_TABLE_HEIGHT_M,
        0.008,
        "#253946",
        0,
      ]);
    return boxes;
  },
};
