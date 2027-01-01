import { ART_VOXELS_PER_M } from "@gammyverse/shared";
export type ActivitySpritePart = "surface" | "first-end" | "second-end" | "net";
const SURFACE_HEIGHT_M = 0.125;
/** Activity floors and the standing equipment at each local end paint independently. */
export function activitySpriteParts(asset: string): readonly ActivitySpritePart[] {
  if (asset === "activity-kart") return ["surface"];
  if (asset === "activity-basketball" || asset === "activity-golf" || asset === "activity-football") return ["surface", "first-end", "second-end"];
  if (asset === "activity-tennis" || asset === "activity-pingpong" || asset === "activity-badminton") return ["surface", "net"];
  return asset === "activity-race" ? ["surface", "second-end"] : [];
}
export function activityPartCubes(part: ActivitySpritePart, quarter: number, grid: { nx: number; nz: number }) {
  return (x: number, y: number, z: number) => {
    const floor = y < SURFACE_HEIGHT_M * ART_VOXELS_PER_M;
    if (part === "surface") return floor;
    if (part === "net") return !floor;
    const originalZ = quarter === 1 ? x : quarter === 2 ? grid.nz - 1 - z : quarter === 3 ? grid.nx - 1 - x : z;
    const depth = quarter % 2 ? grid.nx : grid.nz;
    return !floor && (part === "first-end" ? originalZ < depth / 2 : originalZ >= depth / 2);
  };
}
