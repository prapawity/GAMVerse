import { FOOTBALL_GOAL_HEIGHT_M, type RoomLayoutProp } from "@gammyverse/shared";
import { MAP2D_VERTICAL_LIFT_RATIO, type Map2dProjection } from "./map2dProjection";
const TOP_SAFE_PX = 145, BOTTOM_SAFE_PX = 145, SIDE_SAFE_PX = 20;
const PITCH_PADDING_M = 0.6;
/** Fits the rotated pitch and raised goals in the free area between score and media controls. */
export function footballProjection(base: Map2dProjection, prop: RoomLayoutProp, bottomSafePx = BOTTOM_SAFE_PX): Map2dProjection {
    const c = Math.abs(Math.cos(prop.rotation)), s = Math.abs(Math.sin(prop.rotation));
    const widthM = c * prop.width + s * prop.depth + PITCH_PADDING_M * 2;
    const groundDepthM = s * prop.width + c * prop.depth + PITCH_PADDING_M * 2;
    const liftedHeightM = FOOTBALL_GOAL_HEIGHT_M * MAP2D_VERTICAL_LIFT_RATIO;
    const freeWidthPx = Math.max(1, base.widthPx - SIDE_SAFE_PX * 2);
    const freeHeightPx = Math.max(1, base.heightPx - TOP_SAFE_PX - bottomSafePx);
    const pxPerM = Math.min(freeWidthPx / widthM, freeHeightPx / (groundDepthM + liftedHeightM));
    const groundM = base.heightAt?.(prop.x, prop.z) ?? 0;
    const z = prop.z - (groundM + FOOTBALL_GOAL_HEIGHT_M / 2) * MAP2D_VERTICAL_LIFT_RATIO - (TOP_SAFE_PX - bottomSafePx) / (2 * pxPerM);
    return { ...base, center: { x: prop.x, z }, pxPerM, minPxPerM: 0 };
}
