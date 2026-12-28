import { ART_LIFT, MAX_FLOOR_RISE_M, standingLevel, type GroundHeight } from "@gammyverse/shared";
import { largestScale, type ArtScale } from "./map2dPixels";
import {
  MAP2D_MIN_SCALE_PX_PER_M,
  MAP2D_ZOOM_WHEEL_FACTOR_PER_PX,
  MAP2D_PINCH_FACTOR_PER_PX,
} from "./constants";

export type Map2dPoint = { x: number; z: number };
export type ScreenPoint = { x: number; y: number };
/** Projection uses CSS pixels. DPR affects canvas backing resolution only. */
export type Map2dProjection = {
  center: Map2dPoint;
  pxPerM: number;
  widthPx: number;
  heightPx: number;
  dpr: number;
  /** Height of the ground, on maps that have hills, steps or ponds. */
  heightAt?: GroundHeight;
  /** Static navigation picture, without action badges or changes to the live zoom history. */
  overview?: boolean;
  minPxPerM?: number;
};

/** How far a metre of height moves up the screen, compared with a metre of ground. The sprites are painted with it. */
export const MAP2D_VERTICAL_LIFT_RATIO = ART_LIFT;

const CAMPUS_OVERVIEW_MIN_FIT_SCALE = 0.6;
export function worldToScreen(
  projection: Map2dProjection,
  point: Map2dPoint,
  elevationM = 0,
): ScreenPoint {
  const heightM = elevationM + (projection.heightAt?.(point.x, point.z) ?? 0);
  return {
    x:
      projection.widthPx / 2 +
      (point.x - projection.center.x) * projection.pxPerM,
    y:
      projection.heightPx / 2 +
      (point.z - projection.center.z) * projection.pxPerM - heightM * MAP2D_VERTICAL_LIFT_RATIO * projection.pxPerM,
  };
}
export function screenToWorld(
  projection: Map2dProjection,
  point: ScreenPoint,
): Map2dPoint {
  return {
    x:
      projection.center.x +
      (point.x - projection.widthPx / 2) / projection.pxPerM,
    z:
      projection.center.z +
      (point.y - projection.heightPx / 2) / projection.pxPerM,
  };
}

/** The middle of the view after a zoom that leaves `point` of the screen on the same place of the map. */
export function centerAfterZoom(projection: Map2dProjection, point: ScreenPoint, pxPerM: number): Map2dPoint {
  const before = screenToWorld(projection, point), after = screenToWorld({ ...projection, pxPerM }, point);
  return { x: projection.center.x + before.x - after.x, z: projection.center.z + before.z - after.z };
}

/** The same view for something that stands on one level as a whole, such as a wall: the ground at `place` counts for all of it. */
export function onLevelOf(projection: Map2dProjection, place: Map2dPoint, reachM = 0): Map2dProjection {
  if (!projection.heightAt) return projection;
  const heightM = reachM ? standingLevel(projection.heightAt, place, reachM) : projection.heightAt(place.x, place.z);
  return { ...projection, heightAt: () => heightM };
}

const GROUND_SEARCH_STEP_M = 1 / 32, LOWEST_GROUND_M = -0.5;
/** The place on the ground that one sees at this point of the screen. In front of a hill that is its front side. */
export function screenToGround(projection: Map2dProjection, point: ScreenPoint): Map2dPoint {
  const flat = screenToWorld(projection, point), { heightAt } = projection;
  if (!heightAt) return flat;
  // From the nearest place that could be drawn here to the farthest one.
  for (let heightM = MAX_FLOOR_RISE_M; heightM >= LOWEST_GROUND_M; heightM -= GROUND_SEARCH_STEP_M) {
    const z = flat.z + heightM * MAP2D_VERTICAL_LIFT_RATIO;
    if (heightAt(flat.x, z) >= heightM - GROUND_SEARCH_STEP_M / 2) return { x: flat.x, z };
  }
  return flat;
}

export function fitMap2dProjection(
  widthM: number,
  depthM: number,
  widthPx: number,
  heightPx: number,
): Map2dProjection {
  return {
    center: { x: 0, z: 0 },
    pxPerM: Math.min(widthPx / widthM, heightPx / depthM),
    widthPx,
    heightPx,
    dpr: 1,
  };
}

/**
 * Convert the 3D campus overview's fit-relative zoom into the map canvas scale.
 * At the 3D-to-overview threshold the whole map fits; farther camera distance
 * progressively zooms the canvas map out by the same ratio.
 */
export function campusOverviewMapScalePxPerM(
  widthM: number,
  depthM: number,
  widthPx: number,
  heightPx: number,
  zoomRatio: number,
  overviewThresholdRatio: number,
): number {
  const fitPxPerM = Math.min(widthPx / widthM, heightPx / depthM);
  const zoomOutScale = overviewThresholdRatio / Math.max(overviewThresholdRatio, zoomRatio);
  return fitPxPerM * Math.max(CAMPUS_OVERVIEW_MIN_FIT_SCALE, zoomOutScale);
}

/** Keeps a zoom between the smallest one and the largest one of this screen, or of any screen. */
export function clampMap2dScale(pxPerM: number, dpr = 1, minimumPxPerM = 0): number {
  return Math.min(largestScale(dpr), Math.max(MAP2D_MIN_SCALE_PX_PER_M, minimumPxPerM, pxPerM));
}

/** Wheel zoom: scrolling up (negative deltaY) zooms in. A pinch (ctrl+wheel) follows the fingers. Result is clamped. */
export function map2dWheelScale({ pxPerM, dpr, minPxPerM }: ArtScale & { minPxPerM?: number }, deltaYPx: number, pinch = false): number {
  const factor = pinch ? MAP2D_PINCH_FACTOR_PER_PX : MAP2D_ZOOM_WHEEL_FACTOR_PER_PX;
  return clampMap2dScale(pxPerM * Math.exp(-deltaYPx * factor), dpr, minPxPerM);
}
