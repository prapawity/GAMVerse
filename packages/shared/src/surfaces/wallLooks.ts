import type { LocalText } from "../artLibrary/artModelTypes.js";
import { artNoise as noise, hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";
import type { RoomWallFinish } from "../wallFinish.js";

/** Painted where one can see through the wall. */
export const SEE_THROUGH = -1;
/** Colour at `u` pixels along the wall and `v` above the floor, for a wall drawn `height` pixels tall. Repeats every WALL_REPEAT_PX. */
export type WallPaint = (u: number, v: number, height: number) => Rgb | typeof SEE_THROUGH;
export const WALL_REPEAT_PX = 192;

export type WallLook = {
  name: LocalText;
  colour: string;
  /** Colour of the top edge, the darkest line of a room. */
  cap: Rgb;
  /** How strongly the colour chosen in the editor shows. */
  tint: number;
  /** One can see through it, so it throws no shadow. */
  glass?: boolean;
  paint: (colour: Rgb) => WallPaint;
};

const CAP = rgb("#5a4258"), SHIP_CAP = rgb("#2b3148"), GLASS_CAP = rgb("#6d5a78");
const OAK = rgb("#c98748"), WHITE = rgb("#f3eee6"), WALNUT = rgb("#8a5a3c"), FOOTING = rgb("#a39aa8");
const TRIM_PX = 7;

/** Skirting board at the floor and a soft shadow under the top edge, around any pattern. */
function room(trim: Rgb, colour: Rgb, pattern: (u: number, v: number, height: number) => Rgb): WallPaint {
  const foot = tone(trim, 0.7), lip = tone(trim, 1.15), shade = tone(colour, 0.84);
  return (u, v, height) => (v < 2 ? foot : v < TRIM_PX - 1 ? trim : v < TRIM_PX ? lip : v >= height - 4 ? shade : pattern(u, v, height));
}

function plaster(colour: Rgb): WallPaint {
  const seam = tone(colour, 1.05), dot = tone(colour, 1.12);
  return room(OAK, colour, (u, v) => (u % 12 === 0 ? seam : u % 24 === 12 && v % 12 === 4 ? dot : colour));
}
function wainscot(colour: Rgb): WallPaint {
  const RAIL = 22, panel = tone(WHITE, 0.98), groove = tone(WHITE, 0.82), lit = tone(WHITE, 1.08), line = tone(WHITE, 0.92), seam = tone(colour, 1.05);
  return room(OAK, colour, (u, v) => {
    if (v >= RAIL) return u % 12 === 0 ? seam : colour;
    if (v >= RAIL - 2) return tone(OAK, v === RAIL - 1 ? 1.15 : 0.9);
    return u % 16 === 0 ? groove : u % 16 === 1 ? lit : v === 9 || v === 17 ? line : panel;
  });
}
function stripes(colour: Rgb): WallPaint {
  const light = tone(colour, 1.13), edge = tone(colour, 0.95);
  return room(WHITE, colour, (u) => { const i = u % 16; return i < 7 ? colour : i === 7 || i === 15 ? edge : light; });
}
function dots(colour: Rgb): WallPaint {
  const dot = tone(colour, 1.2);
  return room(WHITE, colour, (u, v) => { const row = Math.floor(v / 8), i = (u + (row % 2) * 8) % 16, j = v % 8; return i > 6 && i < 9 && j > 2 && j < 5 ? dot : colour; });
}
/** Climbing leaves. */
function leaves(colour: Rgb): WallPaint {
  const leaf = tone(colour, 0.86), lit = tone(colour, 1.14);
  const LEAF = [".....#..", "...###..", "..####..", "..###...", ".##.....", "#......."];
  return room(OAK, colour, (u, v) => {
    const column = Math.floor(u / 12), i = u % 12, j = (v + (column % 2) * 7) % 14, right = Math.floor((v + (column % 2) * 7) / 14) % 2 === 0;
    if (i === 6) return leaf;
    const across = right ? i - 6 : 6 - i, mark = across > 0 ? LEAF[5 - (j - 4)]?.[across + 1] : undefined;
    return mark === "#" ? (across === 3 ? lit : leaf) : colour;
  });
}
function brick(colour: Rgb): WallPaint {
  const mortar = tone(colour, 1.18), faces = [0.89, 0.95, 1, 1.06, 1.11].map((k) => tone(colour, k));
  return room(WALNUT, colour, (u, v) => {
    const row = Math.floor(v / 5), shifted = u + (row % 2) * 6;
    return v % 5 === 0 || shifted % 12 === 0 ? mortar : faces[Math.floor(noise(Math.floor(shifted / 12) % (WALL_REPEAT_PX / 12), row) * 5)]!;
  });
}
function boards(colour: Rgb): WallPaint {
  const joint = tone(colour, 0.76), lit = tone(colour, 1.1), faces = [0.95, 1, 1.04].map((k) => tone(colour, k)), grain = tone(colour, 0.92);
  return room(tone(colour, 0.72), colour, (u, v) => {
    const board = Math.floor(u / 12), i = u % 12;
    if (i === 0) return joint;
    return i === 1 ? lit : noise(board, Math.floor(v / 7), i >> 1) > 0.9 ? grain : faces[Math.floor(noise(board) * 3)]!;
  });
}
function stone(colour: Rgb): WallPaint {
  const mortar = tone(colour, 0.76), lit = tone(colour, 1.14), faces = [0.9, 0.96, 1.02, 1.08].map((k) => tone(colour, k));
  return (u, v) => {
    const row = Math.floor(v / 9), width = [16, 24, 12][row % 3]!, shifted = u + row * 7, i = shifted % width, j = v % 9;
    if (i === 0 || j === 0 || ((i === 1 || i === width - 1) && (j === 1 || j === 8))) return mortar;
    return j === 8 ? lit : faces[Math.floor(noise(Math.floor((shifted % WALL_REPEAT_PX) / width), row) * 4)]!;
  };
}
function tiled(colour: Rgb): WallPaint {
  const joint = tone(colour, 0.86), lit = tone(colour, 1.1);
  return room(WHITE, colour, (u, v) => (u % 8 === 0 || v % 8 === 0 ? joint : u % 8 === 1 || v % 8 === 7 ? lit : colour));
}
function concrete(colour: Rgb): WallPaint {
  const joint = tone(colour, 0.84), hole = tone(colour, 0.7), worn = tone(colour, 0.95);
  return (u, v) => {
    const i = u % 48, j = v % 32;
    if (i === 0 || j === 0) return joint;
    return (i === 5 || i === 43) && (j === 5 || j === 27) ? hole : noise(u >> 2, v >> 1, 2) > 0.86 ? worn : colour;
  };
}
/** Painted boards over a stone footing, for the outside of a house. */
function siding(colour: Rgb): WallPaint {
  const FOOT = 10, joint = tone(colour, 0.84), lit = tone(colour, 1.06), stoneJoint = tone(FOOTING, 0.8);
  return (u, v) => (v < FOOT ? (u % 16 === 0 || v === FOOT - 1 ? stoneJoint : FOOTING) : (v - FOOT) % 6 === 0 ? joint : (v - FOOT) % 6 === 5 ? lit : colour);
}
/** Glass in a slim frame: only the frame, a frosted band and a few glints are painted. */
function glass(colour: Rgb): WallPaint {
  const PANE = 32, frame = tone(colour, 0.9), lit = tone(colour, 1.2), band = tone(colour, 1.4), glint = rgb("#eefbff");
  return (u, v, height) => {
    const i = u % PANE;
    if (v < 3 || v >= height - 2) return v === 2 ? lit : frame;
    if (i === 0) return frame;
    if (v >= 28 && v < 31) return (u + v) % 2 ? band : SEE_THROUGH;
    const slant = (i + v) % PANE;
    return (slant === 9 || slant === 12) && v > height * 0.45 && i > 3 && i < PANE - 4 ? glint : SEE_THROUGH;
  };
}
/** Riveted ship plates with a guide light. */
function hull(colour: Rgb): WallPaint {
  const joint = tone(colour, 0.66), lit = tone(colour, 1.12), rivet = tone(colour, 0.76), worn = tone(colour, 0.95), light = rgb("#6fe3ff");
  return (u, v, height) => {
    const i = u % 32, j = v % 28, guide = Math.round(height * 0.4);
    if (v === guide) return light;
    if (v === guide - 1 || v === guide + 1) return joint;
    if (i === 0 || j === 0) return joint;
    if (i === 1 || j === 27) return lit;
    return (i === 4 || i === 28) && (j === 4 || j === 23) ? rivet : noise(Math.floor((u % WALL_REPEAT_PX) / 32), Math.floor(v / 28)) > 0.6 ? worn : colour;
  };
}
/** Soft cabin panels. */
function panel(colour: Rgb): WallPaint {
  const joint = tone(colour, 0.84), lit = tone(colour, 1.1), light = rgb("#8fdcff");
  return (u, v, height) => {
    const i = u % 24, middle = Math.round(height * 0.45);
    if (v < 3) return tone(colour, 0.62);
    if (v === middle) return light;
    if (i === 0 || v === middle - 1) return joint;
    return i === 1 || v === height - 5 ? lit : colour;
  };
}

const repeating = (paint: WallLook["paint"]): WallLook["paint"] => (colour) => { const one = paint(colour); return (u, v, height) => one(u % WALL_REPEAT_PX, v, height); };
const look = (en: string, th: string, colour: string, cap: Rgb, paint: WallLook["paint"], extra: Partial<WallLook> = {}): WallLook => ({ name: { en, th }, colour, cap, tint: 1, paint: repeating(paint), ...extra });

export const WALL_LOOKS: Record<RoomWallFinish, WallLook> = {
  plaster: look("Painted wall", "ผนังทาสี", "#f2dcc0", CAP, plaster),
  wainscot: look("Wood panelling", "ผนังไม้ครึ่งล่าง", "#8fc4d8", CAP, wainscot),
  stripes: look("Striped wallpaper", "วอลเปเปอร์ลายทาง", "#f0b9c4", CAP, stripes),
  dots: look("Dotted wallpaper", "วอลเปเปอร์ลายจุด", "#a9cfc4", CAP, dots),
  leaves: look("Leaf wallpaper", "วอลเปเปอร์ลายใบไม้", "#9dbb84", CAP, leaves),
  brick: look("Brick", "อิฐ", "#c9745c", CAP, brick),
  wood: look("Wooden boards", "ผนังไม้", "#c98f5c", CAP, boards),
  stone: look("Stone", "หิน", "#b3acb8", CAP, stone),
  tile: look("Tiles", "กระเบื้อง", "#b9e0d8", CAP, tiled),
  concrete: look("Concrete", "คอนกรีต", "#c3c1c6", CAP, concrete),
  siding: look("House boards", "ผนังบ้านไม้ตีเกล็ด", "#f4dcae", CAP, siding),
  glass: look("Glass", "กระจก", "#8b7a96", GLASS_CAP, glass, { glass: true }),
  hull: look("Ship hull", "ผนังยานอวกาศ", "#9aa3b4", SHIP_CAP, hull, { tint: 0.22 }),
  panel: look("Cabin panels", "ผนังห้องโดยสาร", "#e4e7ee", SHIP_CAP, panel, { tint: 0.5 }),
};
/** The colour a wall is painted in: the look's own one, moved toward the chosen one. */
export const wallColour = (finish: RoomWallFinish, chosen?: string): Rgb => (chosen ? mixRgb(rgb(WALL_LOOKS[finish].colour), rgb(chosen), WALL_LOOKS[finish].tint) : rgb(WALL_LOOKS[finish].colour));

/** Glazing of the ship campus: one window in every 2 m of wall. */
export const WINDOW_UNIT_PX = 64;
const NIGHT_GLASS = rgb("#22345c"), STAR = rgb("#cfe0ff"), FRAME = rgb("#8fdcff"), PLANET = rgb("#b79be8");
export function withShipWindows(paint: WallPaint): WallPaint {
  return (u, v, height) => {
    const i = u % WINDOW_UNIT_PX, sill = Math.round(height * 0.38), head = Math.round(height * 0.84);
    if (i < 8 || i > 55 || v < sill || v > head) return paint(u, v, height);
    if (i === 8 || i === 55 || v === sill || v === head) return FRAME;
    if ((i - 40) ** 2 + (v - (sill + head) / 2) ** 2 < 36) return i > 42 ? tone(PLANET, 0.8) : PLANET;
    return noise(i, v, Math.floor(u / WINDOW_UNIT_PX) % 3) > 0.975 ? STAR : NIGHT_GLASS;
  };
}

export type DoorStyle = "wood" | "ship";
export const DOOR_FRAMES: Record<DoorStyle, Rgb> = { wood: rgb("#b5743c"), ship: rgb("#8fdcff") };
/** A door leaf `width` × `height` pixels, seen with its handle on the right. */
export function doorPaint(style: DoorStyle, width: number): WallPaint {
  const main = style === "wood" ? rgb("#cf8f52") : rgb("#66718a"), dark = tone(main, 0.74), lit = tone(main, 1.14), metal = style === "wood" ? rgb("#ffe08a") : rgb("#6fe3ff"), glassPane = style === "wood" ? rgb("#cdeefa") : rgb("#2b3a63");
  return (u, v, height) => {
    if (u === 0 || u === width - 1 || v === 0 || v === height - 1) return dark;
    if (u >= width - 6 && u < width - 3 && v > height * 0.44 && v < height * 0.52) return metal;
    const window = u > 5 && u < width - 8 && v > height * 0.6 && v < height * 0.88;
    if (window) return (u + v) % 11 === 0 ? 0xffffff : glassPane;
    const inPanel = u > 4 && u < width - 7 && v > 5 && v < height * 0.4;
    return inPanel ? (u === 5 || v === 6 ? dark : tone(main, 0.94)) : u === 1 || v === height - 2 ? lit : main;
  };
}
