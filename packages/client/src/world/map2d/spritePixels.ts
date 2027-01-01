import { ART_EFFECT, GROUND_SHADOW, bakeSprite, bakeSpriteInSteps, cellEffect, type ArtGrid, type ArtSprite } from "@gammyverse/shared";
import { artGridOf } from "../../assets/boxModels/modelGrids";
import { activityPartCubes, type ActivitySpritePart } from "./map2dActivityParts";

// The pictures of a model as plain bytes, without a canvas: spriteBaker.worker.ts paints them beside the game, and the
// page itself where no second thread can run.

/** Red, green, blue and opacity of each pixel, row by row. The origin is the pixel that stands on the given ground point. */
export type PixelPicture = { width: number; height: number; originX: number; originY: number; bytes: Uint8ClampedArray<ArrayBuffer> };
export type SpritePixels = Record<"body" | "shadow" | "glow" | "blinkOff" | "steam", PixelPicture | null>;
/** One model as it is seen from one side. `flat`: rugs and floor tiles have no outline and no shadow. */
export type SpriteOrder = { id: string; quarter: number; flat: boolean; activityPart?: ActivitySpritePart };
export const spriteKey = ({ id, quarter, flat, activityPart }: SpriteOrder): string => `${id}|${quarter}|${flat ? "flat" : "standing"}${activityPart ? "|" + activityPart : ""}`;

/**
 * So many cubes are looked at in one step. Only whole houses have more, up to 15 million. Building such a
 * model and turning it are one step each and hold up one frame for up to 40 ms.
 */
const STEP_CUBES = 2_000_000, IDLE_STEP_CUBES = 200_000;

/** Splits the model into the pictures that are drawn one over the other. */
export function* paintSprite({ id, quarter, flat, activityPart }: SpriteOrder, idle = false): Generator<void, SpritePixels> {
  const built = artGridOf(id);
  // Front-facing sails have their own pass so the tower stays in the static scene cache.
  if (quarter === 0 && id.startsWith("gv-windmill-")) built.box(0,22,39,built.nx,built.ny-22,4,null);
  if (idle) yield;
  const steams = yield* hasSteam(built, idle ? IDLE_STEP_CUBES : STEP_CUBES);
  if (idle) yield;
  const grid = built.turned(quarter), steam = steams ? grid.filtered(isSteam) : null, solid = steams ? grid.filtered((cell) => !isSteam(cell)) ?? grid : grid;
  if (idle || grid.cells.length > STEP_CUBES) yield;
  const sprite = yield* bakeSpriteInSteps(solid, { outline: !flat, only: activityPart ? activityPartCubes(activityPart, quarter, solid) : undefined });
  if (idle) yield;
  const only = (effect: number, colour: number): PixelPicture | null => (sprite.effects.includes(effect) ? spritePicture(solid, sprite, (_, i) => (sprite.effects[i] === effect ? colour : 0)) : null);
  return {
    body: spritePicture(solid, sprite),
    shadow: flat ? null : shadowPicture(solid, sprite),
    glow: only(ART_EFFECT.glow, 0xffffffff),
    blinkOff: only(ART_EFFECT.blink, 0xff141020),
    steam: steam && spritePicture(steam, bakeSprite(steam, { outline: false })),
  };
}

const isSteam = (cell: number) => cellEffect(cell) === ART_EFFECT.steam;
function* hasSteam({ cells }: ArtGrid, step: number): Generator<void, boolean> {
  for (let i = 0; i < cells.length; i += 1) {
    if (i % step === step - 1) yield;
    if (isSteam(cells[i]!)) return true;
  }
  return false;
}

export function spritePicture(grid: ArtGrid, sprite: ArtSprite, colourOf: (pixel: number, index: number) => number = (pixel) => pixel): PixelPicture {
  return { width: sprite.width, height: sprite.height, originX: sprite.originX + grid.nx / 2, originY: sprite.originY + grid.nz / 2, bytes: pixelBytes(sprite.pixels.length, (i) => colourOf(sprite.pixels[i]!, i)) };
}
function shadowPicture(grid: ArtGrid, sprite: ArtSprite): PixelPicture {
  const colour = ((Math.round(GROUND_SHADOW.alpha * 255) << 24) | GROUND_SHADOW.colour) >>> 0;
  return { width: sprite.shadowWidth, height: sprite.shadowHeight, originX: grid.nx / 2, originY: grid.nz / 2, bytes: pixelBytes(sprite.shadow.length, (i) => (sprite.shadow[i] ? colour : 0)) };
}

/** Bytes for a canvas from 0xAARRGGBB pixels. */
export function pixelBytes(count: number, pixelAt: (index: number) => number): Uint8ClampedArray<ArrayBuffer> {
  const bytes = new Uint8ClampedArray(count * 4);
  for (let i = 0; i < count; i += 1) {
    const pixel = pixelAt(i);
    if (!pixel) continue;
    // The bytes clamp larger numbers to 255 instead of keeping the low byte, so each channel is cut out first.
    bytes[i * 4] = (pixel >> 16) & 255; bytes[i * 4 + 1] = (pixel >> 8) & 255; bytes[i * 4 + 2] = pixel & 255; bytes[i * 4 + 3] = pixel >>> 24;
  }
  return bytes;
}
