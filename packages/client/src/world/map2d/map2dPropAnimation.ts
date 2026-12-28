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

/** Below this zoom a lamp is a few pixels wide: nobody sees it breathe, and a whole village of them would be drawn again six times a second. */
export const PROP_MOTION_MIN_PX_PER_M = 24;
export const propsMoveAt = (pxPerM: number): boolean => pxPerM >= PROP_MOTION_MIN_PX_PER_M;
/** The moment of the loop that one prop shows. */
export const propMotion = ({ pxPerM }: { pxPerM: number }, id: string) => propsMoveAt(pxPerM) ? { tick: currentTick, phase: propAnimationPhase(id) } : { tick: 0, phase: propAnimationPhase(id), still: true };
