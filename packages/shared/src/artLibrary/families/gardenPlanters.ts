import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, HONEY, MUSTARD, PAPER, TEAL, WALNUT, WOODS, noise, rgb, tone, wood } from "../materials.js";
import {
  BLUE_GREEN, DEEP_GREEN, FRESH_GREEN, GREEN, OLIVE_GREEN, POTS, RED_LEAF, SOIL, TERRACOTTA_POT,
  archingLeaf, boxPot, flower, leafClump, looseEar, paintFlower, ribbed, trimmed, type LeafTones, type PotFinish,
} from "./gardenParts.js";
import { smallPlants } from "./gardenSmall.js";

// Long planters, room dividers with plants, green walls and vegetable beds.

const WHITE_FLOWER = rgb("#fff7ee"), PINK_FLOWER = rgb("#ff9cc0"), YELLOW_FLOWER = rgb("#ffd75e");

/** A wooden trough with a frame around its rim and soil inside. */
function trough(grid: ArtGrid, x: number, y: number, z: number, w: number, h: number, d: number, colour: Rgb): void {
  const rim = tone(colour, 1.1);
  grid
    .box(x, y, z + 1, w, h - 2, d - 2, wood(colour, 6))
    .box(x, y + h - 2, z, w, 2, d, rim)
    .box(x + 2, y + h - 1, z + 2, w - 4, 1, d - 4, null)
    .box(x + 2, y + h - 2, z + 2, w - 4, 1, d - 4, SOIL);
  for (const side of [x, x + w - 3]) grid.box(side, y, z, 3, h - 2, d, wood(tone(colour, 0.86), 4, "y"));
}

const PINK_BLOSSOM = { petal: PINK_FLOWER, heart: YELLOW_FLOWER }, WHITE_BLOSSOM = { petal: WHITE_FLOWER, heart: MUSTARD.colour };
/** Where the open flowers of a small bush lie, seen from its middle. */
const BUSH_FLOWERS = [[-4, -1], [3, -3], [1, 3]] as const;
/** One of several plants that follow each other along a planter; close enough to touch the next one. */
function rowPlant(grid: ArtGrid, kind: number, x: number, y: number, z: number): void {
  const bush = (palette: LeafTones, height: number) => leafClump(grid, x, y + height * 0.45, z, 7.4, height * 0.62, 7, palette);
  switch (kind % 6) {
    case 0:
      bush(GREEN, 9);
      for (const [dx, dz] of BUSH_FLOWERS) paintFlower(grid, x + dx, z + dz, "small", PINK_BLOSSOM);
      break;
    case 1:
      for (let i = 0; i < 6; i += 1) {
        archingLeaf(grid, {
          from: [x, y - 1, z],
          angle: i * 1.047 + 0.3,
          reach: 8,
          rise: 17,
          droop: 9,
          half: 1.8,
          rung: 2,
          paint: ribbed(FRESH_GREEN),
        });
      }
      break;
    case 2:
      bush(FRESH_GREEN, 8);
      break;
    case 3:
      for (const [dx, dz, h] of [
        [-5, 1, 13], [-1, -2, 18], [3, 0, 14], [-2, 4, 9], [2, 4, 8],
      ] as const) {
        const halves = [rgb("#f0ea8a"), GREEN[2], DEEP_GREEN[1]];
        grid
          .box(x + dx, y - 1, z + dz, 3, h, 2, (_x, _y, _z, u) => halves[u]!)
          .box(x + dx, y - 1 + h, z + dz, 1, 2, 2, halves[0]!);
      }
      break;
    case 4:
      bush(OLIVE_GREEN, 6);
      for (const [dx, dz, h] of [
        [-5, 0, 7], [-1, -4, 10], [3, -1, 8], [-2, 3, 5], [5, 3, 5],
      ] as const) {
        grid
          .box(x + dx, y + 2, z + dz, 1, h - 2, 1, OLIVE_GREEN[1])
          .box(x + dx - 1, y + h, z + dz, 2, 6, 2, (_x, _y, _z, u) => rgb(u ? "#7f5fd0" : "#b79bea"))
          .box(x + dx - 1, y + h + 6, z + dz, 1, 2, 1, rgb("#c9b2f2"));
      }
      break;
    default:
      bush(DEEP_GREEN, 10);
      for (const [dx, dz] of BUSH_FLOWERS) paintFlower(grid, x + dx, z + dz, "small", WHITE_BLOSSOM);
  }
}

/** `order` names the plants from left to right. */
function longPlanter(colour: Rgb, order: readonly number[]): ArtGrid {
  const planter = new ArtGrid(64, 36, 18), first = 8, apart = 12;
  trough(planter, 0, 0, 1, 64, 14, 16, colour);
  order.forEach((kind, i) => rowPlant(planter, kind, first + i * apart, 13, 9));
  return trimmed(planter);
}

/** A square box with a clipped ball on a stem and small flowers at its foot. */
function topiaryPlanter(look: PotFinish): ArtGrid {
  const planter = new ArtGrid(30, 72, 30),
    c = 15;
  boxPot(planter, 4, 4, 22, 22, 17, look);
  planter.box(3, 14, 3, 24, 3, 24, (x, _y, z) => (x < 5 || z < 5 || x > 24 || z > 24 ? tone(look.colour, 1.14) : null));
  planter.bar(c, 15, c, c, 42, c, 4, wood(WALNUT.colour, 4, "y"));
  leafClump(planter, c, 48, c, 12, 9, 11, GREEN);
  leafClump(planter, c, 63, c, 7, 5, 6, GREEN);
  for (const [x, z, look5] of [
    [8, 9, WHITE_BLOSSOM], [21, 9, PINK_BLOSSOM], [8, 21, PINK_BLOSSOM], [21, 21, PINK_BLOSSOM], [15, 22, WHITE_BLOSSOM],
  ] as const) {
    planter.box(x - 1, 15, z - 1, 3, 3, 3, FRESH_GREEN[1]);
    flower(planter, x, 18, z, "small", look5);
  }
  return trimmed(planter);
}

const PLUME_TONES: LeafTones = [rgb("#c79a5e"), rgb("#e0b878"), rgb("#f3d9a2"), rgb("#fff0cf")];
/** Broad arching blades in a square box; above them four slim feathery plumes that lean outward. */
function grassPlanter(look: PotFinish): ArtGrid {
  const planter = new ArtGrid(64, 72, 44),
    c = 32,
    cz = 22;
  boxPot(planter, c - 11, 11, 22, 22, 16, look);
  for (const [x, y, z, lean] of [
    [19, 32, 22, -9], [28, 40, 17, -4], [37, 38, 18, 5], [45, 30, 22, 9],
  ] as const) {
    planter.bar(c, 15, cz, x, y, z, 2, OLIVE_GREEN[1]);
    looseEar(planter, x, y, z, lean, 7, PLUME_TONES);
  }
  for (let i = 0; i < 10; i += 1) {
    archingLeaf(planter, {
      from: [c, 15, cz],
      angle: (i / 10) * Math.PI * 2 + 0.3,
      reach: 17,
      rise: 24 - (i % 2) * 6,
      droop: 18,
      half: 2,
      rung: 2,
      paint: ribbed(i % 2 ? GREEN : FRESH_GREEN),
    });
  }
  return trimmed(planter);
}

/** Room divider: open shelves with books, baskets and small plants, and a green top. Both sides are fronts. */
function planterDivider(colour: Rgb): ArtGrid {
  const w = 66, d = 18, divider = new ArtGrid(w, 60, d), dark = tone(colour, 0.84);
  divider.box(0, 0, 1, w, 3, d - 2, dark).box(0, 20, 0, w, 2, d, wood(colour, 6));
  for (const x of [0, 21, 42, w - 3]) divider.box(x, 0, 0, 3, 40, d, wood(colour, 5, "y"));
  trough(divider, 0, 36, 0, w, 11, d, colour);
  [0, 1, 5, 4, 0].forEach((kind, i) => rowPlant(divider, kind, 9 + i * 12, 46, 9));
  // Lower row: a basket, a pot, books. Upper row: books, a lamp-like vase, a cactus.
  divider.softBox(4, 3, 3, 16, 10, 12, 2, (x, y) => (((x >> 1) + (y >> 1)) % 2 ? rgb("#d6a35f") : rgb("#b98246")));
  books(divider, 46, 3, 5, 15, 1);
  divider.softBox(27, 3, 5, 9, 6, 9, 2, TERRACOTTA_POT.colour);
  leafClump(divider, 31.5, 12, 10.5, 7, 4.5, 6, FRESH_GREEN);
  books(divider, 4, 22, 5, 9, 4);
  divider.add(smallPlants.happy(POTS[4]!), 27, 22, 3);
  return divider.softBox(48, 22, 5, 9, 8, 9, 3, TEAL.colour).cylinder(52.5, 29, 9.5, 2, 3, tone(TEAL.colour, 1.1));
}
/** Standing books, each with its own height and colour; the last one leans. */
function books(grid: ArtGrid, x: number, y: number, z: number, w: number, seed: number): void {
  const covers = [CORAL.colour, rgb("#46569c"), MUSTARD.colour, TEAL.colour, rgb("#8d62b8"), PAPER];
  for (let u = 0; u + 2 < w; u += 3) {
    grid.box(x + u, y, z, 3, 9 + ((u * 5 + seed) % 4), 8, (px, py) =>
      px === x + u + 2
        ? tone(covers[(u + seed) % covers.length]!, 0.8)
        : py === y + 6
          ? PAPER
          : covers[(u + seed) % covers.length]!,
    );
  }
}

/** What grows on a living wall, in the order of its plants from left to right and bottom to top. */
const WALL_PLANTS: readonly { palette: LeafTones; blossom?: Rgb }[] = [
  { palette: GREEN }, { palette: FRESH_GREEN, blossom: WHITE_FLOWER }, { palette: RED_LEAF },
  { palette: GREEN, blossom: PINK_FLOWER }, { palette: FRESH_GREEN }, { palette: BLUE_GREEN },
  { palette: GREEN, blossom: YELLOW_FLOWER },
];
const PLANT_APART = 13;
/** One round plant that grows out of the wall toward `way`: a broad ring of leaves, a lighter heap on it, perhaps a flower. */
function wallPlant(
  grid: ArtGrid,
  cx: number,
  cy: number,
  z: number,
  way: 1 | -1,
  radius: number,
  { palette, blossom }: (typeof WALL_PLANTS)[number],
): void {
  const layer = (r: number, from: number, thick: number, paint: (dx: number, dy: number) => Rgb) => {
    const reach = Math.ceil(r);
    grid.shape(
      cx - reach,
      cy - reach,
      way > 0 ? z + from : z - from - thick + 1,
      reach * 2 + 1,
      reach * 2 + 1,
      thick,
      null,
      (x, y) => {
        const dx = x - cx,
          dy = y - cy,
          tongue = Math.abs(Math.cos(Math.atan2(dy, dx) * 2.5 + cx));
        return Math.hypot(dx, dy) > r * (0.8 + tongue * 0.24) ? null : paint(dx, dy);
      },
    );
  };
  layer(radius, 0, 2, (_dx, dy) => palette[dy > radius * 0.3 ? 2 : 1]);
  layer(radius * 0.58, 2, 2, (dx, dy) => palette[dy >= 0 && dx <= 1 ? 3 : 2]);
  if (blossom) layer(2.4, 4, 1, (dx, dy) => (dx === 0 && dy === 0 ? MUSTARD.colour : blossom));
}
/** Sets plants in loose rows on a dark board at `z`, with the board showing between them. */
function livingWall(grid: ArtGrid, x0: number, y0: number, z: number, w: number, h: number, way: 1 | -1): void {
  const rows = Math.floor(h / PLANT_APART),
    columns = Math.floor(w / PLANT_APART);
  for (let row = 0; row < rows; row += 1)
    for (let column = 0; column < columns; column += 1) {
      const kind = WALL_PLANTS[(column + row * 3) % WALL_PLANTS.length]!,
        shift = row % 2 ? 2 : -2,
        bump = noise(column, row, 7);
      const cx = x0 + Math.round((column + 0.5) * (w / columns)) + shift,
        cy = y0 + Math.round((row + 0.5) * (h / rows) + bump * 2 - 1);
      wallPlant(grid, cx, cy, z, way, 5 + bump * 1.4, kind);
    }
}
/** A vine that hangs down from (x, y) in front of a wall, a small leaf to the left and to the right in turn. */
function wallVine(grid: ArtGrid, x: number, y: number, z: number, length: number): void {
  grid.box(x, y - length, z, 1, length, 1, FRESH_GREEN[0]);
  for (let k = 0; k < length - 3; k += 4) grid.box(x + (k % 8 ? 1 : -3), y - k - 3, z, 3, 3, 2, FRESH_GREEN[k % 8 ? 2 : 3]);
}

/** Thick leaves over a whole board: patches of three greens that overlap, so that no earth and no rows are to be seen. */
function leafyWall(grid: ArtGrid, x0: number, y0: number, w: number, h: number, z: number): void {
  const greens = [GREEN, FRESH_GREEN, DEEP_GREEN, GREEN, BLUE_GREEN];
  for (let row = 0; row * 11 < h; row += 1) for (let column = 0; column * 16 < w + 6; column += 1) {
    const at = noise(column, row, 3), x = x0 + column * 16 + (row % 2) * 8, y = y0 + 5 + row * 11;
    leafClump(grid, Math.min(x, x0 + w - 3), y, z, 10, 6.5, 5 + at * 2, greens[Math.floor(at * greens.length)]!);
  }
}
/** A trail of leaves that falls from (x, y) and leaves the wall: light heart leaves left and right of a stem. */
function longTrail(grid: ArtGrid, x: number, y: number, z: number, length: number): void {
  for (let k = 0; k < length; k += 5) {
    const side = (k / 5) % 2 ? 1 : -4;
    grid.box(x + side, y - k - 5, z, 4, 5, 2, FRESH_GREEN[k % 10 ? 3 : 2]).box(x, y - k - 5, z, 1, 5, 2, FRESH_GREEN[1]);
  }
}
const SCREEN_FOOT = 20;
/** Living wall on two legs with broad feet: leaves cover it to its edges, trails hang over the frame and into the gap below. */
function greenWallScreen(colour: Rgb): ArtGrid {
  const w = 68, high = 74, screen = new ArtGrid(w, high + 6, 30), post = wood(colour, 5, "y"), middle = 11;
  for (const x of [0, w - 5]) screen.box(x, 0, 1, 5, 4, 20, tone(colour, 0.84)).box(x, 4, middle - 3, 5, high - 8, 6, post);
  screen.box(5, SCREEN_FOOT, middle - 2, w - 10, 4, 4, tone(colour, 0.9))
    .box(5, SCREEN_FOOT + 4, middle - 1, w - 10, 48, 2, DEEP_GREEN[0]);
  leafyWall(screen, 9, SCREEN_FOOT + 2, w - 18, 44, middle);
  screen.box(0, high - 4, middle - 5, w, 4, 10, wood(colour, 9));
  for (const [x, y, length] of [[12, 34, 25], [22, 30, 15], [35, 32, 25], [47, 30, 10], [56, 36, 30]] as const) {
    longTrail(screen, x, y, middle + 5, length);
    if (length > 20) longTrail(screen, x + 3, y, middle - 8, length - 10);
  }
  // Two plants grow over the top beam.
  for (const [x, length] of [[14, 20], [49, 15]] as const) {
    for (const angle of [0.2, 1.1, 2, 2.9]) {
      archingLeaf(screen, {
        from: [x, high, middle], angle, reach: 13, rise: 6, droop: 12, half: 3.4, rung: 2, paint: ribbed(FRESH_GREEN),
      });
    }
    longTrail(screen, x + 2, high - 3, middle + 6, length);
  }
  for (const [x, y, petal] of [
    [24, 56, PINK_FLOWER], [39, 48, WHITE_FLOWER], [31, 38, YELLOW_FLOWER], [54, 58, PINK_FLOWER],
  ] as const) wallBlossom(screen, x, y, petal);
  return trimmed(screen);
}
/** One open flower on the leaves of a wall, five cubes wide, on its front. */
function wallBlossom(grid: ArtGrid, x: number, y: number, petal: Rgb): void {
  let z = grid.nz - 2;
  while (z > 0 && !grid.at(x, y, z)) z -= 1;
  grid.box(x - 3, y - 3, z + 1, 6, 7, 1, (_x, _y, _z, u, v) => {
    const far = Math.hypot(u - 2.5, (v - 3) * 0.8);
    return far > 3 ? null : far < 1 ? MUSTARD.colour : petal;
  });
}

function greenWallPanel(colour: Rgb): ArtGrid {
  const w = 62, h = 40, panel = new ArtGrid(w, h, 7);
  panel.box(0, 0, 0, w, h, 4, wood(colour, 9)).box(3, 3, 3, w - 6, h - 6, 1, DEEP_GREEN[0]);
  livingWall(panel, 3, 3, 3, w - 6, h - 6, 1);
  // Two vines that leave the frame.
  wallVine(panel, 16, 24, 5, 24);
  wallVine(panel, 47, 16, 5, 16);
  return panel;
}

/** A raised bed: tomatoes on sticks, cabbages, carrots and lettuce, with name signs. */
function vegetableBed(colour: Rgb): ArtGrid {
  const w = 72,
    d = 36,
    bed = new ArtGrid(w, 42, d),
    soilTop = 12;
  bed
    .box(0, 0, 0, w, soilTop, 2, wood(colour, 6, "x"))
    .box(0, 0, d - 2, w, soilTop, 2, plank(colour))
    .box(0, 0, 2, 2, soilTop, d - 4, plank(colour))
    .box(w - 2, 0, 2, 2, soilTop, d - 4, plank(colour));
  for (const x of [0, w - 4]) for (const z of [0, d - 4]) bed.box(x, 0, z, 4, soilTop + 2, 4, tone(colour, 0.84));
  bed.box(2, 0, 2, w - 4, soilTop - 1, d - 4, (x, _y, z) =>
    (z - 2) % 11 === 9 ? rgb("#4a2f28") : noise(x, z, 9) > 0.8 ? rgb("#7d5540") : rgb("#5a3b2e"),
  );
  for (const x of [9, 21, 33]) tomato(bed, x, soilTop - 1, 8);
  for (const [x, z] of [
    [46, 9], [59, 9], [53, 19], [65, 19],
  ] as const)
    cabbage(bed, x, soilTop, z);
  for (const x of [7, 14, 21, 28, 35]) carrot(bed, x, soilTop - 1, 27);
  for (const x of [46, 57]) leafClump(bed, x, soilTop + 1, 28, 5, 4, 4.6, RED_LETTUCE);
  bed
    .box(40, soilTop - 2, 31, 1, 7, 1, HONEY.colour)
    .box(37, soilTop + 3, 32, 7, 5, 1, (x, y) => ((x - 40) ** 2 + (y - 17) ** 2 < 3 ? CORAL.colour : PAPER));
  return trimmed(bed);
}
/** Boards of the bed, one above the other, on all four sides. */
const plank =
  (colour: Rgb): ArtPaint =>
  (x, y, z) =>
    y % 6 === 5 ? tone(colour, 0.82) : noise((x + z) >> 3, y, 5) > 0.84 ? tone(colour, 0.94) : colour;
const RED_LETTUCE: LeafTones = [rgb("#6d8f3f"), rgb("#8fb54a"), rgb("#b0567a"), rgb("#d2809c")];
function tomato(grid: ArtGrid, x: number, y: number, z: number): void {
  grid.box(x, y, z, 1, 28, 1, HONEY.colour);
  leafClump(grid, x + 0.5, y + 8, z + 0.5, 5, 7, 5, GREEN);
  leafClump(grid, x + 0.5, y + 18, z + 0.5, 4, 6, 4, GREEN);
  for (const [dx, dy, dz] of [[-3, 6, 4], [2, 9, 4], [-1, 14, 4], [3, 17, 2], [-4, 11, 1], [1, 4, -5], [-3, 12, -4]] as const) {
    grid.box(x + dx, y + dy, z + dz, 3, 3, 2, (_x, py) => (py === y + dy + 2 ? rgb("#ff8a66") : rgb("#e4413c")));
  }
}
function cabbage(grid: ArtGrid, x: number, y: number, z: number): void {
  grid.cylinder(x, y, z, 5.6, 1, (px, _y, pz) => ((px + pz) % 4 === 0 ? BLUE_GREEN[3] : BLUE_GREEN[1]))
    .cylinder(x, y + 1, z, 4.6, 2, (px, _y, pz) => ((px * 2 + pz) % 5 === 0 ? BLUE_GREEN[3] : BLUE_GREEN[2]));
  grid.ball(x, y + 4, z, 3.4, 2.8, 3.4, (px, _py, pz) => ((px + pz) % 3 === 0 ? FRESH_GREEN[3] : FRESH_GREEN[2]));
}
function carrot(grid: ArtGrid, x: number, y: number, z: number): void {
  grid.box(x - 1, y, z - 1, 3, 2, 3, rgb("#ff8f3c"));
  for (const [dx, dz, h] of [[0, 0, 8], [-2, 0, 6], [2, 0, 6], [0, 2, 5], [0, -2, 6]] as const) {
    grid.box(x + dx, y + 2, z + dz, 1, h, 1, FRESH_GREEN[1]).box(x + dx - 1, y + h, z + dz, 3, 1, 1, FRESH_GREEN[2]);
  }
}

/** Window box with three kitchen herbs that look different, each behind its name tag. */
function herbBox(colour: Rgb): ArtGrid {
  const box = new ArtGrid(46, 28, 17),
    z = 8;
  trough(box, 0, 0, 1, 46, 9, 15, colour);
  leafClump(box, 9, 11, z, 7, 4, 6.4, FRESH_GREEN);
  // Chives: upright stalks with round purple flowers.
  for (const [x, h] of [
    [18, 10], [21, 14], [24, 11], [27, 13],
  ] as const) {
    box
      .box(x, 8, z - 1, 1, h - 2, 2, GREEN[2])
      .softBox(x - 1, 6 + h, z - 2, 3, 3, 3, 1, (_x, _y, _z, u) => rgb(u < 2 ? "#c9a5ef" : "#9468d8"));
  }
  leafClump(box, 37, 11, z, 7, 4, 6.4, DEEP_GREEN);
  for (const [x, petal] of [
    [6, CORAL.colour], [20, rgb("#8f5fe0")], [34, TEAL.colour],
  ] as const) {
    box.box(x, 3, 16, 7, 5, 1, (_x, y, _z, u) => (y === 5 && u > 1 && u < 5 ? petal : PAPER));
  }
  return trimmed(box);
}

const PLANTER_WORDS = ["planter", "box", "divider", "กระบะ", "ต้นไม้"];

const longPlanters = (model: string, name: LocalText, size: ArtModelDef["size"], order: readonly number[]) =>
  inFinishes(WOODS, ({ colour }) => ({
    model,
    name,
    category: "plants",
    search: PLANTER_WORDS,
    size,
    solid: true,
    build: () => longPlanter(colour, order),
  }));

export const PLANTER_MODELS: readonly ArtModelDef[] = [
  ...longPlanters(
    "planter-long-mixed",
    { en: "Long planter, mixed", th: "กระบะต้นไม้ยาว หลากชนิด" }, [64, 32, 16], [2, 0, 3, 5, 1],
  ),
  ...longPlanters(
    "planter-long-lavender",
    { en: "Long planter, lavender", th: "กระบะต้นไม้ยาว ลาเวนเดอร์" }, [64, 31, 16], [4, 4, 4, 4, 4],
  ),
  ...longPlanters(
    "planter-long-snake",
    { en: "Long planter, snake plants", th: "กระบะต้นไม้ยาว ลิ้นมังกร" }, [64, 32, 16], [3, 3, 3, 3, 3],
  ),
  ...inFinishes(POTS, (look) => ({
    model: "planter-square-topiary",
    name: { en: "Square planter with a clipped tree", th: "กระถางเหลี่ยมต้นไม้ตัดพุ่มกลม" },
    category: "plants",
    search: PLANTER_WORDS,
    size: [24, 68, 24],
    solid: true,
    build: () => topiaryPlanter(look),
  })),
  ...inFinishes(POTS, (look) => ({
    model: "planter-square-grass",
    name: { en: "Square planter with tall grass", th: "กระถางเหลี่ยมหญ้าสูง" },
    category: "plants",
    search: PLANTER_WORDS,
    size: [44, 68, 36],
    solid: true,
    blocks: [22, 22],
    build: () => grassPlanter(look),
  })),
  ...inFinishes(WOODS, ({ colour }) => ({
    model: "planter-divider",
    name: { en: "Divider shelf with plants", th: "ชั้นกั้นห้องพร้อมต้นไม้" },
    category: "dividers",
    search: [...PLANTER_WORDS, "shelf", "room divider", "ฉากกั้น"],
    size: [66, 60, 18],
    solid: true,
    build: () => planterDivider(colour),
  })),
  ...inFinishes(WOODS, ({ colour }) => ({
    model: "green-wall-screen",
    name: { en: "Living wall on a frame", th: "ผนังต้นไม้แบบตั้งพื้น" },
    category: "dividers",
    search: ["green wall", "vertical garden", "สวนแนวตั้ง", "ฉากกั้น"],
    size: [68, 76, 28],
    solid: true,
    build: () => greenWallScreen(colour),
  })),
  ...inFinishes(WOODS, ({ colour }) => ({
    model: "green-wall-panel",
    name: { en: "Living wall picture", th: "แผงต้นไม้ติดผนัง" },
    category: "plants",
    search: ["green wall", "vertical garden", "สวนแนวตั้ง"],
    size: [62, 40, 7],
    wall: 32,
    build: () => greenWallPanel(colour),
  })),
  ...inFinishes([HONEY, WALNUT, WOODS[4]], ({ colour }) => ({
    model: "vegetable-bed",
    name: { en: "Raised vegetable bed", th: "แปลงผักยกพื้น" },
    category: "garden",
    search: ["tomato", "carrot", "cabbage", "มะเขือเทศ", "แครอท", "กะหล่ำปลี", "ผักสวนครัว"],
    size: [72, 39, 36],
    solid: true,
    build: () => vegetableBed(colour),
  })),
  ...inFinishes(WOODS, ({ colour }) => ({
    model: "herb-box",
    name: { en: "Box of kitchen herbs", th: "กระบะสมุนไพร" },
    category: "plants",
    search: ["basil", "chives", "sage", "ผักสวนครัว", "โหระพา"],
    size: [46, 23, 17],
    small: true,
    build: () => herbBox(colour),
  })),
];
