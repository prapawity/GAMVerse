import type { RoomLayoutProp } from "@gammyverse/shared";

/** The original generated pond footprint is now a grove; user-placed water is unchanged. */
export function isCivicForestThicket(prop: Pick<RoomLayoutProp, "id" | "asset">): boolean {
  return prop.asset === "civic-park-water" && prop.id.startsWith("campus-civic-park-pond-");
}

/** Real catalog trees fit inside the former pond's blocked 6 × 8 m footprint. */
export const FOREST_TREES = [
  { x: -0.24, z: -0.29, asset: "vx-tree-round-lime", scale: 0.9 },
  { x: 0.24, z: -0.27, asset: "vx-tree-tall-green", scale: 0.9 },
  { x: -0.24, z: 0.27, asset: "vx-tree-tall-green", scale: 0.85 },
  { x: 0.24, z: 0.29, asset: "vx-tree-round-lime", scale: 1 },
  { x: -0.25, z: 0, asset: "vx-tree-bush-green", scale: 0.95 },
  { x: 0, z: 0, asset: "vx-tree-bush-lime", scale: 1 },
  { x: 0.25, z: 0, asset: "vx-tree-bush-deep", scale: 0.95 },
] as const;
