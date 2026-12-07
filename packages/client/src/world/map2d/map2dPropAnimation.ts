import type { RoomLayout } from "@gammyverse/shared";
import { boxModelGlows } from "./boxModelSprite";

/** The 2D prop animation clock: a 12-frame loop at 6 frames per second, redrawn only when the tick changes. */
export const PROP_ANIMATION_FPS = 6;
export const propAnimationTick = (nowMs: number) => Math.floor(nowMs * PROP_ANIMATION_FPS / 1000);

/** Stable 0..1 phase from a prop id, so neighbouring trees do not sway in lockstep. */
export function propAnimationPhase(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  return (hash >>> 0) / 0x1_0000_0000;
}

/** Animation tick for the frame being drawn; the renderer sets it (0 when motion is reduced). */
let currentTick = 0;
export function setMap2dPropAnimationTick(tick: number): void { currentTick = tick; }
export function map2dPropAnimationTick(): number { return currentTick; }

const animatedLayouts = new WeakMap<RoomLayout, boolean>();
/** Whether any prop in the layout moves or glows, so idle maps never redraw on the animation clock. */
export function layoutHasAnimatedProps(layout: RoomLayout | null | undefined): boolean {
  if (!layout) return false;
  let animated = animatedLayouts.get(layout);
  if (animated === undefined) {
    animated = layout.props.some((prop) => boxModelGlows(prop.asset));
    animatedLayouts.set(layout, animated);
  }
  return animated;
}
