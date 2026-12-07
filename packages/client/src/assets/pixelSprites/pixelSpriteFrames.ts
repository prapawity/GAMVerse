import { PROP_ANIMATION_FRAME_COUNT, screenFrameLines, steamPuffs, swayRowOffsets, STEAM_HEADROOM_PX, isPixelSpriteAnimation } from "./pixelSpriteAnimation";
import type { PixelSpriteEntry } from "./pixelSprites";

const SCREEN_BACKGROUND = "#1d2433";
const SCREEN_GLOW = "rgba(120, 200, 255, 0.18)";
const STEAM_COLOUR = "255, 255, 255";

export type PixelSpriteFrameSet = { frames: HTMLCanvasElement[]; widthPx: number; heightPx: number };
const cache = new Map<string, PixelSpriteFrameSet | null>();

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width; element.height = height;
  return element;
}

function bake(entry: PixelSpriteEntry, image: HTMLImageElement): PixelSpriteFrameSet | null {
  const animation = entry.animation;
  if (!isPixelSpriteAnimation(animation)) return null;
  const headroom = animation === "steam" ? STEAM_HEADROOM_PX : 0;
  const width = entry.widthPx, height = entry.heightPx + headroom;
  const frames: HTMLCanvasElement[] = [];
  for (let frame = 0; frame < PROP_ANIMATION_FRAME_COUNT; frame += 1) {
    const out = canvas(width, height);
    const ctx = out.getContext("2d");
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    if (animation === "sway") {
      const offsets = swayRowOffsets(frame, entry.heightPx);
      for (let row = 0; row < entry.heightPx; row += 1) ctx.drawImage(image, 0, row, width, 1, offsets[row]!, row, width, 1);
    } else {
      ctx.drawImage(image, 0, headroom);
    }
    if (animation === "screen" && entry.screenRect) {
      const r = entry.screenRect;
      ctx.fillStyle = SCREEN_BACKGROUND;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      for (const line of screenFrameLines(frame, r)) { ctx.fillStyle = line.colour; ctx.fillRect(r.x + line.x, r.y + line.y, line.w, 1); }
      ctx.fillStyle = SCREEN_GLOW;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    if (animation === "steam") {
      for (const [x, y, size, alpha] of steamPuffs(frame, Math.round(width / 2))) {
        ctx.fillStyle = `rgba(${STEAM_COLOUR}, ${alpha.toFixed(2)})`;
        ctx.fillRect(x, y, size, size);
      }
    }
    frames.push(out);
  }
  return { frames, widthPx: width, heightPx: height };
}

/** Baked animation frames once the sprite image has loaded; null for still sprites or while loading. */
export function pixelSpriteFrames(entry: PixelSpriteEntry, image: HTMLImageElement | null): PixelSpriteFrameSet | null {
  if (!entry.animation || !image) return null;
  const cached = cache.get(entry.file);
  if (cached !== undefined) return cached;
  const set = bake(entry, image);
  cache.set(entry.file, set);
  return set;
}
