import { ART_EFFECT, ArtGrid, type ArtEffect, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtFinish } from "../artModelTypes.js";
import { CORAL, INK, LEAVES, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, rgb, tone } from "../materials.js";

// Parts and paints shared by the games, music, pets, toys and party models.
export const GOLD = rgb("#f2c14e");
export const BRASS = rgb("#d99a3d");
export const CHERRY = rgb("#e0483f");
export const SNOW = rgb("#f7f8ff");
export const PLASTIC = rgb("#e9ebf4");
export const NIGHT = rgb("#241d4f");
export const WATER = rgb("#5cc3e6");
export const STRAW = rgb("#e6c77d");
/** Colours that shine on screens, tubes and signs. */
export const NEON = {
  pink: rgb("#ff7ab0"),
  cyan: rgb("#8bf0ff"),
  yellow: rgb("#ffe27a"),
  green: rgb("#a4f28c"),
  orange: rgb("#ffa05c"),
  violet: rgb("#b79bff"),
  white: rgb("#fdfbff"),
} as const;
/** Cheerful mix for balloons, confetti, gifts and toys. */
export const PARTY: readonly Rgb[] = [CORAL.colour, MUSTARD.colour, TEAL.colour, ROSE.colour, PLUM.colour, rgb("#5aa9e6")];

export type Swatch = ArtFinish & { colour: Rgb };
/** A colour choice that only this area needs. */
export const swatch = (id: string, en: string, th: string, hex: string): Swatch => ({
  id,
  name: { en, th },
  swatch: rgb(hex),
  colour: rgb(hex),
});
/** Bright cabinet and toy colours. */
export const TOY_COLOURS = [CORAL, TEAL, PLUM, MUSTARD, ROSE, NAVY] as const;

/** Asks one of the shared surface paints for the colour of a single cube, to mix it into another paint. */
export const paintAt = (paint: ArtPaint, x: number, y: number, z: number): Rgb | null =>
  typeof paint === "function" ? paint(x, y, z, 0, 0, 0) : paint;

type Palette = Readonly<Record<string, Rgb>>;

/** Paints a picture written as rows of letters, top row first, on a front. Unknown letters keep what is there. */
export function picture(rows: readonly string[], colours: Palette, wide = 1, high = wide): ArtPaint {
  return (_x, _y, _z, u, v) => colours[rows[rows.length - 1 - Math.floor(v / high)]?.[Math.floor(u / wide)] ?? ""] ?? null;
}

/** The same picture lying on a top: the first row is at the back. */
export function topPicture(rows: readonly string[], colours: Palette, wide = 1, deep = wide): ArtPaint {
  return (_x, _y, _z, u, _v, w) => colours[rows[Math.floor(w / deep)]?.[Math.floor(u / wide)] ?? ""] ?? null;
}

const LETTERS: Readonly<Record<string, readonly string[]>> = {
  A: ["###", "# #", "###", "# #", "# #"],
  B: ["## ", "# #", "## ", "# #", "## "],
  C: ["###", "#  ", "#  ", "#  ", "###"],
  D: ["## ", "# #", "# #", "# #", "## "],
  E: ["###", "#  ", "## ", "#  ", "###"],
  G: ["###", "#  ", "# #", "# #", "###"],
  H: ["# #", "# #", "###", "# #", "# #"],
  I: ["###", " # ", " # ", " # ", "###"],
  F: ["###", "#  ", "## ", "#  ", "#  "],
  M: ["#   #", "## ##", "# # #", "#   #", "#   #"],
  J: ["  #", "  #", "  #", "# #", "###"],
  K: ["#  #", "# # ", "##  ", "# # ", "#  #"],
  L: ["#  ", "#  ", "#  ", "#  ", "###"],
  N: ["#  #", "## #", "# ##", "#  #", "#  #"],
  O: ["###", "# #", "# #", "# #", "###"],
  P: ["###", "# #", "###", "#  ", "#  "],
  R: ["### ", "#  #", "### ", "# # ", "#  #"],
  S: ["###", "#  ", "###", "  #", "###"],
  T: ["###", " # ", " # ", " # ", " # "],
  U: ["# #", "# #", "# #", "# #", "###"],
  V: ["# #", "# #", "# #", "# #", " # "],
  W: ["#   #", "#   #", "# # #", "## ##", "#   #"],
  X: ["# #", "# #", " # ", "# #", "# #"],
  Y: ["# #", "# #", " # ", " # ", " # "],
  Z: ["###", "  #", " # ", "#  ", "###"],
  "0": ["###", "# #", "# #", "# #", "###"],
  "1": [" # ", "## ", " # ", " # ", "###"],
  "2": ["###", "  #", "###", "#  ", "###"],
  "3": ["###", "  #", " ##", "  #", "###"],
  "4": ["# #", "# #", "###", "  #", "  #"],
  "5": ["###", "#  ", "###", "  #", "###"],
  "7": ["###", "  #", "  #", "  #", "  #"],
  "8": ["###", "# #", "###", "# #", "###"],
  ":": ["   ", " # ", "   ", " # ", "   "],
  "!": [" # ", " # ", " # ", "   ", " # "],
  "?": ["###", "  #", " # ", "   ", " # "],
};
const letterWidth = (letter: string) => Math.max(3, LETTERS[letter]?.[0]?.length ?? 0);
/** Width of a text, with one stroke between its letters. */
export const textWidth = (text: string, wide = 1) =>
  ([...text].reduce((sum, letter) => sum + letterWidth(letter) + 1, 0) - 1) * wide;

/** Writes a few letters on a front. Strokes are two cubes high by default: the 2D view would swallow thinner ones. */
export function writeText(
  grid: ArtGrid,
  text: string,
  x: number,
  y: number,
  z: number,
  colour: Rgb | readonly Rgb[],
  { wide = 1, high = 2, effect = 0 as ArtEffect } = {},
): ArtGrid {
  let from = 0;
  const starts = [...text].map((letter) => {
    const start = from;
    from += letterWidth(letter) + 1;
    return start;
  });
  [...text].forEach((letter, i) =>
    (LETTERS[letter] ?? []).forEach((row, line) =>
      [...row].forEach((mark, column) => {
        if (mark === "#")
          grid.box(
            x + (starts[i]! + column) * wide,
            y + (4 - line) * high,
            z,
            wide,
            high,
            1,
            typeof colour === "number" ? colour : colour[i % colour.length]!,
            effect,
          );
      }),
    ),
  );
  return grid;
}

/** Upright disc or ring that faces the viewer: wheels, drum skins, targets, clocks. */
export function disc(
  grid: ArtGrid,
  cx: number,
  cy: number,
  z: number,
  depth: number,
  radius: number,
  paint: ArtPaint,
  { inner = 0, effect = 0 as ArtEffect } = {},
): ArtGrid {
  const x = Math.floor(cx - radius),
    y = Math.floor(cy - radius),
    n = Math.ceil(radius * 2) + 1;
  return grid.shape(
    x,
    y,
    z,
    n,
    n,
    depth,
    (u, v) => {
      const r = Math.hypot(x + u + 0.5 - cx, y + v + 0.5 - cy);
      return r <= radius && r >= inner;
    },
    paint,
    effect,
  );
}

/** The same disc turned to the side: wheels of things that roll toward the viewer. */
export function sideDisc(
  grid: ArtGrid,
  x: number,
  cy: number,
  cz: number,
  width: number,
  radius: number,
  paint: ArtPaint,
  { inner = 0, effect = 0 as ArtEffect } = {},
): ArtGrid {
  const y = Math.floor(cy - radius),
    z = Math.floor(cz - radius),
    n = Math.ceil(radius * 2) + 1;
  return grid.shape(
    x,
    y,
    z,
    width,
    n,
    n,
    (_u, v, w) => {
      const r = Math.hypot(y + v + 0.5 - cy, z + w + 0.5 - cz);
      return r <= radius && r >= inner;
    },
    paint,
    effect,
  );
}

/** Paint for round things: lit from the upper left front, darker below, with a small shine. */
export function roundLight(colour: Rgb, cx: number, cy: number, cz: number, shine = 1.35): ArtPaint {
  const bands = [tone(colour, 0.8), tone(colour, 0.92), colour, tone(colour, 1.1), tone(colour, shine)] as const;
  return (x, y, z) => {
    const dx = x + 0.5 - cx,
      dy = y + 0.5 - cy,
      dz = z + 0.5 - cz,
      light = (dy * 0.78 - dx * 0.42 + dz * 0.46) / (Math.hypot(dx, dy, dz) || 1);
    return bands[light > 0.94 ? 4 : light > 0.62 ? 3 : light > -0.1 ? 2 : light > -0.6 ? 1 : 0];
  };
}

/** Balls are built a little flatter than round: the slanted 2D view stretches them back into a circle. */
export const BALL_FLATNESS = 0.8;
export const shinyBall = (
  grid: ArtGrid,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  colour: Rgb,
  shine?: number,
) => grid.ball(cx, cy, cz, rx, ry, rz, roundLight(colour, cx, cy, cz, shine));

const PUPIL = rgb("#2d2140");

/** Two friendly eyes on a face at depth `z`: two cubes wide, three high, with a white spark. */
export function eyes(grid: ArtGrid, left: number, right: number, y: number, z: number, high = 3): ArtGrid {
  for (const x of [left, right]) grid.box(x, y, z, 2, high, 1, PUPIL).box(x, y + high - 1, z, 1, 1, 1, PAPER);
  return grid;
}

/** A wrapped present with a broad ribbon and a bow. */
export function gift(w: number, h: number, d: number, paper: Rgb, ribbon: Rgb): ArtGrid {
  const box = new ArtGrid(w, h + 4, d),
    midX = (w >> 1) - 1,
    midZ = (d >> 1) - 1;
  const wrap: ArtPaint = (x, _y, z) =>
    Math.abs(x - midX - 0.5) < (w > 13 ? 2 : 1) || Math.abs(z - midZ - 0.5) < (d > 13 ? 2 : 1) ? ribbon : paper;
  box.box(0, 0, 0, w, h - 3, d, wrap).box(0, h - 3, 0, w, 3, d, (x, y, z) => {
    const c = wrap(x, y, z, 0, 0, 0)!;
    return c === ribbon ? ribbon : tone(c, y === h - 3 ? 0.84 : 1.06);
  });
  box
    .softBox(midX - 4, h, midZ - 1, 4, 4, 4, 1, ribbon)
    .softBox(midX + 2, h, midZ - 1, 4, 4, 4, 1, ribbon)
    .box(midX, h, midZ, 2, 2, 2, tone(ribbon, 0.8));
  return box;
}

/** One clear shine at the upper left and a darker lower end. */
export function balloonPaint(colour: Rgb, x: number, y: number, z: number, radius: number): ArtPaint {
  const shine = tone(colour, 1.5),
    dark = tone(colour, 0.84);
  return (px, py, pz) => {
    const dx = (px + 0.5 - x) / radius,
      dy = (py + 0.5 - y) / radius,
      dz = (pz + 0.5 - z) / radius;
    return dy * 0.7 - dx * 0.5 + dz * 0.5 > 0.93 ? shine : dy < -0.6 ? dark : colour;
  };
}

/** A balloon with its shine and knot; the string goes down to `floor`. */
export function balloon(
  grid: ArtGrid,
  x: number,
  y: number,
  z: number,
  radius: number,
  colour: Rgb,
  string?: readonly [x: number, y: number, z: number],
): ArtGrid {
  if (string) grid.bar(x, y - radius - 2, z, string[0], string[1], string[2], 1, tone(PAPER, 0.85));
  grid.ball(x, y, z, radius, radius * 1.15, radius, balloonPaint(colour, x, y, z, radius));
  return grid.box(Math.round(x) - 1, Math.round(y - radius * 1.15) - 1, Math.round(z) - 1, 2, 2, 2, tone(colour, 0.8));
}

/** Round head with ears: soft toys in the claw machine, on shelves and in gift piles. */
export function plushHead(colour: Rgb, ears: "bear" | "bunny" | "cat" | "none" = "bear"): ArtGrid {
  const head = new ArtGrid(9, 13, 8)
    .softBox(0, 0, 0, 9, 8, 7, 2, colour)
    .box(3, 0, 7, 3, 3, 1, tone(PAPER, 0.97))
    .box(4, 2, 7, 1, 1, 1, INK)
    .box(1, 3, 7, 2, 3, 1, INK)
    .box(6, 3, 7, 2, 3, 1, INK);
  if (ears === "bear") head.box(0, 7, 2, 3, 3, 2, tone(colour, 0.85)).box(6, 7, 2, 3, 3, 2, tone(colour, 0.85));
  if (ears === "bunny")
    head
      .box(1, 7, 2, 2, 6, 2, colour)
      .box(6, 7, 2, 2, 6, 2, colour)
      .box(1, 8, 4, 2, 4, 1, ROSE.colour)
      .box(6, 8, 4, 2, 4, 1, ROSE.colour);
  if (ears === "cat")
    head.box(0, 7, 2, 3, 2, 2, colour).box(1, 9, 2, 1, 1, 2, colour).box(6, 7, 2, 3, 2, 2, colour).box(7, 9, 2, 1, 1, 2, colour);
  return head;
}

/** Small coloured lamps in a row, every second one blinking. */
export function bulbs(
  grid: ArtGrid,
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  count: number,
  colours: readonly Rgb[],
): ArtGrid {
  for (let i = 0; i < count; i += 1) {
    const q = count > 1 ? i / (count - 1) : 0,
      at = (axis: 0 | 1 | 2) => Math.round(from[axis] + (to[axis] - from[axis]) * q);
    grid.box(at(0), at(1), at(2), 2, 2, 1, colours[i % colours.length]!, i % 2 ? ART_EFFECT.blink : ART_EFFECT.glow);
  }
  return grid;
}

/** Loose cubes of warm vapour above a cup or pot. */
export function steam(grid: ArtGrid, x: number, y: number, z: number, height = 6): ArtGrid {
  for (let i = 0; i < height; i += 2) grid.set(x + ((i >> 1) % 2 ? 1 : -1), y + i, z + (i % 3), SNOW, ART_EFFECT.steam);
  return grid;
}

/** Short grass tuft or straw, a few blades that lean apart. */
export function tuft(grid: ArtGrid, x: number, y: number, z: number, height: number, tones: readonly Rgb[] = LEAVES): ArtGrid {
  for (let i = 0; i < 4; i += 1)
    grid.bar(x, y, z, x + (i % 2 ? 2 : -2), y + height - (i % 3), z + (i < 2 ? 1 : -1), 1, tones[i % tones.length]!);
  return grid;
}

/** Round body made of slices `step` cubes high: far fewer faces than a ball of the same size. */
export function lathe(
  grid: ArtGrid,
  cx: number,
  y: number,
  cz: number,
  height: number,
  step: number,
  radius: (v: number) => number,
  paint: ArtPaint,
  effect: ArtEffect = 0,
): ArtGrid {
  for (let v = 0; v < height; v += step) {
    const tall = Math.min(step, height - v);
    grid.cylinder(cx, y + v, cz, radius(v + tall / 2), tall, paint, effect);
  }
  return grid;
}
