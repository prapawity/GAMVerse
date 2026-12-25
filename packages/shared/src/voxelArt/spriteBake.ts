import { mixRgb, toneRgb, type Rgb } from "./artColour.js";
import { ART_EFFECT, cellColour, cellEffect, LINED, PERSON_FRONT_LIGHT, type ArtGrid } from "./artGrid.js";

/**
 * Draws a model as a pixel sprite for the 2D view: seen from the south and above, one art pixel per cube, with its own
 * shadow, contact shade, edge light and a dark outline in the colour of the part it surrounds. Pure, so it runs in a
 * worker and in tests.
 */

/** How many art pixels one cube of height moves up the screen. Both views and the map projection use this. */
export const ART_LIFT = 0.75;

export type ArtSprite = {
  width: number;
  height: number;
  /** Where the model's back-left ground corner lies in the picture. */
  originX: number;
  originY: number;
  /** 0xAARRGGBB per pixel, 0 where nothing is drawn. */
  pixels: Uint32Array;
  /** ART_EFFECT of the pixels that shine by themselves (glow, blink), 0 elsewhere. */
  effects: Uint8Array;
  /** Ground cubes in the model's shadow, starting at the same corner. Drawn on the ground, under people. */
  shadow: Uint8Array;
  shadowWidth: number;
  shadowHeight: number;
};

/** Transparent rows and columns around the model; the outline needs one. */
const MARGIN = 2;
/** The light comes from behind the left shoulder: per cube of height the way to the light moves this far. */
const LIGHT_DX = -0.55, LIGHT_DZ = -0.35;
/** The shadow on the ground is shorter than the light alone would make it, so tall trees do not darken a whole street. */
const GROUND_DX = -0.24, GROUND_DZ = -0.12;
const SHADOW_REACH = 40;
const GROUND_REACH = 60;
const TOP_LIT = 1.02, TOP_SHADED = 0.72;
/** Depth difference, in cubes, from which a step inside the model gets an edge line. */
const EDGE_STEP = 7;
/** Screen depth of a cube of height compared with a cube of depth, for finding those steps. */
const HEIGHT_DEPTH = 0.8;
/** Lines around a model: its own colour, dark, and drawn toward one warm brown, so that everything belongs together. */
const OUTLINE_TONE = 0.3, OUTLINE_INK: Rgb = 0x3b2014, OUTLINE_INK_SHARE = 0.55;
/** The line around a part of this colour. */
const outlineOf = (colour: Rgb): Rgb => mixRgb(toneRgb(colour, OUTLINE_TONE), OUTLINE_INK, OUTLINE_INK_SHARE);
const EDGE_DARK = 0.62, EDGE_LIGHT = 1.1;
const OPAQUE = 0xff000000;

export type BakeOptions = {
  /** False for rugs and floor tiles: a line around them would make them float. */
  outline?: boolean;
  /** Keep only the pixels of these cubes, drawn exactly as in the whole sprite: what covers a person on a seat. */
  only?: (x: number, y: number, z: number) => boolean;
};

/** Pixels painted in one step. Nearly every model is done in one; a house takes a dozen. */
const STEP_PIXELS = 8192;

export const bakeSprite = (model: ArtGrid, options?: BakeOptions): ArtSprite => inOneGo(bakeSpriteInSteps(model, options));
export function inOneGo<T>(steps: Generator<void, T>): T {
  for (;;) { const step = steps.next(); if (step.done) return step.value; }
}

/** The same picture with a pause after every few thousand pixels, for models that take longer than a frame. */
export function* bakeSpriteInSteps(model: ArtGrid, { outline = true, only }: BakeOptions = {}): Generator<void, ArtSprite> {
  const { nx, ny, nz } = model;
  const originY = Math.ceil(ny * ART_LIFT) + MARGIN;
  const width = nx + MARGIN * 2, height = originY + nz + MARGIN;
  const pixels = new Uint32Array(width * height), effects = new Uint8Array(width * height);
  const dropped = only ? new Uint8Array(width * height).fill(1) : null;
  const depth = new Float32Array(width * height).fill(-1e9), lined = new Uint8Array(width * height), rowsPerStep = Math.ceil(STEP_PIXELS / nx);
  for (let row = 0; row < height; row += 1) {
    if (row && row % rowsPerStep === 0) yield;
    for (let x = 0; x < nx; x += 1) {
      const hit = castRay(model, x, row - originY + 0.5);
      if (!hit) continue;
      const i = row * width + x + MARGIN, cell = model.at(x, hit.y, hit.z), colour = cellColour(cell);
      depth[i] = hit.z + hit.y * HEIGHT_DEPTH;
      lined[i] = cell & LINED ? 1 : 0;
      if (dropped && only!(x, hit.y, hit.z)) dropped[i] = 0;
      const effect = cellEffect(cell);
      if (effect === ART_EFFECT.glow || effect === ART_EFFECT.blink) { pixels[i] = (colour | OPAQUE) >>> 0; effects[i] = effect; continue; }
      pixels[i] = (toneRgb(colour, hit.top ? topLight(model, x, hit.y, hit.z) : frontLight(model, x, hit.y, hit.z)) | OPAQUE) >>> 0;
    }
  }
  drawLines(pixels, effects, depth, lined, width, height, outline);
  dropped?.forEach((drop, i) => { if (drop) { pixels[i] = 0; effects[i] = 0; } });
  return { width, height, originX: MARGIN, originY, pixels, effects, ...(yield* groundShadow(model)) };
}

/** Follows one screen pixel's line of sight down through the model. `ground` is where it would meet the floor (z). */
function castRay(model: ArtGrid, x: number, ground: number): { y: number; z: number; top: boolean } | null {
  const tiny = 1e-4;
  let y = model.ny - tiny, z = ground + ART_LIFT * y, top = true;
  while (y > 0 && z >= 0) {
    const yi = Math.floor(y), zi = Math.floor(z);
    if (model.at(x, yi, zi)) return { y: yi, z: zi, top: seenFromAbove(model, x, yi, zi, top) };
    const toFloor = y - yi, toBack = (z - zi) / ART_LIFT;
    if (toFloor <= toBack) { y = yi - tiny; z = ground + ART_LIFT * y; top = true; }
    else { z = zi - tiny; y = (z - ground) / ART_LIFT; top = false; }
  }
  return null;
}

/** A line of sight that meets a cube exactly at its edge could count either side; what is really open decides. */
function seenFromAbove(model: ArtGrid, x: number, y: number, z: number, top: boolean): boolean {
  if (model.at(x, y + 1, z)) return false;
  return top || model.at(x, y, z + 1) !== 0;
}

function reachesLight(model: ArtGrid, x: number, y: number, z: number): boolean {
  let lx = x + 0.5, lz = z + 0.5;
  for (let j = y + 1; j < model.ny && j < y + SHADOW_REACH; j += 1) {
    lx += LIGHT_DX; lz += LIGHT_DZ;
    if (model.at(Math.floor(lx), j, Math.floor(lz))) return false;
  }
  return true;
}

/** Furniture has crisp lit edges; on round heads they would draw a line at every step of the hair. */
const rim = (model: ArtGrid) => (model.frontLight === PERSON_FRONT_LIGHT ? 0.2 : 1);

function topLight(model: ArtGrid, x: number, y: number, z: number): number {
  let light = reachesLight(model, x, y, z) ? TOP_LIT : TOP_SHADED;
  // The seam where a wall rises behind this cube: a crease on a wide top, but no dark line on a one-cube step.
  if (model.at(x, y + 1, z - 1)) light = model.at(x, y, z + 1) ? light - 0.1 : Math.min(light, model.frontLight + 0.1);
  if (model.at(x + 1, y + 1, z)) light -= 0.06;
  if (light > 1 && !model.at(x, y, z + 1)) light += 0.12 * rim(model);
  if (light > 1 && !model.at(x - 1, y, z)) light += 0.05 * rim(model);
  return light;
}

function frontLight(model: ArtGrid, x: number, y: number, z: number): number {
  let light = model.frontLight;
  // Shade under an overhang, strongest right below it.
  for (let j = 1; j <= 5; j += 1) if (model.at(x, y + j, z + 1) || model.at(x, y + j, z + 2)) { light -= (6 - j) * 0.045; break; }
  if (y === 0 || model.at(x, y - 1, z + 1)) light -= 0.12;
  if (!model.at(x, y + 1, z)) light += 0.07 * rim(model);
  if (model.at(x - 1, y, z + 1)) light -= 0.08;
  if (!model.at(x + 1, y, z)) light -= 0.06;
  return light;
}

/** Outline around the model, a dark line behind each nearer part and a light one along its top edge. */
function drawLines(pixels: Uint32Array, effects: Uint8Array, depth: Float32Array, lined: Uint8Array, width: number, height: number, outline: boolean): void {
  const source = pixels.slice(), anyLined = lined.includes(1);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const i = y * width + x;
    const left = x > 0 ? i - 1 : -1, right = x < width - 1 ? i + 1 : -1, up = y > 0 ? i - width : -1, down = y < height - 1 ? i + width : -1;
    if (!source[i]) {
      if (!outline) continue;
      let darkest = -1, least = Infinity;
      for (const n of [left, right, up, down]) if (n >= 0 && source[n]) { const sum = brightness(source[n]!); if (sum < least) { least = sum; darkest = n; } }
      if (darkest >= 0) pixels[i] = (outlineOf(source[darkest]! & 0xffffff) | OPAQUE) >>> 0;
      continue;
    }
    if (anyLined && !lined[i]) {
      const before = (n: number) => n >= 0 && lined[n] === 1 && depth[n]! > depth[i]!, thing = before(left) ? left : before(right) ? right : before(up) ? up : before(down) ? down : -1;
      if (thing >= 0) { pixels[i] = (outlineOf(source[thing]! & 0xffffff) | OPAQUE) >>> 0; effects[i] = 0; continue; }
    }
    if (effects[i]) continue;
    if (up >= 0 && source[up] && depth[i]! - depth[up]! > EDGE_STEP) pixels[i] = (toneRgb(source[i]! & 0xffffff, EDGE_LIGHT) | OPAQUE) >>> 0;
    for (const n of [left, right, down]) if (n >= 0 && source[n] && depth[n]! - depth[i]! > EDGE_STEP) { pixels[i] = (toneRgb(source[i]! & 0xffffff, EDGE_DARK) | OPAQUE) >>> 0; break; }
  }
}
const brightness = (pixel: number) => ((pixel >> 16) & 255) + ((pixel >> 8) & 255) + (pixel & 255);

function* groundShadow(model: ArtGrid): Generator<void, Pick<ArtSprite, "shadow" | "shadowWidth" | "shadowHeight">> {
  const reach = Math.min(model.ny, GROUND_REACH);
  const shadowWidth = model.nx + Math.ceil(reach * -GROUND_DX) + 1, shadowHeight = model.nz + Math.ceil(reach * -GROUND_DZ) + 1;
  const shadow = new Uint8Array(shadowWidth * shadowHeight), rowsPerStep = Math.ceil(STEP_PIXELS / shadowWidth);
  for (let z = 0; z < shadowHeight; z += 1) {
    if (z && z % rowsPerStep === 0) yield;
    for (let x = 0; x < shadowWidth; x += 1) {
      let lx = x + 0.5, lz = z + 0.5;
      for (let y = 0; y < reach; y += 1) {
        const cell = model.at(Math.floor(lx), y, Math.floor(lz));
        if (cell && cellEffect(cell) !== ART_EFFECT.steam) { shadow[z * shadowWidth + x] = 1; break; }
        lx += GROUND_DX; lz += GROUND_DZ;
      }
    }
  }
  return { shadow, shadowWidth, shadowHeight };
}

/** Colour of the shadow laid over the ground, and how strongly. */
export const GROUND_SHADOW: { colour: Rgb; alpha: number } = { colour: 0x1f1438, alpha: 0.4 };
export const shadeGround = (colour: Rgb): Rgb => mixRgb(colour, GROUND_SHADOW.colour, GROUND_SHADOW.alpha);
