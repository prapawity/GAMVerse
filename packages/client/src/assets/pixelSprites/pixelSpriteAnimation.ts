/**
 * Pure frame maths for living props. Every animation is a short loop of whole
 * frames, so 2D and 3D share the same pre-baked frame canvases and pay nothing
 * between frame ticks.
 */
export type PixelSpriteAnimation = "sway" | "screen" | "steam";
export const PIXEL_SPRITE_ANIMATIONS: readonly PixelSpriteAnimation[] = ["sway", "screen", "steam"];
export const PROP_ANIMATION_FPS = 6;
export const PROP_ANIMATION_FRAME_COUNT = 12;
/** Max sideways shift of a swaying sprite's top row, in sprite pixels. */
export const SWAY_AMPLITUDE_PX = 1.6;
/** Rows of headroom added above steaming sprites for the puffs. */
export const STEAM_HEADROOM_PX = 10;
export type PixelRect = { x: number; y: number; w: number; h: number };

export const isPixelSpriteAnimation = (value: unknown): value is PixelSpriteAnimation =>
  typeof value === "string" && (PIXEL_SPRITE_ANIMATIONS as readonly string[]).includes(value);

/** Stable 0..1 phase from a prop id, so neighbouring trees do not sway in lockstep. */
export function propAnimationPhase(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
  return (hash >>> 0) / 0x1_0000_0000;
}

/** Global tick at PROP_ANIMATION_FPS; a redraw is needed only when it changes. */
export const propAnimationTick = (nowMs: number) => Math.floor(nowMs * PROP_ANIMATION_FPS / 1000);

export function propAnimationFrame(tick: number, phase: number): number {
  return (tick + Math.floor(phase * PROP_ANIMATION_FRAME_COUNT)) % PROP_ANIMATION_FRAME_COUNT;
}

/** Whole-pixel sideways shift for each row: the base stays put, the crown moves most. */
export function swayRowOffsets(frame: number, heightPx: number): Int8Array {
  const offsets = new Int8Array(heightPx);
  const wave = Math.sin((frame / PROP_ANIMATION_FRAME_COUNT) * Math.PI * 2);
  for (let row = 0; row < heightPx; row += 1) {
    const lift = 1 - row / Math.max(1, heightPx - 1);
    offsets[row] = Math.round(SWAY_AMPLITUDE_PX * lift * lift * wave);
  }
  return offsets;
}

/** Steam puffs as [x, y, size, alpha] in a STEAM_HEADROOM_PX band above `originX`. */
export function steamPuffs(frame: number, originX: number): Array<[number, number, number, number]> {
  const puffs: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 3; i += 1) {
    const t = ((frame + i * (PROP_ANIMATION_FRAME_COUNT / 3)) % PROP_ANIMATION_FRAME_COUNT) / PROP_ANIMATION_FRAME_COUNT;
    const x = Math.round(originX + Math.sin((t + i) * Math.PI * 2) * 1.5);
    const y = Math.round((1 - t) * (STEAM_HEADROOM_PX - 2));
    puffs.push([x, y, t < 0.5 ? 2 : 1, Math.max(0, 0.85 * (1 - t))]);
  }
  return puffs;
}

/** Screen content for one frame: scrolling "code" lines and a blinking cursor, in rect-local pixels. */
export function screenFrameLines(frame: number, rect: PixelRect): Array<{ x: number; y: number; w: number; colour: string }> {
  const palette = ["#7fd1ff", "#9cf29a", "#ffd479", "#f59ad0"];
  const lines: Array<{ x: number; y: number; w: number; colour: string }> = [];
  for (let row = 1; row < rect.h - 1; row += 2) {
    const seed = (row + frame) * 2654435761 >>> 0;
    const indent = 1 + (seed % 3);
    const w = Math.max(2, Math.min(rect.w - indent - 1, 3 + (seed >>> 8) % (rect.w - 4)));
    lines.push({ x: indent, y: row, w, colour: palette[(seed >>> 4) % palette.length]! });
  }
  if (frame % 2 === 0 && lines.length) { const last = lines[lines.length - 1]!; lines.push({ x: Math.min(rect.w - 2, last.x + last.w + 1), y: last.y, w: 1, colour: "#ffffff" }); }
  return lines;
}
