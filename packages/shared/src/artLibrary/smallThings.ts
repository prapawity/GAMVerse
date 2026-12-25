import { ART_EFFECT, ArtGrid } from "../voxelArt/artGrid.js";
import type { Rgb } from "../voxelArt/artColour.js";
import { CORAL, INK, LAMP_LIGHT, LEAVES, METAL, MUSTARD, NAVY, PAPER, PLUM, TEAL, foliage, rgb, screen } from "./materials.js";

// Small models that dress desks, tables and shelves. Use them with `grid.add(thing, x, y, z)`.

const COFFEE = rgb("#5b3524");

export const mug = (colour: Rgb) => new ArtGrid(5, 5, 4)
  .cylinder(2, 0, 2, 2, 4, colour)
  .box(1, 3, 1, 2, 1, 2, COFFEE)
  .box(4, 1, 1, 1, 2, 1, colour);

/** Three lying books; `seed` changes their colours. */
export function bookPile(seed = 0): ArtGrid {
  const covers = [CORAL, NAVY, MUSTARD, TEAL, PLUM].map((f) => f.colour), pile = new ArtGrid(10, 7, 8);
  for (let i = 0; i < 3; i += 1) {
    const inset = i % 2, front = 6 - inset;
    pile.box(inset, i * 2, inset, 9 - i, 2, 7 - inset, (_x, y, _z, _u, _v, w) => (y % 2 === 0 && w === front ? PAPER : covers[(seed + i) % covers.length]!));
  }
  return pile;
}

/** A small plant in a pot: upright leaves (0) or a round cushion (1). */
export function pottedSprout(pot: Rgb, shape: 0 | 1 = 0): ArtGrid {
  const plant = new ArtGrid(9, 12, 9).cylinder(4.5, 0, 4.5, 3, 4, pot, 0, 3.6);
  if (shape === 1) return plant.ball(4.5, 7.5, 4.5, 4, 3.6, 4, foliage());
  const leaves: readonly [x: number, z: number, height: number, tone: number][] = [[4, 4, 7, 1], [2, 4, 5, 0], [6, 3, 6, 2], [3, 6, 4, 2], [5, 6, 5, 0]];
  for (const [x, z, height, tone] of leaves) plant.box(x, 4, z, 1, height, 1, LEAVES[tone]!);
  return plant;
}

const PRINT = rgb("#b9c0d4");
export const paperSheet = () => new ArtGrid(8, 1, 10).box(0, 0, 0, 8, 1, 10, (_x, _y, z, u) => (z % 2 === 1 && u > 0 && u < 6 ? PRINT : PAPER));

const KEYCAP = rgb("#f2f3f8"), KEY_GAP = rgb("#cfd4e2");
export const keyboard = () => new ArtGrid(16, 1, 6).roundTop(0, 0, 0, 16, 1, 6, 1, (x, _y, z) => (x % 2 === 1 && z % 2 === 1 && x < 15 && z < 5 ? KEY_GAP : KEYCAP));
export const mouse = () => new ArtGrid(3, 1, 4).roundTop(0, 0, 0, 3, 1, 4, 1, PAPER);

export const deskLamp = (shade: Rgb) => new ArtGrid(10, 18, 9)
  .cylinder(4, 0, 5, 3, 1, INK).box(4, 1, 5, 1, 11, 1, INK).box(4, 11, 3, 1, 1, 3, INK)
  .cylinder(5, 12, 4, 4, 4, shade, 0, 2.2)
  .cylinder(5, 11, 4, 3, 1, LAMP_LIGHT, ART_EFFECT.glow);

/** A monitor on its foot; `picture` picks what it shows (materials.ts, SCREENS). */
export const monitor = (picture = 0, width = 20) => new ArtGrid(width, 19, 7)
  .roundTop(width / 2 - 4, 0, 1, 8, 1, 6, 2, METAL).box(width / 2 - 1, 1, 2, 2, 6, 2, METAL)
  .softBox(0, 5, 3, width, 14, 2, 1, INK)
  .box(1, 6, 5, width - 2, 12, 1, screen(picture), ART_EFFECT.glow);

export const laptop = (picture = 0) => new ArtGrid(14, 10, 11)
  .box(0, 0, 2, 14, 1, 9, (_x, _y, z, u) => (z > 3 && z < 8 && u > 1 && u < 12 && u % 2 === 1 ? INK : METAL))
  .box(0, 1, 1, 14, 9, 1, METAL)
  .box(1, 1, 2, 12, 8, 1, screen(picture), ART_EFFECT.glow);
