import type { RoomLayout } from "@gammyverse/shared";
import { pixelSpriteEntry, type PixelSpriteEntry } from "../../assets/pixelSprites/pixelSprites";
import { propAnimationFrame, propAnimationPhase } from "../../assets/pixelSprites/pixelSpriteAnimation";
import { boxModelGlows } from "./boxModelSprite";
import { pixelSpriteFrames } from "../../assets/pixelSprites/pixelSpriteFrames";

const SPRITE_SHADOW_COLOR = "rgba(40, 32, 48, 0.22)";
const SPRITE_SHADOW_WIDTH_RATIO = 0.42;
const SPRITE_SHADOW_DEPTH_RATIO = 0.12;

/** Animation tick for the frame being drawn; the renderer sets it (0 when motion is reduced). */
let currentTick = 0;
export function setMap2dPropAnimationTick(tick: number): void { currentTick = tick; }
export function map2dPropAnimationTick(): number { return currentTick; }

const animatedLayouts = new WeakMap<RoomLayout, boolean>();
/** Whether any prop in the layout animates, so idle maps never redraw on the animation clock. */
export function layoutHasAnimatedSprites(layout: RoomLayout | null | undefined): boolean {
  if (!layout) return false;
  let animated = animatedLayouts.get(layout);
  if (animated === undefined) {
    // Box models with cyan light strips pulse too (boxModelSprite.ts), so their layouts redraw on the animation clock.
    animated = layout.props.some(prop => Boolean(pixelSpriteEntry(prop.asset)?.animation) || boxModelGlows(prop.asset));
    animatedLayouts.set(layout, animated);
  }
  return animated;
}

/**
 * Draw a pixel sprite standing on its ground line (`baseY`, the prop's near edge),
 * centred on `centerX`, with hard pixels. Sprites are drawn for the fixed
 * 3/4 view and are not rotated with the prop. Animated sprites pick their frame
 * from the shared tick plus a per-prop phase.
 */
/** Scale that makes a sprite exactly as wide as the footprint it stands on (1 when no footprint is given). */
export function spriteFitScale(entry: Pick<PixelSpriteEntry, "widthPx" | "pxPerM">, footprintWidthM?: number): number {
  return footprintWidthM && footprintWidthM > 0 ? footprintWidthM / (entry.widthPx / entry.pxPerM) : 1;
}

export function drawMap2dPixelSprite(ctx: CanvasRenderingContext2D, image: HTMLImageElement, entry: PixelSpriteEntry, propId: string, centerX: number, baseY: number, pxPerM: number, footprintWidthM?: number): void {
  pxPerM *= spriteFitScale(entry, footprintWidthM);
  const frames = pixelSpriteFrames(entry, image);
  const source = frames ? frames.frames[propAnimationFrame(currentTick, propAnimationPhase(propId))]! : image;
  const widthPx = (frames?.widthPx ?? entry.widthPx) / entry.pxPerM * pxPerM;
  const heightPx = (frames?.heightPx ?? entry.heightPx) / entry.pxPerM * pxPerM;
  const footWidthPx = entry.widthPx / entry.pxPerM * pxPerM;
  ctx.save();
  ctx.fillStyle = SPRITE_SHADOW_COLOR;
  ctx.beginPath();
  ctx.ellipse(centerX, baseY - footWidthPx * SPRITE_SHADOW_DEPTH_RATIO * 0.5, footWidthPx * SPRITE_SHADOW_WIDTH_RATIO, footWidthPx * SPRITE_SHADOW_DEPTH_RATIO, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, Math.round(centerX - widthPx / 2), Math.round(baseY - heightPx), Math.round(widthPx), Math.round(heightPx));
  ctx.restore();
}
