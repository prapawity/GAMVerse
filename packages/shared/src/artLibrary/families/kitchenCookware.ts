import { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { HONEY, INK, rgb, tone } from "../materials.js";
import { EGG_WHITE, LEAF_DARK, RED, STEEL_DARK, YOLK, oval, rounded, steam } from "./kitchenParts.js";

// Pots and pans.

const TOMATO_SOUP = rgb("#e8703a");

/** An enamel pot with two ears: open with soup and steam, or closed with its lid. */
export function cookingPot(colour: Rgb, open: boolean): ArtGrid {
  const grid = new ArtGrid(20, open ? 18 : 14, 13),
    rim = 9,
    cx = 10,
    cz = 6.5;
  oval(grid, cx, 0, cz, 7, 5.5, 1, tone(colour, 0.7));
  oval(grid, cx, 1, cz, 8, 6.5, rim - 1, rounded(colour, 16));
  for (const x of [0, 17]) grid.box(x, 5, 5, 3, 3, 4, INK);
  if (open) {
    oval(grid, cx, rim - 1, cz, 7, 5.5, 1, TOMATO_SOUP);
    for (const [x, z] of [
      [5, 5], [9, 9], [11, 3],
    ] as const)
      grid.box(x, rim - 1, z, 3, 1, 2, x === 9 ? LEAF_DARK : tone(TOMATO_SOUP, 1.35));
    grid.bar(12, rim, 6, 16, rim + 7, 3, 2, HONEY.colour);
    steam(grid, 7, rim + 2, 7, 6);
    return grid;
  }
  oval(grid, cx, rim, cz, 8, 6.5, 1, STEEL_DARK);
  oval(grid, cx, rim + 1, cz, 7, 5.5, 1, tone(colour, 1.15));
  oval(grid, cx, rim + 2, cz, 4, 3, 1, tone(colour, 1.25));
  return grid.box(8, rim + 3, 5, 4, 2, 3, INK);
}

/** A pan with its handle toward the viewer; in use it holds two fried eggs. */
export function fryingPan(eggs: boolean): ArtGrid {
  const grid = new ArtGrid(16, 5, 17).cylinder(8, 0, 7, 6.6, 3, INK, 0, 7).cylinder(8, 2, 7, 5.8, 1, tone(INK, 1.12));
  grid.box(7, 2, 13, 3, 2, 4, HONEY.colour).box(7, 2, 13, 3, 2, 1, STEEL_DARK);
  if (!eggs) return grid;
  for (const [x, z] of [
    [5.5, 5.5], [10, 8.5],
  ] as const)
    grid.cylinder(x, 3, z, 3.1, 1, EGG_WHITE).cylinder(x, 4, z, 1.4, 1, YOLK);
  return grid.set(9, 3, 3, RED).set(4, 3, 10, LEAF_DARK);
}
