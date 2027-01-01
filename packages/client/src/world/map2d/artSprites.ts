import { ART_VOXELS_PER_M, bakeSprite, type ArtGrid } from "@gammyverse/shared";
import { artGridOf, boxModelFor, sculptedGrid } from "../../assets/boxModels/modelGrids";
import { artClockFrame, blinkOn, glowStrength, STEAM_RISE_M, steamState } from "./artMotion";
import type { ArtScale } from "./map2dPixels";
import { blit, inSteps, markMissing, markMoving, pictureOnCanvas, pictureOnSheet, pictureSize, pixelsFromMiddle, withinBudget, type Picture } from "./spriteCanvas";
import { SpriteOrders } from "./spriteOrders";
import { paintSprite, spriteKey, spritePicture, type PixelPicture, type SpriteOrder, type SpritePixels } from "./spritePixels";
import { SpriteThreads } from "./spriteThreads";
import type { ActivitySpritePart } from "./map2dActivityParts";

// Draws the models of the 3D world as pixel sprites in the 2D map (shared voxelArt/spriteBake.ts). A sprite is painted
// once per model and facing at 32 pixels per metre and then only enlarged, so every zoom shares one small picture.

const QUARTER_RAD = Math.PI / 2;
/** Nearest quarter turn (0..3) of a yaw: the 2D map shows the four facings. */
export const quarterTurn = (rotationRad: number) => ((Math.round(rotationRad / QUARTER_RAD) % 4) + 4) % 4;

type SpriteSet = Record<keyof SpritePixels, Picture | null>;

/** What to draw: the shadow lies on the ground under people, the body stands among them. */
export type ArtPart = "ground" | "body" | "all";
export type ArtDrawing = ArtScale & {
  rotationRad: number;
  /** Ground centre of the model on screen, in CSS pixels, already lifted by its elevation. */
  x: number;
  y: number;
  /** Rugs and floor tiles: no outline and no shadow. */
  flat?: boolean;
  part?: ArtPart;
  activityPart?: ActivitySpritePart;
  /** The shared animation clock and this prop's place in the loop; without it nothing moves. */
  motion?: { tick: number; phase: number; /** It is too small to see it move: it keeps the light that it has at this tick. */ still?: boolean };
};

/** Null for a model that cannot be painted. */
const sets = new Map<string, SpriteSet | null>();
const fronts = new Map<string, Picture | null>();

/** While pictures arrive the map is drawn again at most this often. */
const REDRAW_EVERY_MS = 60;
const orders = new SpriteOrders((key) => sets.has(key), REDRAW_EVERY_MS);
const threads = new SpriteThreads(orders, (key, pixels) => sets.set(key, pixels && onCanvases(pixels)));
const onCanvas = (picture: PixelPicture | null) => picture && pictureOnSheet(picture);
const onCanvases = ({ body, shadow, glow, blinkOff, steam }: SpritePixels): SpriteSet => ({ body: onCanvas(body), shadow: onCanvas(shadow), glow: onCanvas(glow), blinkOff: onCanvas(blinkOff), steam: onCanvas(steam) });

/** The picture that a thing at this turn needs, or undefined when it has no model. */
export function spriteOrder(asset: string, rotationRad: number, flat = false, activityPart?: ActivitySpritePart): SpriteOrder | undefined {
  const id = boxModelFor(asset);
  return id ? { id, quarter: quarterTurn(rotationRad), flat, activityPart } : undefined;
}
/** Call it before and after the things of a frame are drawn: what they miss is painted next, whatever is nearest first. */
export const beginArtFrame = (): void => orders.startFrame();
export function endArtFrame(): void { orders.endFrame(); threads.work(); }
/** Paints these when nothing on the screen waits. */
export function prepareArt(things: readonly SpriteOrder[]): void { if (threads.usable) { orders.prepare(things); threads.work(); } }
/** Whether pictures that the last frame missed have arrived. */
export const artRedrawDue = (nowMs: number): boolean => orders.redrawDue(nowMs);

function spriteSet(asset: string, rotationRad: number, flat: boolean, x: number, y: number, activityPart?: ActivitySpritePart): SpriteSet | null | undefined {
  const order = spriteOrder(asset, rotationRad, flat, activityPart);
  if (!order) return undefined;
  const key = spriteKey(order), known = sets.get(key);
  if (known !== undefined) return known;
  if (threads.usable) { orders.miss(order, pixelsFromMiddle(x, y)); markMissing(); return undefined; }
  const made = inSteps(key, () => paintSprite(order)), set = made && onCanvases(made);
  if (set) sets.set(key, set);
  return set;
}

/** How far pictures reach around the place where their model stands, in metres of the flat map. */
export type ArtReach = { left: number; right: number; up: number; down: number };
export function reachOf(pictures: readonly Picture[]): ArtReach {
  const most = (sizeOf: (picture: Picture) => number) => Math.max(0, ...pictures.map(sizeOf)) / ART_VOXELS_PER_M;
  return { left: most(({ originX }) => originX), right: most((picture) => pictureSize(picture).width - picture.originX), up: most(({ originY }) => originY), down: most((picture) => pictureSize(picture).height - picture.originY) };
}
const reaches = new WeakMap<SpriteSet, ArtReach>();
const knownSet = (asset: string, rotationRad: number, flat: boolean) => { const order = spriteOrder(asset, rotationRad, flat); return order && sets.get(spriteKey(order)); };
/** How far a model and its shadow, light and steam reach. Undefined while its pictures are not painted. */
export function artReach(asset: string, rotationRad: number, flat: boolean): ArtReach | undefined {
  const set = knownSet(asset, rotationRad, flat);
  if (!set) return undefined;
  let reach = reaches.get(set);
  if (!reach) {
    reach = reachOf(Object.values(set).filter((picture) => picture !== null));
    if (set.steam) reach.up += STEAM_RISE_M;
    reaches.set(set, reach);
  }
  return reach;
}
/** Whether a model glows, blinks or steams. */
export function artMoves(asset: string, rotationRad: number, flat: boolean): boolean {
  const set = knownSet(asset, rotationRad, flat);
  return Boolean(set && (set.glow || set.blinkOff || set.steam));
}

const GLOW_MAX_ALPHA = 0.3, BLINK_OFF_ALPHA = 0.6, STEAM_ALPHA = 0.7;

/** Draws a model. False when it has none, or when its sprite is not painted yet. */
export function drawArt(ctx: CanvasRenderingContext2D, asset: string, place: ArtDrawing): boolean {
  const { rotationRad, x, y, flat = false, part = "all", motion } = place;
  const set = spriteSet(asset, rotationRad, flat, x, y, place.activityPart);
  if (!set?.body) return false;
  if (part !== "body" && set.shadow) blit(ctx, set.shadow, x, y, place);
  if (part === "ground") return true;
  blit(ctx, set.body, x, y, place);
  if (!motion || !(set.glow || set.blinkOff || set.steam)) return true;
  if (!motion.still) markMoving();
  const at = artClockFrame(motion.tick, motion.phase), before = ctx.globalAlpha;
  if (set.glow) { ctx.globalAlpha = before * GLOW_MAX_ALPHA * glowStrength(at); blit(ctx, set.glow, x, y, place); }
  if (set.blinkOff && !blinkOn(at)) { ctx.globalAlpha = before * BLINK_OFF_ALPHA; blit(ctx, set.blinkOff, x, y, place); }
  if (set.steam) { const steam = steamState(at); ctx.globalAlpha = before * STEAM_ALPHA * steam.alpha; blit(ctx, set.steam, x, y - steam.riseM * place.pxPerM, place); }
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
export function drawSeatFront(ctx: CanvasRenderingContext2D, asset: string, seat: { z: number; y: number }, place: Omit<ArtDrawing, "flat" | "part" | "motion">): void {
  const { rotationRad, x, y } = place, quarter = quarterTurn(rotationRad), key = `${asset}|${quarter}|${seat.z.toFixed(2)}|${seat.y.toFixed(2)}`;
  let front = fronts.get(key);
  if (front === undefined) {
    const id = boxModelFor(asset);
    if (!id) return;
    front = withinBudget("things", () => {
      const grid = artGridOf(id).turned(quarter), sprite = bakeSprite(grid, { only: coversSitter(grid, seat) });
      return sprite.pixels.some(Boolean) ? pictureOnSheet(spritePicture(grid, sprite)) : null;
    });
    if (front === undefined) return;
    fronts.set(key, front);
  }
  if (front) blit(ctx, front, x, y, place);
}

/** The model as a picture of `sizePx` square, for catalog cards. Null when it has none. */
export function artThumbnail(asset: string, sizePx: number, fill: number): string | null {
  const id = boxModelFor(asset);
  if (!id || typeof document === "undefined") return null;
  const grid = sculptedGrid(id), { canvas } = pictureOnCanvas(spritePicture(grid, bakeSprite(grid)));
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

/** Air around a head, as a share of its width. */
const HEAD_AIR = 0.12;
/** Which square of a standing figure shows its head and shoulders: as wide as the figure and its air, from the top. */
export function headSquare(widthPx: number, heightPx: number): { readonly x: number; readonly y: number; readonly side: number } {
  const air = Math.ceil(widthPx * HEAD_AIR), side = Math.min(widthPx, heightPx) + 2 * air;
  return { x: Math.round((widthPx - side) / 2), y: -air, side };
}

/** Head and shoulders of a figure, for faces beside names. Null when there is no model. */
export function artHead(asset: string, sizePx: number): string | null {
  const id = boxModelFor(asset);
  if (!id || typeof document === "undefined") return null;
  const grid = sculptedGrid(id), { canvas } = pictureOnCanvas(spritePicture(grid, bakeSprite(grid))), { x, y, side } = headSquare(canvas.width, canvas.height);
  const card = document.createElement("canvas"), scale = Math.max(1, Math.round(sizePx / side));
  card.width = card.height = side * scale;
  const ctx = card.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvas, -x * scale, -y * scale, canvas.width * scale, canvas.height * scale);
  return card.toDataURL();
}

/** The renderer already ordered its sprites, nearest first. Observe that work without
 * ever opening another frame or resetting its queues. */
export function waitingForArt(sprites: readonly SpriteOrder[]): boolean {
  return threads.usable && sprites.some(order => !sets.has(spriteKey(order)));
}

/** In a standalone worker, or when workers are unsupported, use the very same baker. */
export function* preparePictureArt(sprites: readonly SpriteOrder[]): Generator<void> {
  for (const order of sprites) {
    const key = spriteKey(order);
    if (!sets.has(key)) {
      const pixels = yield* paintSprite(order, true);
      if (!sets.has(key)) sets.set(key, onCanvases(pixels));
      yield;
    }
    if (!sets.get(key)?.body) throw new Error("Missing office sprite");
  }
}
