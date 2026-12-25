import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, FABRICS, HONEY, MUSTARD, TEAL, WALNUT, noise, rgb, tone, wood } from "../materials.js";
import { BRASS, LEAF_DARK, LEAF_LIGHT, LEAF_MID, WHITE, colourFinish, frameRing, wallGrid } from "./wallsCommon.js";
import { colourSet } from "./wallsLights.js";
import { mountains } from "./wallsMotifs.js";
import { Painting } from "./wallsPainting.js";

// Cloth, paper and plants that hang on a wall: bunting, flags, banners, tapestries, wreaths.

// ---- bunting; both ends sit at the same height, so that several pieces join

const LINE_W = 96,
  STRING = rgb("#f3e3c8");
const bow = (x: number, depth: number) => {
  const t = (x + 0.5) / LINE_W;
  return Math.round(4 * t * (1 - t) * depth);
};

function buntingLine(grid: ArtGrid, top: number, depth: number, thick = 2, z = 1): void {
  for (let x = 0; x < LINE_W; x += 1) grid.box(x, top - bow(x, depth), z, 1, thick, 1, STRING);
}

const FLAG_W = 16,
  FLAG_H = 20;
/** Triangles of cloth, plain and with one broad white band in turn. */
function flagBunting(colours: readonly Rgb[]): ArtGrid {
  const grid = wallGrid(LINE_W, 31, 2),
    top = 29;
  for (let i = 0; i < LINE_W / FLAG_W; i += 1) {
    const x = i * FLAG_W,
      y = top - bow(x + FLAG_W / 2, 9),
      colour = colours[i % colours.length]!;
    grid.shape(
      x + 1,
      y - FLAG_H,
      0,
      FLAG_W - 2,
      FLAG_H,
      2,
      (u, v) => Math.abs(u + 0.5 - (FLAG_W - 2) / 2) <= ((v + 1.5) / FLAG_H) * (FLAG_W / 2 - 1),
      (_x, _y, _z, _u, v) => (i % 2 && v > 7 && v < 12 ? WHITE : v > FLAG_H - 4 ? tone(colour, 1.2) : colour),
    );
  }
  buntingLine(grid, top, 9);
  return grid;
}

/** Half-round paper fans side by side, each folded into broad rays with a pale border. */
function fanBunting(colours: readonly Rgb[]): ArtGrid {
  const grid = wallGrid(LINE_W, 26, 2),
    top = 25,
    r = 15,
    count = 4;
  for (let i = 0; i < count; i += 1) {
    const x = Math.round((i + 0.5) * (LINE_W / count)),
      y = top - bow(x, 6),
      colour = colours[i % colours.length]!;
    grid.shape(
      x - 12,
      y - r - 1,
      0,
      24,
      r + 2,
      2,
      (u, v) => Math.hypot((u + 0.5 - 12) * 1.25, r + 1 - v) < r,
      (_x, _y, _z, u, v) => {
        const d = Math.hypot((u + 0.5 - 12) * 1.25, r + 1 - v),
          fold = Math.floor((Math.atan2(r + 1 - v, (u + 0.5 - 12) * 1.25) / Math.PI) * 7);
        return d < 4 ? MUSTARD.colour : d > r - 2.6 ? tone(colour, 1.4) : fold % 2 ? tone(colour, 0.8) : tone(colour, 1.08);
      },
    );
  }
  buntingLine(grid, top, 6, 1, 0);
  return grid;
}

const LETTERS_H = 38;
/** One big letter per card. */
function letterBanner(words: string, colours: readonly Rgb[]): ArtGrid {
  const grid = wallGrid(LINE_W, LETTERS_H, 2),
    top = LETTERS_H - 2,
    cardW = 19,
    cardH = 27,
    start = Math.round((LINE_W - words.length * (cardW + 3) + 3) / 2);
  [...words].forEach((letter, i) => {
    const x = start + i * (cardW + 3),
      y = top - bow(x + cardW / 2, 8) - cardH,
      colour = colours[i % colours.length]!;
    const card = new Painting(cardW, cardH, y).fill((_cx, cy) => (cy < 1 ? tone(colour, 0.84) : colour));
    card.centredText(0, cardW, 4, letter, WHITE, 3).rect(0, cardH - 1, cardW, 1, tone(colour, 1.2));
    grid.shape(x, y, 0, cardW, cardH, 2, (u, v) => v > 3 || Math.abs(u + 0.5 - cardW / 2) >= 4 - v, card.paint());
  });
  buntingLine(grid, top, 8);
  return grid;
}

// ---- flags

const PENNANT_W = 76,
  PENNANT_H = 40;
/** Felt pennant of a team, with a star and tassels at the pole. */
function pennant(colour: Rgb): ArtGrid {
  const grid = wallGrid(PENNANT_W, PENNANT_H, 3),
    mid = PENNANT_H / 2,
    art = new Painting(PENNANT_W, PENNANT_H);
  const inside = (u: number, v: number) => u >= 4 && Math.abs(v + 0.5 - mid) < (mid - 1) * (1 - (u - 4) / (PENNANT_W - 4)) + 0.6;
  art.fill((x, y) => (Math.abs(y + 0.5 - mid) > (mid - 1) * (1 - (x - 4) / (PENNANT_W - 4)) - 1.8 ? tone(colour, 1.35) : colour));
  art.text(9, mid - 7, "TEAM", WHITE, 2).polygon(starShape(52, mid, 5.4), MUSTARD.colour);
  grid.shape(0, 0, 0, PENNANT_W, PENNANT_H, 2, inside, art.paint());
  grid.box(2, 0, 0, 3, PENNANT_H, 3, (_x, _y, _z, _u, v) => (v % 6 < 2 ? tone(CREAM.colour, 0.86) : CREAM.colour));
  return grid.box(0, 2, 1, 2, 5, 1, MUSTARD.colour).box(0, PENNANT_H - 6, 1, 2, 5, 1, MUSTARD.colour);
}
const starShape = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5,
      d = i % 2 ? r * 0.45 : r;
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d * 1.15] as const;
  });

/** A green leaf with five points, a pale midrib with side veins and a stalk. */
function mapleLeaf(art: Painting, c: number, mid: number): void {
  const half: readonly (readonly [dx: number, dy: number])[] = [
    [0, 11], [2.6, 6], [5, 7.4], [4.8, 3.4], [9, 3.4], [6.6, -1], [7.4, -4.6], [2, -4.6], [0.8, -6],
  ];
  const outline = [
    ...half.map(([dx, dy]) => [c + dx, mid + dy] as const),
    ...[...half].reverse().map(([dx, dy]) => [c - dx, mid + dy] as const),
  ];
  art
    .rect(c - 1, mid - 10, 2, 7, LEAF_DARK)
    .polygon(outline, LEAF_MID)
    .rect(c - 1, mid - 4, 2, 10, LEAF_LIGHT)
    .line(c, mid - 3, c + 5, mid + 1, LEAF_LIGHT)
    .line(c - 1, mid - 3, c - 6, mid + 1, LEAF_LIGHT);
}

const BANNER_W = 32,
  BANNER_H = 58;
type Emblem = "star" | "paw" | "leaf";
/** Long flag on a pole, cut to a swallow tail, with the sign of a team. */
function longFlag(colour: Rgb, emblem: Emblem): ArtGrid {
  const grid = wallGrid(BANNER_W, BANNER_H, 5),
    w = BANNER_W - 6,
    h = BANNER_H - 4,
    art = new Painting(w, h),
    c = w / 2,
    mid = h * 0.56,
    trim = tone(colour, 1.3);
  art.fill(colour).where((x, y) => Math.min(x, w - 1 - x) < 2 || (y < 15 - Math.abs(x + 0.5 - c) * 0.95 && y > 0), trim);
  art.disc(c, mid, 10.6, CREAM.colour, 13);
  const sign = tone(colour, 0.7);
  if (emblem === "star") art.polygon(starShape(c, mid - 0.5, 9), MUSTARD.colour);
  if (emblem === "paw") {
    art.disc(c, mid - 4, 5.4, sign, 5.6);
    for (const [dx, dy] of [[-6.6, 2.6], [-2.5, 6.6], [2.5, 6.6], [6.6, 2.6]] as const)
      art.disc(c + dx, mid + dy, 2.1, sign, 2.8);
  }
  if (emblem === "leaf") mapleLeaf(art, c, mid);
  grid.shape(3, 0, 1, w, h, 2, (u, v) => v >= 12 - Math.abs(u + 0.5 - c) * 0.95, art.paint());
  grid
    .box(0, BANNER_H - 5, 1, BANNER_W, 3, 3, wood(WALNUT.colour, 4, "x"))
    .box(0, BANNER_H - 6, 0, 2, 5, 5, BRASS)
    .box(BANNER_W - 2, BANNER_H - 6, 0, 2, 5, 5, BRASS);
  return grid
    .bar(BANNER_W / 2 - 6, BANNER_H - 3, 1, BANNER_W / 2 - 1, BANNER_H - 1, 1, 1, STRING)
    .bar(BANNER_W / 2 + 6, BANNER_H - 3, 1, BANNER_W / 2, BANNER_H - 1, 1, 1, STRING);
}

// ---- woven and knotted

const MACRAME_W = 44,
  MACRAME_H = 62;
/** Knotted cords on a branch: two rows of big open diamonds with a knot in each corner, and a long pointed fringe. */
function macrame(cord: Rgb): ArtGrid {
  const grid = wallGrid(MACRAME_W, MACRAME_H, 4),
    w = MACRAME_W - 8,
    c = w / 2,
    netTop = MACRAME_H - 8,
    netLow = 30,
    cell = w / 3,
    dark = tone(cord, 0.72);
  const fringe = (u: number) => 1 + Math.floor((Math.abs(u + 0.5 - c) / c) * 17);
  /** Distance to the nearest cord of three big diamonds that hang side by side. */
  const toLine = (u: number, v: number) => {
    const across = Math.abs(((u + 0.5) % cell) - cell / 2),
      up = Math.abs(v + 0.5 - (netTop - netLow) / 2);
    return Math.abs(across / (cell / 2) + up / ((netTop - netLow) / 2) - 1) * 7;
  };
  // A dark cloth behind the net makes its openings visible on a pale wall too.
  grid
    .box(5, netLow, 0, w - 2, netTop - netLow, 1, tone(TEAL.colour, 0.8))
    .shape(4, netLow, 1, w, netTop - netLow, 2, (u, v) => toLine(u, v) < 2.2, cord);
  for (const y of [netLow - 3, netTop - 1]) grid.box(4, y, 1, w, 4, 3, (_x, _y, _z, _u, v) => (v === 0 ? dark : tone(cord, 1.1)));
  grid.shape(
    4,
    0,
    1,
    w,
    netLow - 3,
    2,
    (u, v) => v >= fringe(u - (u % 4) + 2),
    (_x, _y, _z, u, v) => (v < fringe(u - (u % 4) + 2) + 5 ? TEAL.colour : u % 4 === 3 ? dark : cord),
  );
  return grid
    .bar(1, MACRAME_H - 7, 2, MACRAME_W - 2, MACRAME_H - 6, 2, 3, wood(WALNUT.colour, 3, "x"))
    .bar(6, MACRAME_H - 5, 1, MACRAME_W / 2 - 1, MACRAME_H - 1, 1, 1, cord)
    .bar(MACRAME_W - 7, MACRAME_H - 5, 1, MACRAME_W / 2, MACRAME_H - 1, 1, 1, cord);
}

const TAPESTRY_W = 56,
  TAPESTRY_H = 62;
function hungCloth(art: Painting, fringe: Rgb): ArtGrid {
  const grid = wallGrid(TAPESTRY_W, TAPESTRY_H, 4),
    w = art.w;
  grid.box(4, 6, 0, w, art.h, 2, art.paint()).shape(
    4,
    0,
    0,
    w,
    6,
    2,
    (u, v) => u % 4 < 3 && v >= (u >> 2) % 2,
    (_x, _y, _z, u, v) => (v === 4 ? tone(fringe, 1.15) : u % 4 === 0 ? tone(fringe, 0.84) : fringe),
  );
  grid
    .box(1, TAPESTRY_H - 7, 1, TAPESTRY_W - 2, 3, 3, wood(WALNUT.colour, 4, "x"))
    .box(0, TAPESTRY_H - 8, 0, 2, 5, 4, BRASS)
    .box(TAPESTRY_W - 2, TAPESTRY_H - 8, 0, 2, 5, 4, BRASS);
  for (let x = 8; x < TAPESTRY_W - 8; x += 8) grid.box(x, TAPESTRY_H - 8, 2, 3, 5, 2, tone(fringe, 0.9));
  return grid
    .bar(10, TAPESTRY_H - 4, 1, TAPESTRY_W / 2 - 1, TAPESTRY_H - 1, 1, 1, STRING)
    .bar(TAPESTRY_W - 11, TAPESTRY_H - 4, 1, TAPESTRY_W / 2, TAPESTRY_H - 1, 1, 1, STRING);
}
const CLOTH_H = TAPESTRY_H - 13;
/** Woven bands with diamonds, steps and zigzags. */
function wovenTapestry(colour: Rgb): ArtGrid {
  const w = TAPESTRY_W - 8,
    art = new Painting(w, CLOTH_H, 6),
    light = CREAM.colour,
    warm = tone(colour, 1.3),
    deep = tone(colour, 0.76);
  art.fill(light);
  const both = (y: number, h: number, ink: (x: number, v: number) => Rgb) => {
    art.rect(0, y, w, h, (x, py) => ink(x, py - y));
    art.rect(0, CLOTH_H - y - h, w, h, (x, py) => ink(x, h - 1 - (py - CLOTH_H + y + h)));
  };
  both(0, 4, () => colour);
  both(5, 2, (x) => (x % 4 < 2 ? MUSTARD.colour : light));
  both(8, 8, (x, v) => {
    const zig = Math.abs((x % 12) - 5.5);
    return v < zig + 1 ? (v < zig - 1.5 ? deep : colour) : warm;
  });
  both(17, 2, () => CORAL.colour);
  art.where(
    (_x, y) => Math.abs(y + 0.5 - CLOTH_H / 2) < 5.5,
    (x, y) => {
      const d = Math.abs((x % 16) - 7.5) + Math.abs(y + 0.5 - CLOTH_H / 2) * 1.5;
      return d < 2.5 ? MUSTARD.colour : d < 5 ? light : d < 8 ? colour : tone(light, 0.94);
    },
  );
  return hungCloth(art, tone(colour, 1.1));
}
/** Night over the mountains. */
function moonTapestry(): ArtGrid {
  const w = TAPESTRY_W - 8,
    art = new Painting(w, CLOTH_H, 6),
    gold = rgb("#ffd97a"),
    night = rgb("#3a4390"),
    c = w / 2;
  const pale = rgb("#ffeeb8"),
    middle = CLOTH_H * 0.6;
  // One big crescent and five stars.
  art
    .fill(night)
    .disc(c - 2, middle + 3, 10, pale, 12)
    .disc(c + 3, middle + 5, 8.4, night, 10.5);
  for (const [x, y] of [[5, 35], [12, 26], [31, 28], [40, 24], [42, 37]] as const)
    art.rect(x, y, 3, 1, gold).rect(x + 1, y - 1, 1, 3, gold);
  mountains(
    art,
    [[8, 18, 0.9], [24, 15, 0.8], [40, 20, 0.95]],
    { lit: rgb("#e8837a"), shade: rgb("#b35f86"), snow: CREAM.colour, snowDepth: 5 },
  );
  mountains(
    art,
    [[0, 11, 0.7], [17, 11, 0.7], [33, 10, 0.6], [49, 12, 0.7]],
    { lit: rgb("#4fa99a"), shade: rgb("#3a8390") },
  );
  art.rect(0, 0, w, 3, (x) => (x % 6 < 3 ? gold : rgb("#e8837a")));
  return hungCloth(art, gold);
}
/** A quilt of patches, each from another shirt: plain, with a diamond, with broad stripes or with four dots. */
function patchworkQuilt(colour: Rgb): ArtGrid {
  const w = TAPESTRY_W - 8,
    art = new Painting(w, CLOTH_H, 6),
    tones = [colour, CREAM.colour, MUSTARD.colour, tone(colour, 0.76), CORAL.colour];
  art.fill((x, y) => {
    const column = Math.floor(x / 12),
      row = Math.floor(y / 12.3),
      base = tones[(column * 2 + row * 3) % tones.length]!,
      u = x % 12,
      v = Math.floor(y % 12.3),
      kind = (column + row * 2) % 4;
    if (u === 0 || v === 0) return tone(base, 0.72);
    if (kind === 0) return Math.abs(u - 6) + Math.abs(v - 6) * 0.8 < 5 ? tones[(column + row + 1) % tones.length]! : base;
    if (kind === 1) return u % 6 < 3 ? tone(base, 0.84) : base;
    if (kind === 2) return Math.abs(Math.abs(u - 6) - 3) < 1.5 && Math.abs(Math.abs(v - 6) - 3) < 1.6 ? WHITE : base;
    return base;
  });
  return hungCloth(art, tone(colour, 1.1));
}

// ---- dried and growing things

const WREATH = 40;
/** A full ring of leaves with five big flowers on it and a red bow below. */
function wreath(flowers: readonly Rgb[]): ArtGrid {
  const grid = wallGrid(WREATH, WREATH + 4, 7),
    c = WREATH / 2,
    cy = c + 4,
    r = 14;
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * Math.PI * 2,
      tones = i % 2 ? [LEAF_MID, LEAF_LIGHT] : [LEAF_DARK, LEAF_MID];
    grid.ball(c + Math.cos(a) * r, cy + Math.sin(a) * r, 2.5, 4.6, 4.6, 2.4, (_x, y) =>
      y > cy + Math.sin(a) * r ? tones[1]! : tones[0]!,
    );
  }
  const flower = (angle: number, size: number, colour: Rgb) => {
    const x = Math.round(c + Math.cos(angle) * r - size / 2),
      y = Math.round(cy + Math.sin(angle) * r - size / 2),
      from = (u: number, v: number) => Math.hypot(u + 0.5 - size / 2, v + 0.5 - size / 2);
    grid.shape(
      x,
      y,
      5,
      size,
      size,
      1,
      (u, v) => from(u, v) < size / 2,
      (_x, _y, _z, u, v) => (from(u, v) < size * 0.2 ? MUSTARD.colour : v > u + 1 ? tone(colour, 1.2) : colour),
    );
  };
  [2.3, 0.75, 3.5, 5.9, 1.55].forEach((angle, i) => flower(angle, i === 0 || i === 3 ? 10 : 8, flowers[i % flowers.length]!));
  // The bow: two loops, a knot and two tails.
  return grid
    .softBox(c - 9, 5, 4, 8, 7, 3, 2, CORAL.colour)
    .softBox(c + 1, 5, 4, 8, 7, 3, 2, CORAL.colour)
    .bar(c - 1, 5, 4, c - 5, 0, 4, 3, tone(CORAL.colour, 0.84))
    .bar(c + 1, 5, 4, c + 5, 0, 4, 3, tone(CORAL.colour, 0.84))
    .box(c - 2, 6, 5, 4, 5, 2, tone(CORAL.colour, 1.25))
    .box(c - 1, WREATH + 1, 2, 2, 3, 1, CORAL.colour);
}

const MOSS_W = 68,
  MOSS_H = 44;
/** Middle points of the patches of moss, and the green of each: 0 dark to 3 pale. */
const MOSS_PATCHES: readonly (readonly [x: number, y: number, green: number])[] = [
  [8, 8, 1], [21, 5, 2], [36, 8, 0], [51, 6, 1], [63, 12, 2], [7, 24, 2], [22, 19, 0], [35, 22, 3], [49, 20, 2],
  [62, 28, 0], [10, 38, 0], [24, 34, 1], [38, 37, 2], [51, 36, 3], [64, 40, 1],
];
const MOSS_GREENS = ["#3c7a38", "#549a40", "#76b547", "#9acb55"].map(rgb);
/** The two patches next to a place: the nearest one, and how much further the second one is. */
function mossAt(x: number, y: number): { green: Rgb; toNext: number } {
  const ragged = noise(x >> 1, y >> 1, 4) * 3,
    near = MOSS_PATCHES.map(([px, py, green]) => ({ green, far: Math.hypot(x - px, (y - py) * 0.8) }));
  near.sort((a, b) => a.far - b.far);
  return { green: MOSS_GREENS[near[0]!.green]!, toNext: near[1]!.far - near[0]!.far + ragged - 1.5 };
}
const MUSHROOM = [
  "   #####   ",
  "  #oo####  ",
  " ##oo##oo# ",
  "#######oo##",
  "##oo#######",
  " #oo###### ",
  "   sssss   ",
  "   sssss   ",
  "   sssss   ",
];
/** Living moss in a frame: soft patches in four greens that swell out of it, and two mushrooms growing between them. */
function mossPanel(frame: Rgb): ArtGrid {
  const grid = wallGrid(MOSS_W, MOSS_H, 8),
    top = new Painting(MOSS_W, MOSS_H);
  frameRing(grid, 0, 0, MOSS_W, MOSS_H, 4, frame, 4);
  grid
    .box(3, 3, 1, MOSS_W - 6, MOSS_H - 6, 3, (x, y) => tone(mossAt(x, y).green, 0.78))
    .box(2, 2, 4, MOSS_W - 4, MOSS_H - 4, 2, (x, y) => {
      const { green, toNext } = mossAt(x, y);
      return toNext > 1.6 ? green : null;
    });
  for (const [x, y] of [[14, 9], [42, 15]] as const)
    top.stamp(x, y, MUSHROOM, { "#": rgb("#d8402f"), o: WHITE, s: rgb("#f3dfba") });
  return grid.box(0, 0, 6, MOSS_W, MOSS_H, 2, top.paint());
}

const BUNTING_SETS = [
  colourSet("party", "colourful", "หลากสี", ["#e8735f", "#e9b44c", "#3fa79a", "#ec93a5", "#46569c"]),
  colourSet("pastel", "pastel", "พาสเทล", ["#ffb8cc", "#b8e6d4", "#ffe3a3", "#c4c4f7"]),
  colourSet("sea", "sea", "สีทะเล", ["#3f8fc4", "#f6ead2", "#3fa79a", "#e8735f"]),
  colourSet("royal", "purple and gold", "ม่วงทอง", ["#8d62b8", "#f2c14e", "#b58fe0"]),
] as const;
const WREATHS = [
  colourSet("rose", "roses", "กุหลาบ", ["#ec93a5", "#fff0e6", "#e8735f"]),
  colourSet("sun", "sunflowers", "ทานตะวัน", ["#ffc93f", "#ff9f45", "#fff0c4"]),
  colourSet("lavender", "lavender", "ลาเวนเดอร์", ["#a88be0", "#f0e4ff", "#7f8fe6"]),
] as const;
const CORDS = [
  colourFinish("natural", "natural", "สีธรรมชาติ", "#f4e6cc"),
  colourFinish("blush", "blush", "ชมพูอ่อน", "#f3bfb4"),
  colourFinish("sage", "sage", "เขียวเสจ", "#b5cba0"),
  MUSTARD,
] as const;
const PARTY_WORDS = ["bunting", "party", "decoration", "ธงราว", "งานเลี้ยง", "ตกแต่ง"],
  FLAG_WORDS = ["flag", "pennant", "team", "ธง", "ทีม"],
  CLOTH_WORDS = ["tapestry", "textile", "woven", "ผ้าแขวน", "ผ้าทอ"];

export const HANGING_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(BUNTING_SETS, (finish) => ({
    model: "bunting-flags",
    category: "events",
    name: { en: "Bunting with triangles", th: "ธงราวติดผนัง" },
    search: PARTY_WORDS,
    size: [LINE_W, 31, 2],
    wall: 45,
    build: () => flagBunting(finish.set),
  })),
  ...inFinishes(BUNTING_SETS, (finish) => ({
    model: "bunting-fans",
    category: "events",
    name: { en: "Bunting with paper fans", th: "ราวพัดกระดาษ" },
    search: [...PARTY_WORDS, "paper fan", "พัด"],
    size: [LINE_W, 26, 2],
    wall: 49,
    build: () => fanBunting(finish.set),
  })),
  ...inFinishes(BUNTING_SETS, (finish) => ({
    model: "banner-yay",
    category: "events",
    name: { en: "Letter banner YAY!", th: "ราวตัวอักษร YAY!" },
    search: [...PARTY_WORDS, "banner", "letters", "ฉลอง"],
    size: [LINE_W, LETTERS_H, 2],
    wall: 38,
    build: () => letterBanner("YAY!", finish.set),
  })),
  ...inFinishes(BUNTING_SETS, (finish) => ({
    model: "banner-wow",
    category: "events",
    name: { en: "Letter banner WOW", th: "ราวตัวอักษร WOW" },
    search: [...PARTY_WORDS, "banner", "letters", "ฉลอง"],
    size: [LINE_W, LETTERS_H, 2],
    wall: 38,
    build: () => letterBanner("WOW", finish.set),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "pennant-team",
    category: "walls",
    name: { en: "Team pennant", th: "ธงสามเหลี่ยมประจำทีม" },
    search: FLAG_WORDS,
    size: [PENNANT_W, PENNANT_H, 3],
    wall: 34,
    build: () => pennant(finish.colour),
  })),
  ...(
    [
      ["star", "Long flag with a star", "ธงยาวลายดาว"], ["paw", "Long flag with a paw", "ธงยาวลายอุ้งเท้า"],
      ["leaf", "Long flag with a leaf", "ธงยาวลายใบไม้"],
    ] as const
  ).flatMap(([emblem, en, th]) =>
    inFinishes(FABRICS, (finish) => ({
      model: `flag-${emblem}`,
      category: "walls",
      name: { en, th },
      search: [...FLAG_WORDS, "banner", emblem],
      size: [BANNER_W, BANNER_H, 5],
      wall: 18,
      build: () => longFlag(finish.colour, emblem),
    })),
  ),
  ...inFinishes(CORDS, (finish) => ({
    model: "macrame",
    category: "walls",
    name: { en: "Macramé hanging", th: "มาคราเม่แขวนผนัง" },
    search: [...CLOTH_WORDS, "macrame", "boho", "เชือกถัก"],
    size: [MACRAME_W, MACRAME_H, 4],
    wall: 14,
    build: () => macrame(finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "tapestry-woven",
    category: "walls",
    name: { en: "Woven tapestry", th: "ผ้าทอแขวนผนัง" },
    search: CLOTH_WORDS,
    size: [TAPESTRY_W, TAPESTRY_H, 4],
    wall: 14,
    build: () => wovenTapestry(finish.colour),
  })),
  single({
    model: "tapestry-moon",
    category: "walls",
    name: { en: "Tapestry of moon and mountains", th: "ผ้าแขวนผนังพระจันทร์กับภูเขา" },
    search: [...CLOTH_WORDS, "moon", "พระจันทร์"],
    size: [TAPESTRY_W, TAPESTRY_H, 4],
    wall: 14,
    build: moonTapestry,
  }),
  ...inFinishes(FABRICS, (finish) => ({
    model: "tapestry-quilt",
    category: "walls",
    name: { en: "Patchwork quilt on the wall", th: "ผ้าต่อลายแขวนผนัง" },
    search: [...CLOTH_WORDS, "quilt", "patchwork", "ควิลท์"],
    size: [TAPESTRY_W, TAPESTRY_H, 4],
    wall: 14,
    build: () => patchworkQuilt(finish.colour),
  })),
  ...inFinishes(WREATHS, (finish) => ({
    model: "wreath",
    category: "walls",
    name: { en: "Dried flower wreath", th: "พวงมาลัยดอกไม้แห้งแขวนผนัง" },
    search: ["wreath", "flowers", "ดอกไม้แห้ง", "พวงมาลัย"],
    size: [WREATH, WREATH + 4, 7],
    wall: 32,
    build: () => wreath(finish.set),
  })),
  ...inFinishes([HONEY, WALNUT, colourFinish("white", "white", "ขาว", "#f3eee6")], (finish) => ({
    model: "moss-panel",
    category: "plants",
    name: { en: "Living moss in a frame", th: "กรอบมอสสดติดผนัง" },
    search: ["moss", "green wall", "มอส", "ผนังต้นไม้"],
    size: [MOSS_W, MOSS_H, 8],
    wall: 30,
    build: () => mossPanel(finish.colour),
  })),
];
