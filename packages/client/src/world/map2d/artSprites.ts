import { ART_EFFECT, ART_VOXELS_PER_M, GROUND_SHADOW, bakeSprite, cellEffect, type ArtGrid, type ArtSprite } from "@gammyverse/shared";
import { artGridOf, boxModelFor, sculptedGrid } from "../../assets/boxModels/boxModels";
import { artClockFrame, blinkOn, glowStrength, steamState } from "./artMotion";

// Draws the models of the 3D world as pixel sprites in the 2D map (shared voxelArt/spriteBake.ts). A sprite is painted
// once per model and facing at 32 pixels per metre and then only enlarged, so every zoom shares one small picture.

const QUARTER_RAD = Math.PI / 2;
/** Nearest quarter turn (0..3) of a yaw: the 2D map shows the four facings. */
export const quarterTurn = (rotationRad: number) => ((Math.round(rotationRad / QUARTER_RAD) % 4) + 4) % 4;

type Picture = { canvas: HTMLCanvasElement; originX: number; originY: number };
type SpriteSet = { body: Picture; shadow: Picture | null; glow: Picture | null; blinkOff: Picture | null; steam: Picture | null };

/** What to draw: the shadow lies on the ground under people, the body stands among them. */
export type ArtPart = "ground" | "body" | "all";
export type ArtDrawing = {
  rotationRad: number;
  /** Ground centre of the model on screen, in CSS pixels, already lifted by its elevation. */
  x: number;
  y: number;
  pxPerM: number;
  /** Rugs and floor tiles: no outline and no shadow. */
  flat?: boolean;
  part?: ArtPart;
  /** The shared animation clock and this prop's place in the loop; without it nothing moves. */
  motion?: { tick: number; phase: number };
};

// Painting takes about two milliseconds per model. While a frame is being drawn only a few new ones are painted, and
// the renderer draws again until none is left.
const FRAME_BUDGET_MS = 5;
export type SpriteFrameResult = {
  /** Some sprites still have to be painted: draw the map again. */
  pending: boolean;
  /** Something on screen glows, blinks or steams: draw again when the animation clock ticks. */
  moving: boolean;
};
let frame: (SpriteFrameResult & { startedAtMs: number }) | null = null;
export function beginMap2dSpriteFrame(): void { frame = { startedAtMs: performance.now(), pending: false, moving: false }; }
export function endMap2dSpriteFrame(): SpriteFrameResult {
  const result = { pending: frame?.pending ?? false, moving: frame?.moving ?? false };
  frame = null;
  return result;
}

const sets = new Map<string, SpriteSet>();
const fronts = new Map<string, Picture | null>();

/** Runs `paint` unless this frame has used up its time; then it reports the work as pending. */
function withinBudget<T>(paint: () => T): T | undefined {
  if (frame && performance.now() - frame.startedAtMs >= FRAME_BUDGET_MS) { frame.pending = true; return undefined; }
  return paint();
}

function spriteSet(asset: string, quarter: number, flat: boolean): SpriteSet | undefined {
  const key = `${asset}|${quarter}|${flat ? "flat" : "standing"}`;
  const known = sets.get(key);
  if (known) return known;
  const id = boxModelFor(asset);
  if (!id) return undefined;
  const made = withinBudget(() => paintSet(artGridOf(id).turned(quarter), flat));
  if (made) sets.set(key, made);
  return made;
}

/** Splits the model into the pictures that are drawn one over the other. */
function paintSet(grid: ArtGrid, flat: boolean): SpriteSet {
  const isSteam = (cell: number) => cellEffect(cell) === ART_EFFECT.steam;
  const steam = grid.filtered(isSteam);
  const solid = steam ? grid.filtered((cell) => !isSteam(cell)) ?? grid : grid;
  const sprite = bakeSprite(solid, { outline: !flat });
  const only = (effect: number, colour: (pixel: number) => number): Picture | null =>
    sprite.effects.includes(effect) ? picture(solid, sprite, (pixel, i) => (sprite.effects[i] === effect ? colour(pixel) : 0)) : null;
  return {
    body: picture(solid, sprite, (pixel) => pixel),
    shadow: flat ? null : shadowPicture(solid, sprite),
    glow: only(ART_EFFECT.glow, () => 0xffffffff),
    blinkOff: only(ART_EFFECT.blink, () => 0xff141020),
    steam: steam && picture(steam, bakeSprite(steam, { outline: false }), (pixel) => pixel),
  };
}

function picture(grid: ArtGrid, sprite: ArtSprite, colourOf: (pixel: number, index: number) => number): Picture {
  const canvas = paintCanvas(sprite.width, sprite.height, (i) => colourOf(sprite.pixels[i]!, i));
  return { canvas, originX: sprite.originX + grid.nx / 2, originY: sprite.originY + grid.nz / 2 };
}

function shadowPicture(grid: ArtGrid, sprite: ArtSprite): Picture {
  const colour = ((Math.round(GROUND_SHADOW.alpha * 255) << 24) | GROUND_SHADOW.colour) >>> 0;
  return { canvas: paintCanvas(sprite.shadowWidth, sprite.shadowHeight, (i) => (sprite.shadow[i] ? colour : 0)), originX: grid.nx / 2, originY: grid.nz / 2 };
}

/** A canvas from 0xAARRGGBB pixels. */
function paintCanvas(width: number, height: number, pixelAt: (index: number) => number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const image = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i += 1) {
    const pixel = pixelAt(i);
    if (!pixel) continue;
    // Image data clamps larger numbers to 255 instead of keeping the low byte, so each channel is cut out first.
    image.data[i * 4] = (pixel >> 16) & 255; image.data[i * 4 + 1] = (pixel >> 8) & 255; image.data[i * 4 + 2] = pixel & 255; image.data[i * 4 + 3] = pixel >>> 24;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function blit(ctx: CanvasRenderingContext2D, image: Picture, x: number, y: number, pxPerM: number): void {
  const scale = pxPerM / ART_VOXELS_PER_M;
  // Enlarged art keeps hard pixels; made smaller, it is averaged so that thin lines do not come and go.
  ctx.imageSmoothingEnabled = scale < 1;
  ctx.drawImage(image.canvas, Math.round(x - image.originX * scale), Math.round(y - image.originY * scale), Math.round(image.canvas.width * scale), Math.round(image.canvas.height * scale));
}

const GLOW_MAX_ALPHA = 0.3, BLINK_OFF_ALPHA = 0.6, STEAM_ALPHA = 0.7;

/** Draws a model. False when it has none, or when its sprite is not painted yet. */
export function drawArt(ctx: CanvasRenderingContext2D, asset: string, { rotationRad, x, y, pxPerM, flat = false, part = "all", motion }: ArtDrawing): boolean {
  const set = spriteSet(asset, quarterTurn(rotationRad), flat);
  if (!set) return false;
  if (part !== "body" && set.shadow) blit(ctx, set.shadow, x, y, pxPerM);
  if (part === "ground") return true;
  blit(ctx, set.body, x, y, pxPerM);
  if (!motion || !(set.glow || set.blinkOff || set.steam)) return true;
  if (frame) frame.moving = true;
  const at = artClockFrame(motion.tick, motion.phase), before = ctx.globalAlpha;
  if (set.glow) { ctx.globalAlpha = before * GLOW_MAX_ALPHA * glowStrength(at); blit(ctx, set.glow, x, y, pxPerM); }
  if (set.blinkOff && !blinkOn(at)) { ctx.globalAlpha = before * BLINK_OFF_ALPHA; blit(ctx, set.blinkOff, x, y, pxPerM); }
  if (set.steam) { const steam = steamState(at); ctx.globalAlpha = before * STEAM_ALPHA * steam.alpha; blit(ctx, set.steam, x, y - steam.riseM * pxPerM, pxPerM); }
  ctx.globalAlpha = before;
  return true;
}

/** Parts up to this far above the seat reach around a seated person: armrests, a blanket, a footboard. */
const FRONT_MAX_ABOVE_SEAT_M = 0.35;
/** Parts below this height over the seat lie under the person: base, cushion, mattress. */
const FRONT_MIN_ABOVE_SEAT_M = 0.2;
const FRONT_MIN_AHEAD_M = 0.05;

/** Tells which cubes of a turned seat cover the person on it. `seat` is the person's place relative to the seat. */
export function coversSitter(grid: Pick<ArtGrid, "nz">, seat: { z: number; y: number }): (x: number, y: number, z: number) => boolean {
  const n = ART_VOXELS_PER_M, ahead = (seat.z + FRONT_MIN_AHEAD_M) * n + grid.nz / 2;
  return (_x, y, z) => z + 1 > ahead && y + 1 > (seat.y + FRONT_MIN_ABOVE_SEAT_M) * n && y + 1 <= (seat.y + FRONT_MAX_ABOVE_SEAT_M) * n;
}

/** Draws the front parts of a seat once more, over the person sitting on it. */
export function drawSeatFront(ctx: CanvasRenderingContext2D, asset: string, seat: { z: number; y: number }, { rotationRad, x, y, pxPerM }: Pick<ArtDrawing, "rotationRad" | "x" | "y" | "pxPerM">): void {
  const quarter = quarterTurn(rotationRad), key = `${asset}|${quarter}|${seat.z.toFixed(2)}|${seat.y.toFixed(2)}`;
  let front = fronts.get(key);
  if (front === undefined) {
    const id = boxModelFor(asset);
    if (!id) return;
    front = withinBudget(() => {
      const grid = artGridOf(id).turned(quarter), sprite = bakeSprite(grid, { only: coversSitter(grid, seat) });
      return sprite.pixels.some(Boolean) ? picture(grid, sprite, (pixel) => pixel) : null;
    });
    if (front === undefined) return;
    fronts.set(key, front);
  }
  if (front) blit(ctx, front, x, y, pxPerM);
}

/** The model as a picture of `sizePx` square, for catalog cards. Null when it has none. */
export function artThumbnail(asset: string, sizePx: number, fill: number): string | null {
  const id = boxModelFor(asset);
  if (!id || typeof document === "undefined") return null;
  const grid = sculptedGrid(id), { canvas } = picture(grid, bakeSprite(grid), (pixel) => pixel);
  const card = document.createElement("canvas");
  card.width = card.height = sizePx;
  const ctx = card.getContext("2d");
  if (!ctx) return null;
  const fit = (sizePx * fill) / Math.max(canvas.width, canvas.height);
  // Whole steps keep every art pixel the same size on the card.
  const scale = fit >= 1 ? Math.floor(fit) : fit;
  ctx.imageSmoothingEnabled = scale < 1;
  ctx.drawImage(canvas, Math.round((sizePx - canvas.width * scale) / 2), Math.round((sizePx - canvas.height * scale) / 2), canvas.width * scale, canvas.height * scale);
  return card.toDataURL();
}
