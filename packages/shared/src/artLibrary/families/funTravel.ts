import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, DARKWOOD, HONEY, INK, LEAVES, METAL, MOSS, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, TEAL, WALNUT, rgb, tone,
} from "../materials.js";
import { CHERRY, GOLD, NEON, NIGHT, SNOW, WATER, disc, lathe, plushHead, swatch, type Swatch } from "./funParts.js";
import { CAT_COATS, catHead, round } from "./funAnimals.js";
import { heart, star } from "./funParty.js";

// Journeys and a little magic.
const SOFT_LIGHT = 0.9,
  LEATHER = rgb("#a8683f"),
  SAND = rgb("#efd29b"),
  ROCK = rgb("#b9b3cc");

/** One case that stands on its long side: straps, corners, handle and stickers. */
function suitcase(w: number, h: number, d: number, colour: Rgb): ArtGrid {
  const grid = new ArtGrid(w, h + 6, d),
    dark = tone(colour, 0.76);
  grid.softBox(0, 2, 0, w, h, d, 2, (x, _y, z) =>
    x === 6 || x === 7 || x === w - 8 || x === w - 7 ? LEATHER : z === d >> 1 ? dark : colour,
  );
  for (const x of [0, w - 5])
    for (const y of [2, h - 3])
      grid.box(x, y, d - 1, 5, 5, 1, (px, py) =>
        Math.abs(px - (x ? w - 1 : 0)) + Math.abs(py - (y > 2 ? h + 1 : 2)) < 6 ? tone(LEATHER, 0.8) : null,
      );
  for (const x of [6, w - 8]) grid.box(x, h - 6, d - 1, 2, 3, 1, GOLD);
  for (const x of [2, w - 5]) grid.box(x, 0, 2, 3, 2, d - 4, INK);
  return grid
    .box((w >> 1) - 5, h + 2, (d >> 1) - 1, 2, 3, 3, GOLD)
    .box((w >> 1) + 3, h + 2, (d >> 1) - 1, 2, 3, 3, GOLD)
    .box((w >> 1) - 5, h + 4, (d >> 1) - 1, 10, 2, 3, LEATHER);
}

function suitcases(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(66, 41, 34, SOFT_LIGHT);
  grid.add(suitcase(30, 35, 14, colour), 2, 0, 4);

  // Two stickers: a sun and a heart.
  disc(grid, 14, 26, 18, 1, 6, (x, y) => (Math.hypot(x + 0.5 - 14, y + 0.5 - 26) < 4 ? NEON.yellow : NEON.orange));
  heart(grid, 14, 7, 18, 12, SNOW, 1);

  // Trunk lying down with a small case and a hat on top.
  grid
    .softBox(33, 0, 5, 31, 14, 22, 2, (x, y) =>
      x === 39 || x === 40 || x === 57 || x === 58 ? tone(LEATHER, 0.75) : y === 7 ? tone(MUSTARD.colour, 0.75) : MUSTARD.colour,
    )
    .box(46, 5, 27, 6, 2, 2, LEATHER)
    .box(39, 6, 27, 2, 4, 1, GOLD)
    .box(57, 6, 27, 2, 4, 1, GOLD);
  grid
    .softBox(36, 14, 7, 24, 11, 17, 2, (x, y) =>
      x % 12 < 2 ? tone(TEAL.colour, 1.3) : y === 19 ? tone(TEAL.colour, 0.75) : TEAL.colour,
    )
    .box(45, 17, 24, 6, 2, 2, LEATHER)
    .box(40, 18, 24, 2, 3, 1, GOLD)
    .box(54, 18, 24, 2, 3, 1, GOLD);
  grid
    .cylinder(48, 25, 15, 9, 2, tone(CREAM.colour, 0.96))
    .cylinder(48, 27, 15, 5.6, 5, (_x, y) => (y < 29 ? CHERRY : tone(CREAM.colour, 1.02)));

  // An old camera waits in front.
  grid.softBox(2, 0, 21, 17, 10, 8, 1, (_x, y) => (y > 7 ? METAL : INK));
  disc(grid, 11, 4.5, 29, 2, 4.4, METAL);
  disc(grid, 11, 4.5, 31, 1, 3, WATER);
  return grid.box(4, 9, 24, 4, 2, 3, CHERRY);
}

/** Tent with its flaps open, a kettle on the fire, a log and everything one needs for a night outside. */
function campingSet(colour: Rgb): ArtGrid {
  const w = 110,
    d = 78,
    h = 59,
    grid = new ArtGrid(w, h, d, SOFT_LIGHT),
    c = 34,
    light = tone(colour, 1.22),
    back = 6,
    front = 50;
  const half = (y: number) => 32 * (1 - (Math.floor(y / 2) * 2) / 54) ** 0.92,
    canvas: ArtPaint = (x, y, z) => {
      const stripe = Math.floor((z - back) / 9) % 2;
      return y < 3
        ? tone(colour, 0.7)
        : z === front - 1 || z === back
          ? CREAM.colour
          : (x === 14 || x === 18 || y === 20 || y === 24) && x > 13 && x < 19 && y > 19 && y < 25 && z > 26 && z < 32
            ? GOLD
            : stripe
              ? CREAM.colour
              : colour;
    };
  grid
    .shape(
      0,
      0,
      back,
      70,
      54,
      front - back,
      (u, v) => {
        const dx = Math.abs(u + 0.5 - c),
          at = half(v);
        return dx <= at && dx > at - 3;
      },
      canvas,
    )
    .shape(
      0,
      0,
      back,
      70,
      54,
      2,
      (u, v) => Math.abs(u + 0.5 - c) <= half(v),
      (x, y) => (Math.abs(x + 0.5 - c) < 1 ? CREAM.colour : y < 3 ? tone(colour, 0.7) : tone(colour, 0.86)),
    );

  // Flaps rolled to both sides, warm light inside, sleeping bag and pillow.
  for (const side of [-1, 1])
    for (let y = 2; y < 44; y += 4)
      grid.box(Math.round(c + side * (half(y) - 6)) - 2, y, front - 2, 4, 4, 4, y === 22 ? GOLD : light);
  grid
    .shape(4, 1, back + 2, 60, 44, 1, (u, v) => Math.abs(u + 4.5 - c) <= half(v + 1) - 3, rgb("#ffd98f"), ART_EFFECT.glow)
    .box(8, 0, back + 2, 52, 1, front - back - 2, WALNUT.colour);
  grid
    .softBox(c - 12, 1, 14, 24, 7, 38, 2, (_x, y, z) =>
      z > 26 && z < 30 ? SNOW : (z >> 1) % 5 === 0 ? tone(TEAL.colour, 0.8) : y > 6 ? tone(TEAL.colour, 1.15) : TEAL.colour,
    )
    .softBox(c - 8, 6, 14, 16, 5, 10, 2, SNOW)
    .box(c - 4, 7, 40, 9, 7, 6, rgb("#d99a5b"))
    .add(plushHead(rgb("#d99a5b"), "bear"), c - 4, 13, 40);
  grid
    .box(c - 1, 50, front - 4, 2, 9, 2, HONEY.colour)
    .shape(c + 1, 53, front - 4, 9, 6, 1, (u, v) => Math.abs(v - 2.5) <= 3 - u * 0.3, CHERRY);
  for (const [x, z] of [[1, 8], [66, 8], [1, 48], [66, 48]] as const)
    grid.box(x, 0, z, 2, 3, 2, HONEY.colour);
  campfire(grid, 88, 54);

  // Folding chair, lantern, backpack, cool box, mugs and a log to sit on.
  grid
    .box(80, 12, 18, 20, 2, 15, MOSS.colour)
    .box(80, 14, 17, 20, 16, 2, (_x, y) => (y > 27 ? tone(MOSS.colour, 0.75) : MOSS.colour))
    .box(78, 18, 18, 3, 2, 15, HONEY.colour)
    .box(99, 18, 18, 3, 2, 15, HONEY.colour);
  for (const x of [78, 100]) for (const z of [18, 31]) grid.box(x, 0, z, 2, 18, 2, METAL);
  grid.box(80, 4, 31, 20, 2, 2, METAL).box(80, 4, 18, 20, 2, 2, METAL);
  grid.softBox(84, 14, 20, 12, 3, 11, 1, (x, _y, z) => (((x >> 1) + (z >> 1)) % 2 ? CHERRY : CREAM.colour));
  grid.bar(68, 4, 74, 88, 4, 75, 7, (x) =>
    x < 69 || x > 86 ? tone(HONEY.colour, 1.1) : x % 5 === 0 ? tone(WALNUT.colour, 0.8) : WALNUT.colour,
  );
  grid
    .softBox(50, 0, 56, 15, 20, 11, 3, CORAL.colour)
    .softBox(52, 2, 66, 11, 9, 3, 1, tone(CORAL.colour, 0.85))
    .box(56, 7, 69, 3, 2, 1, GOLD)
    .softBox(49, 19, 56, 17, 6, 9, 2, MUSTARD.colour)
    .box(52, 12, 67, 2, 7, 1, LEATHER)
    .box(61, 12, 67, 2, 7, 1, LEATHER);
  grid
    .box(4, 0, 58, 18, 11, 12, (_x, y) => (y > 7 ? SNOW : TEAL.colour))
    .box(9, 11, 62, 8, 2, 3, METAL)
    .cylinder(30, 0, 64, 4, 2, INK)
    .cylinder(30, 2, 64, 3, 7, NEON.yellow, ART_EFFECT.glow)
    .cylinder(30, 9, 64, 4, 2, INK, 0, 2)
    .box(28, 11, 63, 5, 3, 1, METAL)
    .box(29, 11, 63, 3, 2, 1, null);
  return grid;
}

function campfire(grid: ArtGrid, x: number, z: number): void {
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    grid.softBox(
      Math.round(x + Math.cos(a) * 12) - 3,
      0,
      Math.round(z + Math.sin(a) * 11) - 3,
      7,
      5,
      7,
      1,
      i % 2 ? ROCK : tone(ROCK, 0.86),
    );
  }
  grid
    .cylinder(x, 0, z, 10, 1, rgb("#5b4650"))
    .bar(x - 8, 2, z - 4, x + 8, 4, z + 4, 4, WALNUT.colour)
    .bar(x - 8, 2, z + 4, x + 8, 4, z - 4, 4, tone(WALNUT.colour, 1.2));
  for (const [dx, dz, r, h, k] of [
    [0, 0, 5, 14, NEON.orange], [-4, 2, 3, 9, rgb("#ff7a3c")], [4, 2, 3, 10, rgb("#ff7a3c")], [0, 4, 3, 9, NEON.yellow],
  ] as const)
    lathe(grid, x + dx, 4, z + dz, h, 3, (v) => r * (1 - v / h) ** 0.7 + 0.3, k, ART_EFFECT.glow);

  // Tripod with a kettle.
  for (const [dx, dz] of [[-13, 8], [13, 8], [0, -13]] as const)
    grid.bar(x, 38, z, x + dx, 1, z + dz, 2, HONEY.colour);
  grid
    .box(x, 30, z, 1, 8, 1, INK)
    .softBox(x - 6, 19, z - 5, 12, 9, 11, 3, NAVY.colour)
    .box(x - 1, 28, z - 1, 3, 2, 3, GOLD)
    .box(x + 6, 23, z - 1, 3, 2, 3, NAVY.colour)
    .box(x + 8, 25, z - 1, 2, 2, 3, NAVY.colour)
    .box(x - 4, 23, z + 6, 2, 2, 1, SNOW)
    .box(x + 9, 29, z, 2, 3, 2, SNOW, ART_EFFECT.steam)
    .box(x + 10, 33, z, 3, 3, 2, SNOW, ART_EFFECT.steam);
}

function treasureChest(colour: Rgb): ArtGrid {
  const w = 58,
    d = 42,
    grid = new ArtGrid(w, 43, d, SOFT_LIGHT),
    x0 = 7,
    long = 44,
    deep = 22,
    body = 17,
    plank: ArtPaint = (_x, y) => (y % 6 === 5 ? tone(colour, 0.7) : colour);
  const band = (x: number) => {
    const at = x - x0;
    return at < 3 || at > long - 4 || (at > 12 && at < 16) || (at > long - 17 && at < long - 13);
  };
  grid
    .box(x0, 0, 8, long, body, deep, (x, y, z, u, v, t) =>
      band(x) || y < 2 || y > body - 3 ? GOLD : typeof plank === "function" ? plank(x, y, z, u, v, t) : colour,
    )
    .box(x0 + 3, 4, 11, long - 6, body, deep - 6, null);

  // The curved lid is thrown open.
  grid.shape(
    x0,
    body - 1,
    0,
    long,
    28,
    14,
    (_u, v, t) => {
      const r = Math.hypot(t - 13, (v - 13) * 0.96);
      return r <= 13.4 && t < 13 && (r > 10 || _u < 3 || _u > long - 4);
    },
    (x, y, z, u, v, t) =>
      band(x)
        ? GOLD
        : Math.hypot(t - 13, (v - 13) * 0.96) < 11.2
          ? tone(CHERRY, 0.9)
          : typeof plank === "function"
            ? plank(x, y, z, u, v, t)
            : colour,
  );

  // Gold heaped up inside: a smooth hill with big coins on it, a crown and three large gems.
  const hill = (u: number, t: number) => 11 + Math.round(Math.cos((u - 18) / 12) * 3 - (Math.abs(t - 7) / 7) ** 2 * 2);
  grid.shape(
    x0 + 3,
    6,
    11,
    long - 6,
    18,
    deep - 6,
    (u, v, t) => v < hill(u, t),
    (_x, y, z) => ((y + z) % 5 === 0 ? tone(GOLD, 0.82) : GOLD),
  );
  for (const [x, z] of [[14, 13], [33, 13], [45, 14], [29, 24], [13, 23]] as const) {
    const y = 6 + hill(x - x0 - 3, z - 11);
    grid.cylinder(x, y - 1, z, 3, 2, tone(GOLD, 1.35)).cylinder(x, y, z, 1.6, 1, GOLD);
  }
  grid.box(17, 21, 15, 13, 5, 9, GOLD).box(19, 24, 17, 9, 2, 5, tone(CHERRY, 0.9));
  for (const x of [17, 22, 27]) for (const z of [15, 21]) grid.box(x, 26, z, 3, 3, 3, x === 22 && z === 21 ? CHERRY : GOLD);
  for (const [x, z, k] of [[36, 21, CHERRY], [43, 18, JEWEL_GREEN], [19, 24, NEON.cyan]] as const)
    gem(grid, x, 6 + hill(x - x0 - 1, z - 9), z, k);
  grid.softBox(25, 6, 30, 9, 10, 2, 1, tone(GOLD, 0.82)).box(28, 8, 32, 3, 6, 1, INK);

  // A few coins and one gem have rolled out.
  for (const [x, z] of [[8, 36], [18, 38], [47, 37]] as const)
    grid.cylinder(x, 0, z, 3.4, 2, GOLD).cylinder(x, 1, z, 2, 1, tone(GOLD, 1.35));
  return gem(grid, 32, 0, 35, CHERRY);
}

const JEWEL_GREEN = rgb("#3fcf8e");
/** A cut stone six cubes wide with a light top. */
const gem = (grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): ArtGrid =>
  grid
    .softBox(x, y, z, 6, 4, 6, 1, colour)
    .box(x + 1, y + 3, z + 1, 4, 1, 4, tone(colour, 1.3))
    .box(x + 1, y + 1, z + 5, 2, 2, 1, SNOW);

type Portal = Swatch & { swirl: readonly [Rgb, Rgb, Rgb] };
const PORTALS: readonly Portal[] = [
  { ...swatch("violet", "violet", "ม่วง", "#a56bff"), swirl: [rgb("#7a45e0"), rgb("#b983ff"), rgb("#f3dcff")] },
  { ...swatch("aqua", "aqua", "ฟ้าน้ำทะเล", "#43d5e8"), swirl: [rgb("#2b8fd6"), rgb("#4fdbe8"), rgb("#e2fffb")] },
  { ...swatch("sunset", "sunset", "ส้มยามเย็น", "#ff9a4d"), swirl: [rgb("#f0603f"), rgb("#ffa94d"), rgb("#fff0b3")] },
  { ...swatch("green", "green", "เขียว", "#5fdc7e"), swirl: [rgb("#2fa866"), rgb("#74e58c"), rgb("#efffd0")] },
  { ...swatch("rose", "pink", "ชมพู", "#ff84b7"), swirl: [rgb("#e84f93"), rgb("#ff93c2"), rgb("#ffe8f2")] },
];

/** Stone ring with lit runes; the light inside turns like water in a drain. Wide enough to step into. */
function portalRing(portal: Portal): ArtGrid {
  const w = 84,
    d = 40,
    grid = new ArtGrid(w, 87, d, SOFT_LIGHT),
    cx = w / 2,
    cy = 47,
    z = 15,
    [deep, bright, pale] = portal.swirl;

  // Two low steps, so that people simply walk in.
  grid
    .roundTop(6, 0, 2, w - 12, 2, d - 4, 8, (x, y, zz) =>
      (x + (zz >> 3) * 6) % 13 === 0 || zz % 8 === 2 ? tone(ROCK, 0.8) : y ? ROCK : tone(ROCK, 0.7),
    )
    .roundTop(16, 2, 7, w - 32, 2, d - 15, 5, (x, _y, zz) =>
      zz === d - 9 || x % 11 === 0 ? tone(ROCK, 1.12) : tone(ROCK, 0.95),
    );
  const swirl: ArtPaint = (x, y) => {
    const dx = x + 0.5 - cx,
      dy = y + 0.5 - cy,
      r = Math.hypot(dx, dy),
      wave = Math.sin(Math.atan2(dy, dx) * 3 + r * 0.42);
    return r < 4 ? SNOW : wave > 0.55 ? pale : wave > -0.25 ? bright : r > 24 ? tone(deep, 0.85) : deep;
  };
  disc(grid, cx, cy, z + 2, 3, 31, swirl, { effect: ART_EFFECT.glow });
  disc(
    grid,
    cx,
    cy,
    z - 2,
    11,
    40,
    (x, y) => {
      const dx = x + 0.5 - cx,
        dy = y + 0.5 - cy,
        r = Math.hypot(dx, dy),
        part = ((Math.atan2(dy, dx) / Math.PI + 1) * 8) % 1;
      if (part < 0.07) return tone(ROCK, 0.62);
      if (r > 38 || r < 32.4) return tone(ROCK, 1.16);
      return ROCK;
    },
    { inner: 31 },
  );

  // A lit stone in every second block, on both faces; four golden clasps.
  for (let i = 0; i < 16; i += 1) {
    const a = ((i + 0.5) / 16) * Math.PI * 2,
      x = Math.round(cx + Math.cos(a) * 35.4),
      y = Math.round(cy + Math.sin(a) * 35.4);
    for (const side of [z - 3, z + 9]) {
      if (i % 4 === 1) grid.softBox(x - 4, y - 4, side, 8, 8, 1, 0, GOLD);
      if (i % 2)
        grid.box(
          x - 2,
          y - 2,
          side + (i % 4 === 1 ? Math.sign(side - z) : 0),
          4,
          5,
          1,
          i % 4 === 1 ? bright : pale,
          ART_EFFECT.glow,
        );
    }
  }

  // Crystals and moss at the foot.
  for (const [x, zz, h, k] of [
    [10, 28, 15, bright], [16, 31, 9, pale], [w - 13, 29, 13, bright], [w - 19, 32, 8, deep], [12, 8, 10, deep],
    [w - 14, 7, 12, bright],
  ] as const)
    grid
      .box(x - 2, 2, zz - 2, 5, h - 3, 5, (px) => (px === x - 2 ? tone(k, 1.3) : k), ART_EFFECT.glow)
      .box(x - 1, h - 1, zz - 1, 3, 3, 3, pale, ART_EFFECT.glow);
  for (const [x, zz] of [[24, 33], [54, 34], [32, 5]] as const)
    grid.softBox(x, 2, zz, 7, 2, 3, 0.5, LEAVES[1]!);
  return grid;
}

const SIGNS = [
  ["...#...", "...#...", ".#####.", "#######", ".#####.", ".##.##.", ".#...#."],
  ["..###..", ".###...", "###....", "###....", "###....", ".###..#", "..####."],
  ["....###", "..#####", ".#####.", ".####..", ".###...", "###....", "#......"],
  ["...#...", "..###..", "..###..", ".#####.", ".#####.", ".#####.", "..###.."],
] as const;

/** The same magic drawn on the floor: a landing place. Star, moon, leaf and drop stand in its ring, all upright. */
function magicCircle(portal: Portal): ArtGrid {
  const n = 84,
    c = n / 2,
    [deep, bright, pale] = portal.swirl,
    slice = (Math.PI * 2) / 5,
    ring = 34.5;
  const inSign = (x: number, z: number, i: number): boolean => {
    const angle = (i / 8) * Math.PI * 2,
      u = Math.floor(x - c - Math.sin(angle) * ring + 3.5),
      v = Math.floor(z - c + Math.cos(angle) * ring + 3.5);
    return SIGNS[i % 4]![v]?.[u] === "#";
  };
  return new ArtGrid(n, 1, n).cylinder(
    c,
    0,
    c,
    41.6,
    1,
    (x, _y, z) => {
      const dx = x + 0.5 - c,
        dz = z + 0.5 - c,
        r = Math.hypot(dx, dz),
        angle = Math.atan2(dx, -dz);
      if (r > 39.8 || Math.abs(r - 28.4) < 1) return pale;
      if (r > 28) return [0, 1, 2, 3, 4, 5, 6, 7].some((i) => inSign(x + 0.5, z + 0.5, i)) ? SNOW : deep;

      // A five-pointed star with a sun in the middle.
      const local = Math.abs((((angle % slice) + slice * 1.5) % slice) - slice / 2),
        edge = r * (Math.cos(local) + Math.sin(local) * 1.38);
      if (Math.abs(edge - 26) < 1.8) return pale;
      if (r < 6) return SNOW;
      return edge < 26 ? bright : tone(deep, 0.86);
    },
    ART_EFFECT.glow,
  );
}

const BOTTLE = { wide: 58, high: 25, deep: 30 } as const;
/** Radius of the lying bottle at a place along it: round bottom, long body, shoulder, neck, thick lip. */
function bottleRadius(x: number): number {
  if (x < 3) return 8.2 + x * 0.8;
  if (x < 34) return 10.6;
  if (x < 41) return 10.6 - (x - 33) * 0.86;
  return x < 48 ? 4 : 5;
}
/** What shows through the glass, by the place on the screen: a rolled letter with thicker, curled ends and a red ribbon. */
function letterInside(x: number, down: number): Rgb | null {
  const [from, to] = [7, 32],
    isCurl = x < from + 4 || x >= to - 4,
    half = isCurl ? 6 : 4.2;
  if (x < from || x >= to || Math.abs(down) > half) return null;
  if (down > half - 1.2) return rgb("#a77b4a");
  if (x >= 17 && x < 22) return CHERRY;
  return isCurl && Math.abs(down) < 1.6 ? rgb("#c49a63") : rgb("#fff3d6");
}
/** A letter from the sea: the bottle lies on a little heap of sand, a starfish beside its neck. */
function messageBottle(glass: Rgb): ArtGrid {
  const { wide, high, deep } = BOTTLE,
    grid = new ArtGrid(wide, high, deep, SOFT_LIGHT),
    [left, middle, z] = [3, 14, 13],
    body = tone(glass, 0.9),
    paleGlass = tone(glass, 1.2),
    edge = tone(glass, 0.66);
  grid.roundTop(1, 0, 1, wide - 2, 2, deep - 2, 9, SAND).roundTop(6, 2, 5, 40, 3, deep - 12, 7, tone(SAND, 1.06));
  for (let x = 0; x < 50; x += 1) {
    const r = bottleRadius(x);
    grid.shape(left + x, middle - 11, z - 11, 1, 23, 23, (_u, v, t) => Math.hypot(v - 11, (t - 11) * 1.06) <= r, (_x, y, pz) => {
      const down = (pz - z) - (y - middle) * 0.75;
      // Dark rims above and below, one long streak of light, and the letter with free glass around it.
      if (Math.abs(down) > r * 1.12) return edge;
      if (x > 3 && x < 33 && down < -8 && down > -10) return SNOW;
      return letterInside(x, down) ?? (x > 40 ? paleGlass : body);
    });
  }
  const corkAt = left + 50;
  grid.shape(corkAt - 1, middle - 4, z - 4, 5, 8, 8, (_u, v, t) => Math.hypot(v - 3.5, t - 3.5) <= 3.8, rgb("#b9783f"));
  star(grid, wide - 11, 6, deep - 6, 8, CORAL.colour, 0, 2);
  return grid;
}

/** A round well without a roof: an arch carries a golden bell and a star, wishes lie in the bright water. */
function wishingWell(arch: Rgb): ArtGrid {
  const w = 58,
    c = 29,
    z = 27,
    grid = new ArtGrid(w, 77, 54, SOFT_LIGHT),
    rim = 24,
    stone: ArtPaint = (x, y, pz) => {
      const row = Math.floor((y - 2) / 7),
        at = (Math.atan2(pz + 0.5 - z, x + 0.5 - c) / Math.PI + 1) * 7 + (row % 2) * 0.5;
      return (y - 2) % 7 === 0 || at % 1 < 0.1 ? tone(ROCK, 0.7) : ROCK;
    };
  grid
    .cylinder(c, 0, z, 25.5, 2, LEAVES[0]!)
    .cylinder(c, 1, z, 20, 21, stone)
    .cylinder(c, rim - 3, z, 21.4, 3, tone(ROCK, 1.2))
    .cylinder(c, 14, z, 15.6, 12, null)
    .cylinder(
      c,
      14,
      z,
      15.6,
      5,
      (x, _y, pz) => (Math.abs(Math.hypot(x + 0.5 - c, pz + 0.5 - z) - 12) < 0.8 ? SNOW : NEON.cyan),
      ART_EFFECT.glow,
    );
  for (const [x, pz] of [[22, 30], [36, 28], [30, 36]] as const)
    grid.cylinder(x, 18, pz, 3, 1, GOLD, ART_EFFECT.glow);

  // The arch stands on the rim; its round top is as wide as the well.
  const spring = 46;
  grid.shape(
    6,
    rim - 4,
    z - 3,
    46,
    54,
    6,
    (u, v) => {
      const y = v + rim - 4,
        r = y < spring ? Math.abs(u + 0.5 - 23) : Math.hypot(u + 0.5 - 23, y + 0.5 - spring);
      return r <= 22 && r > 17;
    },
    (x, y) => (y > spring && Math.floor((Math.atan2(y - spring, x - c) / Math.PI) * 8) % 2 ? tone(arch, 1.16) : arch),
  );
  star(grid, c, spring + 24, z + 1, 8, GOLD, 0, 3);
  star(grid, c, spring + 24, z + 4, 5, NEON.yellow, ART_EFFECT.glow);

  // Bell on its beam, with a rope that ends over the water.
  grid
    .box(12, spring + 3, z - 1, 34, 3, 3, WALNUT.colour)
    .cylinder(c, spring - 9, z, 7.4, 3, tone(GOLD, 0.8))
    .cylinder(c, spring - 6, z, 5.6, 7, GOLD)
    .cylinder(c, spring + 1, z, 2, 2, GOLD)
    .box(c - 1, spring - 13, z - 1, 2, 4, 2, INK);
  for (const [x, pz, k] of [[8, 44, ROSE.colour], [48, 45, GOLD], [28, 50, SNOW]] as const)
    grid.softBox(x - 2, 2, pz - 2, 5, 4, 5, 1.5, k);
  return grid;
}

/** Striped balloon as tall as a room, ready to leave, with its captain on board. */
function airBalloon(colour: Rgb): ArtGrid {
  const w = 72,
    c = w / 2,
    grid = new ArtGrid(w, 138, w, 0.97);
  const radius = (v: number) =>
    v < 34 ? 9 + 26 * Math.sin((v / 34) * Math.PI * 0.5) : 35 * Math.sqrt(Math.max(0.03, 1 - ((v - 34) / 36) ** 2));
  const block = (n: number) => (n >> 1) * 2 + 1 - c;
  grid.shape(
    0,
    68,
    0,
    w,
    70,
    w,
    (u, v, t) => Math.hypot(block(u), block(t)) <= radius(v - (v % 4) + 2),
    (x, y, z) => {
      const gore = Math.floor((Math.atan2(block(z), block(x)) / Math.PI + 1) * 4 + 0.5);
      return y < 71 ? WALNUT.colour : y > 89 && y < 99 ? GOLD : gore % 2 ? CREAM.colour : colour;
    },
  );

  // Basket with sandbags, ropes, burner flame.
  grid
    .softBox(c - 13, 0, c - 11, 26, 20, 22, 2, (_x, y) => ((y >> 1) % 3 ? HONEY.colour : tone(HONEY.colour, 0.8)))
    .box(c - 14, 18, c - 12, 28, 4, 24, tone(LEATHER, 0.95))
    .box(c - 11, 5, c - 9, 22, 18, 18, null);
  for (const x of [c - 13, c + 11])
    for (const z of [c - 11, c + 9]) grid.bar(x + 1, 21, z + 1, x + (x < c ? 5 : -3), 69, z + (z < c ? 4 : -2), 2, CREAM.colour);
  grid
    .box(c - 5, 48, c - 4, 10, 4, 8, METAL)
    .box(c - 2, 52, c - 2, 4, 9, 4, NEON.orange, ART_EFFECT.glow)
    .box(c - 1, 52, c - 1, 2, 13, 2, NEON.yellow, ART_EFFECT.glow);
  for (const [x, z] of [[c - 11, c + 11], [c + 5, c + 11], [c - 11, c - 15], [c + 5, c - 15]] as const)
    grid.softBox(x, 5, z, 6, 9, 4, 1, (_x, y) => (y > 11 ? CHERRY : tone(OAK.colour, 1.1)));

  // The captain is a ginger cat with both paws on the edge.
  const cat = CAT_COATS[0]!;
  grid.softBox(c - 6, 5, c - 5, 12, 20, 10, 3, NAVY.colour);
  for (const side of [-1, 1]) round(grid, [c + side * 9, 22, c + 10], [3, 2.4, 3], cat.belly);
  return catHead(grid, [c, 30, c + 1], cat, "awake");
}

/** A shining ball on a golden ring and a cushion: dark below, light above, one clean shine. */
function crystalBall(portal: Portal): ArtGrid {
  const grid = new ArtGrid(26, 25, 24, 0.97),
    c = 13,
    z = 12,
    middle = 16,
    [deep, bright, pale] = portal.swirl;
  grid.softBox(1, 0, 1, 24, 5, 22, 2, (_x, y) => (y === 2 ? GOLD : PLUM.colour));
  for (const [x, pz] of [[0, 0], [23, 0], [0, 21], [23, 21]] as const)
    grid.box(x, 1, pz, 3, 3, 3, GOLD);
  return grid.cylinder(c, 5, z, 7.6, 3, GOLD).ball(
    c,
    middle,
    z,
    11,
    8.6,
    9.6,
    (x, y, pz) => {
      const up = y + 0.5 - middle,
        shine = Math.hypot(x + 0.5 - c + 4, pz + 0.5 - z - 3);
      return up > 2 && shine < 3 ? SNOW : up < -2 ? deep : up < 6 ? bright : pale;
    },
    ART_EFFECT.glow,
  );
}

// ---- Travel pictures behind one frame
const inside = (u: number, v: number, x: number, y: number, r: number) => Math.hypot(u - x, v - y) < r;
type Scene = (u: number, v: number) => Rgb;
const PHOTO = { width: 21, height: 31 } as const;
/** Three holidays. The slanted 2D view shows three of four rows, so round things are painted a little too high. */
const SCENES: readonly Scene[] = [
  // Beach with a palm and a big sun.
  (u, v) =>
    v < 8
      ? SAND
      : u > 12 && u < 16 && v < 21
        ? WALNUT.colour
        : v > 17 && v < 25 && Math.abs(u - 13.5) < 7.5 - Math.abs(v - 21) * 1.2
          ? LEAVES[1]!
          : inside(u, v * 0.75, 5, 18, 3.4)
            ? NEON.yellow
            : v < 14
              ? WATER
              : rgb("#bfe9ff"),
  // One snowy mountain.
  (u, v) => {
    const peak = 26 - Math.abs(u - 10) * 1.9;
    return v < 6
      ? LEAVES[0]!
      : v < peak
        ? v > peak - 7 && v > 15
          ? SNOW
          : u > 10
            ? tone(NAVY.colour, 1.15)
            : tone(NAVY.colour, 1.45)
        : rgb("#ffd3b0");
  },
  // Golden temple at dusk, three roofs and a spire.
  (u, v) => {
    const dx = Math.abs(u - 10);
    return v < 5
      ? LEAVES[0]!
      : dx < (v < 11 ? 8.5 : v < 17 ? 6 : v < 22 ? 3.5 : v < 28 ? 1 : 0)
        ? dx < 1.5 && v < 10
          ? NIGHT
          : v === 11 || v === 17
            ? tone(GOLD, 0.72)
            : GOLD
        : tone(PLUM.colour, 1.1);
  },
];

/** One wide wooden frame with three big pictures. */
function travelPhotos(frame: Rgb): ArtGrid {
  const w = 82,
    h = 45,
    grid = new ArtGrid(w, h, 4, 0.98),
    dark = tone(frame, 0.76),
    { width, height } = PHOTO;
  grid.softBox(0, 0, 0, w, h, 3, 1, (_x, _y, _z, u, v) => {
    const edge = Math.min(u, v, w - 1 - u, h - 1 - v);
    return edge < 1 || edge === 4 ? dark : edge < 4 ? tone(frame, 1.12) : PAPER;
  });
  SCENES.forEach((scene, i) => grid.box(7 + i * (width + 2), 7, 2, width, height, 1, (_x, _y, _z, u, v) => scene(u, v)));
  return grid.box(1, h - 1, 0, w - 2, 1, 4, tone(frame, 1.2));
}

const TRAVEL = ["travel", "holiday", "trip", "ท่องเที่ยว", "เดินทาง"] as const,
  MAGIC = ["magic", "fantasy", "เวทมนตร์", "แฟนตาซี"] as const;
const ROOFS = [CORAL, TEAL, PLUM, MUSTARD] as const;

export const TRAVEL_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([CORAL, TEAL, NAVY, ROSE], (finish) => ({
    model: "suitcases",
    category: "fun",
    name: { en: "Packed suitcases", th: "กระเป๋าเดินทาง" },
    search: [...TRAVEL, "luggage", "bag", "passport", "กระเป๋า"],
    size: [66, 41, 34],
    solid: true,
    build: () => suitcases(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, MOSS, NAVY], (finish) => ({
    model: "camping-set",
    category: "outdoor",
    name: { en: "Camp with tent and fire", th: "ชุดตั้งแคมป์" },
    search: [...TRAVEL, "camping", "tent", "campfire", "แคมป์ปิ้ง", "เต็นท์", "กองไฟ"],
    size: [110, 59, 78],
    solid: true,
    light: { radiusM: 3, colour: NEON.orange },
    build: () => campingSet(finish.colour),
  })),
  ...inFinishes([WALNUT, HONEY, DARKWOOD], (finish) => ({
    model: "treasure-chest",
    category: "fun",
    name: { en: "Treasure chest", th: "หีบสมบัติ" },
    search: [...MAGIC, "gold", "pirate", "coins", "สมบัติ", "โจรสลัด", "ทอง"],
    size: [58, 43, 42],
    solid: true,
    build: () => treasureChest(finish.colour),
  })),
  ...inFinishes(PORTALS, (portal) => ({
    model: "portal-ring",
    category: "fun",
    name: { en: "Magic portal", th: "ประตูวาร์ป" },
    search: [...MAGIC, "teleport", "portal", "gate", "วาร์ป", "ประตูวิเศษ"],
    size: [84, 87, 40],
    light: { radiusM: 3, colour: portal.colour },
    build: () => portalRing(portal),
  })),
  ...inFinishes(PORTALS, (portal) => ({
    model: "magic-circle",
    category: "rugs",
    name: { en: "Magic circle on the floor", th: "วงเวทบนพื้น" },
    search: [...MAGIC, "teleport", "landing", "วาร์ป", "วงเวท"],
    size: [84, 1, 84],
    flat: true,
    light: { radiusM: 2, colour: portal.colour },
    build: () => magicCircle(portal),
  })),
  ...inFinishes(
    [
      swatch("sea", "sea green", "เขียวทะเล", "#a9e3d8"),
      swatch("sky", "sky blue", "ฟ้า", "#a8d4f5"),
      swatch("rose", "rose", "ชมพู", "#f7bccb"),
      swatch("amber", "amber", "อำพัน", "#e6a044"),
    ],
    (finish) => ({
      model: "message-bottle",
      category: "fun",
      name: { en: "Message in a bottle", th: "จดหมายในขวดแก้ว" },
      search: [...TRAVEL, "letter", "sea", "note", "จดหมาย", "ทะเล", "ขวด"],
      size: [BOTTLE.wide, BOTTLE.high, BOTTLE.deep],
      solid: true,
      build: () => messageBottle(finish.colour),
    }),
  ),
  ...inFinishes(ROOFS, (finish) => ({
    model: "wishing-well",
    category: "outdoor",
    name: { en: "Well of wishes with a bell", th: "บ่อน้ำอธิษฐานซุ้มระฆัง" },
    search: [...MAGIC, "wish", "coin", "water", "บ่อน้ำ", "ขอพร"],
    size: [58, 77, 54],
    solid: true,
    blocks: [44, 42],
    light: { radiusM: 1.6, colour: NEON.cyan },
    build: () => wishingWell(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, PLUM, NAVY], (finish) => ({
    model: "air-balloon",
    category: "outdoor",
    name: { en: "Hot-air balloon with a cat captain", th: "บอลลูนลมร้อนกัปตันแมว" },
    search: [...TRAVEL, "balloon", "sky", "flying", "บอลลูน", "ท้องฟ้า"],
    size: [72, 138, 72],
    solid: true,
    blocks: [30, 30],
    light: { radiusM: 1.4, colour: NEON.orange },
    build: () => airBalloon(finish.colour),
  })),
  ...inFinishes(PORTALS, (portal) => ({
    model: "crystal-ball",
    category: "tabletop",
    name: { en: "Crystal ball", th: "ลูกแก้ววิเศษ" },
    search: [...MAGIC, "fortune", "future", "ลูกแก้ว", "ดูดวง"],
    size: [26, 25, 24],
    small: true,
    light: { radiusM: 0.8, colour: portal.colour },
    build: () => crystalBall(portal),
  })),
  ...inFinishes([WALNUT, HONEY, TEAL, CREAM], (finish) => ({
    model: "travel-photos",
    category: "walls",
    name: { en: "Frame of travel photos", th: "กรอบรวมรูปท่องเที่ยว" },
    search: [...TRAVEL, "photo", "frame", "memories", "รูปถ่าย", "กรอบรูป"],
    size: [82, 45, 4],
    wall: 34,
    build: () => travelPhotos(finish.colour),
  })),
];
