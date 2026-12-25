import { ART_EFFECT, ArtGrid, type ArtEffect, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtFinish } from "../artModelTypes.js";
import {
  BIRCH, CORAL, CREAM, HONEY, INK, MUSTARD, NAVY, OAK, PAPER, ROSE, TEAL, WALNUT, WHITEWOOD, noise, rgb, tone, wood,
} from "../materials.js";

// Colours, paints and repeated parts of the kitchen, the café and the food.

export type ColourFinish = ArtFinish & { colour: Rgb };
export const colourFinish = (id: string, en: string, th: string, hex: string): ColourFinish => ({
  id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex),
});

export const MINT = colourFinish("mint", "mint", "เขียวมินต์", "#9fdcc0");
export const SKY = colourFinish("sky", "sky blue", "ฟ้า", "#86c5ea");
export const BUTTER = colourFinish("butter", "butter yellow", "เหลืองเนย", "#f9d978");
export const TOMATO = colourFinish("tomato", "tomato red", "แดงมะเขือเทศ", "#d9483f");
export const PEARL = colourFinish("pearl", "pearl white", "ขาวมุก", "#f4f3f6");
export const STEEL_LOOK = colourFinish("steel", "steel", "สเตนเลส", "#c3ccdc");

/** Enamel colours of fridges, toasters and other machines. */
export const ENAMELS = [CREAM, MINT, CORAL, SKY, ROSE, MUSTARD, TEAL] as const;

export const STEEL: Rgb = STEEL_LOOK.colour;
export const STEEL_DARK: Rgb = rgb("#8e99b0");
export const BRASS: Rgb = rgb("#f2c15c");
export const GLASS: Rgb = rgb("#d3f0f7");
export const GLASS_EDGE: Rgb = rgb("#a5d9e6");
export const CHALK: Rgb = rgb("#3f4a4c");
export const CHOCOLATE: Rgb = rgb("#6d3f2c");
export const BREAD: Rgb = rgb("#e8ae5e");
export const CRUST: Rgb = rgb("#c07a38");
export const EGG_WHITE: Rgb = rgb("#fffaf0");
export const YOLK: Rgb = rgb("#ffb92e");
export const LEAF: Rgb = rgb("#63b54f");
export const LEAF_DARK: Rgb = rgb("#3d8f49");
export const RED: Rgb = rgb("#e2483d");
const STEAM: Rgb = rgb("#ffffff");
export const OVEN_GLOW: Rgb = rgb("#ffb347");

/** Any paint as a function, so that one paint can build on another. */
export function painter(paint: ArtPaint): Exclude<ArtPaint, Rgb | null> {
  return typeof paint === "function" ? paint : () => paint;
}

/** The same surface in more or less light. */
export function shaded(paint: ArtPaint, light: number): ArtPaint {
  const base = painter(paint);
  return (...place) => { const colour = base(...place); return colour === null ? null : tone(colour, light); };
}

/** Which way a painted surface faces: `front` runs along x, `side` along z. */
type Facing = "front" | "side";

/** A framed door: the rim catches the light, the panel inside lies a little deeper. */
export function framed(width: number, height: number, paint: ArtPaint, rim = 3, facing: Facing = "front"): ArtPaint {
  const base = painter(paint);
  return (x, y, z, u, v, w) => {
    const colour = base(x, y, z, u, v, w);
    if (colour === null) return null;
    const left = facing === "front" ? u : w, right = width - 1 - left, up = height - 1 - v;
    if (up === 0 || left === 0) return tone(colour, 1.12);
    if (v === 0 || right === 0) return tone(colour, 0.82);
    const depth = Math.min(left, right, up, v);
    if (depth < rim) return colour;
    if (up <= rim + 1 && up >= rim || left === rim) return tone(colour, 0.76);
    if (v === rim || right === rim) return tone(colour, 1.12);
    return tone(colour, 0.94);
  };
}

/** Narrow upright boards with a dark groove, for backs and bar fronts. */
export function grooved(paint: ArtPaint, board = 5, facing: Facing = "front"): ArtPaint {
  const base = painter(paint);
  return (x, y, z, u, v, w) => {
    const colour = base(x, y, z, u, v, w), across = (facing === "front" ? u : w) % board;
    return colour === null ? null : tone(colour, across === board - 1 ? 0.8 : across === 0 ? 1.08 : 1);
  };
}

export const stripes = (first: Rgb, second: Rgb, width: number): ArtPaint => (_x, _y, _z, u) => (
  Math.floor(u / width) % 2 === 0 ? first : second
);

/** Pale stone with a few grey veins that wander and fork: never straight, or the stone would look like shiny glass. */
export function marble(colour: Rgb): ArtPaint {
  const vein = tone(colour, 0.8), besideVein = tone(colour, 0.93);
  return (x, _y, z) => {
    const wander = Math.round(Math.sin(z * 0.42) * 2.6 + Math.sin(z * 0.17 + 1) * 4);
    const main = (((x + wander) % 23) + 23) % 23, fork = (((x - wander + (z >> 1)) % 37) + 37) % 37;
    if (main === 9 || (fork === 20 && z % 24 < 11)) return vein;
    return main === 10 ? besideVein : colour;
  };
}

/** Pale stone with a few coloured chips, two cubes long. */
export function terrazzo(colour: Rgb): ArtPaint {
  const chips = [CORAL.colour, TEAL.colour, MUSTARD.colour, tone(colour, 0.8)];
  return (x, y, z) => {
    if ((z + (x >> 3)) % 3 !== 0) return colour;
    const chance = noise(x >> 1, z, 11);
    return chance > 0.9 ? chips[Math.floor(noise(x >> 1, y, z) * chips.length)]! : colour;
  };
}

/** A kitchen look: what the doors and the worktop are made of. */
export type KitchenFinish = ColourFinish & { front: ArtPaint; worktop: ArtPaint };
const kitchenLook = (base: ColourFinish, worktop: ArtPaint, front: ArtPaint = base.colour): KitchenFinish => ({
  ...base,
  front,
  worktop,
});
const WHITE_STONE = rgb("#f6f1ea");
export const KITCHENS: readonly KitchenFinish[] = [
  kitchenLook(TEAL, wood(BIRCH.colour, 8)),
  kitchenLook(CREAM, wood(HONEY.colour, 8)),
  kitchenLook(MINT, wood(OAK.colour, 8)),
  kitchenLook(CORAL, terrazzo(WHITE_STONE)),
  kitchenLook(NAVY, marble(WHITE_STONE)),
  kitchenLook(ROSE, terrazzo(WHITE_STONE)),
  kitchenLook(WHITEWOOD, wood(OAK.colour, 8)),
  kitchenLook(HONEY, marble(WHITE_STONE), wood(HONEY.colour, 40, "y")),
  kitchenLook(WALNUT, terrazzo(CREAM.colour), wood(WALNUT.colour, 40, "y")),
];

/** A round knob that stands out by one cube. */
export function knob(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb = BRASS): void {
  grid.box(x, y, z, 2, 2, 1, (_x, _y, _z, u, v) => tone(colour, v === 1 && u === 0 ? 1.25 : v === 0 && u === 1 ? 0.85 : 1));
}

/** A wide handle with a dark line below it, which makes it stand off the door. */
export function handle(grid: ArtGrid, x: number, y: number, z: number, width: number, colour: Rgb = BRASS): void {
  grid.box(x, y, z, width, 2, 1, (_x, _y, _z, _u, v) => tone(colour, v === 1 ? 1.15 : 0.8));
}

/** Steam that curls up from hot food: loose cubes that never touch the food. */
export function steam(grid: ArtGrid, x: number, y: number, z: number, height = 5): void {
  const sway = [0, 0, 1, 1, 0, 0, -1, -1];
  for (let i = 0; i < height; i += 1) grid.set(x + sway[i % sway.length]!, y + i, z, STEAM, ART_EFFECT.steam);
}

/** A plate with a coloured line near its rim. Food stands on it at PLATE_TOP. */
export const PLATE_TOP = 2;
export function plate(size: number, line: Rgb = TEAL.colour, height = PLATE_TOP): ArtGrid {
  const middle = size / 2;
  return new ArtGrid(size, height, size)
    .cylinder(middle, 0, middle, middle - 2, 1, tone(PAPER, 0.9))
    .cylinder(middle, 1, middle, middle, 1, (x, _y, z) => {
      const far = Math.hypot(x + 0.5 - middle, z + 0.5 - middle), rim = middle - far;
      return rim < 1 ? PAPER : rim < 2 ? line : rim < 3 ? tone(PAPER, 0.93) : PAPER;
    });
}

/** A bottle, `height` cubes tall, with a label and a cap. */
export function bottle(glass: Rgb, label: Rgb, height = 12, cap: Rgb = INK): ArtGrid {
  const shoulder = Math.round(height * 0.62);
  const grid = new ArtGrid(4, height, 4).roundTop(0, 0, 0, 4, shoulder, 4, 1, (x, _y, _z) => tone(glass, x === 0 ? 1.2 : 1));
  grid.roundTop(0, 2, 0, 4, shoulder - 4, 4, 1, label);
  return grid.box(1, shoulder, 1, 2, height - shoulder - 1, 2, glass).box(1, height - 2, 1, 2, 2, 2, cap);
}

/** A glass jar with a lid; `fill` colours what is inside. */
export function jar(fill: ArtPaint, lid: Rgb = HONEY.colour, width = 6, height = 8): ArtGrid {
  const inside = painter(fill);
  const grid = new ArtGrid(width, height, width).roundTop(0, 0, 0, width, height - 2, width, 1, (x, y, z, u, v, w) => (
    v === height - 3 ? GLASS : u === 1 && v > 0 ? tone(GLASS, 1.1) : inside(x, y, z, u, v, w)
  ));
  return grid.roundTop(0, height - 2, 0, width, 2, width, 1, (_x, _y, _z, _u, v) => tone(lid, v === 1 ? 1.05 : 0.85));
}

/** A wheel with spokes that turns around the z axis: seen from the front as a circle. */
export function wheel(radius: number, spoke: Rgb, tyre: Rgb = INK): ArtGrid {
  const size = radius * 2;
  return new ArtGrid(size, size, 2).box(0, 0, 0, size, size, 2, (_x, _y, _z, u, v) => {
    const dx = u + 0.5 - radius, dy = v + 0.5 - radius, far = Math.hypot(dx, dy);
    if (far > radius) return null;
    if (far > radius - 2) return tyre;
    if (far < 2) return BRASS;
    return Math.abs(dx) < 1 || Math.abs(dy) < 1 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.6 ? spoke : tone(spoke, 0.55);
  });
}

const VALANCE = 4;
/** A striped cloth roof that falls toward the front and ends in a scalloped edge. Its lower edge lies at y = 0. */
export function awning(width: number, depth: number, rise: number, first: Rgb, second: Rgb = PAPER, stripe = 6): ArtGrid {
  const grid = new ArtGrid(width, rise + VALANCE + 1, depth), colours = stripes(first, second, stripe);
  for (let z = 0; z < depth; z += 1) {
    const fall = Math.round((z / (depth - 1)) * rise);
    grid.box(0, VALANCE + rise - fall, z, width, 1, 1, colours);
    if (z % 2 === 0) grid.box(0, VALANCE + rise - fall - 1, z, width, 1, 2, colours);
  }
  // Each stripe ends in a round tongue: its corner cubes are missing on the lowest row.
  const tongue: ArtPaint = (x, y, z, u, v, w) => {
    const place = u % stripe;
    return v === 0 && (place === 0 || place === stripe - 1) ? null : painter(shaded(colours, v < 2 ? 0.95 : 1))(x, y, z, u, v, w);
  };
  return grid.box(0, 0, depth - 1, width, VALANCE, 1, tongue);
}

/** Colours for the letters of a drawing; a letter that is missing leaves the surface as it is. */
export type Palette = Readonly<Record<string, Rgb>>;
/**
 * Paints a drawing made of text rows onto a front. The 2D view shows three of every four cube rows of a front, so a row
 * of the drawing is 4/3 cube high; with `y` one or two above a multiple of four each row becomes exactly one pixel row.
 */
export function drawFront(
  grid: ArtGrid, x: number, y: number, z: number, rows: readonly string[], palette: Palette, effect: ArtEffect = ART_EFFECT.none,
): void {
  const height = Math.ceil((rows.length * 4) / 3);
  grid.box(
    x, y, z, rows[0]!.length, height, 1,
    (_x, _y, _z, u, v) => palette[rows[rows.length - 1 - Math.floor(v * 0.75)]?.[u] ?? "."] ?? null,
    effect,
  );
}

/** The same on a flank: `x` is the outer layer of cubes, the drawing starts at `z` and reads correctly from that side. */
export function drawSide(
  grid: ArtGrid,
  side: "left" | "right",
  x: number,
  y: number,
  z: number,
  rows: readonly string[],
  palette: Palette,
): void {
  const width = rows[0]!.length,
    height = Math.ceil((rows.length * 4) / 3);
  grid.box(
    x,
    y,
    z,
    1,
    height,
    width,
    (_x, _y, _z, _u, v, w) =>
      palette[rows[rows.length - 1 - Math.floor(v * 0.75)]?.[side === "left" ? w : width - 1 - w] ?? "."] ?? null,
  );
}

/** Paints a drawing onto a top, its last row nearest to the viewer. */
export function drawTop(
  grid: ArtGrid, x: number, y: number, z: number, rows: readonly string[], palette: Palette, effect: ArtEffect = ART_EFFECT.none,
): void {
  grid.box(x, y, z, rows[0]!.length, 1, rows.length, (_x, _y, _z, u, _v, w) => palette[rows[w]![u]!] ?? null, effect);
}

/** Painted metal of a rounded machine: a shine near the left edge, darker toward the floor and the right edge. */
export function enamel(colour: Rgb, width: number, height: number): ArtPaint {
  return (_x, _y, _z, u, v) => {
    if (v < 2) return tone(colour, 0.84);
    if (u === 2 && v > height * 0.2 && v < height - 3) return tone(colour, 1.22);
    return u >= width - 2 ? tone(colour, 0.9) : colour;
  };
}

/** The same drawing wrapped around a round front: every letter colours the foremost cube of its column. It costs no faces. */
export function decal(grid: ArtGrid, x: number, y: number, rows: readonly string[], palette: Palette): void {
  const height = Math.ceil((rows.length * 4) / 3);
  for (let v = 0; v < height; v += 1) [...rows[rows.length - 1 - Math.floor(v * 0.75)]!].forEach((letter, u) => {
    const colour = palette[letter];
    let z = grid.nz - 1;
    while (z >= 0 && !grid.at(x + u, y + v, z)) z -= 1;
    if (colour && z >= 0) grid.set(x + u, y + v, z, colour);
  });
}
/** Hearts for mugs and paper cups. */
export const HEART = ["hh.hh", "hhhhh", ".hhh.", "..h.."] as const;

/** An upright oval body: cups and jars are a little less deep than wide, so that they do not look like eggs from above. */
export function oval(
  grid: ArtGrid,
  cx: number,
  y: number,
  cz: number,
  rx: number,
  rz: number,
  high: number,
  paint: ArtPaint,
): ArtGrid {
  return grid.shape(
    Math.round(cx - rx),
    y,
    Math.round(cz - rz),
    Math.round(rx * 2),
    high,
    Math.round(rz * 2),
    (u, _v, t) => ((u + 0.5 - rx) / rx) ** 2 + ((t + 0.5 - rz) / rz) ** 2 < 1,
    paint,
  );
}
/** Glaze for round bodies: dark foot, a broad light band on the left, shade on the right. */
export const rounded = (colour: Rgb, wide: number): ArtPaint => (_x, _y, _z, u, v) => (
  tone(colour, v === 0 ? 0.78 : u < wide * 0.16 ? 1.06 : u < wide * 0.34 ? 1.24 : u > wide * 0.82 ? 0.84 : 1));
/** A handle one can see through: two cubes thick, standing out to the right (1) or to the left (-1) of `x`. */
export function ringHandle(
  grid: ArtGrid,
  x: number,
  y: number,
  z: number,
  wide: number,
  high: number,
  colour: Rgb,
  way: 1 | -1 = 1,
): ArtGrid {
  const left = way > 0 ? x : x - wide,
    outer = way > 0 ? x + wide - 1 : left;
  grid.box(left, y, z, wide, high, 2, colour).box(way > 0 ? left : left + 2, y + 2, z, wide - 2, high - 4, 2, null);
  return grid.box(outer, y, z, 1, 1, 2, null).box(outer, y + high - 1, z, 1, 1, 2, null);
}

/** Glasses, bags and bottles let the light through: their fronts stay nearly as bright as their colour. */
export const CLEAR_FRONT_LIGHT = 0.94;
/** Where a cube lies along a round wall: along x on front and back, along z on the flanks. Patterns then show on every side. */
export const alongWall = (x: number, z: number, cx: number, cz: number, rx: number, rz: number): number => (
  Math.abs((x + 0.5 - cx) / rx) > Math.abs((z + 0.5 - cz) / rz) ? z : x);

const CITRUS_SLICE = [
  "....ooooo....",
  "..oowwwwwoo..",
  ".owwyywyywwo.",
  ".owyyywyyywo.",
  "owwwyywyywwwo",
  "owyywwwwwyywo",
  "owyyyywyyyywo",
  "owyywwwwwyywo",
  "owwwyywyywwwo",
  ".owyyywyyywo.",
  ".owwyywyywwo.",
  "..oowwwwwoo..",
  "....ooooo....",
] as const;
/** An upright slice of orange, lemon or lime: strong peel, white ring, six wedges. Put its foot one above a multiple of four. */
export function citrusSlice(peel: Rgb, wedges: Rgb): ArtGrid {
  const slice = new ArtGrid(13, 18, 2), colours: Palette = { o: peel, w: rgb("#fffdf2"), y: wedges };
  for (const z of [0, 1]) drawFront(slice, 0, 0, z, CITRUS_SLICE, colours);
  return slice;
}

/** A slice of orange among bubbles: painted on machines and fridges that sell drinks. */
export const ORANGE_AND_BUBBLES = [
  "...b......ooo......",
  ".b...b..oowwwoo..b.",
  "....b...owywywo....",
  "..b....owyywyywo.b.",
  "b.....bowwwwwwwo...",
  "...b...owyywyywo..b",
  ".b......owywywo....",
  "....b...oowwwoo.b..",
  "..b.......ooo......",
] as const;
export const ORANGE_COLOURS: Palette = { b: PAPER, o: rgb("#ff9f3f"), w: rgb("#fff3dc"), y: rgb("#ffc069") };

/** Pictures for the roofs of shop machines: from above one sees the roof first, so it says what is sold. */
const ROOF_PICTURES = {
  glass: [
    "........rr...",
    ".......rr....",
    ".ggggggrgggg.",
    ".gwwwwrwwwwg.",
    ".gooooroooog.",
    ".goyoooooyog.",
    "..gooooooog..",
    "..goyooooog..",
    "..gooooooog..",
    "...gooooog...",
    "...ggggggg...",
  ],
  snowflake: [
    "....www....",
    ".w...w...w.",
    "..w..w..w..",
    "...w.w.w...",
    "w...www...w",
    "wwwwwwwwwww",
    "w...www...w",
    "...w.w.w...",
    "..w..w..w..",
    ".w...w...w.",
    "....www....",
  ],
  can: [
    "..ggggg..",
    ".gwwwwwg.",
    ".rrrrrrr.",
    "rrwrrrrrr",
    "rrwrrrwwr",
    "rrwrrwwwr",
    "rrwrwwwrr",
    "rrwwwwrrr",
    "rrwwwrrrr",
    "rrwrrrrrr",
    ".rrrrrrr.",
    "..ggggg..",
  ],
  sweet: [
    "ww.....wwwww.....ww",
    "www..wwrrwwrrw..www",
    "wwwwwwrrwwrrwwwwwww",
    ".wwwwrrwwrrwwrwwww.",
    "wwwwwwwwrrwwrrwwwww",
    "www..wrrwwrrww..www",
    "ww.....wwwww.....ww",
  ],
} as const;
const PICTURE_COLOURS: Palette = {
  r: RED, g: rgb("#a5d9e6"), w: PAPER, o: rgb("#ff9f3f"), y: rgb("#ffd25a"),
};
/** Draws one of the roof pictures with its middle at (x, z). */
export function roofPicture(grid: ArtGrid, x: number, y: number, z: number, picture: keyof typeof ROOF_PICTURES): void {
  const rows = ROOF_PICTURES[picture];
  drawTop(grid, Math.round(x - rows[0]!.length / 2), y, Math.round(z - rows.length / 2), rows, PICTURE_COLOURS);
}

/** The dark cooling grid on the back of fridges and coolers. */
export function coolingGrid(grid: ArtGrid, x: number, y: number, width: number, height: number): void {
  grid.box(x, y, 0, width, height, 1, (_x, _y, _z, u, v) => (u === 0 || u === width - 1 || v % 4 === 0 ? INK : tone(INK, 1.18)));
}

/** A soft thing whose outline is drawn with text rows, seen from above: low at its edges, `height` cubes in its middle. */
export function puffy(rows: readonly string[], palette: Palette, height: number): ArtGrid {
  const width = rows[0]!.length, grid = new ArtGrid(width, height, rows.length);
  const filled = (x: number, z: number) => (rows[z]?.[x] ?? ".") !== ".";
  const inset = (x: number, z: number): number => {
    let steps = 1;
    while (steps < height && [-1, 1].every((side) => filled(x + side * steps, z) && filled(x, z + side * steps))) steps += 1;
    return steps;
  };
  rows.forEach((row, z) => [...row].forEach((letter, x) => {
    if (letter !== ".") grid.box(x, 0, z, 1, inset(x, z), 1, palette[letter] ?? INK);
  })
  );
  return grid;
}
