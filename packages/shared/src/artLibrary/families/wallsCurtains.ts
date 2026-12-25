import type { ArtGrid, ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { CREAM, FABRICS, HONEY, MOSS, OAK, ROSE, SLATE, WALNUT, WHITEWOOD, rgb, tone } from "../materials.js";
import { BRASS, WHITE, colourFinish, wallGrid } from "./wallsCommon.js";

// Curtains and blinds. They hang in front of any window and are deep enough to cover its frame.

const CLOTH_DEPTH = 5,
  ROD = rgb("#a86f42");

/** Light over one fold of cloth: `place` counts folds, its fraction runs across a single one. */
const foldLight = (place: number) => {
  const f = place - Math.floor(place);
  return f < 0.18 ? 0.78 : f < 0.5 ? 1.1 : f < 0.78 ? 1 : 0.9;
};
const foldBulges = (place: number) => {
  const f = place - Math.floor(place);
  return f >= 0.18 && f < 0.78;
};

const FOLD_WIDTH = 4.4;
type Pattern = (colour: Rgb, across: number, y: number) => Rgb;
const plain: Pattern = (colour) => colour;
/** Rows of big dots, moved by half a step in every other row. */
const dotted: Pattern = (colour, across, y) => {
  const row = Math.floor(y / 8),
    u = (Math.floor(across) + (row % 2) * 6) % 12,
    v = Math.floor(y) % 8;
  return u < 5 && v < 5 && !((u === 0 || u === 4) && (v === 0 || v === 4)) ? tone(colour, 1.6) : colour;
};

/** How much of its full width the tied curtain has at a height: gathered at the tie, wide above and below. */
function gathered(v: number, h: number): number {
  const tie = h * 0.36;
  return v > tie ? 0.42 + 0.58 * ((v - tie) / (h - tie)) ** 0.62 : 0.42 + 0.3 * Math.sqrt((tie - v) / tie);
}

/** One side of an open curtain, gathered toward the left (or right) by a tie. */
function tiedDrape(
  grid: ArtGrid,
  x: number,
  y: number,
  w: number,
  h: number,
  colour: Rgb,
  toRight: boolean,
  pattern: Pattern,
): void {
  const folds = Math.round(w / FOLD_WIDTH),
    tie = Math.round(h * 0.36),
    hem = tone(colour, 1.16);
  // The width follows steps of two cubes, which keeps the outline soft and the model light.
  const share = (u: number, v: number) => (toRight ? w - 1 - u + 0.5 : u + 0.5) / (gathered(v - (v % 2), h) * w);
  const paint: ArtPaint = (_x, _y, _z, u, v) => {
    const s = share(u, v);
    if (Math.abs(v - tie) < 2) return v === tie + 1 ? tone(BRASS, 1.1) : BRASS;
    const cloth = v < 3 && v > 0 ? hem : pattern(colour, s * w, v);
    return tone(cloth, foldLight(s * folds) * (v > tie - 5 && v < tie ? 0.92 : 1));
  };
  grid.shape(x, y, 0, w, h, CLOTH_DEPTH - 1, (u, v) => share(u, v) <= 1, paint);
  grid.shape(
    x,
    y,
    CLOTH_DEPTH - 1,
    w,
    h,
    1,
    (u, v) => share(u, v) <= 1 && (foldBulges(share(u, v) * folds) || Math.abs(v - tie) < 2),
    paint,
  );
}

const DRAPE_SHARE = 0.26;
/** Both sides of an open curtain inside a width; the middle stays free for the window. */
export function drapePair(
  grid: ArtGrid,
  x: number,
  y: number,
  w: number,
  h: number,
  colour: Rgb,
  pattern: Pattern = plain,
): void {
  const side = Math.round(w * DRAPE_SHARE);
  tiedDrape(grid, x + 2, y, side, h, colour, false, pattern);
  tiedDrape(grid, x + w - side - 2, y, side, h, colour, true, pattern);
}

/** Wooden rod with round ends and rings, resting on top of cloth that ends at `y`. */
export function curtainRod(grid: ArtGrid, w: number, y: number, rings = true): ArtGrid {
  if (rings) for (let x = 5; x < w - 5; x += 4) if (x < w * 0.27 || x > w * 0.71) grid.box(x, y - 1, 2, 2, 4, 3, BRASS);
  grid.box(2, y, 2, w - 4, 2, 2, (_x, _y, _z, _u, v) => (v === 1 ? tone(ROD, 1.15) : ROD));
  return grid.softBox(0, y - 1, 1, 4, 4, 4, 1, tone(ROD, 1.1)).softBox(w - 4, y - 1, 1, 4, 4, 4, 1, tone(ROD, 1.1));
}

const OPEN_W = 88,
  OPEN_H = 59,
  ROD_ROOM = 3;
function openCurtain(colour: Rgb, pattern: Pattern): ArtGrid {
  const grid = wallGrid(OPEN_W, OPEN_H, CLOTH_DEPTH);
  drapePair(grid, 0, 0, OPEN_W, OPEN_H - ROD_ROOM, colour, pattern);
  return curtainRod(grid, OPEN_W, OPEN_H - ROD_ROOM);
}

const CLOSED_W = 76;
function closedCurtain(colour: Rgb): ArtGrid {
  const grid = wallGrid(CLOSED_W, OPEN_H, CLOTH_DEPTH),
    h = OPEN_H - ROD_ROOM,
    middle = CLOSED_W / 2 - 3;
  const place = (u: number) => (u < middle ? u : u - 1) / 5.8;
  const paint: ArtPaint = (_x, _y, _z, u, v) =>
    u === middle
      ? tone(colour, 0.66)
      : tone(v > 0 && v < 4 ? tone(colour, 1.14) : colour, foldLight(place(u)) * (v > h - 4 ? 0.92 : 1));
  grid.box(3, 0, 0, CLOSED_W - 6, h, CLOTH_DEPTH - 1, paint);
  grid.shape(3, 0, CLOTH_DEPTH - 1, CLOSED_W - 6, h, 1, (u) => u !== middle && foldBulges(place(u)), paint);
  for (let x = 5; x < CLOSED_W - 5; x += 6) grid.box(x, h - 1, 2, 2, 4, 3, BRASS);
  return curtainRod(grid, CLOSED_W, h, false);
}

const LACE_STEP = 14;
/** Thin white cloth with rows of woven flowers and a hem of round scallops. */
function laceCurtain(colour: Rgb): ArtGrid {
  const grid = wallGrid(CLOSED_W, 51, 5),
    h = 48,
    white = tone(colour, 1.05),
    thread = tone(colour, 0.8);
  const flower = (u: number, v: number) => {
    const shifted = u + (Math.floor((v - 9) / LACE_STEP) % 2) * (LACE_STEP / 2),
      a = Math.abs((shifted % LACE_STEP) - 6.5),
      b = Math.abs(((v - 9 + LACE_STEP) % LACE_STEP) - 6.5);
    return v > 9 && Math.max(a, b) < 4 && Math.min(a, b) < 1.6 && a + b > 1.2;
  };
  const scallop = (u: number, v: number) => v >= 3.4 - Math.sin((((u % 10) + 0.5) * Math.PI) / 10) * 4;
  const paint: ArtPaint = (_x, _y, _z, u, v) => {
    const eyelet = v > 2 && v < 5 && u % 10 > 3 && u % 10 < 6;
    return tone(eyelet || v === 7 || flower(u, v) ? thread : white, 1 - (1 - foldLight(u / 10)) * 0.4);
  };
  grid.shape(3, 0, 0, CLOSED_W - 6, h, 3, scallop, paint).shape(
    3,
    4,
    3,
    CLOSED_W - 6,
    h - 4,
    1,
    (u) => foldBulges(u / 10),
    (x, y, z, u, v, t) => paint(x, y, z, u, v + 4, t),
  );
  return curtainRod(grid, CLOSED_W, h, false);
}

const CAFE_W = 64,
  CAFE_H = 25;
/** Half-height kitchen curtain in gingham with a scalloped edge. */
function cafeCurtain(colour: Rgb): ArtGrid {
  const grid = wallGrid(CAFE_W, CAFE_H, 4),
    h = CAFE_H - 4;
  const gingham: ArtPaint = (_x, _y, _z, u, v) => {
    const checks = (Math.floor(u / 3) % 2) + (Math.floor(v / 4) % 2),
      cloth = checks === 2 ? colour : checks === 1 ? tone(colour, 1.28) : WHITE;
    return tone(v < 3 ? WHITE : cloth, 1 - (1 - foldLight(u / 9)) * 0.6);
  };
  grid
    .shape(
      3,
      0,
      0,
      CAFE_W - 6,
      h,
      3,
      (u, v) => u !== CAFE_W / 2 - 3 && v >= 2 - Math.round(Math.sin(((u % 6) + 0.5) * (Math.PI / 6)) * 2),
      gingham,
    )
    .shape(3, 3, 3, CAFE_W - 6, h - 3, 1, (u) => u !== CAFE_W / 2 - 3 && foldBulges(u / 9), gingham);
  for (let x = 5; x < CAFE_W - 5; x += 7) grid.box(x, h - 1, 1, 2, 5, 3, tone(colour, 0.9));
  grid.box(1, h + 1, 1, CAFE_W - 2, 2, 2, (_x, _y, _z, _u, v) => tone(BRASS, v ? 1.15 : 0.95));
  return grid.softBox(0, h, 0, 3, 4, 4, 1, BRASS).softBox(CAFE_W - 3, h, 0, 3, 4, 4, 1, BRASS);
}

const BLIND_W = 56,
  BLIND_H = 46;
/** Roller blind, most of the way down, with sun rays woven into the cloth. */
function rollerBlind(colour: Rgb): ArtGrid {
  const grid = wallGrid(BLIND_W, BLIND_H, 5),
    low = 9;
  grid.box(2, low, 1, BLIND_W - 8, BLIND_H - low - 4, 2, (_x, _y, _z, u, v) => {
    const dx = u - (BLIND_W - 8) / 2,
      r = Math.hypot(dx + 0.5, v - 2),
      ray = Math.floor((Math.atan2(v - 2, dx + 0.5) / Math.PI) * 13);
    return r < 8 ? tone(colour, 1.36) : r < 10 ? colour : ray % 2 === 0 ? tone(colour, 1.14) : colour;
  });
  grid
    .box(1, low - 2, 0, BLIND_W - 6, 3, 4, (_x, _y, _z, _u, v) => tone(HONEY.colour, v === 2 ? 1.15 : 0.92))
    .box(BLIND_W / 2 - 3, low - 6, 2, 1, 4, 1, WHITE)
    .box(BLIND_W / 2 - 4, low - 9, 1, 3, 4, 3, HONEY.colour);
  grid.softBox(0, BLIND_H - 6, 0, BLIND_W - 4, 6, 5, 1, (_x, _y, _z, _u, v) => tone(colour, v > 3 ? 1.08 : 0.84));
  for (let y = 6; y < BLIND_H - 4; y += 2) grid.box(BLIND_W - 3, y, 2, 1, 1, 1, WHITE);
  return grid
    .box(BLIND_W - 4, BLIND_H - 5, 1, 3, 4, 3, rgb("#d9d3e0"))
    .box(BLIND_W - 4, 4, 1, 3, 3, 2, HONEY.colour)
    .box(BLIND_W - 1, BLIND_H - 4, 1, 1, 2, 2, rgb("#d9d3e0"));
}

/** Broad bamboo sticks held by three cords, with the rest rolled up below and a cord to pull. */
function bambooBlind(colour: Rgb): ArtGrid {
  const grid = wallGrid(BLIND_W, BLIND_H, 6),
    low = 8,
    cord = rgb("#9a4f3c"),
    cords = [9, BLIND_W / 2 - 2, BLIND_W - 13];
  grid.box(1, low, 1, BLIND_W - 2, BLIND_H - low - 3, 2, (_x, y, _z, u) =>
    cords.some((at) => u === at || u === at + 1) ? cord : tone(colour, y % 3 === 0 ? 0.76 : y % 3 === 1 ? 1 : 1.12),
  );
  grid.softBox(0, low - 5, 0, BLIND_W, 7, 6, 2, (_x, y) => tone(colour, y % 3 === 0 ? 0.76 : 1.04));
  for (const at of cords) grid.box(at + 1, low - 5, 5, 2, 7, 1, cord);
  grid.box(0, BLIND_H - 5, 0, BLIND_W, 5, 4, (_x, _y, _z, _u, v) => tone(colour, v === 4 ? 1.15 : 0.86));
  return grid.box(BLIND_W - 6, 12, 5, 1, BLIND_H - 16, 1, CREAM.colour).box(BLIND_W - 7, 9, 4, 3, 5, 2, cord);
}

/** Slats that are turned half open. */
function venetianBlind(colour: Rgb): ArtGrid {
  const grid = wallGrid(BLIND_W, BLIND_H, 5),
    sky = rgb("#bfe6f8");
  grid.box(1, 4, 0, BLIND_W - 2, BLIND_H - 8, 1, (_x, _y, _z, u, v) =>
    v < BLIND_H * 0.3 ? rgb("#8fcf8a") : (u * 0.5 + v) % 30 < 9 ? tone(sky, 1.1) : sky,
  );
  for (let y = 4; y < BLIND_H - 5; y += 5)
    grid.box(0, y, 1, BLIND_W, 2, 1, (_x, _y, _z, u, v) => tone(colour, (v ? 1.1 : 0.84) - (u === BLIND_W - 1 ? 0.06 : 0)));
  for (const x of [8, BLIND_W - 10]) grid.box(x, 2, 2, 2, BLIND_H - 5, 1, tone(colour, 0.92));
  grid
    .box(0, BLIND_H - 5, 0, BLIND_W, 5, 5, (_x, _y, _z, _u, v) => tone(colour, v === 4 ? 1.1 : 0.94))
    .box(0, 1, 0, BLIND_W, 3, 4, tone(colour, 0.96));
  return grid
    .box(BLIND_W - 5, 6, 4, 1, BLIND_H - 11, 1, WHITE)
    .box(BLIND_W - 6, 3, 3, 3, 4, 2, HONEY.colour)
    .box(6, 0, 1, 2, 1, 2, tone(colour, 0.8));
}

const BAMBOO = [colourFinish("natural", "natural", "สีธรรมชาติ", "#dcb26a"), OAK, WALNUT, MOSS] as const;
const SLATS = [WHITEWOOD, HONEY, WALNUT, ROSE, SLATE] as const;
const LACE = [colourFinish("ivory", "ivory", "งาช้าง", "#f7efdf"), ROSE, CREAM] as const;
const WORDS = ["curtain", "drape", "ผ้าม่าน", "ม่าน"],
  BLIND_WORDS = ["blind", "shade", "มู่ลี่", "ม่าน"];

export const CURTAIN_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(FABRICS, (finish) => ({
    model: "curtain-open",
    category: "windows",
    name: { en: "Open curtains", th: "ผ้าม่านรวบ" },
    search: WORDS,
    size: [OPEN_W, OPEN_H, CLOTH_DEPTH],
    wall: 16,
    build: () => openCurtain(finish.colour, plain),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "curtain-dots",
    category: "windows",
    name: { en: "Open curtains with dots", th: "ผ้าม่านรวบลายจุด" },
    search: [...WORDS, "polka dot", "ลายจุด"],
    size: [OPEN_W, OPEN_H, CLOTH_DEPTH],
    wall: 16,
    build: () => openCurtain(finish.colour, dotted),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "curtain-closed",
    category: "windows",
    name: { en: "Closed curtains", th: "ผ้าม่านปิด" },
    search: WORDS,
    size: [CLOSED_W, OPEN_H, CLOTH_DEPTH],
    wall: 16,
    build: () => closedCurtain(finish.colour),
  })),
  ...inFinishes(LACE, (finish) => ({
    model: "curtain-lace",
    category: "windows",
    name: { en: "Lace curtain", th: "ผ้าม่านลูกไม้" },
    search: [...WORDS, "sheer", "ลูกไม้", "ม่านโปร่ง"],
    size: [CLOSED_W, 51, 5],
    wall: 22,
    build: () => laceCurtain(finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "curtain-cafe",
    category: "windows",
    name: { en: "Short café curtain", th: "ผ้าม่านครึ่งบานลายสก็อต" },
    search: [...WORDS, "gingham", "kitchen", "ครัว"],
    size: [CAFE_W, CAFE_H, 4],
    wall: 28,
    build: () => cafeCurtain(finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "blind-roller",
    category: "windows",
    name: { en: "Roller blind", th: "ม่านม้วน" },
    search: BLIND_WORDS,
    size: [BLIND_W, BLIND_H, 5],
    wall: 26,
    build: () => rollerBlind(finish.colour),
  })),
  ...inFinishes(BAMBOO, (finish) => ({
    model: "blind-bamboo",
    category: "windows",
    name: { en: "Bamboo blind", th: "มู่ลี่ไม้ไผ่" },
    search: [...BLIND_WORDS, "ไม้ไผ่"],
    size: [BLIND_W, BLIND_H, 6],
    wall: 26,
    build: () => bambooBlind(finish.colour),
  })),
  ...inFinishes(SLATS, (finish) => ({
    model: "blind-venetian",
    category: "windows",
    name: { en: "Slatted blind", th: "มู่ลี่ปรับแสง" },
    search: [...BLIND_WORDS, "venetian"],
    size: [BLIND_W, BLIND_H, 5],
    wall: 26,
    build: () => venetianBlind(finish.colour),
  })),
];
