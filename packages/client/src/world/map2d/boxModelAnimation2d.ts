import type { Box } from "../../assets/boxModels/boxModelTypes";
import { VOXEL_ANIM } from "@gammyverse/shared";

/** Frames in the shared 2D prop animation loop (pixelSpriteAnimation.ts). */
const LOOP_FRAMES = 12;
/** Sway offsets in art pixels over the loop: a slow lean right, back, left, back. */
const SWAY_STEPS = [0, 0, 1, 1, 1, 0, 0, 0, -1, -1, -1, 0] as const;
const STEAM_RISE_M = 0.18;

/** A voxel model split by animation channel: still parts are cached as one image, the rest move per frame. */
export type AnimatedBoxParts = { still: Box[]; sway: Box[]; glow: Box[]; blink: Box[]; steam: Box[] };

const partsCache = new Map<string, AnimatedBoxParts | null>();
/** The model's animated parts, or null when nothing in it moves (spin stays still in 2D). */
export function animatedBoxParts(asset: string, boxes: readonly Box[]): AnimatedBoxParts | null {
  let parts = partsCache.get(asset);
  if (parts !== undefined) return parts;
  const split: AnimatedBoxParts = { still: [], sway: [], glow: [], blink: [], steam: [] };
  for (const box of boxes) {
    const anim = box[7] ?? VOXEL_ANIM.none;
    if (anim === VOXEL_ANIM.sway) split.sway.push(box);
    else if (anim === VOXEL_ANIM.steam) split.steam.push(box);
    else {
      split.still.push(box);
      if (anim === VOXEL_ANIM.glow) split.glow.push(box);
      if (anim === VOXEL_ANIM.blink) split.blink.push(box);
    }
  }
  parts = split.sway.length || split.glow.length || split.blink.length || split.steam.length ? split : null;
  partsCache.set(asset, parts);
  return parts;
}

const loopFrame = (tick: number, phase: number) => (((tick + Math.floor(phase * LOOP_FRAMES)) % LOOP_FRAMES) + LOOP_FRAMES) % LOOP_FRAMES;
/** Sideways shift of swaying leaves, in art pixels. */
export const swayOffsetArtPx = (tick: number, phase: number) => SWAY_STEPS[loopFrame(tick, phase)]!;
/** 0..1 brightness of a glowing screen or lamp. */
export const glowStrength = (tick: number, phase: number) => 0.5 + 0.5 * Math.sin((2 * Math.PI * loopFrame(tick, phase)) / LOOP_FRAMES);
/** Blinking lights are on for half the loop. */
export const blinkOn = (tick: number, phase: number) => loopFrame(tick, phase) < LOOP_FRAMES / 2;
/** Steam rises and fades over the loop: height in metres and opacity. */
export function steamState(tick: number, phase: number): { riseM: number; alpha: number } {
  const t = loopFrame(tick, phase) / LOOP_FRAMES;
  return { riseM: t * STEAM_RISE_M, alpha: 1 - t };
}
