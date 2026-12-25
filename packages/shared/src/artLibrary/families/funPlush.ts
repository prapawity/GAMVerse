import { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { CORAL, INK, METAL, PAPER, ROSE, TEAL, rgb, tone } from "../materials.js";
import { animalGrid, head, round, type Place, type Radii } from "./funAnimals.js";
import { CHERRY, GOLD, NEON, SNOW, disc, swatch, type Swatch } from "./funParts.js";

// Soft toys and a tin robot. A bear is a round head with two round ears on a round belly, small or very large.

export type PlushFur = Swatch & { pale: Rgb };
export const PLUSH_FURS: readonly PlushFur[] = [
  { ...swatch("honey", "honey", "สีน้ำผึ้ง", "#dd9f5e"), pale: rgb("#ffe9c4") },
  { ...swatch("brown", "brown", "น้ำตาล", "#a8704c"), pale: rgb("#ecc69c") },
  { ...swatch("cream", "cream", "ครีม", "#f6e6cc"), pale: rgb("#fffdf6") },
  { ...swatch("rose", "pink", "ชมพู", "#f0a3b5"), pale: rgb("#ffe3ea") },
  { ...swatch("blue", "blue", "ฟ้า", "#8fb8e8"), pale: rgb("#e4f1ff") },
];

const BEAR = [20, 23, 18] as const,
  BIG = 1.75;
export const TEDDY_SIZE = BEAR;
export const GIANT_TEDDY_SIZE = [Math.round(BEAR[0] * BIG), Math.round(BEAR[1] * BIG), Math.round(BEAR[2] * BIG)] as const;

/** A sitting bear, `size` times the little one: belly, legs with pale soles, arms, head, ears, muzzle and nose. */
function bear(f: PlushFur, size: number): ArtGrid {
  const grid = animalGrid(Math.round(BEAR[0] * size), Math.round(BEAR[1] * size), Math.round(BEAR[2] * size)),
    dark = tone(f.colour, 0.84);
  const part = ([x, y, z]: Place, [rx, ry, rz]: Radii, colour: Rgb) =>
    round(grid, [x * size, y * size, z * size], [rx * size, ry * size, rz * size], colour);
  part([10, 5.6, 7.6], [6, 6.2, 5.4], f.colour);
  part([10, 5.2, 10.8], [3.8, 4.4, 3], f.pale);
  part([10, 3, 1.8], [2, 2, 1.8], f.pale);
  for (const side of [-1, 1]) {
    part([10 + side * 5.4, 2.6, 11], [3, 2.7, 4.4], f.colour);
    part([10 + side * 5.4, 2.6, 15], [2.1, 1.9, 1.2], f.pale);
    part([10 + side * 6.6, 7.6, 9], [2.4, 3.4, 2.6], dark);
    part([10 + side * 5.6, 19.6, 6.6], [3, 3, 1.8], dark);
    part([10 + side * 5.6, 19.4, 7.8], [1.8, 1.8, 1.2], f.pale);
  }
  head(grid, [10 * size, 14.6 * size, 8.4 * size], [7.6 * size, 5.6 * size, 6.4 * size], () => f.colour, "awake", {
    apart: 3.9 * size,
    up: size > 1 ? -0.2 * size : 0.9,
    size: size > 1 ? size * 0.8 : 1,
  });
  part([10, 12.6, 14], [3.4, 2.3, 2], f.pale);
  const nose = Math.round(2 * size);
  return grid.softBox(
    Math.round(10 * size - nose / 2),
    Math.round(13 * size),
    Math.round(15 * size),
    nose,
    nose - 1 || 1,
    nose,
    size > 1 ? 1 : 0,
    INK,
  );
}

const HEART: readonly string[] = [
  " ##   ## ",
  "#oo# ####",
  "#oo######",
  "#########",
  " ####### ",
  "  #####  ",
  "   ###   ",
  "    #    ",
];
/** The little bear holds a big heart in front of its belly. */
export function teddyHeart(f: PlushFur): ArtGrid {
  const grid = bear(f, 1),
    mark = (u: number, v: number) => HEART[HEART.length - 1 - v]?.[u] ?? " ";
  grid.shape(
    6,
    2,
    13,
    9,
    HEART.length,
    3,
    (u, v) => mark(u, v) !== " ",
    (_x, _y, _z, u, v) => (mark(u, v) === "o" ? tone(CHERRY, 1.5) : CHERRY),
  );
  for (const side of [-1, 1]) round(grid, [10 + side * 5.4, 6, 14], [1.9, 2, 2.2], tone(f.colour, 0.84));
  return grid;
}

/** A bear taller than a child, with a big bow. */
export function teddyGiant(f: PlushFur): ArtGrid {
  const grid = bear(f, BIG),
    c = GIANT_TEDDY_SIZE[0] / 2,
    y = 6.4 * BIG,
    z = 12.3 * BIG;
  for (const side of [-1, 1]) round(grid, [c + side * 5, y, z], [4.6, 3.8, 2.6], CHERRY);
  return round(grid, [c, y, z + 1.4], [2.4, 2.6, 2], tone(CHERRY, 0.78));
}

export const BUNNY_SIZE = [22, 33, 19] as const;
/** A plush rabbit sits like a teddy: two long ears, one of them bent, button eyes, a big bow and pink soles. */
export function bunnyPlush(f: PlushFur): ArtGrid {
  const grid = animalGrid(...BUNNY_SIZE),
    c = 11,
    dark = tone(f.colour, 0.84),
    ribbon = f.id === "rose" ? TEAL.colour : CHERRY;
  /** Part of an ear with its pink front. */
  const ear = (x: number, y: number, rx: number, ry: number) =>
    round(grid, [x, y, 6.6], [rx, ry, 2], (dx, dy, dz) =>
      dz > 0 && Math.abs(dx) < rx - 1.3 && Math.abs(dy) < ry - 1.6 ? ROSE.colour : f.colour,
    );
  ear(c - 4, 25, 2.8, 8);
  ear(c + 4, 23, 2.8, 6.4);
  round(grid, [c + 7, 28, 7], [3.8, 2.6, 2.4], dark);

  round(grid, [c, 5, 7], [6.4, 5.8, 5.4], f.colour);
  round(grid, [c, 3, 1.6], [2.4, 2.4, 1.6], SNOW);
  for (const side of [-1, 1]) {
    round(grid, [c + side * 5.4, 2.6, 12], [3, 2.7, 4.8], f.colour);
    round(grid, [c + side * 5.4, 2.6, 16.2], [2.2, 2, 1.4], ROSE.colour);
    round(grid, [c + side * 7, 7, 9], [2.6, 3.4, 2.6], dark);
  }
  head(grid, [c, 14.6, 8], [7.6, 5.6, 6.4], () => f.colour, "awake", { apart: 3.6, up: 0.8, size: 0.75 });
  round(grid, [c, 12.6, 13.4], [3.2, 2.1, 1.9], f.pale);
  grid.box(c - 1, 13, 14, 2, 2, 2, ROSE.colour);
  // The bow under its chin.
  for (const side of [-1, 1]) round(grid, [c + side * 3.8, 7.6, 13], [3.2, 2.8, 1.8], ribbon);
  return round(grid, [c, 7.6, 14], [1.6, 1.8, 1.6], tone(ribbon, 0.7));
}

export const ROBOT_SIZE = [30, 35, 14] as const;
/** The key that winds the toy up: a stem out of its side and two rings, turned to the viewer. */
function windUpKey(grid: ArtGrid, x: number, y: number, z: number): void {
  grid.box(x, y - 1, z, 4, 3, 3, GOLD);
  // Taller than wide: the 2D view makes upright rings lower.
  for (const bottom of [y - 9, y + 2])
    grid.shape(
      x + 2,
      bottom,
      z,
      10,
      11,
      2,
      (u, v) => {
        const far = Math.hypot((u - 4.5) / 5, (v - 5) / 5.6);
        return far <= 1 && far > 0.5;
      },
      GOLD,
    );
}
/** A tin robot: a square head with two round eyes and an aerial, a red button on its chest, a big key at its side. */
export function robotToy(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(...ROBOT_SIZE, 0.92),
    tin = tone(METAL, 1.2),
    dark = tone(colour, 0.7),
    middle = 9;
  for (const x of [3, 10]) grid.box(x, 0, 3, 5, 3, 8, INK).box(x + 1, 3, 4, 3, 2, 4, METAL);
  grid
    .softBox(3, 4, 3, 12, 11, 8, 1, colour)
    .box(5, 6, 11, 8, 6, 1, PAPER)
    .box(middle - 2, 7, 12, 4, 4, 1, colour === CORAL.colour ? TEAL.colour : CHERRY);
  for (const x of [0, 15]) grid.softBox(x, 5, 5, 3, 10, 4, 1, dark).box(x, 3, 5, 3, 3, 4, METAL);
  windUpKey(grid, 18, 10, 6);

  grid.softBox(1, 15, 2, 16, 12, 9, 1, tin).box(2, 16, 11, 14, 10, 1, rgb("#2f3158"));
  for (const x of [middle - 3.5, middle + 3.5]) {
    disc(grid, x, 22, 12, 1, 2.7, NEON.yellow);
    grid.box(x - 0.5, 21, 13, 2, 2, 1, INK);
  }
  grid.box(middle - 3, 17, 12, 6, 1, 1, SNOW);
  for (const x of [0, 16]) grid.box(x, 19, 5, 2, 4, 4, dark);
  return grid.box(middle - 1, 27, 6, 2, 4, 2, METAL).ball(middle, 32, 7, 2.8, 2.6, 2.6, CHERRY);
}
