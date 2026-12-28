/** Frames in the loop that all moving parts of the 2D map share. */
export const ART_LOOP_FRAMES = 12;
export const STEAM_RISE_M = 0.18;

/** The frame of one prop: the shared clock shifted by the prop's phase (0..1), so lights do not all pulse together. */
export const artClockFrame = (tick: number, phase: number) => (((tick + Math.floor(phase * ART_LOOP_FRAMES)) % ART_LOOP_FRAMES) + ART_LOOP_FRAMES) % ART_LOOP_FRAMES;
/** 0..1 brightness of a glowing screen or lamp. */
export const glowStrength = (frame: number) => 0.5 + 0.5 * Math.sin((2 * Math.PI * frame) / ART_LOOP_FRAMES);
/** Blinking lights are on for half the loop. */
export const blinkOn = (frame: number) => frame < ART_LOOP_FRAMES / 2;
/** Steam rises and fades over the loop: height in metres and opacity. */
export const steamState = (frame: number): { riseM: number; alpha: number } => ({ riseM: (frame / ART_LOOP_FRAMES) * STEAM_RISE_M, alpha: 1 - frame / ART_LOOP_FRAMES });
