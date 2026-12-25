import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtFinish } from "../artModelTypes.js";
import {
  CORAL, DARKWOOD, HONEY, LEAVES, MOSS, MUSTARD, NAVY, PLUM, ROSE, SLATE, TEAL, WALNUT, WHITEWOOD, noise, rgb, tone,
} from "../materials.js";
import type { Painting } from "./wallsPainting.js";

// What the wall models share: the light they are painted in, finishes of their own, and picture frames.

/** Wall things face the viewer squarely, so they get more light than furniture; otherwise every painting looks dull. */
export const WALL_LIGHT = 0.9;
export const wallGrid = (w: number, h: number, d: number) => new ArtGrid(w, h, d, WALL_LIGHT);

export type ColourFinish = ArtFinish & { colour: Rgb };
export const colourFinish = (id: string, en: string, th: string, hex: string): ColourFinish => ({
  id,
  name: { en, th },
  swatch: rgb(hex),
  colour: rgb(hex),
});

export const GOLD = colourFinish("gold", "gold", "ทอง", "#e8b64a");
export const BLACK = colourFinish("black", "black", "ดำ", "#3a3346");
export const BRASS: Rgb = rgb("#e0ad4e");
export const SOIL: Rgb = rgb("#6b4636");
export const WHITE: Rgb = rgb("#fffaf0");

export const FRAMES = [HONEY, WALNUT, WHITEWOOD, DARKWOOD, GOLD] as const;
export const WINDOW_FRAMES = [WHITEWOOD, HONEY, DARKWOOD] as const;
/** The bright colours for party things and small parts, in an order that looks good side by side. */
export const PARTY: readonly Rgb[] = [CORAL, MUSTARD, TEAL, ROSE, NAVY, MOSS, PLUM].map((f) => f.colour);
export const [LEAF_MID, LEAF_LIGHT, LEAF_PALE, LEAF_DARK] = LEAVES as readonly [Rgb, Rgb, Rgb, Rgb];
export const STEEL: Rgb = rgb("#c3cadb");
export const SHADOW_GREY: Rgb = SLATE.colour;

/**
 * Leaves of a plant between two heights: light above, dark below, in clumps of three cubes. Calmer than the shared
 * `foliage`, which has too many small specks for a plant this size.
 */
export function leafy(low: number, high: number): ArtPaint {
  const tones = [LEAF_DARK, LEAF_MID, LEAF_LIGHT, LEAF_PALE];
  return (x, y, z) => {
    const clump = noise(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3)),
      height = ((y - low) / Math.max(1, high - low)) * 2.4 + clump * 1.3;
    return tones[Math.max(0, Math.min(3, Math.floor(height)))]!;
  };
}

/** How far below the middle of a round thing a cube appears in the 2D view, which looks down on it: up is less. */
export const seenBelow = (dy: number, dz: number): number => dz - dy * 0.75;

/** Width of a picture frame, and how far it stands out from the wall. */
export const FRAME_EDGE = 3;
export const FRAME_DEPTH = 3;

/** A ring of frame wood: light along the top and left edge, a dark line inside, so that it looks bevelled. */
export function frameRing(
  grid: ArtGrid,
  x: number,
  y: number,
  w: number,
  h: number,
  depth: number,
  colour: Rgb,
  edge = FRAME_EDGE,
): ArtGrid {
  return grid.shape(
    x,
    y,
    0,
    w,
    h,
    depth,
    (u, v) => u < edge || v < edge || u >= w - edge || v >= h - edge,
    (_x, _y, _z, u, v) => {
      const fromEdge = Math.min(u, v, w - 1 - u, h - 1 - v);
      if (fromEdge === edge - 1) return tone(colour, 0.74);
      const lit = Math.min(u, h - 1 - v) === fromEdge;
      return fromEdge === 0 ? tone(colour, lit ? 1.12 : 0.88) : colour;
    },
  );
}

/** A painting behind a frame. The canvas must start at FRAME_EDGE, like `framedCanvas` in wallsPictures.ts. */
export function framed(art: Painting, frame: Rgb): ArtGrid {
  const w = art.w + FRAME_EDGE * 2,
    h = art.h + FRAME_EDGE * 2;
  const grid = wallGrid(w, h, FRAME_DEPTH).box(FRAME_EDGE, FRAME_EDGE, 0, art.w, art.h, 2, art.paint());
  return frameRing(grid, 0, 0, w, h, FRAME_DEPTH, frame);
}
