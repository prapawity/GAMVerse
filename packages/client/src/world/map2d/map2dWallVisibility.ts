import { MAP2D_VERTICAL_LIFT_RATIO, type Map2dProjection } from "./map2dProjection";

export type WallVisualBounds = { left: number; right: number; far: number; near: number };
const WALL_VISIBILITY_MARGIN_M = 1;

/** Includes the wall face, which rises above the footprint on the screen. */
export function wallVisualBounds(x: number, z: number, width: number, depth: number, heightM: number): WallVisualBounds {
  const liftM = Math.max(0, heightM) * MAP2D_VERTICAL_LIFT_RATIO;
  return { left: x - width / 2, right: x + width / 2, far: z - depth / 2 - liftM, near: z + depth / 2 };
}

export function wallVisible(bounds: WallVisualBounds, p: Map2dProjection): boolean {
  const halfWidthM = p.widthPx / (2 * p.pxPerM) + WALL_VISIBILITY_MARGIN_M;
  const halfDepthM = p.heightPx / (2 * p.pxPerM) + WALL_VISIBILITY_MARGIN_M;
  return bounds.right >= p.center.x - halfWidthM && bounds.left <= p.center.x + halfWidthM &&
    bounds.near >= p.center.z - halfDepthM && bounds.far <= p.center.z + halfDepthM;
}
