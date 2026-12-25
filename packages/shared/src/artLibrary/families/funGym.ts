import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, INK, METAL, MOSS, MUSTARD, NAVY, PLUM, ROSE, RUBBER, SLATE, TEAL, cloth, rgb, tone,
} from "../materials.js";
import { round } from "./funAnimals.js";
import {
  BALL_FLATNESS, CHERRY, GOLD, NEON, NIGHT, PLASTIC, SNOW, STRAW, disc, paintAt, picture, shinyBall, sideDisc,
} from "./funParts.js";

// Sport and gym.
const STEEL = tone(METAL, 1.08);

function treadmill(colour: Rgb): ArtGrid {
  const w = 34,
    d = 66,
    grid = new ArtGrid(w, 45, d),
    deck = 6;

  // The runner looks away from the viewer, toward the panel at the back.
  for (const x of [1, w - 6]) grid.box(x, 0, 6, 5, 2, 6, RUBBER).box(x, 0, d - 10, 5, 2, 6, RUBBER);
  grid
    .roundTop(0, 2, 0, w, deck - 2, d, 3, INK)
    .box(5, deck - 1, 14, w - 10, 1, d - 17, (x, _y, z) =>
      z % 9 === 0 ? rgb("#5b5670") : (x === 16 || x === 17) && z % 9 > 3 ? rgb("#6d6884") : rgb("#443e58"),
    );
  for (const x of [1, w - 5]) grid.box(x, deck, 14, 4, 1, d - 18, colour).box(x + 1, deck, d - 12, 2, 1, 6, NEON.yellow);
  grid.box(2, deck - 2, d - 3, w - 4, 2, 2, METAL);
  grid.softBox(1, 2, 0, w - 2, 12, 15, 3, (x) => (Math.abs(x - 16.5) < 4 ? tone(colour, 1.25) : colour));

  // Posts, arm rests and the lit panel, which leans toward the runner.
  for (const x of [1, w - 4])
    grid
      .bar(x + 1.5, 8, 8, x + 1.5, 32, 4, 3, STEEL)
      .box(x, 28, 5, 3, 3, 20, INK)
      .box(x, 28, 12, 3, 4, 10, RUBBER);
  for (let v = 0; v < 13; v += 1) grid.box(2, 32 + v, 6 - (v >> 1), w - 4, 1, 4, v === 0 || v === 12 ? tone(colour, 0.8) : INK);
  const track: ArtPaint = (_x, _y, _z, u, v) => {
    const r = Math.hypot((u - 9.5) / 1.5, v - 4.5);
    return v > 8 ? NEON.cyan : r < 2 ? NEON.green : r < 4.4 && r > 3 ? NEON.orange : NIGHT;
  };
  for (let v = 0; v < 10; v += 1)
    grid.shape(
      7,
      33,
      0,
      20,
      10,
      12,
      (_u, y, t) => y === v && (t === 10 - ((v + 1) >> 1) || t === 9 - ((v + 1) >> 1)),
      track,
      ART_EFFECT.glow,
    );
  grid
    .box(3, 34, 9, 3, 2, 2, NEON.pink, ART_EFFECT.blink)
    .box(w - 6, 34, 9, 3, 2, 2, NEON.green, ART_EFFECT.glow)
    .box(14, 30, 8, 6, 2, 3, CHERRY);

  // Bottle in its holder and a towel over one arm.
  grid
    .cylinder(w - 4, 31, 9, 2.4, 6, rgb("#7fd0ee"))
    .cylinder(w - 4, 37, 9, 1.6, 2, SNOW)
    .box(0, 24, 14, 1, 8, 7, SNOW)
    .box(0, 32, 14, 4, 1, 7, SNOW)
    .box(0, 26, 14, 1, 2, 7, colour);
  return grid.box(6, 34, 0, w - 12, 8, 2, tone(colour, 0.9)).box(9, 36, 0, w - 18, 3, 1, tone(colour, 1.3));
}

function exerciseBike(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(48, 45, 24, 0.85),
    mid = 12;
  for (const x of [3, 42]) grid.box(x, 0, 1, 5, 3, 22, INK).box(x, 0, 0, 5, 4, 3, RUBBER).box(x, 0, 21, 5, 4, 3, RUBBER);
  grid.box(4, 2, mid - 2, 42, 3, 4, colour);

  // Heavy wheel in front with a cover, cranks and pedals.
  disc(grid, 38, 15, mid - 3, 6, 10.4, (x, y, z) => {
    const r = Math.hypot(x + 0.5 - 38, y + 0.5 - 15);
    return r > 8.6
      ? INK
      : z === mid + 2 || z === mid - 3
        ? r < 2.6
          ? GOLD
          : r > 7
            ? tone(METAL, 0.9)
            : Math.floor((Math.atan2(y - 15, x - 38) / Math.PI) * 5 + 10) % 2
              ? STEEL
              : tone(METAL, 0.86)
        : METAL;
  });
  grid
    .bar(20, 4, mid, 24, 14, mid, 5, colour)
    .bar(24, 13, mid, 36, 16, mid, 5, colour)
    .bar(20, 12, mid, 13, 27, mid, 4, colour)
    .bar(34, 16, mid, 40, 34, mid, 4, colour);
  disc(grid, 23, 12, mid + 2, 2, 5.4, (x, y) =>
    Math.hypot(x + 0.5 - 23, y + 0.5 - 12) < 2 ? GOLD : (x + y) % 3 === 0 ? tone(METAL, 0.8) : STEEL,
  );
  disc(grid, 23, 12, mid - 3, 1, 5, STEEL);
  grid
    .bar(23, 12, mid + 5, 28, 7, mid + 5, 2, METAL)
    .box(26, 5, mid + 5, 7, 2, 5, RUBBER)
    .bar(23, 12, mid - 5, 18, 17, mid - 5, 2, METAL)
    .box(14, 17, mid - 9, 7, 2, 5, RUBBER);

  // Saddle, handlebar with grips and a small screen with a mountain road.
  grid
    .box(11, 25, mid - 1, 3, 5, 3, METAL)
    .softBox(3, 29, mid - 5, 11, 4, 10, 2, INK)
    .softBox(11, 29, mid - 2, 8, 4, 5, 2, INK)
    .box(5, 32, mid - 3, 6, 1, 6, tone(INK, 1.15));
  grid
    .box(39, 33, mid - 1, 3, 3, 3, METAL)
    .box(38, 35, 2, 3, 2, 20, METAL)
    .box(35, 36, 2, 6, 3, 3, INK)
    .box(35, 36, 19, 6, 3, 3, INK);
  grid
    .softBox(41, 34, mid - 6, 4, 11, 13, 1, INK)
    .box(
      40,
      35,
      mid - 5,
      1,
      9,
      11,
      (_x, y, z) => (y < 38 ? NEON.green : y - 38 < 4 - Math.abs(z - 14) ? PLASTIC : NEON.cyan),
      ART_EFFECT.glow,
    );
  return grid.cylinder(31, 16, mid, 2.2, 7, rgb("#7fd0ee")).cylinder(31, 23, mid, 1.5, 2, CHERRY);
}

/** One weight plate seen from the side, with a coloured face and a hub. */
function plate(grid: ArtGrid, x: number, y: number, z: number, r: number, colour: Rgb): void {
  sideDisc(grid, x, y, z, 3, r, (px, py, pz) => {
    const from = Math.hypot(py + 0.5 - y, pz + 0.5 - z);
    return from > r - 1.3
      ? tone(colour, 0.7)
      : from < 2.4
        ? METAL
        : from < 4
          ? tone(colour, 1.25)
          : px === x + 1
            ? tone(colour, 0.85)
            : colour;
  });
}

function weightBench(colour: Rgb): ArtGrid {
  const w = 68,
    d = 53,
    c = w / 2,
    grid = new ArtGrid(w, 41, d);
  for (const x of [c - 13, c + 10])
    grid
      .box(x, 0, 2, 3, 32, 4, INK)
      .box(x - 1, 0, 0, 5, 3, 14, INK)
      .box(x, 28, 5, 3, 2, 5, STEEL)
      .box(x, 30, 9, 3, 4, 2, STEEL);
  grid
    .box(c - 12, 6, 3, 24, 3, 2, INK)
    .box(c - 3, 5, 6, 6, 3, d - 9, INK)
    .box(c - 8, 0, d - 5, 16, 3, 4, INK)
    .box(c - 2, 2, d - 5, 4, 4, 3, INK)
    .box(c - 2, 0, 14, 4, 6, 4, INK);

  // Pads: a head rest, a long back rest, a seat.
  const pad = cloth(colour),
    seam = tone(colour, 0.7);
  grid.softBox(c - 7, 9, 12, 14, 5, 40, 2, (x, y, z) =>
    z % 14 === 11 || y === 9 ? seam : x === c - 5 || x === c + 4 ? tone(colour, 1.18) : paintAt(pad, x, y, z),
  );
  grid
    .box(c - 7, 13, 40, 14, 2, 12, null)
    .box(c - 5, 12, 16, 10, 2, 14, null)
    .box(c - 5, 12, 16, 10, 2, 14, SNOW)
    .box(c - 5, 12, 20, 10, 2, 2, TEAL.colour)
    .box(c - 5, 12, 25, 10, 2, 2, TEAL.colour);

  // The bar lies on its hooks with three plates on each side.
  const barY = 33,
    barZ = 8;
  grid.box(0, barY - 1, barZ - 1, w, 2, 2, STEEL);
  for (const [x, r, plateColour] of [[8, 8, CHERRY], [4, 6.4, NAVY.colour], [1, 4.6, MUSTARD.colour]] as const) {
    plate(grid, x, barY, barZ, r, plateColour);
    plate(grid, w - x - 3, barY, barZ, r, plateColour);
  }

  // Two spare plates lean and lie at the back.
  grid
    .cylinder(8, 0, 46, 7, 3, (x, _y, z) =>
      Math.hypot(x + 0.5 - 8, z + 0.5 - 46) < 2
        ? METAL
        : Math.hypot(x + 0.5 - 8, z + 0.5 - 46) > 5.6
          ? tone(TEAL.colour, 0.75)
          : TEAL.colour,
    )
    .cylinder(9, 3, 45, 5, 2, (x, _y, z) => (Math.hypot(x + 0.5 - 9, z + 0.5 - 45) < 2 ? METAL : MUSTARD.colour));
  return grid.cylinder(c + 20, 0, 42, 3, 8, rgb("#7fd0ee")).cylinder(c + 20, 8, 42, 2, 2, SNOW);
}

const DUMBBELL_W = 15;
/** A dumbbell lies along the shelf: two thick heads and a steel grip. */
function dumbbell(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  grid.box(x + 4, y + 2, z + 2, DUMBBELL_W - 8, 3, 3, STEEL);
  for (const at of [x, x + DUMBBELL_W - 4])
    grid.softBox(at, y, z, 4, 7, 7, 1, (_x, py) => (py === y + 6 ? tone(colour, 1.2) : colour));
}

/** Three steps with three dumbbells each, one colour for every weight. */
function dumbbellRack(colour: Rgb): ArtGrid {
  const w = 62,
    grid = new ArtGrid(w, 38, 26);
  for (const x of [0, w - 4]) grid.box(x, 0, 0, 4, 3, 26, INK).bar(x + 2, 2, 20, x + 2, 34, 6, 4, colour);
  grid.box(4, 1, 2, w - 8, 3, 3, INK);
  [CORAL.colour, MUSTARD.colour, TEAL.colour].forEach((weight, tier) => {
    const y = 6 + tier * 11,
      z = 10 - tier * 4;
    grid.box(3, y - 2, z, w - 6, 2, 13, tone(colour, 0.8)).box(3, y - 2, z + 12, w - 6, 3, 1, tone(colour, 1.15));
    for (let i = 0; i < 3; i += 1) dumbbell(grid, 4 + i * (DUMBBELL_W + 4), y, z + 3, weight);
  });
  return grid;
}

/** Its far end is still curled up a little. */
function yogaMat(colour: Rgb): ArtGrid {
  const w = 26,
    d = 64,
    line = tone(colour, 1.35),
    deep = tone(colour, 0.84);
  return new ArtGrid(w, 2, d)
    .roundTop(0, 0, 0, w, 1, d, 2, (x, _y, z) => {
      const dx = Math.abs(x + 0.5 - w / 2),
        dz = z + 0.5 - d / 2,
        petal = Math.hypot(dx * 1.5, dz),
        wave = Math.abs((((Math.atan2(dz, x + 0.5 - w / 2) / Math.PI) * 4 + 8) % 1) - 0.5);
      if (dx > w / 2 - 2 || Math.abs(dz) > d / 2 - 2) return deep;
      if (dx > w / 2 - 4 && dx < w / 2 - 3 && Math.abs(dz) < d / 2 - 3) return line;
      if (petal < 2) return CREAM.colour;
      if (petal < 5 + wave * 12) return petal > 3.6 + wave * 12 ? line : tone(colour, 1.18);
      return Math.abs(Math.abs(dz) - 21) < 1 && dx < 5 ? line : colour;
    })
    .box(2, 1, 0, w - 4, 1, 3, tone(colour, 1.12));
}

/** Rolled mats in a basket. */
function yogaBasket(): ArtGrid {
  const grid = new ArtGrid(23, 38, 24),
    c = 11.5;
  grid
    .cylinder(c, 0, 12, 9, 15, (_x, y) => (y > 12 ? tone(STRAW, 0.86) : y % 5 === 4 ? tone(STRAW, 0.8) : STRAW), 0, 10.8)
    .cylinder(c, 13, 12, 9, 2, tone(STRAW, 0.45));
  for (const [x, z, h, colour] of [
    [7, 8, 34, TEAL.colour], [15, 9, 38, PLUM.colour], [9, 16, 30, CORAL.colour], [16, 16, 27, MOSS.colour],
  ] as const)
    grid.cylinder(x, 5, z, 3.7, h - 5, (px, y, pz) => {
      const r = Math.hypot(px + 0.5 - x, pz + 0.5 - z);
      return y === h - 1
        ? r < 1 || (r > 1.8 && r < 2.8)
          ? tone(colour, 0.6)
          : tone(colour, 1.15)
        : y === 20 || y === 21
          ? CREAM.colour
          : px < x - 1
            ? tone(colour, 1.12)
            : colour;
    });
  return grid;
}

/** The bag hangs beside its post, so that arm, chain and bag all show. */
function punchBag(colour: Rgb): ArtGrid {
  const w = 40,
    d = 30,
    grid = new ArtGrid(w, 81, d),
    bagX = 28,
    c = d / 2,
    bagTop = 64;
  grid
    .box(1, 0, 0, 7, 3, d, INK)
    .box(1, 0, c - 3, w - 2, 3, 6, INK)
    .box(2, 0, c - 3, 6, 78, 6, SLATE.colour)
    .box(2, 75, c - 3, bagX + 2, 6, 6, SLATE.colour)
    .bar(5, 60, c, 16, 75, c, 4, SLATE.colour);
  grid.box(bagX - 1, 70, c - 1, 2, 6, 2, SNOW);
  for (const [dx, dz] of [[-6, 0], [6, 0], [0, 5], [0, -5]] as const)
    grid.bar(bagX, 71, c, bagX + dx, bagTop, c + dz, 2, SNOW);
  grid.cylinder(bagX, 18, c, 9.4, bagTop - 18, (x, y) => {
    const shade = x - bagX < -4 ? 1.14 : x - bagX > 4 ? 0.86 : 1;
    return tone(y < 23 || y > bagTop - 6 ? INK : y > 32 && y < 38 ? CREAM.colour : colour, shade);
  });
  disc(grid, bagX, 48, c + 8, 2, 5.4, SNOW);
  disc(grid, bagX, 48, c + 9, 1, 3, colour);

  // Two gloves hang on the post.
  for (const [y, z] of [[42, c + 3], [30, c + 4]] as const)
    grid.softBox(1, y, z, 8, 9, 7, 2.5, CHERRY).box(2, y + 8, z + 1, 6, 4, 5, SNOW);
  return grid;
}

const EXERCISE_BALL = [43, 16, 32] as const;
/** A big plain ball with one large shine. The dumbbell beside it says what it is for. */
function exerciseBall(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(...EXERCISE_BALL, 0.97),
    lower = tone(colour, 0.86),
    shine = tone(colour, 1.6);
  round(grid, [14, 7.8, 13], [13, 7.8, 12], (dx, dy, dz) => {
    // `down` is how far below its middle a place appears in the 2D view, on whichever side one stands.
    const down = Math.hypot(dx * 0.94, dz) - dy * 0.75;
    if (Math.hypot(dx + 4, (dz + 2) * 1.2) < 2.8 && dy > 3) return shine;
    return down > 10.6 ? lower : colour;
  });
  dumbbell(grid, 28, 0, 24, INK);
  return grid;
}

/** Cast bells with a ring to hold them, each with its weight in dots. */
function kettlebells(): ArtGrid {
  const grid = new ArtGrid(48, 19, 18);
  for (const [x, r, colour, dots] of [
    [7, 7, TEAL.colour, 1], [22, 7.6, MUSTARD.colour, 2], [39.5, 8.4, CORAL.colour, 3],
  ] as const) {
    const high = r * BALL_FLATNESS,
      top = Math.round(high * 2) - 1,
      half = Math.round(r * 0.62);
    grid.roundTop(Math.round(x) - 4, 0, 5, 8, 1, 8, 2, RUBBER);
    shinyBall(grid, x, high, 9, r, high, r, colour, 1.4);
    for (const side of [-1, 1]) grid.bar(x + side * half, top - 2, 9, x + side * half, top + 4, 9, 3, INK);
    grid
      .box(Math.round(x - half) - 1, top + 4, 8, half * 2 + 3, 3, 3, tone(INK, 1.12))
      .box(Math.round(x - half) + 1, top + 5, 7, half * 2 - 1, 2, 5, INK);
    disc(grid, x, high + 1, Math.floor(8 + r) - 1, 2, 3.4, SNOW);
    for (let i = 0; i < dots; i += 1)
      grid.box(Math.round(x + (i - (dots - 1) / 2) * 2 - 0.5), Math.round(high), Math.floor(8 + r) + 1, 1, 2, 1, INK);
  }
  return grid;
}

/** Red ropes around a small ring: space for a fair match, or for a pillow fight. */
function boxingCorner(colour: Rgb): ArtGrid {
  const w = 84,
    d = 84,
    grid = new ArtGrid(w, 40, d),
    floor = 7;
  grid
    .box(0, 0, 0, w, floor - 1, d, (x, y, z) => (y < 1 ? INK : ((x + z) >> 2) % 4 === 0 ? tone(colour, 0.86) : colour))
    .box(0, floor - 1, 0, w, 1, d, (x, _y, z) => {
      const edge = Math.min(x, z, w - 1 - x, d - 1 - z),
        r = Math.hypot(x + 0.5 - w / 2, z + 0.5 - d / 2);
      return edge < 5
        ? tone(colour, 1.1)
        : r < 13
          ? r > 11.4 || Math.abs(x - 41.5) + Math.abs(z - 41.5) < 8
            ? colour
            : CREAM.colour
          : r < 14.5
            ? CREAM.colour
            : x % 28 === 0 || z % 28 === 0
              ? rgb("#cddcf0")
              : rgb("#e4eefa");
    });
  const corners = [[3, 3, CHERRY], [w - 8, 3, SNOW], [3, d - 8, SNOW], [w - 8, d - 8, NAVY.colour]] as const;
  for (const [x, z, pad] of corners)
    grid
      .box(x, floor, z, 5, 33, 5, INK)
      .softBox(x - 1, floor + 5, z - 1, 7, 24, 7, 1, pad)
      .box(x + 1, 38, z + 1, 3, 2, 3, GOLD);
  [16, 24, 32].forEach((y, i) => {
    const rope = [NAVY.colour, SNOW, CHERRY][i]!;
    grid
      .box(8, y, 4, w - 16, 2, 2, rope)
      .box(8, y, d - 7, w - 16, 2, 2, rope)
      .box(4, y, 8, 2, 2, d - 16, rope)
      .box(w - 7, y, 8, 2, 2, d - 16, rope);
  });

  // A stool, a bucket and gloves wait in the blue corner.
  grid
    .cylinder(66, floor, 62, 5, 8, INK, 0, 4)
    .cylinder(66, floor + 8, 62, 6, 3, NAVY.colour)
    .softBox(17, floor, 18, 8, 6, 9, 2, CHERRY)
    .softBox(27, floor, 20, 8, 6, 9, 2, CHERRY)
    .box(18, floor, 15, 6, 4, 4, SNOW)
    .box(28, floor, 17, 6, 4, 4, SNOW);
  return grid.box(30, 1, d - 1, 24, 5, 1, picture(["y..y..y..y..", ".y..y..y..y."], { y: GOLD, ".": tone(colour, 0.7) }, 2));
}

const GYM_WORDS = ["gym", "sport", "fitness", "ฟิตเนส", "ออกกำลังกาย"] as const;
const GYM_COLOURS = [CORAL, TEAL, NAVY, MUSTARD, PLUM] as const;

export const GYM_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(GYM_COLOURS, (finish) => ({
    model: "treadmill",
    category: "fun",
    name: { en: "Treadmill", th: "ลู่วิ่ง" },
    search: [...GYM_WORDS, "run", "วิ่ง"],
    size: [34, 45, 66],
    solid: true,
    light: { radiusM: 0.8, colour: NEON.cyan },
    build: () => treadmill(finish.colour),
  })),
  ...inFinishes(GYM_COLOURS, (finish) => ({
    model: "exercise-bike",
    category: "fun",
    name: { en: "Exercise bicycle", th: "จักรยานออกกำลังกาย" },
    search: [...GYM_WORDS, "bike", "cycling", "จักรยาน"],
    size: [48, 45, 24],
    solid: true,
    build: () => exerciseBike(finish.colour),
  })),
  ...inFinishes(GYM_COLOURS, (finish) => ({
    model: "weight-bench",
    category: "fun",
    name: { en: "Bench with barbell", th: "ม้ายกน้ำหนัก" },
    search: [...GYM_WORDS, "weights", "barbell", "ยกน้ำหนัก"],
    size: [68, 41, 53],
    solid: true,
    build: () => weightBench(finish.colour),
  })),
  ...inFinishes([SLATE, TEAL, CORAL, NAVY], (finish) => ({
    model: "dumbbell-rack",
    category: "fun",
    name: { en: "Dumbbell rack", th: "ชั้นวางดัมเบล" },
    search: [...GYM_WORDS, "weights", "ดัมเบล"],
    size: [62, 38, 26],
    solid: true,
    build: () => dumbbellRack(finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "yoga-mat",
    category: "rugs",
    name: { en: "Yoga mat", th: "เสื่อโยคะ" },
    search: [...GYM_WORDS, "yoga", "โยคะ"],
    size: [26, 2, 64],
    flat: true,
    build: () => yogaMat(finish.colour),
  })),
  single({
    model: "yoga-basket",
    category: "fun",
    name: { en: "Basket of yoga mats", th: "ตะกร้าเสื่อโยคะ" },
    search: [...GYM_WORDS, "yoga", "โยคะ"],
    size: [23, 38, 24],
    solid: true,
    build: yogaBasket,
  }),
  ...inFinishes([CORAL, NAVY, TEAL, MUSTARD], (finish) => ({
    model: "punch-bag",
    category: "fun",
    name: { en: "Punch bag", th: "กระสอบทราย" },
    search: [...GYM_WORDS, "boxing", "muay thai", "มวย", "ต่อย"],
    size: [40, 81, 30],
    solid: true,
    build: () => punchBag(finish.colour),
  })),
  ...inFinishes([TEAL, CORAL, PLUM, ROSE, MUSTARD, NAVY], (finish) => ({
    model: "exercise-ball",
    category: "fun",
    name: { en: "Exercise ball", th: "ลูกบอลโยคะ" },
    search: [...GYM_WORDS, "ball", "ลูกบอล"],
    size: EXERCISE_BALL,
    solid: true,
    build: () => exerciseBall(finish.colour),
  })),
  single({
    model: "kettlebells",
    category: "fun",
    name: { en: "Three kettlebells", th: "เคตเทิลเบลสามลูก" },
    search: [...GYM_WORDS, "weights", "ลูกตุ้มน้ำหนัก"],
    size: [48, 19, 18],
    solid: true,
    build: kettlebells,
  }),
  ...inFinishes([CORAL, NAVY, TEAL], (finish) => ({
    model: "boxing-ring",
    category: "fun",
    name: { en: "Little boxing ring", th: "เวทีมวยเล็ก" },
    search: [...GYM_WORDS, "boxing", "muay thai", "มวยไทย"],
    size: [84, 40, 84],
    solid: true,
    build: () => boxingCorner(finish.colour),
  })),
];
