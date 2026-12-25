import { ART_EFFECT, ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, INK, LEAVES, METAL, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, SLATE, TEAL, WALNUT, WHITEWOOD, noise, rgb,
  tone,
} from "../materials.js";
import {
  BALL_FLATNESS, CHERRY, GOLD, NEON, PARTY, SNOW, TOY_COLOURS, WATER, disc, roundLight, sideDisc, swatch, writeText,
} from "./funParts.js";
import {
  BUNNY_SIZE, GIANT_TEDDY_SIZE, PLUSH_FURS, ROBOT_SIZE, TEDDY_SIZE, bunnyPlush, robotToy, teddyGiant, teddyHeart,
} from "./funPlush.js";

// Toys, small and very large.
const TOY_LIGHT = 0.9;
const CUBE = 13;

/** Six big letter cubes in a pyramid, and a ball that has rolled away. */
function toyBlocks(): ArtGrid {
  const grid = new ArtGrid(54, 39, 26, TOY_LIGHT);
  const cubes = [
    [0, 0, 3, "A", CORAL], [14, 0, 3, "B", TEAL], [28, 0, 3, "C", MUSTARD], [7, 13, 3, "D", PLUM], [21, 13, 3, "E", NAVY],
    [14, 26, 3, "F", ROSE],
  ] as const;
  for (const [x, y, z, letter, { colour }] of cubes) {
    grid.softBox(x, y, z, CUBE, CUBE, CUBE, 1, (_x, _y, _z, u, v, w) =>
      [u, v, w].filter((n) => n < 1 || n > CUBE - 2).length > 1 ? colour : tone(CREAM.colour, 1.02),
    );
    writeText(grid, letter, x + 4, y + 1, z + CUBE - 1, colour, { wide: 2, high: 2 });
    writeText(grid, letter, x + 4, y + 1, z, colour, { wide: 2, high: 2 });

    // A square on the lid and on both sides, so that every side has its colour.
    grid
      .box(x + 4, y + CUBE - 1, z + 4, 5, 1, 5, colour)
      .box(x, y + 4, z + 4, 1, 5, 5, colour)
      .box(x + CUBE - 1, y + 4, z + 4, 1, 5, 5, colour);
  }
  return grid.ball(47, 5, 19, 6, 5, 6, (x) => (x > 44 && x < 49 ? SNOW : CHERRY));
}

function rockingHorse(colour: Rgb): ArtGrid {
  const w = 52,
    d = 24,
    grid = new ArtGrid(w, 48, d, TOY_LIGHT),
    body = CREAM.colour,
    mane = WALNUT.colour,
    rocker = colour;

  // Curved runners with bars between them.
  for (const z of [2, d - 5])
    for (let x = 0; x < w; x += 1) {
      const lift = Math.round(((x - w / 2 + 0.5) / (w / 2)) ** 2 * 7);
      grid.box(x, lift, z, 1, 3, 3, rocker).box(x, lift + 2, z, 1, 1, 3, tone(rocker, 1.2));
    }
  for (const x of [14, 35]) grid.box(x, 2, 2, 3, 2, d - 4, HONEY.colour);
  for (const [x0, x1] of [[18, 13], [33, 37]] as const)
    for (const z of [5, d - 7]) grid.bar(x0, 18, z, x1, 4, z, 4, body).bar((x0 + x1 * 3) / 4, 7, z, x1, 4, z, 4, WALNUT.colour);
  grid.softBox(12, 15, 5, 27, 12, 14, 4, (x, y, z) => ((x * 5 + y * 3 + z * 7) % 31 === 0 ? tone(body, 0.86) : body));

  // Neck and head look to the right; saddle, reins, handles.
  grid
    .bar(34, 22, 11.5, 40, 34, 11.5, 9, body)
    .softBox(36, 32, 7, 13, 12, 10, 3, body)
    .softBox(44, 31, 8, 8, 8, 8, 2, tone(body, 0.93))
    .box(50, 35, 9, 1, 2, 1, INK)
    .box(50, 35, 14, 1, 2, 1, INK);
  for (const z of [6, 16]) grid.box(42, 38, z, 2, 3, 1, INK).box(42, 40, z, 1, 1, 1, SNOW);
  for (const z of [8, 13]) grid.box(38, 43, z, 3, 5, 3, body).box(39, 43, z === 8 ? 7 : 16, 1, 3, 1, ROSE.colour);
  for (let i = 0; i < 7; i += 1) grid.softBox(30 + i, 25 + i * 3, 9, 5, 5, 6, 1, i % 2 ? mane : tone(mane, 1.15));
  grid.box(38, 44, 10, 6, 2, 4, mane).bar(12, 24, 11.5, 5, 21, 11.5, 4, mane).bar(5, 21, 11.5, 3, 12, 11.5, 4, tone(mane, 1.12));
  grid
    .softBox(18, 25, 4, 13, 4, 16, 1, colour)
    .box(18, 28, 6, 3, 3, 12, tone(colour, 1.2))
    .box(20, 17, 4, 9, 9, 1, colour)
    .box(20, 17, d - 5, 9, 9, 1, colour)
    .box(20, 17, 4, 9, 1, 16, GOLD)
    .box(23, 20, d - 4, 3, 3, 1, GOLD)
    .box(23, 20, 3, 3, 3, 1, GOLD);
  grid
    .box(38, 32, 2, 2, 2, 20, HONEY.colour)
    .box(38, 32, 1, 2, 2, 2, CHERRY)
    .box(38, 32, 21, 2, 2, 2, CHERRY)
    .box(45, 33, 7, 2, 7, 10, colour)
    .box(38, 39, 6, 8, 1, 12, colour);
  return grid;
}

/** An oval track with a little world inside: tunnel, station, trees and a puffing train. */
function trainSet(): ArtGrid {
  const w = 104,
    d = 66,
    grid = new ArtGrid(w, 26, d, 0.9),
    grass = rgb("#86cf74");
  const ring = (x: number, z: number) => {
      const dx = Math.max(0, Math.abs(x + 0.5 - w / 2) - 20),
        dz = Math.abs(z + 0.5 - d / 2);
      return Math.hypot(dx, dz);
    },
    middle = 25;
  grid.roundTop(0, 0, 0, w, 2, d, 6, (x, y, z) => {
    if (y === 0) return WALNUT.colour;
    const r = ring(x, z),
      from = Math.abs(r - middle),
      edge = Math.min(x, z, w - 1 - x, d - 1 - z);
    if (edge < 2) return HONEY.colour;
    if (from < 4) {
      const along =
        Math.abs(x + 0.5 - w / 2) < 20 ? x : Math.round(Math.atan2(z + 0.5 - d / 2, Math.abs(x + 0.5 - w / 2) - 20) * middle);
      return from > 1.6 && from < 3 ? METAL : ((along % 5) + 5) % 5 < 2 ? tone(WALNUT.colour, 1.05) : rgb("#d9c7a6");
    }
    const pond = Math.hypot((x - 62) / 1.7, z - 38);
    return pond < 6
      ? pond > 5
        ? SNOW
        : WATER
      : z > 28 && z < 33 && x > 26 && x < 52
        ? rgb("#ecd6a5")
        : noise(x >> 2, z >> 2) > 0.7
          ? tone(grass, 0.94)
          : grass;
  });

  // Engine, coal wagon and two wagons on the front stretch.
  const track = Math.round(d / 2 + middle) - 5;
  const wheels = (x: number, long: number) => {
    for (let i = 2; i < long; i += 4) for (const z of [track - 1, track + 9]) disc(grid, x + i, 4, z, 1, 2, INK);
  };
  grid.box(60, 3, track, 20, 2, 9, INK);
  wheels(60, 20);
  grid
    .box(60, 5, track, 8, 12, 9, CHERRY)
    .box(59, 17, track - 1, 10, 2, 11, tone(CHERRY, 0.72))
    .box(62, 11, track + 9, 4, 4, 1, NEON.yellow)
    .box(62, 11, track - 1, 4, 4, 1, NEON.yellow);
  sideDisc(grid, 68, 9, track + 4.5, 12, 4.4, (x) => (x === 71 || x === 76 ? GOLD : TEAL.colour));
  grid
    .box(76, 13, track + 3, 3, 5, 3, INK)
    .box(75, 17, track + 2, 5, 2, 5, INK)
    .cylinder(72.5, 13, track + 4.5, 2, 3, GOLD)
    .box(80, 8, track + 3, 1, 3, 3, NEON.yellow, ART_EFFECT.glow)
    .shape(80, 3, track, 4, 3, 9, (u, v) => u < 4 - v, GOLD);
  for (const [x, y, z] of [[76, 21, track + 3], [73, 23, track + 4], [69, 24, track + 2]] as const)
    grid.softBox(x, y, z, 4, 3, 4, 1, SNOW, ART_EFFECT.steam);
  grid
    .box(48, 3, track, 10, 2, 9, INK)
    .box(47, 5, track, 11, 5, 9, MUSTARD.colour)
    .box(49, 9, track + 1, 7, 3, 7, (x, _y, z) => ((x + z) % 3 ? INK : tone(INK, 1.4)));
  wheels(48, 10);
  grid
    .box(33, 3, track, 12, 2, 9, INK)
    .box(33, 5, track, 12, 9, 9, (x, y) => (y > 7 && y < 12 && x % 4 !== 0 ? rgb("#cfeeff") : TEAL.colour))
    .box(32, 14, track - 1, 14, 2, 11, tone(TEAL.colour, 0.75));
  wheels(33, 12);
  grid.box(45, 4, track + 4, 15, 1, 1, METAL);

  // A mountain with a snowy top at the back; the track runs through it between two stone portals.
  const back = Math.round(d / 2 - middle),
    left = 34,
    wide = 30,
    deep = 17;
  grid.shape(
    left,
    2,
    back - 8,
    wide,
    23,
    deep,
    (u, v, w) =>
      Math.hypot((u + 0.5 - wide / 2) / (wide / 2), (w + 0.5 - deep / 2) / (deep / 2)) < 1.08 - Math.max(0, v - 8) * 0.054,
    (_x, y) => (y > 17 ? SNOW : y > 8 ? rgb("#a79fb5") : tone(grass, 0.9)),
  );
  grid
    .box(left, 2, back - 5, wide, 9, 10, null)
    .box(left, 2, back - 5, wide, 1, 10, (x) => (x % 5 < 2 ? WALNUT.colour : rgb("#8f7f6d")));
  for (const x of [left - 1, left + wide - 3])
    grid
      .shape(
        x,
        2,
        back - 7,
        4,
        14,
        14,
        (_u, v, w) => Math.hypot((w - 6.5) / 7, Math.max(0, v - 6) / 7.6) < 1,
        (_x, y, z) => ((y + (z >> 2)) % 5 === 0 ? tone(METAL, 0.8) : METAL),
      )
      .shape(x, 2, back - 5, 4, 10, 10, (_u, v, w) => Math.hypot((w - 4.5) / 5, Math.max(0, v - 5) / 4.6) < 1, INK);
  grid
    .box(28, 2, 32, 24, 2, 9, rgb("#e6d3bd"))
    .box(31, 4, 33, 17, 9, 6, (x, y) => (y > 5 && y < 11 && x % 6 < 3 && x > 32 ? NEON.yellow : CREAM.colour))
    .box(38, 4, 38, 4, 7, 1, WALNUT.colour);
  for (let i = 0; i < 4; i += 1) grid.box(29 + i, 13 + i, 31 + i, 21 - i * 2, 1, 10 - i * 2, CORAL.colour);
  for (const [x, z, h] of [[72, 27, 13], [80, 34, 10], [18, 30, 12], [24, 24, 9]] as const)
    grid.box(x - 1, 2, z - 1, 2, 4, 2, WALNUT.colour).cylinder(x, 5, z, 4.6, h - 5, LEAVES[(x >> 3) % 3]!, 0, 1.2);
  return grid;
}

function rubberDuckGiant(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(32, 33, 32, 0.95),
    bill = rgb("#ff9440"),
    c = 16,
    high = 13 * BALL_FLATNESS;
  grid.softBox(2, 0, 3, 28, 16, 25, 8, roundLight(colour, c, 8, 15, 1.4)).softBox(12, 11, 0, 8, 8, 7, 3, tone(colour, 1.12));
  for (const x of [0, 28]) grid.softBox(x, 5, 8, 4, 8, 13, 2, tone(colour, 0.88));
  grid.ball(c, 12 + high, 18, 11.6, high, 9.4, roundLight(colour, c, 12 + high, 18, 1.4));
  grid.softBox(9, 17, 25, 14, 5, 7, 2, bill).box(10, 19, 31, 12, 1, 1, tone(bill, 0.65));

  // Sunglasses: this duck has seen things.
  grid
    .box(5, 24, 24, 22, 2, 2, INK)
    .softBox(6, 21, 25, 9, 6, 3, 1, INK)
    .softBox(17, 21, 25, 9, 6, 3, 1, INK)
    .box(7, 25, 28, 3, 1, 1, NEON.cyan)
    .box(18, 25, 28, 3, 1, 1, NEON.cyan);
  return grid.box(15, 31, 14, 2, 2, 4, tone(colour, 1.2));
}

/** A diamond kite that leans on its reel, its tail curling over the floor. */
function kite(colour: Rgb): ArtGrid {
  const w = 40,
    grid = new ArtGrid(w, 55, 29, 0.95),
    c = 20,
    base = 5,
    other = tone(colour, 1.35),
    high = 50;
  const half = (v: number) => (v < 31 ? v * 0.62 : (high - v) * 1.02),
    depth = (v: number) => 12 - Math.floor(v / 5);
  grid.shape(
    0,
    base,
    0,
    w,
    high,
    18,
    (u, v, t) => Math.abs(u + 0.5 - c) <= half(v) && (t === depth(v) || t === depth(v) - 1),
    (x, y, z) => {
      const v = y - base,
        dx = x + 0.5 - c;
      if (z === depth(v) - 1 && half(v) - Math.abs(dx) > 1)
        return Math.abs(dx) < 1 || Math.abs(v - 31) < 1 ? HONEY.colour : tone(colour, 0.8);
      if (half(v) - Math.abs(dx) < 2) return PAPER;
      if (Math.abs(dx) < 1 || Math.abs(v - 31) < 1) return tone(HONEY.colour, 1.1);

      // A smiling face across the four fields.
      if (v > 32 && v < 37 && Math.abs(Math.abs(dx) - 6) < 1.6) return INK;
      if (v > 22 && v < 27 && Math.abs(dx) < 7 && v < 24 + Math.abs(dx) * 0.45 && v > 21.4 + Math.abs(dx) * 0.4) return INK;
      return dx > 0 === v > 31 ? colour : other;
    },
  );
  grid
    .box(c - 2, 0, 14, 4, 3, 10, HONEY.colour)
    .box(c - 6, 0, 16, 3, 6, 6, WALNUT.colour)
    .box(c + 3, 0, 16, 3, 6, 6, WALNUT.colour)
    .box(c - 3, 1, 17, 6, 4, 4, SNOW)
    .bar(c, 5, 18, c, 28, 8, 1, SNOW)
    .bar(c, 0, 0, c, 28, 6, 2, HONEY.colour);

  // The tail with its bows.
  const tail = [[c, 4, 12], [26, 1, 16], [33, 0, 20], [30, 0, 26], [22, 0, 27], [12, 0, 25], [5, 0, 21]] as const;
  tail.slice(1).forEach(([x, y, z], i) => {
    const from = tail[i]!;
    grid.bar(from[0], from[1], from[2], x, y, z, 1, PAPER);
    const c2 = PARTY[(i * 2) % PARTY.length]!;
    if (i > 0) grid.box(x - 3, y, z - 1, 3, 2, 3, c2).box(x + 1, y, z - 1, 3, 2, 3, c2);
  });
  return grid;
}

/** The Thai chula kite: a five-pointed star with a slim body. */
function chulaKite(colour: Rgb): ArtGrid {
  const w = 56,
    grid = new ArtGrid(w, 60, 24, 0.95),
    c = 28,
    base = 4;
  const half = (v: number) => {
    const wing = v > 24 && v < 44 ? 27 - Math.abs(v - 36) * (v < 36 ? 1.9 : 2.6) : 0,
      legs = v < 24 ? 3 + (24 - v) * 0.62 : 0,
      spire = v >= 40 ? (57 - v) * 0.42 : 5;
    return Math.max(wing, legs, spire);
  };
  const gap = (v: number) => (v < 18 ? (18 - v) * 0.5 : 0),
    depth = (v: number) => 13 - Math.floor(v / 6);
  grid.shape(
    0,
    base,
    0,
    w,
    57,
    16,
    (u, v, t) => {
      const dx = Math.abs(u + 0.5 - c);
      return dx <= half(v) && dx >= gap(v) && (t === depth(v) || t === depth(v) - 1);
    },
    (x, y, z) => {
      const v = y - base,
        dx = Math.abs(x + 0.5 - c);
      if (z === depth(v) - 1 && half(v) - dx > 1) return dx < 1 ? HONEY.colour : tone(colour, 0.84);
      if (half(v) - dx < 1.6 || (v < 18 && dx - gap(v) < 1.4)) return GOLD;
      if (dx < 1 || Math.abs(v - 36) < 1) return tone(HONEY.colour, 1.1);
      const star = Math.hypot(dx, v - 31);
      return star < 3 ? GOLD : star < 5 ? CREAM.colour : dx > 14 && dx < 17 ? CREAM.colour : colour;
    },
  );
  grid
    .box(c - 13, 0, 11, 3, 5, 8, WALNUT.colour)
    .box(c + 10, 0, 11, 3, 5, 8, WALNUT.colour)
    .box(c - 13, 0, 17, 26, 3, 3, WALNUT.colour)
    .bar(c, 0, 1, c, 30, 6, 2, WALNUT.colour)
    .box(c - 6, 0, 0, 12, 2, 4, WALNUT.colour);
  return grid
    .cylinder(c + 20, 0, 19, 5, 6, (_x, y) => (y === 0 || y === 5 ? HONEY.colour : SNOW))
    .bar(c + 18, 4, 18, c, 32, 10, 1, SNOW)
    .box(c - 3, base + 6, 14, 2, 10, 1, CHERRY)
    .box(c + 1, base + 4, 14, 2, 12, 1, CHERRY);
}

/** Wooden elephant on wheels, pulled by a string. */
function elephantToy(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(42, 33, 24, TOY_LIGHT),
    ear = tone(colour, 0.84),
    pale = tone(colour, 1.25);
  grid.box(3, 3, 4, 30, 3, 16, HONEY.colour);
  for (const x of [8, 27])
    for (const z of [2, 20]) {
      disc(grid, x, 3.6, z, 2, 3.6, CHERRY);
      disc(grid, x, 3.6, z === 2 ? 1 : 21, 2, 1.4, GOLD);
    }
  for (const x of [6, 20]) for (const z of [5, 13]) grid.softBox(x, 6, z, 7, 8, 6, 1, colour).box(x + 1, 6, z + 5, 5, 1, 1, SNOW);
  grid.softBox(3, 11, 4, 26, 16, 16, 5, colour).softBox(20, 14, 5, 15, 17, 14, 4, pale);
  for (const z of [2, 19]) grid.softBox(19, 15, z, 9, 13, 3, 1.5, ear).box(21, 18, z === 2 ? 1 : 22, 5, 7, 1, ROSE.colour);
  grid
    .softBox(33, 13, 9, 5, 12, 6, 2, pale)
    .softBox(35, 8, 9, 5, 7, 6, 2, colour)
    .softBox(37, 6, 9, 5, 4, 6, 1.5, pale)
    .box(33, 13, 7, 4, 3, 2, SNOW)
    .box(33, 13, 15, 4, 3, 2, SNOW);
  for (const z of [4, 19]) grid.box(30, 22, z, 2, 3, 1, INK);
  grid
    .box(8, 26, 3, 13, 2, 18, CORAL.colour)
    .box(8, 19, 3, 13, 8, 1, (x, y) => (y === 19 ? GOLD : (x + y) % 5 === 0 ? GOLD : CORAL.colour))
    .box(8, 19, 20, 13, 8, 1, (x, y) => (y === 19 ? GOLD : (x + y) % 5 === 0 ? GOLD : CORAL.colour));
  return grid
    .softBox(10, 28, 7, 9, 3, 10, 1, GOLD)
    .box(13, 31, 10, 3, 2, 4, CHERRY)
    .bar(3, 20, 11.5, 0, 13, 11.5, 2, ear)
    .bar(33, 4, 12, 41, 0, 20, 1, SNOW)
    .box(39, 0, 20, 3, 2, 3, CHERRY);
}

/** Four fat rings on a post, each smaller than the one below, and a red ball on top. */
function ringStack(): ArtGrid {
  const grid = new ArtGrid(18, 23, 18, TOY_LIGHT),
    c = 9;
  grid.cylinder(c, 0, c, 8.6, 2, HONEY.colour).cylinder(c, 2, c, 1.6, 17, OAK.colour);
  [CORAL.colour, MUSTARD.colour, LEAVES[1]!, TEAL.colour].forEach((colour, i) => {
    const r = 8.4 - i * 1.5;
    grid.cylinder(c, 2 + i * 4, c, r - 0.8, 4, tone(colour, 0.86)).cylinder(c, 3 + i * 4, c, r, 2, colour);
  });
  return grid.ball(c, 20, c, 3.4, 3, 3.4, roundLight(CHERRY, c, 20, c, 1.5));
}

const DOLL_ROOM = { width: 23, height: 22, depth: 10, floors: [3, 27], left: [3, 28] } as const;

/** The front of the house is open: four small rooms with the light on. */
function dollHouse(colour: Rgb): ArtGrid {
  const w = 54,
    d = 24,
    grid = new ArtGrid(w, 76, d, TOY_LIGHT),
    eaves = 50,
    { width: rw, height: rh, depth: rd } = DOLL_ROOM,
    back = d - rd - 1;
  const walls = [rgb("#ffd7df"), rgb("#bfe9df"), rgb("#ffe9ae"), rgb("#cdd4fb")],
    dots = [CORAL.colour, SNOW, GOLD, SNOW];
  grid.box(0, 0, 0, w, 3, d, tone(WHITEWOOD.colour, 0.95)).box(1, 3, 1, w - 2, eaves - 3, d - 2, colour);
  DOLL_ROOM.floors.forEach((y, storey) =>
    DOLL_ROOM.left.forEach((x, side) => {
      const n = storey * 2 + side;
      grid
        .box(x, y, back, rw, rh, rd + 1, null)
        .box(
          x,
          y,
          back - 1,
          rw,
          rh,
          1,
          (px, py) => (py < y + 2 ? SNOW : px % 5 === 2 && (py + (px % 2) * 3) % 6 === 2 ? dots[n]! : walls[n]!),
          ART_EFFECT.glow,
        )
        .box(x, y - 1, back, rw, 1, rd, (px) =>
          n === 0 || n === 2 ? ((px >> 1) % 2 ? SNOW : rgb("#f0b9a4")) : tone(HONEY.colour, px % 4 === 0 ? 0.88 : 1),
        );
    }),
  );
  dollRooms(grid, back);

  // Roof with a chimney and an attic window.
  for (let i = 0; i < 18; i += 1)
    grid.box(Math.round(i * 1.4), eaves + i, 0, w - Math.round(i * 1.4) * 2, 1, d - (i >> 1), (x) =>
      i % 4 === 3 || (x + (i >> 2) * 4) % 8 === 0 ? tone(CORAL.colour, 0.78) : CORAL.colour,
    );
  disc(grid, 27, eaves + 7, d - 5, 3, 5.4, SNOW);
  disc(grid, 27, eaves + 7, d - 2, 1, 3.8, (x, y) => (x === 26 || y === eaves + 6 ? SNOW : NEON.yellow), {
    effect: ART_EFFECT.glow,
  });
  grid
    .box(38, eaves + 8, 6, 6, 16, 6, (_x, y) => (y % 4 === 0 ? tone(CORAL.colour, 0.6) : tone(CORAL.colour, 0.8)))
    .box(37, eaves + 24, 5, 8, 2, 8, SNOW);
  // Two windows and climbing ivy on each side wall.
  for (const x of [0, w - 1]) {
    for (const y of [10, 33])
      grid.box(x, y, 6, 1, 12, 11, SNOW).box(x, y + 1, 7, 1, 10, 9, (_x, py, z) => (z === 11 || py === y + 6 ? SNOW : WATER));
    for (const [y, z, r] of [[4, 20, 3], [10, 20, 3], [17, 20, 2.6], [24, 19, 3], [28, 14, 2.6], [28, 8, 2.4]] as const)
      grid.ball(x + 0.5, y, z, 1, r, r, LEAVES[y % 2 ? 1 : 2]!);
  }
  for (const [x, y] of [[7, 9], [35, 9], [7, 33], [35, 33]] as const)
    grid
      .box(x, y, 0, 12, 11, 1, SNOW)
      .box(x + 1, y + 1, 0, 10, 9, 1, (px) => (px === x + 5 || px === x + 6 ? SNOW : WATER))
      .box(x - 1, y - 2, 0, 14, 2, 1, LEAVES[1]!);
  return grid.box(22, 3, 0, 10, 15, 1, tone(CORAL.colour, 0.85)).box(29, 10, 0, 1, 2, 1, GOLD);
}

/** Kitchen and sitting room below, bathroom and bedroom above. */
function dollRooms(grid: ArtGrid, back: number): void {
  const [low, high] = DOLL_ROOM.floors;
  grid
    .box(3, low, back, 7, 10, 5, TEAL.colour)
    .box(4, low + 4, back + 5, 1, 3, 1, SNOW)
    .box(11, low, back, 14, 6, 5, (_x, y) => (y === low + 5 ? CREAM.colour : CORAL.colour))
    .box(14, low + 6, back + 1, 4, 3, 3, INK)
    .box(20, low + 6, back + 1, 3, 4, 3, SNOW)
    .cylinder(17, low, back + 8, 2.4, 3, HONEY.colour);
  grid
    .softBox(30, low, back, 18, 10, 6, 2, PLUM.colour)
    .softBox(32, low + 3, back + 3, 14, 3, 4, 1, tone(PLUM.colour, 1.3))
    .box(34, low + 6, back + 4, 4, 4, 2, GOLD)
    .box(47, low, back + 5, 3, 7, 3, LEAVES[1]!)
    .box(47, low, back + 5, 3, 2, 3, CORAL.colour);
  grid
    .softBox(5, high, back + 1, 17, 7, 8, 2, SNOW)
    .box(7, high + 6, back + 3, 13, 1, 4, WATER)
    .box(10, high + 7, back + 3, 3, 3, 3, GOLD)
    .box(21, high, back, 2, 12, 2, METAL)
    .box(18, high + 11, back, 5, 2, 3, METAL);
  grid
    .box(30, high, back, 19, 11, 2, HONEY.colour)
    .box(30, high, back + 1, 19, 4, 9, HONEY.colour)
    .box(31, high + 4, back + 2, 17, 2, 8, (x, _y, z) => ((x + z) % 4 < 2 ? ROSE.colour : tone(ROSE.colour, 1.3)))
    .box(32, high + 5, back + 2, 6, 2, 3, SNOW)
    .box(41, high + 5, back + 2, 6, 2, 3, SNOW);
}

const TOY_WORDS = ["toy", "kids", "children", "ของเล่น", "เด็ก"] as const;
export const TOY_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(PLUSH_FURS, (f) => ({
    model: "teddy-giant",
    category: "fun",
    name: { en: "Giant teddy bear", th: "ตุ๊กตาหมีตัวยักษ์" },
    search: [...TOY_WORDS, "teddy", "plush", "ตุ๊กตา", "หมี"],
    size: GIANT_TEDDY_SIZE,
    solid: true,
    build: () => teddyGiant(f),
  })),
  ...inFinishes(PLUSH_FURS, (f) => ({
    model: "teddy-heart",
    category: "tabletop",
    name: { en: "Little teddy with a heart", th: "ตุ๊กตาหมีน้อยถือหัวใจ" },
    search: [...TOY_WORDS, "teddy", "plush", "love", "ตุ๊กตา", "หมี"],
    size: TEDDY_SIZE,
    small: true,
    build: () => teddyHeart(f),
  })),
  ...inFinishes(PLUSH_FURS, (f) => ({
    model: "bunny-plush",
    category: "tabletop",
    name: { en: "Plush bunny", th: "ตุ๊กตากระต่าย" },
    search: [...TOY_WORDS, "rabbit", "plush", "ตุ๊กตา", "กระต่าย"],
    size: BUNNY_SIZE,
    small: true,
    build: () => bunnyPlush(f),
  })),
  single({
    model: "toy-blocks",
    category: "fun",
    name: { en: "Letter blocks", th: "บล็อกไม้ตัวอักษร" },
    search: [...TOY_WORDS, "blocks", "wood", "บล็อก"],
    size: [54, 39, 26],
    solid: true,
    build: toyBlocks,
  }),
  ...inFinishes(TOY_COLOURS, (finish) => ({
    model: "rocking-horse",
    category: "fun",
    name: { en: "Rocking horse", th: "ม้าโยก" },
    search: [...TOY_WORDS, "horse", "ม้า"],
    size: [52, 48, 24],
    solid: true,
    build: () => rockingHorse(finish.colour),
  })),
  single({
    model: "train-set",
    category: "fun",
    name: { en: "Toy train set", th: "ชุดรถไฟของเล่น" },
    search: [...TOY_WORDS, "train", "railway", "รถไฟ"],
    size: [104, 26, 66],
    solid: true,
    light: { radiusM: 0.5, colour: NEON.yellow },
    build: trainSet,
  }),
  ...inFinishes([swatch("yellow", "yellow", "เหลือง", "#ffd23f"), ROSE, TEAL], (finish) => ({
    model: "rubber-duck-giant",
    category: "fun",
    name: { en: "Giant rubber duck", th: "เป็ดยางยักษ์" },
    search: [...TOY_WORDS, "duck", "เป็ด"],
    size: [32, 33, 32],
    solid: true,
    build: () => rubberDuckGiant(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, MUSTARD, NAVY], (finish) => ({
    model: "robot-toy",
    category: "tabletop",
    name: { en: "Wind-up tin robot", th: "หุ่นยนต์ไขลาน" },
    search: [...TOY_WORDS, "robot", "retro", "หุ่นยนต์"],
    size: ROBOT_SIZE,
    small: true,
    build: () => robotToy(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, PLUM, NAVY], (finish) => ({
    model: "kite",
    category: "fun",
    name: { en: "Smiling kite", th: "ว่าวยิ้ม" },
    search: [...TOY_WORDS, "wind", "ว่าว"],
    size: [40, 55, 29],
    solid: true,
    build: () => kite(finish.colour),
  })),
  ...inFinishes([CORAL, PLUM, TEAL], (finish) => ({
    model: "kite-chula",
    category: "fun",
    name: { en: "Thai star kite", th: "ว่าวจุฬา" },
    search: [...TOY_WORDS, "thai", "wind", "ว่าว", "ไทย"],
    size: [56, 60, 24],
    solid: true,
    build: () => chulaKite(finish.colour),
  })),
  ...inFinishes([swatch("blue", "blue", "ฟ้า", "#8db4e2"), ROSE, SLATE, TEAL], (finish) => ({
    model: "elephant-toy",
    category: "fun",
    name: { en: "Elephant on wheels", th: "ช้างไม้มีล้อลาก" },
    search: [...TOY_WORDS, "elephant", "ช้าง"],
    size: [42, 33, 24],
    solid: true,
    build: () => elephantToy(finish.colour),
  })),
  single({
    model: "ring-stack",
    category: "tabletop",
    name: { en: "Stacking rings", th: "ห่วงเรียงซ้อน" },
    search: [...TOY_WORDS, "rings", "ห่วง"],
    size: [18, 23, 18],
    small: true,
    build: ringStack,
  }),
  ...inFinishes([ROSE, TEAL, MUSTARD, CREAM], (finish) => ({
    model: "doll-house",
    category: "fun",
    name: { en: "Doll house", th: "บ้านตุ๊กตา" },
    search: [...TOY_WORDS, "house", "ตุ๊กตา", "บ้าน"],
    size: [54, 76, 24],
    solid: true,
    light: { radiusM: 0.8, colour: NEON.yellow },
    build: () => dollHouse(finish.colour),
  })),
];
