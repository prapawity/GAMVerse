import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  BIRCH, CORAL, CREAM, DARKWOOD, HONEY, INK, METAL, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, RUBBER, TEAL, WALNUT, WHITEWOOD, rgb,
  tone, wood,
} from "../materials.js";
import { laptop, mug, pottedSprout } from "../smallThings.js";
import {
  BRASS, CHERRY, GOLD, NEON, NIGHT, PARTY, PLASTIC, SNOW, disc, picture, shinyBall, swatch,
} from "./funParts.js";
import { Painting } from "./wallsPainting.js";

// Instruments and everything that makes sound.
/** White and black keys on a top: pairs and triples of black keys as on a real piano, four cubes per white key. */
const pianoKeys: ArtPaint = (_x, _y, _z, u, _v, w) => {
  const inOctave = Math.floor((u + 2) / 4) % 7,
    black = (u + 2) % 4 < 2 && inOctave !== 0 && inOctave !== 3;
  return black && w < 5 ? INK : u % 4 === 3 ? rgb("#cfc6d6") : PAPER;
};
const SHEET_MUSIC = ["pppppppppppp", "pkpppkppkppp", "gggggggggggg", "ppkpppkpppkp", "gggggggggggg", "pppppppppppp"];
const sheetMusic = picture(SHEET_MUSIC, { p: PAPER, k: INK, g: rgb("#c4bdd2") }, 1, 2);

function uprightPiano(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(62, 53, 29),
    dark = tone(colour, 0.8),
    light = tone(colour, 1.14);
  grid.box(1, 0, 1, 60, 40, 13, wood(colour, 20)).box(0, 40, 0, 62, 2, 16, light).box(0, 0, 0, 62, 3, 15, dark);

  // Front panels, music shelf and candle holders.
  for (const x of [5, 43])
    grid
      .box(x, 29, 14, 14, 9, 1, (_x, _y, _z, u, v) => (u === 0 || v === 0 || u === 13 || v === 8 ? dark : light))
      .box(x + 6, 31, 15, 2, 2, 3, BRASS)
      .box(x + 5, 33, 15, 4, 1, 4, BRASS)
      .box(x + 6, 34, 16, 2, 4, 2, CREAM.colour)
      .box(x + 6, 38, 16, 2, 2, 2, NEON.yellow, ART_EFFECT.glow);
  grid
    .box(20, 26, 14, 22, 2, 3, light)
    .box(19, 28, 14, 12, 12, 1, sheetMusic)
    .box(31, 28, 14, 12, 12, 1, sheetMusic)
    .box(30, 28, 15, 2, 12, 1, tone(PAPER, 0.8));
  grid.box(5, 4, 14, 52, 13, 1, (_x, _y, _z, u, v) =>
    u === 0 || v === 0 || u === 51 || v === 12 || u === 25 || u === 26 ? dark : tone(colour, 0.92),
  );
  for (const x of [26, 30, 34]) grid.box(x, 2, 14, 2, 2, 5, GOLD);

  // Key bed on two turned legs.
  grid
    .box(0, 18, 14, 62, 5, 15, (_x, y) => (y === 18 ? dark : colour))
    .box(4, 23, 17, 54, 1, 11, pianoKeys)
    .box(4, 23, 16, 54, 1, 1, CHERRY)
    .box(0, 23, 14, 4, 4, 15, light)
    .box(58, 23, 14, 4, 4, 15, light)
    .box(4, 23, 28, 54, 1, 1, dark);
  for (const x of [1, 57])
    grid
      .box(x, 0, 23, 4, 18, 4, colour)
      .box(x - 1, 13, 22, 6, 5, 6, dark)
      .box(x - 1, 0, 22, 6, 3, 6, dark);

  // Life on the lid: a plant and a metronome, a wooden pyramid with a pale dial and a leaning pendulum.
  grid.add(pottedSprout(CORAL.colour, 1), 3, 42, 3);
  grid
    .shape(
      41,
      42,
      2,
      14,
      11,
      11,
      (u, v, t) => Math.abs(u - 6.5) < 7 - v * 0.42 && t < 11 - v * 0.4,
      (_x, _y, _z, u, v) => (v < 2 ? DARKWOOD.colour : Math.abs(u - 6.5) < 4.4 - v * 0.3 && v < 10 ? CREAM.colour : HONEY.colour),
    )
    .bar(47, 45, 11, 51, 54, 9, 2, INK);

  // Back: the frame with its cloth.
  return grid.box(6, 5, 0, 50, 32, 1, (_x, _y, _z, u, v) => (u % 13 < 2 || v < 2 || v > 29 ? dark : tone(BIRCH.colour, 0.92)));
}

/** Right edge of a grand piano's body at a depth from the back: straight at the keys, with the famous curve behind. */
const grandEdge = (z: number) =>
  z > 38 ? 65 : z > 20 ? 45 + 20 * (0.5 - 0.5 * Math.cos(((z - 20) / 18) * Math.PI)) : 45 - (Math.max(0, 9 - z) ** 2 / 81) * 16;

function grandPiano(colour: Rgb): ArtGrid {
  const w = 66,
    d = 67,
    grid = new ArtGrid(w, 68, d),
    floor = 21,
    rim = 34,
    light = tone(colour, 1.16),
    dark = tone(colour, 0.76);
  const inBody = (u: number, t: number, inset: number) =>
    u >= inset + Math.max(0, 5 - t) * 0.6 && u < grandEdge(t) - inset && t >= inset && t < d - 14;
  for (const [x, z] of [[4, 46], [55, 46], [20, 8]] as const)
    grid
      .box(x, 3, z, 6, floor - 3, 6, colour)
      .box(x - 1, 14, z - 1, 8, 7, 8, dark)
      .box(x + 1, 0, z + 1, 4, 3, 4, BRASS);
  grid.shape(
    0,
    floor,
    0,
    w,
    rim - floor,
    d,
    (u, _v, t) => inBody(u, t, 0),
    (_x, y) => (y === rim - 1 ? light : y === floor ? dark : colour),
  );

  // Inside: the golden frame and its strings, seen under the open lid.
  grid.shape(0, rim - 4, 0, w, 4, d, (u, _v, t) => inBody(u, t, 2) && t < 44, null);
  grid.shape(
    0,
    rim - 5,
    0,
    w,
    1,
    d,
    (u, _v, t) => inBody(u, t, 2) && t < 44,
    (x, _y, z) => (z > 38 ? CHERRY : (x + (z >> 2)) % 5 < 1 ? tone(GOLD, 0.62) : x % 2 ? rgb("#ffdf94") : GOLD),
  );
  for (const x of [16, 30, 44]) grid.shape(x, rim - 4, 2, 2, 2, 40, (_u, _v, t) => t + 2 > (x > 36 ? 16 : 3), BRASS);

  // Keyboard at the front, between two cheeks.
  grid
    .box(0, floor, d - 14, w, 5, 13, (_x, y) => (y === floor ? dark : colour))
    .box(0, floor + 5, d - 14, 5, 5, 13, light)
    .box(w - 5, floor + 5, d - 14, 5, 5, 13, light)
    .box(5, floor + 5, d - 13, 56, 1, 11, pianoKeys)
    .box(5, floor + 5, d - 14, 56, 1, 1, CHERRY)
    .box(5, floor + 6, d - 16, 56, 6, 2, light);
  grid
    .box(20, rim, 46, 26, 1, 4, light)
    .box(21, rim, 46, 24, 12, 1, sheetMusic)
    .box(20, rim, 45, 26, 13, 1, dark)
    .box(32, rim, 47, 2, 12, 1, tone(PAPER, 0.8));

  // Lid, hinged on the long side, held up by a stick.
  for (let q = 0; q < 34; q += 1) {
    const x = 1 + Math.floor(q * 0.42);
    grid.shape(
      x,
      rim + q,
      1,
      3,
      1,
      43,
      (_u, _v, t) => t >= Math.max(0, q - 22) * 1.6,
      (px, _y, z) => (q === 33 || z === 43 ? light : px === x + 2 ? tone(colour, 1.05) : colour),
    );
  }
  grid.bar(48, rim, 38, 15, rim + 30, 34, 2, BRASS);

  // Pedals on their lyre.
  grid.box(29, 3, 50, 2, 18, 2, BRASS).box(35, 3, 50, 2, 18, 2, BRASS).box(27, 2, 49, 12, 2, 4, dark);
  for (const x of [28, 32, 36]) grid.box(x, 1, 52, 2, 2, 5, GOLD);
  return grid.box(26, 0, 48, 14, 2, 5, dark);
}

/** A music note as one sees it on the seat, back row first. */
const NOTE_ROWS = ["  ######", "  ######", "  #    #", "  #    #", "  #    #", " ##   ##", "###  ###", "###  ###"];
/** The seat of a pianist: a padded top with a big note on it, on brass feet. */
function pianoBench(colour: Rgb, cushion: Rgb): ArtGrid {
  const grid = new ArtGrid(38, 15, 18);
  for (const x of [2, 32]) for (const z of [2, 12]) grid.box(x, 0, z, 4, 9, 4, tone(colour, 0.84)).box(x, 0, z, 4, 2, 4, BRASS);
  return grid
    .box(1, 7, 1, 36, 4, 16, wood(colour, 9))
    .softBox(0, 10, 0, 38, 5, 18, 2, (_x, y) => (y === 10 ? tone(cushion, 0.8) : cushion))
    .box(13, 14, 5, 12, 1, 8, (_x, _y, _z, u, _v, t) => (NOTE_ROWS[t]?.[Math.floor(u / 1.5)] === "#" ? CREAM.colour : null));
}

function stageKeyboard(colour: Rgb): ArtGrid {
  const w = 62,
    grid = new ArtGrid(w, 40, 23),
    bed = 24;
  for (const z of [5, 15]) grid.bar(12, 0, z, 48, bed - 2, z, 3, INK).bar(48, 0, z, 12, bed - 2, z, 3, INK);
  grid.box(9, 0, 1, 4, 3, 22, INK).box(48, 0, 1, 4, 3, 22, INK).box(28, 10, 4, 5, 5, 14, METAL);
  grid.softBox(0, bed, 0, w, 7, 23, 2, (_x, y) => (y < bed + 2 ? tone(colour, 0.72) : colour));
  grid.box(3, bed + 6, 11, w - 6, 1, 11, pianoKeys).box(2, bed + 6, 10, w - 4, 1, 1, INK);
  grid.box(
    24,
    bed + 6,
    3,
    14,
    1,
    6,
    (_x, _y, _z, u, _v, z) =>
      z === 0 || z === 5 || u === 0 || u === 13 ? INK : u % 3 && z > 5 - ((u * 5) % 4) - 1 ? NEON.green : rgb("#1f4a5a"),
    ART_EFFECT.glow,
  );
  for (let i = 0; i < 6; i += 1)
    grid.box(
      5 + i * 3,
      bed + 6,
      6,
      2,
      1,
      2,
      [NEON.pink, NEON.yellow, NEON.cyan][i % 3]!,
      i % 2 ? ART_EFFECT.glow : ART_EFFECT.none,
    );
  for (let i = 0; i < 4; i += 1) grid.box(42 + i * 4, bed + 7, 4, 2, 1, 2, INK).box(42 + i * 4, bed + 7, 4, 1, 1, 1, PAPER);
  for (const x of [4, w - 14]) grid.box(x, bed + 6, 2, 10, 1, 2, INK);
  grid
    .box(20, bed + 7, 0, 22, 9, 1, INK)
    .box(21, bed + 7, 1, 20, 9, 1, (_x, _y, _z, u, v) =>
      u === 9 || u === 10 ? tone(PAPER, 0.8) : v % 3 === 1 && (u * 7) % 5 > 1 && u % 10 > 1 ? INK : PAPER,
    );
  return grid.box(24, bed + 3, 0, 10, 2, 1, PAPER).box(40, bed + 2, 0, 4, 3, 1, INK);
}

const cymbal = (grid: ArtGrid, x: number, y: number, z: number, r: number) =>
  grid
    .cylinder(x, y, z, r, 1, (px, _y, pz) => {
      const from = Math.hypot(px + 0.5 - x, pz + 0.5 - z);
      return from < 2
        ? tone(GOLD, 1.3)
        : Math.floor(from) % 3 === 0
          ? tone(GOLD, 0.86)
          : px - x < -r * 0.3 && pz < z
            ? tone(GOLD, 1.2)
            : GOLD;
    })
    .cylinder(x, y + 1, z, 2, 1, tone(GOLD, 1.2));

/** A drum standing upright: shell with metal rims and lugs, white skin. */
function drum(grid: ArtGrid, x: number, y: number, z: number, r: number, h: number, colour: Rgb): void {
  grid
    .cylinder(x, y, z, r, h, (px, py) =>
      py === y || py === y + h - 1
        ? METAL
        : (px + 40 - Math.floor(x)) % 5 === 0 && py > y + 1 && py < y + h - 2
          ? PLASTIC
          : px - x < -r * 0.4
            ? tone(colour, 1.14)
            : px - x > r * 0.5
              ? tone(colour, 0.86)
              : colour,
    )
    .cylinder(x, y + h - 1, z, r - 1, 1, (px, _y, pz) =>
      Math.hypot(px + 0.5 - x, pz + 0.5 - z) < r * 0.35 ? tone(SNOW, 0.93) : SNOW,
    );
}

function drumKit(colour: Rgb): ArtGrid {
  const w = 80,
    d = 64,
    c = 40,
    grid = new ArtGrid(w, 52, d);

  // A round rug holds the kit together.
  grid.shape(
    0,
    0,
    0,
    w,
    1,
    d,
    (u, _v, t) => Math.hypot((u + 0.5 - c) / c, (t + 0.5 - d / 2) / (d / 2)) <= 1,
    (x, _y, z) => {
      const r = Math.hypot((x + 0.5 - c) / c, (z + 0.5 - d / 2) / (d / 2));
      return r > 0.93 ? CREAM.colour : r > 0.86 ? tone(colour, 0.7) : r > 0.8 ? CREAM.colour : tone(CORAL.colour, 0.72);
    },
  );

  // Bass drum, its skin painted with a star.
  disc(grid, c, 15, 28, 18, 14, (x, y) => (x - c + (y - 15) < -9 ? tone(colour, 1.15) : colour));
  disc(grid, c, 15, 28, 2, 14.4, METAL);
  disc(grid, c, 15, 45, 2, 14.4, METAL);
  disc(grid, c, 15, 46, 1, 12.4, (x, y) => {
    const dx = x + 0.5 - c,
      dy = y + 0.5 - 15,
      r = Math.hypot(dx, dy),
      a = Math.atan2(dx, dy) * 5;
    return r < 5 + Math.cos(a) * 2.6 ? GOLD : r > 11.4 ? tone(colour, 0.8) : SNOW;
  });
  for (const x of [26, 52]) grid.bar(x < c ? x + 3 : x - 1, 8, 40, x < c ? x - 1 : x + 3, 1, 44, 2, METAL);

  // Two toms on the bass drum, floor tom, snare, hi-hat, two big cymbals and the stool.
  grid.box(c - 1, 28, 34, 2, 6, 2, METAL);
  drum(grid, 31, 31, 33, 7.4, 9, colour);
  drum(grid, 49, 31, 33, 7.4, 9, colour);
  for (const x of [57, 70]) grid.box(x, 1, 22, 2, 14, 2, METAL);
  drum(grid, 64, 6, 24, 9, 16, colour);
  grid.box(20, 1, 21, 2, 14, 2, METAL).box(15, 1, 20, 12, 2, 4, INK);
  drum(grid, 21, 15, 22, 7.6, 7, tone(PLASTIC, 0.95));
  grid.box(9, 1, 32, 2, 32, 2, METAL).box(6, 1, 30, 8, 2, 6, INK);
  cymbal(grid, 10, 28, 33, 7.4);
  cymbal(grid, 10, 30, 33, 7.4);
  for (const [x, z, y] of [[18, 42, 46], [66, 42, 50]] as const) {
    grid
      .box(x, 1, z, 2, y, 2, METAL)
      .box(x - 4, 1, z, 10, 2, 2, INK)
      .box(x, 1, z - 4, 2, 2, 10, INK);
    cymbal(grid, x + 1, y, z + 1, 10);
  }
  grid
    .cylinder(c, 1, 9, 6, 2, INK)
    .cylinder(c, 3, 9, 2, 9, METAL)
    .cylinder(c, 11, 9, 7.6, 4, (_x, y) => (y === 14 ? tone(CORAL.colour, 1.1) : CORAL.colour));
  grid.bar(16, 22, 18, 27, 23, 26, 2, BIRCH.colour).bar(20, 22, 27, 28, 23, 18, 2, BIRCH.colour);
  return grid;
}

/** Outline of a guitar body, waist and all: half its width at a height, or 0 outside. */
type Outline = (y: number) => number;
const bow = (y: number, middle: number, reach: number, width: number) =>
  Math.sqrt(Math.max(0, 1 - ((y - middle) / reach) ** 2)) * width;
const GUITAR = { width: 26, height: 66, depth: 17, centre: 13, low: 7, frontLight: 0.9 } as const;
const guitarGrid = () => new ArtGrid(GUITAR.width, GUITAR.height, GUITAR.depth, GUITAR.frontLight);

/** Neck with frets, and a head with six pegs. */
function guitarNeck(grid: ArtGrid, y: number, z: number, length: number, board: Rgb, head: Rgb): void {
  const x = GUITAR.centre - 2,
    top = y + length;
  grid
    .box(x, y, z, 4, length, 3, (_x, py, pz, u) =>
      pz < z + 2 ? HONEY.colour : py % 5 === 0 ? METAL : u === 1 || u === 2 ? tone(board, 1.2) : board,
    )
    .softBox(x - 1, top, z - 1, 6, 10, 4, 1, head);
  for (const px of [x - 3, x + 5]) for (const py of [top + 1, top + 4, top + 7]) grid.box(px, py, z, 2, 2, 2, PLASTIC);
}

/** Tripod with a padded yoke: the guitar leans in it. */
function guitarStand(grid: ArtGrid): void {
  const c = GUITAR.centre;
  grid
    .bar(c, 12, 5, c - 10, 0, 16, 2, INK)
    .bar(c, 12, 5, c + 10, 0, 16, 2, INK)
    .bar(c, 14, 4, c, 0, 0, 2, INK)
    .box(c - 1, 8, 4, 2, 32, 2, INK)
    .box(c - 8, 5, 6, 16, 2, 7, INK)
    .box(c - 8, 5, 12, 3, 4, 2, INK)
    .box(c + 5, 5, 12, 3, 4, 2, INK);
}

const acousticBody: Outline = (y) =>
  y < 0 || y > 29 ? 0 : Math.max(bow(y, 9, 9.6, 13), y > 14 ? bow(y, 21.5, 8.4, 9.8) : 0, y > 11 && y < 20 ? 8 : 0);

function acousticGuitar(colour: Rgb): ArtGrid {
  const grid = guitarGrid(),
    c = GUITAR.centre,
    low = GUITAR.low,
    rim = tone(colour, 0.55),
    light = tone(colour, 1.18);
  guitarStand(grid);
  grid.shape(
    0,
    low,
    7,
    GUITAR.width,
    30,
    6,
    (u, v) => Math.abs(u + 0.5 - c) <= acousticBody(v),
    (x, y, z) => {
      const v = y - low,
        from = Math.abs(x + 0.5 - c),
        hole = Math.hypot(x + 0.5 - c, (v - 18) * 0.85);
      if (z < 12) return tone(colour, 0.68);
      if (from > acousticBody(v) - 1.4 || v < 1 || v > 28) return rim;
      if (hole < 3.6) return RUBBER;
      if (hole < 5) return CREAM.colour;
      if (x > c + 2 && v > 9 && v < 15 && x + v < c + 22) return tone(colour, 0.7);
      return x < c - 6 && v > 5 && v < 13 ? light : colour;
    },
  );
  grid.box(c - 5, low + 5, 13, 10, 3, 1, tone(colour, 0.45)).box(c - 2, low + 8, 13, 4, 14, 1, (x) => (x % 2 ? SNOW : null));
  guitarNeck(grid, low + 22, 11, 27, tone(DARKWOOD.colour, 0.9), tone(colour, 0.7));
  return grid.bar(c + 6, low + 27, 6, c + 12, low + 6, 5, 2, CHERRY);
}

/** Two horns stand clear of the neck, the left one longer: a body no acoustic guitar has. */
const inElectricBody = (x: number, v: number) => {
  const lower = Math.abs(x) <= bow(v, 8, 8.8, 12),
    waist = v > 9 && v < 17 && Math.abs(x) <= 9;
  const horn = (out: number, top: number) => v >= 15 && v < top && out >= 4.6 && out <= 11.4 - Math.max(0, v - top + 5) * 0.8;
  return lower || waist || horn(-x, 28) || horn(x, 24);
};

function electricGuitar(colour: Rgb): ArtGrid {
  const grid = guitarGrid(),
    c = GUITAR.centre,
    low = GUITAR.low;
  guitarStand(grid);
  grid.shape(
    0,
    low,
    8,
    GUITAR.width,
    28,
    4,
    (u, v) => inElectricBody(u + 0.5 - c, v),
    (x, y, z) => {
      const px = x + 0.5 - c,
        v = y - low;
      if (z < 11) return tone(colour, 0.62);
      if (!inElectricBody(px - 1.2, v) || !inElectricBody(px + 1.2, v) || !inElectricBody(px, v - 1)) return tone(colour, 0.72);
      if (px > -1 && v > 2 && v < 17 && px < 7 && px + v * 0.4 < 11) return SNOW;
      return px < -4 && v > 9 && v < 22 ? tone(colour, 1.4) : colour;
    },
  );
  for (const v of [8, 14]) grid.box(c - 4, low + v, 12, 8, 3, 1, (_x, _y, _z, u) => (u % 2 ? PLASTIC : INK));
  grid
    .box(c - 4, low + 3, 12, 8, 3, 1, METAL)
    .box(c + 5, low + 3, 12, 2, 3, 1, GOLD)
    .box(c + 7, low + 7, 12, 2, 3, 1, GOLD)
    .box(c - 2, low + 6, 13, 4, 16, 1, (x) => (x % 2 ? SNOW : null));
  guitarNeck(grid, low + 16, 10, 33, rgb("#8a5a44"), colour);
  return grid.bar(c + 10, low + 5, 11, c + 11, 0, 14, 2, RUBBER);
}

function guitarAmp(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(30, 31, 17);
  for (const x of [2, 25]) grid.box(x, 0, 2, 3, 2, 12, INK);
  grid
    .softBox(0, 2, 0, 30, 26, 15, 2, colour)
    .box(2, 4, 14, 26, 15, 1, (x, y) =>
      (x + y) % 4 === 0 ? tone(BIRCH.colour, 0.82) : (x - y + 60) % 4 === 0 ? tone(BIRCH.colour, 0.92) : BIRCH.colour,
    )
    .box(2, 20, 14, 26, 5, 1, GOLD);
  for (let i = 0; i < 5; i += 1) grid.box(4 + i * 4, 21, 15, 2, 3, 1, INK);
  grid
    .box(25, 21, 15, 2, 3, 1, CHERRY, ART_EFFECT.glow)
    .box(4, 5, 15, 7, 3, 1, GOLD)
    .box(9, 28, 6, 2, 2, 3, INK)
    .box(19, 28, 6, 2, 2, 3, INK)
    .box(9, 30, 6, 12, 1, 3, INK);
  grid.box(4, 6, 0, 22, 12, 1, (_x, _y, _z, _u, v) => (v % 4 < 2 ? tone(colour, 0.55) : tone(colour, 0.8)));
  return grid.bar(24, 22, 16, 27, 1, 16, 1, INK);
}

function microphone(): ArtGrid {
  const grid = new ArtGrid(18, 59, 18),
    c = 9;
  grid
    .cylinder(c, 0, c, 8, 2, (x, y, z) => (y === 1 && Math.hypot(x + 0.5 - c, z + 0.5 - c) > 6 ? METAL : INK))
    .cylinder(c, 2, c, 2, 2, METAL)
    .box(c - 1, 4, c - 1, 2, 42, 2, METAL)
    .box(c - 2, 24, c - 2, 4, 4, 4, INK);

  // The microphone leans toward the singer.
  grid
    .softBox(c - 2, 45, c - 3, 4, 4, 5, 1, INK)
    .bar(c, 46, c - 3, c, 53, c + 1, 4, INK)
    .ball(c, 55, c + 3, 4, 4, 4, (x, y, z) => ((x + y + z) % 2 ? METAL : tone(METAL, 1.25)))
    .ball(c, 55, c + 3, 4.1, 1, 4.1, GOLD);
  return grid
    .box(c + 1, 50, c + 1, 1, 2, 1, NEON.green, ART_EFFECT.glow)
    .bar(c - 1, 46, c - 3, c - 5, 2, c - 3, 1, INK)
    .bar(c - 5, 0, c - 3, 1, 0, c + 5, 1, INK);
}

/** Loudspeaker cone, round and shiny in the middle. */
function cone(grid: ArtGrid, x: number, y: number, z: number, r: number, light?: Rgb): void {
  disc(grid, x, y, z, 1, r, light ?? METAL, light ? { effect: ART_EFFECT.glow } : {});
  disc(grid, x, y, z, 1, r - 1.2, RUBBER);
  disc(grid, x, y, z, 1, r * 0.68, INK);
  disc(grid, x, y, z, 2, r * 0.34, (px, py) => (px < x && py > y ? PLASTIC : METAL));
}

function speakerTower(colour: Rgb): ArtGrid {
  const w = 28,
    grid = new ArtGrid(w, 68, 23);
  for (const x of [2, w - 6]) for (const z of [2, 15]) grid.box(x, 0, z, 4, 2, 4, RUBBER);
  grid
    .softBox(0, 2, 0, w, 40, 21, 2, (_x, y) => (y < 5 ? tone(colour, 0.7) : colour))
    .softBox(2, 42, 1, w - 4, 26, 19, 2, tone(colour, 1.1));
  cone(grid, 14, 14.5, 21, 10, NEON.pink);
  cone(grid, 14, 33, 21, 7, NEON.cyan);
  cone(grid, 14, 51, 20, 7, NEON.yellow);
  grid.box(5, 60, 20, 18, 5, 1, INK);
  for (let i = 0; i < 6; i += 1)
    grid.box(
      6 + i * 3,
      61,
      20,
      2,
      3,
      1,
      i < 3 ? NEON.green : i < 5 ? NEON.yellow : NEON.pink,
      i > 3 ? ART_EFFECT.blink : ART_EFFECT.glow,
    );
  for (const y of [8, 48])
    grid.box(6, y, 0, 16, 12, 1, (_x, _y, _z, u, v) =>
      u === 0 || v === 0 || u === 15 || v === 11 ? METAL : u === 5 || u === 10 ? CHERRY : tone(colour, 0.6),
    );
  for (const x of [0, w - 1]) grid.box(x, 26, 7, 1, 4, 8, INK);

  // Stickers of past concerts on the roof.
  disc(grid, 14, 33, 22, 1, 1.4, GOLD);
  grid
    .box(5, 67, 4, 7, 1, 5, NEON.yellow)
    .box(6, 67, 5, 5, 1, 3, CHERRY)
    .box(15, 67, 9, 8, 1, 6, SNOW)
    .box(17, 67, 11, 4, 1, 2, TEAL.colour);
  return grid;
}

function shelfSpeakers(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(34, 20, 12);
  for (const x of [0, 23]) {
    grid.softBox(x, 0, 0, 11, 20, 11, 1, (_x, _y, z) => (z > 9 ? CREAM.colour : colour));
    cone(grid, x + 5.5, 6.5, 11, 4.4);
    cone(grid, x + 5.5, 15, 11, 2.6);
    grid.box(x + 3, 5, 0, 5, 5, 1, INK);
  }
  return grid;
}

/** A turning record on its deck, seen from above. */
function turntable(grid: ArtGrid, x: number, y: number, z: number, label: Rgb): void {
  grid.roundTop(x, y, z, 23, 3, 20, 2, PLASTIC).cylinder(x + 9.5, y + 3, z + 10, 8.6, 1, (px, _y, pz) => {
    const dx = px + 0.5 - x - 9.5,
      dz = pz + 0.5 - z - 10,
      r = Math.hypot(dx, dz);
    return r < 1 ? METAL : r < 3.4 ? label : Math.abs(dx + dz) < 2 && r > 4 ? rgb("#6b6284") : Math.floor(r) % 2 ? RUBBER : INK;
  });
  grid
    .box(x + 19, y + 3, z + 2, 3, 3, 3, METAL)
    .bar(x + 20, y + 5, z + 4, x + 16, y + 4, z + 14, 2, METAL)
    .box(x + 19, y + 3, z + 10, 2, 1, 7, INK)
    .box(x + 19, y + 4, z + 12, 2, 1, 2, NEON.orange, ART_EFFECT.glow)
    .box(x + 1, y + 3, z + 17, 2, 1, 2, NEON.green, ART_EFFECT.glow);
}

function djDesk(colour: Rgb): ArtGrid {
  const w = 82,
    d = 34,
    top = 34,
    grid = new ArtGrid(w, 45, d),
    dark = tone(colour, 0.7);

  // The front faces the dancers: a lit equaliser between two speakers.
  grid
    .roundTop(0, 0, 4, w, 3, 28, 3, RUBBER)
    .box(2, 3, 5, w - 4, top - 6, 26, dark)
    .roundTop(0, top - 3, 0, w, 3, d, 3, (_x, y) => (y === top - 1 ? INK : colour));
  grid.box(18, 5, 31, w - 36, top - 10, 1, INK).box(
    20,
    7,
    31,
    w - 40,
    top - 14,
    1,
    (_x, _y, _z, u, v) => {
      const bar = Math.floor(u / 4),
        high = [5, 9, 14, 18, 12, 19, 16, 10, 13, 7, 4][bar] ?? 6;
      return u % 4 === 3 || v % 3 === 2 || v > high ? NIGHT : v > 14 ? NEON.pink : v > 8 ? NEON.yellow : NEON.cyan;
    },
    ART_EFFECT.glow,
  );
  cone(grid, 10, 17, 31, 7, NEON.pink);
  cone(grid, w - 10, 17, 31, 7, NEON.pink);
  for (const x of [2, 15, w - 18, w - 5]) grid.box(x, 4, 31, 3, top - 8, 1, colour);
  turntable(grid, 3, top, 8, CORAL.colour);
  turntable(grid, w - 26, top, 8, TEAL.colour);

  // Mixer, laptop, headphones and a drink.
  grid.roundTop(30, top, 12, 22, 4, 18, 1, INK);
  for (let i = 0; i < 4; i += 1)
    grid
      .box(32 + i * 5, top + 4, 14, 2, 1, 2, [NEON.pink, NEON.yellow, NEON.cyan, NEON.green][i]!, ART_EFFECT.glow)
      .box(32 + i * 5, top + 4, 18, 2, 1, 6, METAL)
      .box(32 + i * 5, top + 4, 19 + ((i * 3) % 4), 3, 2, 2, PAPER);
  grid.box(36, top + 4, 26, 10, 1, 2, METAL).box(42, top + 4, 25, 3, 2, 4, CHERRY);
  grid.add(laptop(0).turned(2), 34, top, 0).box(30, top, 1, 24, 0, 1, null);
  grid
    .shape(
      61,
      top + 3,
      2,
      15,
      9,
      4,
      (u, v) => {
        const r = Math.hypot(u - 7, v);
        return r < 8 && r > 5.6;
      },
      INK,
    )
    .softBox(59, top, 1, 5, 7, 6, 1.5, CHERRY)
    .softBox(73, top, 1, 5, 7, 6, 1.5, CHERRY)
    .add(mug(MUSTARD.colour), 5, top, 2);

  // Back, where the DJ stands: a shelf full of records.
  grid
    .box(6, 6, 5, w - 12, 20, 9, null)
    .box(6, 6, 13, w - 12, 20, 1, tone(colour, 0.5))
    .box(6, 6, 6, w - 12, 15, 7, (x) => (x % 23 > 20 ? null : PARTY[(x * 7 + (x >> 2)) % PARTY.length]!));
  return grid;
}

function gramophoneTop(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(34, 46, 30);
  for (const x of [5, 25]) for (const z of [3, 20]) grid.box(x, 0, z, 3, 2, 3, BRASS);
  grid
    .roundTop(3, 2, 1, 27, 3, 24, 1, tone(colour, 0.8))
    .box(4, 5, 2, 25, 8, 22, wood(colour, 9))
    .roundTop(3, 13, 1, 27, 2, 24, 1, tone(colour, 1.12))
    .box(9, 7, 24, 15, 4, 1, (_x, _y, _z, u, v) => (u % 14 === 0 || v % 3 === 0 ? BRASS : tone(colour, 0.7)));
  grid.cylinder(16, 15, 14, 9.4, 1, METAL).cylinder(16, 16, 14, 9, 1, (x, _y, z) => {
    const r = Math.hypot(x + 0.5 - 16, z + 0.5 - 14);
    return r < 3 ? CORAL.colour : Math.floor(r) % 3 === 0 ? tone(INK, 1.15) : RUBBER;
  });

  // Horn: a bent pipe that opens like a flower toward the listener.
  grid.bar(27, 15, 6, 27, 24, 5, 3, BRASS).bar(27, 24, 5, 21, 29, 8, 4, BRASS);
  for (let q = 0; q < 14; q += 1) {
    const r = 2 + (q / 13) ** 1.7 * 11.5,
      cx = 21 - q * 0.42,
      cy = 29 + q * 0.32,
      z = 8 + Math.floor(q * 1.25);
    disc(
      grid,
      cx,
      cy,
      z,
      2,
      r,
      (x, y) => {
        const petal = Math.floor((Math.atan2(y + 0.5 - cy, x + 0.5 - cx) / Math.PI) * 4 + 8.5) % 2;
        return q > 11 ? tone(GOLD, 1.25) : petal ? GOLD : tone(GOLD, 0.84);
      },
      { inner: q > 4 ? r - 2.4 : 0 },
    );
  }
  disc(grid, 17, 32.2, 17, 1, 8, (x, y) => tone(BRASS, 1 - Math.max(0, 8 - Math.hypot(x - 17, y - 32)) * 0.045));
  return grid.bar(29, 9, 12, 33, 9, 12, 2, METAL).box(32, 5, 11, 2, 6, 2, METAL).box(31, 4, 11, 3, 2, 3, BIRCH.colour);
}

/** The gramophone on its own cabinet, one door open so that the records show. */
function gramophoneCabinet(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(36, 68, 30),
    tall = 24,
    dark = tone(colour, 0.76);
  for (const x of [2, 28]) for (const z of [2, 20]) grid.box(x, 0, z, 4, 4, 4, dark);
  grid.box(1, 3, 1, 32, tall - 5, 24, wood(colour, 8, "y")).roundTop(0, tall - 2, 0, 34, 2, 26, 1, tone(colour, 1.1));
  grid
    .box(3, 5, 25, 14, tall - 9, 1, (_x, _y, _z, u, v) =>
      u === 0 || v === 0 || u === 13 || v === 14
        ? dark
        : Math.abs(u - 6.5) / 4 + Math.abs(v - 7) / 5 < 1
          ? GOLD
          : tone(colour, 1.06),
    )
    .box(15, 12, 26, 1, 3, 1, GOLD);
  grid.box(18, 5, 10, 13, tall - 9, 15, null).box(18, 5, 10, 13, tall - 9, 1, tone(colour, 0.5));
  for (let i = 0; i < 6; i += 1)
    grid.box(18 + i * 2, 5, 12, 2, 11 + (i % 2), 12, (_x, _y, _z, _u, v) =>
      v % 5 === 3 ? PAPER : PARTY[(i * 5 + 2) % PARTY.length]!,
    );
  grid.box(31, 5, 25, 2, tall - 9, 5, tone(colour, 1.06));
  return grid
    .add(gramophoneTop(colour), 1, tall - 2, -1)
    .box(0, tall - 2, 0, 34, 2, 26, (x, y, z) =>
      y === tall - 1 && x > 0 && x < 33 && z > 0 && z < 25 ? colour : tone(colour, 1.12),
    );
}

function jukebox(colour: Rgb): ArtGrid {
  const w = 42,
    h = 68,
    grid = new ArtGrid(w, h, 26),
    c = 21,
    spring = 46;
  const arch = (r: number) => (u: number, v: number) =>
    v < spring ? Math.abs(u + 0.5 - c) <= r : Math.hypot(u + 0.5 - c, v + 0.5 - spring) <= r;
  grid.box(1, 0, 1, w - 2, 3, 22, RUBBER).shape(0, 3, 0, w, h - 3, 22, (u, v) => arch(21)(u, v + 3), wood(colour, 7, "y"));

  // Bright tubes follow the arch, in three colours one above the other.
  const tube = (outer: number, inner: number, z: number, paint: ArtPaint) =>
    grid.shape(0, 6, z, w, h - 6, 1, (u, v) => arch(outer)(u, v + 6) && !arch(inner)(u, v + 6), paint, ART_EFFECT.glow);
  grid.shape(0, 4, 22, w, h - 4, 2, (u, v) => arch(20)(u, v + 4), tone(colour, 0.8));
  tube(20, 16.5, 24, (_x, y) => (y < 24 ? NEON.orange : y < 46 ? NEON.yellow : NEON.pink));
  tube(15.5, 14, 23, NEON.cyan);
  grid.shape(0, 34, 22, w, h - 34, 2, (u, v) => arch(13)(u, v + 34), NIGHT, ART_EFFECT.glow);

  // Window with records, title strips, buttons and a golden grille.
  for (let i = 0; i < 7; i += 1) grid.box(11 + i * 3, 36, 24, 2, 11, 1, PARTY[i % PARTY.length]!, ART_EFFECT.glow);
  disc(grid, c, 53, 24, 1, 5, (x, y) =>
    Math.hypot(x + 0.5 - c, y + 0.5 - 53) < 2 ? CHERRY : Math.abs(x - c + y - 53) < 2 ? rgb("#7a7196") : RUBBER,
  );
  grid
    .box(8, 26, 24, 26, 8, 2, PLASTIC)
    .box(9, 28, 26, 24, 5, 1, (_x, _y, _z, u, v) =>
      v === 2 ? PLASTIC : u % 6 < 5 ? (v > 2 ? NEON.white : rgb("#ffd9c2")) : CHERRY,
    );
  for (let i = 0; i < 8; i += 1) grid.box(9 + i * 3, 25, 25, 2, 2, 2, i % 3 ? CREAM.colour : CHERRY);
  grid.box(9, 5, 24, 24, 19, 1, (x, y) =>
    Math.abs(x + 0.5 - c) < 1 || (Math.abs(x + 0.5 - c) + y) % 6 < 2 ? GOLD : tone(CHERRY, 0.8),
  );
  shinyBall(grid, c, h - 2, 13, 3, 2, 3, GOLD);

  // Sides: a sunk panel between two lit tubes.
  for (const x of [0, w - 1])
    grid
      .box(x, 7, 3, 1, 38, 16, (_x, _y, _z, _u, v, t) => (v < 2 || v > 35 ? GOLD : t < 3 || t > 12 ? null : tone(colour, 0.72)))
      .box(x, 9, 4, 1, 34, 2, NEON.cyan, ART_EFFECT.glow)
      .box(x, 9, 16, 1, 34, 2, NEON.pink, ART_EFFECT.glow);
  return grid.box(6, 8, 0, 30, 22, 1, (_x, _y, _z, u, v) =>
    u === 0 || v === 0 || u === 29 || v === 21 ? tone(colour, 0.6) : v % 5 < 2 ? tone(colour, 0.5) : tone(colour, 0.84),
  );
}

const DISCO = { wide: 38, high: 70, deep: 31 } as const;
const MIRROR = [rgb("#f4f7ff"), rgb("#aebbe6"), rgb("#7c8bc4")] as const,
  MIRROR_JOINT = rgb("#4a5284");
/**
 * Square mirrors in rows, as the 2D view sees them: the ball shows the same grid of tiles from every side, bright at the
 * upper left, darker at the lower right, with a few coloured ones.
 */
function mirrorBall(grid: ArtGrid, [cx, cy, cz]: readonly [number, number, number], radius: number): void {
  const tile = 5,
    colours = [NEON.pink, NEON.cyan, NEON.yellow];
  grid.ball(
    cx,
    cy,
    cz,
    radius,
    radius * 0.8,
    radius * 0.8,
    (x, y, z) => {
      const facesFront = Math.abs(z + 0.5 - cz) >= Math.abs(x + 0.5 - cx) * 0.6,
        across = facesFront ? x - Math.floor(cx) : z - Math.floor(cz),
        // Rows as they appear on the screen, counted from the middle of the ball.
        down = Math.round((facesFront ? Math.abs(z + 0.5 - cz) : Math.abs(x + 0.5 - cx)) - (y + 0.5 - cy) * 0.75),
        [column, row] = [Math.floor((across + 2) / tile), Math.floor((down + 2) / tile)];
      if ((across + 2 + tile * 9) % tile === 0 || (down + 2 + tile * 9) % tile === 0) return MIRROR_JOINT;
      const pick = (column * 7 + row * 4 + 66) % 11;
      if (pick < 3 && Math.abs(column) + Math.abs(row) > 0) return colours[pick]!;
      return MIRROR[Math.max(0, Math.min(2, 1 + Math.sign(column + row)))]!;
    },
    ART_EFFECT.spin,
  );
}
/** A white four-pointed flash of light, upright and flat. */
function sparkle(grid: ArtGrid, x: number, y: number, z: number, reach: number): void {
  grid
    .box(x - reach, y, z, reach * 2 + 2, 2, 1, SNOW, ART_EFFECT.glow)
    .box(x, y - reach - 1, z, 2, reach * 2 + 4, 1, SNOW, ART_EFFECT.glow);
}
/** The big ball hangs on a chain from a slim dark arm. The foot is small and dark: the ball is what one should see. */
function discoBall(): ArtGrid {
  const { wide, high, deep } = DISCO,
    c = wide / 2,
    front = 16,
    steel = rgb("#4a4460"),
    grid = new ArtGrid(wide, high, deep, 0.95);
  grid.cylinder(c, 0, 13, 12, 2, INK).cylinder(c, 2, 13, 10, 1, steel);
  grid.box(c - 2, 2, 1, 4, high - 5, 3, steel).box(c - 2, high - 3, 1, 4, 3, front + 1, steel);
  for (let y = 50; y < high - 3; y += 1) grid.box(c - 1, y, front - 1, 2, 1, 2, y % 4 < 2 ? METAL : SNOW);
  mirrorBall(grid, [c, 36, front], 18);
  sparkle(grid, 9, 44, 24, 3);
  sparkle(grid, 27, 34, 29, 2);
  return grid;
}

const KARAOKE = { wide: 44, high: 62, deep: 34 } as const;
/** The microphone of the singer, as large as the 2D view needs it: a round silver head on a thick handle and a stand. */
function bigMicrophone(grid: ArtGrid, x: number, z: number): void {
  const steel = [rgb("#e8ecf7"), rgb("#9aa3bd")] as const;
  grid
    .cylinder(x, 0, z, 6, 2, INK)
    .box(x - 1, 2, z - 1, 2, 20, 2, METAL)
    .box(x - 2, 18, z - 2, 4, 13, 4, INK)
    .box(x - 2, 27, z - 2, 4, 2, 4, CHERRY)
    .ball(x, 36, z, 5.6, 6, 4.6, (px, py, pz) => (((px >> 1) + (py >> 1) + (pz >> 1)) % 2 ? steel[0] : steel[1]))
    .box(x - 5, 34, z - 4, 10, 2, 8, tone(METAL, 0.7));
}
/** A singing machine: a screen that says SING over the line of the song, two loudspeakers, one big microphone in front. */
function karaoke(colour: Rgb): ArtGrid {
  const { wide, high, deep } = KARAOKE,
    back = 20,
    grid = new ArtGrid(wide, high, deep, 0.92),
    view = new Painting(wide - 6, 27, 32);
  grid
    .roundTop(0, 0, 0, wide, 3, back + 2, 3, RUBBER)
    .box(1, 3, 1, wide - 2, 26, back, (_x, y) => (y > 26 ? tone(colour, 1.2) : colour))
    .softBox(0, 29, 6, wide, high - 29, 10, 2, INK);
  for (const [x, light] of [[11, NEON.pink], [wide - 11, NEON.cyan]] as const) cone(grid, x, 15, back + 1, 8, light);

  // Big word, two notes, and a line of text of which the first half has already been sung.
  view
    .fill(rgb("#4a2f9e"))
    .centredText(0, view.w, 13, "SING", NEON.yellow, 2)
    .rect(4, 6, view.w - 8, 3, NEON.white)
    .rect(4, 6, (view.w - 8) * 0.55, 3, NEON.pink)
    .rect(8, 1, view.w - 16, 3, rgb("#8f7ad6"));
  grid.box(3, 32, 16, view.w, view.h, 1, view.paint(), ART_EFFECT.glow);
  bigMicrophone(grid, wide / 2, deep - 7);
  return grid.box(6, 6, 0, wide - 12, 20, 1, (_x, _y, _z, _u, v) => (v % 5 < 2 ? tone(colour, 0.5) : tone(colour, 0.8)));
}

/** Thai xylophone: wooden bars hang in a boat-shaped case. */
function ranat(colour: Rgb): ArtGrid {
  const w = 64,
    grid = new ArtGrid(w, 26, 22),
    dip = (x: number) => Math.round(((x - w / 2 + 0.5) / (w / 2)) ** 2 * 11),
    gold = GOLD;
  grid.roundTop(w / 2 - 12, 0, 3, 24, 3, 16, 3, tone(colour, 0.8)).roundTop(w / 2 - 8, 3, 5, 16, 4, 12, 2, colour);
  grid.shape(
    0,
    5,
    1,
    w,
    23,
    20,
    (u, v) => v >= dip(u) && v < dip(u) + 9,
    (x, y, z) => {
      const rim = y - 5 - dip(x);
      return rim === 8 || rim === 0 ? gold : (z === 1 || z === 20) && rim > 2 && rim < 6 && x % 6 < 3 ? gold : colour;
    },
  );
  grid.shape(3, 8, 4, w - 6, 20, 14, (u, v) => v + 8 >= 5 + dip(u + 3) + 4, null);
  for (let i = 0; i < 19; i += 1) {
    const x = 4 + i * 3,
      y = 5 + dip(x) + 6;
    grid.box(x, y, 3, 2, 2, 16, (_x, _y, z) => (z === 6 || z === 15 ? CHERRY : i % 2 ? HONEY.colour : OAK.colour));
  }
  for (const x of [0, w - 3]) grid.box(x, 16, 0, 3, 10, 22, tone(colour, 1.05)).box(x, 24, 1, 3, 2, 20, gold);
  return grid
    .bar(22, 16, 8, 34, 14, 14, 2, BIRCH.colour)
    .ball(36, 15, 15, 2.4, 2.2, 2.4, CORAL.colour)
    .bar(44, 17, 7, 33, 14, 9, 2, BIRCH.colour)
    .ball(32, 15, 9, 2.4, 2.2, 2.4, CORAL.colour);
}

/** Thai long drum with its pleated skirt, for processions. */
function longDrum(colour: Rgb): ArtGrid {
  const c = 11,
    grid = new ArtGrid(22, 48, 22);
  grid
    .cylinder(c, 0, c, 8, 3, GOLD, 0, 7)
    .cylinder(c, 3, c, 6.4, 12, tone(WALNUT.colour, 1.05), 0, 3.6)
    .cylinder(c, 6, c, 6.2, 2, GOLD)
    .cylinder(c, 11, c, 5, 2, GOLD)
    .cylinder(c, 15, c, 4, 6, WALNUT.colour, 0, 7);
  grid.cylinder(
    c,
    19,
    c,
    10.4,
    20,
    (x, y, z) => {
      const fold = Math.floor((Math.atan2(z + 0.5 - c, x + 0.5 - c) / Math.PI) * 9 + 9);
      return y < 22 ? GOLD : y > 34 ? (fold % 2 ? GOLD : tone(GOLD, 0.85)) : fold % 2 ? colour : tone(colour, 0.8);
    },
    0,
    8.4,
  );
  grid
    .cylinder(c, 39, c, 9.4, 7, (x, y) =>
      y === 45 || y === 39 ? tone(WALNUT.colour, 0.8) : x % 3 === 0 ? CREAM.colour : WALNUT.colour,
    )
    .cylinder(c, 46, c, 9, 1, CREAM.colour)
    .cylinder(c, 46, c, 3.6, 2, tone(INK, 1.1));
  return grid;
}

function boombox(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(34, 24, 11);
  grid
    .softBox(0, 0, 0, 34, 18, 10, 1.5, (_x, y) => (y > 14 ? tone(colour, 1.15) : colour))
    .box(4, 18, 4, 3, 5, 3, METAL)
    .box(27, 18, 4, 3, 5, 3, METAL)
    .box(4, 22, 4, 26, 2, 3, INK);
  cone(grid, 7, 7, 10, 5.4);
  cone(grid, 27, 7, 10, 5.4);
  grid
    .box(13, 2, 10, 8, 8, 1, (_x, _y, _z, u, v) =>
      v === 0 || v === 7 || u === 0 || u === 7 ? METAL : v > 2 && v < 5 && (u === 2 || u === 5) ? PAPER : INK,
    )
    .box(3, 13, 10, 28, 3, 1, (_x, _y, _z, u) => (u % 3 === 0 ? INK : PAPER))
    .box(18, 12, 10, 2, 4, 1, CHERRY);
  for (let i = 0; i < 5; i += 1) grid.box(8 + i * 4, 18, 6, 3, 1, 2, i === 0 ? CHERRY : PLASTIC);
  return grid
    .box(6, 4, 0, 22, 8, 1, (_x, _y, _z, _u, v) => (v % 3 === 0 ? tone(colour, 0.5) : tone(colour, 0.8)))
    .bar(29, 18, 2, 33, 23, 2, 1, METAL);
}

const CRATE = { wide: 30, high: 31, deep: 22 } as const;
/** A wooden crate full of record sleeves. The front record has slid out: black, with grooves and a coloured label. */
function recordCrate(colour: Rgb): ArtGrid {
  const { wide, high, deep } = CRATE,
    box = 14,
    grid = new ArtGrid(wide, high, deep, 0.95);
  // Three boards on each side with dark gaps between them, and a post in every corner.
  grid
    .box(0, 0, 0, wide, box, deep, (_x, y) => (y % 5 === 4 ? tone(colour, 0.4) : y % 5 === 3 ? tone(colour, 1.1) : colour))
    .box(2, 1, 2, wide - 4, box, deep - 4, null)
    .box(2, 0, 2, wide - 4, 1, deep - 4, tone(colour, 0.5));
  for (const x of [0, wide - 3]) for (const z of [0, deep - 3]) grid.box(x, 0, z, 3, box, 3, tone(colour, 0.86));

  const sleeves = [TEAL.colour, MUSTARD.colour, CORAL.colour, NAVY.colour];
  sleeves.forEach((sleeve, i) =>
    grid.box(3, 1, 3 + i * 3, wide - 6, 17, 3, (_x, _y, z) => (z % 3 === 0 ? tone(sleeve, 1.3) : sleeve)),
  );
  // Upright and round for the 2D view: a third taller than wide.
  const [cx, cy, z] = [wide / 2, 17, 15],
    far = (u: number, v: number) => Math.hypot(u + 0.5 - cx, (v + 0.5 - cy) * 0.78);
  return grid
    .shape(0, 1, z, wide, high - 1, 2, (u, v) => far(u, v + 1) <= 11, (x, y) => {
      const r = far(x, y);
      return r < 1.4 ? PAPER : r < 4.6 ? CHERRY : Math.abs(r - 7.6) < 0.7 ? rgb("#5b5168") : rgb("#1f1a28");
    })
    .box(3, 1, z + 2, wide - 6, 13, 2, PAPER);
}

const PIANO_BLACK = swatch("black", "black lacquer", "ดำเงา", "#4b4058");
const INSTRUMENT = ["music", "instrument", "ดนตรี", "เครื่องดนตรี"] as const;
const SOUND = ["music", "sound", "party", "ดนตรี", "เสียง", "ปาร์ตี้"] as const;
const STAGE_COLOURS = [PLUM, TEAL, CORAL, NAVY, PIANO_BLACK] as const;

export const MUSIC_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([PIANO_BLACK, WALNUT, HONEY, WHITEWOOD, TEAL], (finish) => ({
    model: "piano-upright",
    category: "fun",
    name: { en: "Upright piano", th: "เปียโนตั้ง" },
    search: [...INSTRUMENT, "piano", "เปียโน"],
    size: [62, 53, 29],
    solid: true,
    build: () => uprightPiano(finish.colour),
  })),
  ...inFinishes([PIANO_BLACK, WALNUT, WHITEWOOD, CORAL], (finish) => ({
    model: "piano-grand",
    category: "fun",
    name: { en: "Grand piano", th: "แกรนด์เปียโน" },
    search: [...INSTRUMENT, "piano", "concert", "เปียโน"],
    size: [66, 68, 67],
    solid: true,
    build: () => grandPiano(finish.colour),
  })),
  ...inFinishes([PIANO_BLACK, WALNUT, HONEY, WHITEWOOD], (finish) => ({
    model: "piano-bench",
    category: "fun",
    name: { en: "Piano bench", th: "ม้านั่งเปียโน" },
    search: ["piano", "bench", "seat", "เปียโน", "ม้านั่ง"],
    size: [38, 15, 18],
    solid: true,
    seat: 14,
    build: () => pianoBench(finish.colour, CHERRY),
  })),
  ...inFinishes([PIANO_BLACK, CORAL, TEAL, CREAM], (finish) => ({
    model: "stage-keyboard",
    category: "fun",
    name: { en: "Electric keyboard", th: "คีย์บอร์ดไฟฟ้า" },
    search: [...INSTRUMENT, "synth", "keys", "ซินธิไซเซอร์"],
    size: [62, 40, 23],
    solid: true,
    build: () => stageKeyboard(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, NAVY, MUSTARD, PLUM], (finish) => ({
    model: "drum-kit",
    category: "fun",
    name: { en: "Drum kit", th: "กลองชุด" },
    search: [...INSTRUMENT, "drums", "band", "กลอง", "วงดนตรี"],
    size: [80, 52, 64],
    solid: true,
    build: () => drumKit(finish.colour),
  })),
  ...inFinishes([OAK, HONEY, WALNUT, TEAL], (finish) => ({
    model: "guitar-acoustic",
    category: "fun",
    name: { en: "Acoustic guitar", th: "กีตาร์โปร่ง" },
    search: [...INSTRUMENT, "guitar", "กีตาร์"],
    size: [26, 66, 17],
    solid: true,
    build: () => acousticGuitar(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, MUSTARD, NAVY, ROSE, PIANO_BLACK], (finish) => ({
    model: "guitar-electric",
    category: "fun",
    name: { en: "Electric guitar", th: "กีตาร์ไฟฟ้า" },
    search: [...INSTRUMENT, "guitar", "rock", "กีตาร์"],
    size: [26, 66, 17],
    solid: true,
    build: () => electricGuitar(finish.colour),
  })),
  ...inFinishes([TEAL, CORAL, CREAM, PIANO_BLACK], (finish) => ({
    model: "guitar-amp",
    category: "fun",
    name: { en: "Guitar amplifier", th: "แอมป์กีตาร์" },
    search: [...SOUND, "amp", "speaker", "ลำโพง"],
    size: [30, 31, 17],
    solid: true,
    build: () => guitarAmp(finish.colour),
  })),
  single({
    model: "microphone-stand",
    category: "fun",
    name: { en: "Microphone stand", th: "ขาตั้งไมโครโฟน" },
    search: [...SOUND, "sing", "karaoke", "ไมค์", "ร้องเพลง"],
    size: [18, 59, 18],
    solid: true,
    blocks: [10, 10],
    build: microphone,
  }),
  ...inFinishes(STAGE_COLOURS, (finish) => ({
    model: "speaker-tower",
    category: "fun",
    name: { en: "Loudspeaker tower", th: "ตู้ลำโพงใหญ่" },
    search: [...SOUND, "speaker", "ลำโพง"],
    size: [28, 68, 23],
    solid: true,
    light: { radiusM: 1, colour: NEON.pink },
    build: () => speakerTower(finish.colour),
  })),
  ...inFinishes([WALNUT, OAK, TEAL, CORAL, PIANO_BLACK], (finish) => ({
    model: "speaker-pair",
    category: "tabletop",
    name: { en: "Pair of small speakers", th: "ลำโพงคู่เล็ก" },
    search: [...SOUND, "speaker", "ลำโพง"],
    size: [34, 20, 12],
    small: true,
    build: () => shelfSpeakers(finish.colour),
  })),
  ...inFinishes([PLUM, TEAL, CORAL, NAVY], (finish) => ({
    model: "dj-desk",
    category: "fun",
    name: { en: "DJ desk", th: "โต๊ะดีเจ" },
    search: [...SOUND, "dj", "mixer", "turntable", "ดีเจ", "แผ่นเสียง"],
    size: [82, 45, 34],
    solid: true,
    light: { radiusM: 2, colour: NEON.cyan },
    build: () => djDesk(finish.colour),
  })),
  ...inFinishes([WALNUT, OAK, DARKWOOD], (finish) => ({
    model: "gramophone-cabinet",
    category: "fun",
    name: { en: "Gramophone cabinet", th: "ตู้เครื่องเล่นแผ่นเสียงปากแตร" },
    search: [...SOUND, "record", "antique", "แผ่นเสียง"],
    size: [36, 68, 30],
    solid: true,
    build: () => gramophoneCabinet(finish.colour),
  })),
  ...inFinishes([HONEY, WALNUT, CORAL, TEAL], (finish) => ({
    model: "jukebox",
    category: "fun",
    name: { en: "Jukebox", th: "ตู้เพลงหยอดเหรียญ" },
    search: [...SOUND, "record", "retro", "ตู้เพลง"],
    size: [42, 68, 26],
    solid: true,
    light: { radiusM: 2, colour: NEON.orange },
    build: () => jukebox(finish.colour),
  })),
  single({
    model: "disco-ball",
    category: "events",
    name: { en: "Disco ball", th: "ลูกบอลดิสโก้" },
    search: [...SOUND, "dance", "light", "เต้น", "ไฟ"],
    size: [DISCO.wide, DISCO.high, DISCO.deep],
    solid: true,
    blocks: [24, 24],
    light: { radiusM: 2.6, colour: NEON.violet },
    build: discoBall,
  }),
  ...inFinishes([PLUM, ROSE, TEAL, NAVY], (finish) => ({
    model: "karaoke",
    category: "fun",
    name: { en: "Karaoke machine", th: "ตู้คาราโอเกะ" },
    search: [...SOUND, "sing", "microphone", "ร้องเพลง", "ไมค์"],
    size: [KARAOKE.wide, KARAOKE.high, KARAOKE.deep],
    solid: true,
    light: { radiusM: 1.8, colour: NEON.pink },
    build: () => karaoke(finish.colour),
  })),
  ...inFinishes([WALNUT, DARKWOOD, CORAL], (finish) => ({
    model: "ranat",
    category: "fun",
    name: { en: "Thai xylophone", th: "ระนาดเอก" },
    search: [...INSTRUMENT, "thai", "ranat", "ไทย", "ระนาด"],
    size: [64, 26, 22],
    solid: true,
    build: () => ranat(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, ROSE, PLUM], (finish) => ({
    model: "long-drum",
    category: "fun",
    name: { en: "Thai long drum", th: "กลองยาว" },
    search: [...INSTRUMENT, "thai", "drum", "ไทย", "ขบวนแห่"],
    size: [22, 48, 22],
    solid: true,
    build: () => longDrum(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, MUSTARD, PLUM, PIANO_BLACK], (finish) => ({
    model: "boombox",
    category: "tabletop",
    name: { en: "Portable cassette player", th: "วิทยุเทปพกพา" },
    search: [...SOUND, "radio", "retro", "วิทยุ"],
    size: [34, 24, 11],
    small: true,
    build: () => boombox(finish.colour),
  })),
  ...inFinishes([OAK, HONEY, WALNUT], (finish) => ({
    model: "record-crate",
    category: "fun",
    name: { en: "Crate of records", th: "ลังแผ่นเสียง" },
    search: [...SOUND, "vinyl", "แผ่นเสียง"],
    size: [CRATE.wide, CRATE.high, CRATE.deep],
    small: true,
    build: () => recordCrate(finish.colour),
  })),
];
