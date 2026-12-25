import { ART_EFFECT, ArtGrid, type ArtEffect, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { CORAL, CREAM, INK, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, SLATE, TEAL, cloth, tone } from "../materials.js";
import { catEars } from "./workParts.js";

// Parts that many pieces of the lounge share: feet, cushions, pillows, blankets and prints for cloth.

/** Height of a seat in cubes. People sit at this height, so every seat of the lounge ends here. */
export const SEAT_HEIGHT = 14;

/** A pattern on a flat piece of cloth, counted in cubes from its lower left corner. */
export type Print = (u: number, v: number) => Rgb;

export const modulo = (n: number, size: number) => ((n % size) + size) % size;
/** The lower edge of the layer a height lies in. Round shells built in layers of two keep a clear shape with half the faces. */
export const layered = (y: number, size = 2) => y - modulo(y, size);

export const plain = (colour: Rgb): Print => () => colour;
export const stripes = (ground: Rgb, stripe: Rgb, width = 2): Print =>
  (u) => (modulo(Math.floor(u / width), 2) ? stripe : ground);
export const bands = (ground: Rgb, stripe: Rgb, width = 2): Print =>
  (_u, v) => (modulo(Math.floor(v / width), 2) ? stripe : ground);
export const checks = (a: Rgb, b: Rgb, size = 2): Print =>
  (u, v) => (modulo(Math.floor(u / size) + Math.floor(v / size), 2) ? a : b);
/** Two-cube dots in rows that are shifted against each other. */
export const dots = (ground: Rgb, dot: Rgb, step = 5): Print => (u, v) => {
  const row = Math.floor(v / step), shifted = u + (modulo(row, 2) ? Math.floor(step / 2) : 0);
  return modulo(shifted, step) < 2 && modulo(v, step) < 2 ? dot : ground;
};
/** Wide checks of two crossing bands, as on a woollen blanket. */
export const tartan = (ground: Rgb, band: Rgb, line: Rgb, size = 8): Print => (u, v) => {
  const a = modulo(u, size), b = modulo(v, size);
  if (a === size - 2 || b === size - 2) return line;
  if (a < 3 && b < 3) return tone(band, 0.86);
  return a < 3 || b < 3 ? band : ground;
};
export const zigzag = (ground: Rgb, line: Rgb, height = 5): Print => (u, v) => {
  const wave = Math.abs(modulo(u, 6) - 3);
  return modulo(v + wave, height) < 2 ? line : ground;
};

/**
 * One picture in the middle of a plain ground, drawn as text: every sign but a space is a cube, `colours` says which.
 * Upright cloth is seen from above, so it shows three rows out of four: the picture is stretched to make up for that.
 */
export function motif(
  ground: Rgb,
  rows: readonly string[],
  colours: Readonly<Record<string, Rgb>>,
  width = 13,
  height = 12,
): Print {
  const tall = Math.round(rows.length / UPRIGHT_ROWS);
  const left = Math.floor((width - rows[0]!.length) / 2);
  const low = Math.floor((height - tall) / 2);
  return (u, v) => {
    const row = rows[rows.length - 1 - Math.floor((v - low) * UPRIGHT_ROWS)];
    return colours[row?.[u - left] ?? " "] ?? ground;
  };
}
const UPRIGHT_ROWS = 0.75;

const HEART = [" ### ### ", "#########", "#########", " ####### ", "  #####  ", "   ###   ", "    #    "];
const FLOWER = [" ## ## ", "### ###", " #ooo# ", "  ooo  ", " #ooo# ", "### ###", " ## ## "];
const STAR = ["    #    ", "   ###   ", "#########", " ####### ", "  #####  ", " ### ### ", " #     # "];
const SUN = ["#   #   #", "  #####  ", " ####### ", "#########", " ####### ", "  #####  ", "#   #   #"];
export const heart = (ground: Rgb, colour: Rgb) => motif(ground, HEART, { "#": colour });
export const flower = (ground: Rgb, colour: Rgb) =>
  motif(ground, FLOWER, { "#": colour, o: colour === MUSTARD.colour ? CORAL.colour : MUSTARD.colour });
export const star = (ground: Rgb, colour: Rgb) => motif(ground, STAR, { "#": colour });
export const sun = (ground: Rgb, colour: Rgb) => motif(ground, SUN, { "#": colour });

/** A paint that can be asked for the colour of one cube, so that details can be painted over it. */
export type Surface = Extract<ArtPaint, (...place: never[]) => unknown>;
export const surface = (paint: ArtPaint): Surface => (typeof paint === "function" ? paint : () => paint);
export const fabric = (colour: Rgb): Surface => surface(cloth(colour));

/**
 * Two colours that look good beside a fabric: for the pillows and the blanket on it. Neither is ever cream, because the
 * prints put them on a cream ground.
 */
const ACCENTS = new Map<Rgb, readonly [Rgb, Rgb]>([
  [TEAL.colour, [MUSTARD.colour, CORAL.colour]],
  [CORAL.colour, [MUSTARD.colour, TEAL.colour]],
  [NAVY.colour, [MUSTARD.colour, ROSE.colour]],
  [MOSS.colour, [MUSTARD.colour, CORAL.colour]],
  [PLUM.colour, [ROSE.colour, MUSTARD.colour]],
  [ROSE.colour, [MUSTARD.colour, PLUM.colour]],
  [MUSTARD.colour, [TEAL.colour, CORAL.colour]],
  [CREAM.colour, [CORAL.colour, TEAL.colour]],
  [SLATE.colour, [MUSTARD.colour, CORAL.colour]],
]);
export const accentsFor = (colour: Rgb): readonly [Rgb, Rgb] => ACCENTS.get(colour) ?? [MUSTARD.colour, CORAL.colour];

/** Feet or legs under the four corners of a piece that covers `w` × `d` cubes of the grid from (x, z). */
export function cornerFeet(
  grid: ArtGrid,
  x: number,
  z: number,
  w: number,
  d: number,
  height: number,
  paint: ArtPaint,
  size = 3,
): ArtGrid {
  for (const fx of [x, x + w - size]) for (const fz of [z, z + d - size]) grid.box(fx, 0, fz, size, height, size, paint);
  return grid;
}

/** Lying roll along x: bolsters, the top of a back rest. */
export const rollX = (grid: ArtGrid, x: number, cy: number, cz: number, r: number, length: number, paint: ArtPaint) =>
  grid.shape(x, Math.floor(cy - r), Math.floor(cz - r), length, Math.ceil(r * 2) + 1, Math.ceil(r * 2) + 1, (_u, v, t) =>
    (Math.floor(cy - r) + v + 0.5 - cy) ** 2 + (Math.floor(cz - r) + t + 0.5 - cz) ** 2 <= r * r, paint);
/** Lying roll along z: the arm of a sofa. */
export const rollZ = (grid: ArtGrid, cx: number, cy: number, z: number, r: number, length: number, paint: ArtPaint) =>
  grid.shape(Math.floor(cx - r), Math.floor(cy - r), z, Math.ceil(r * 2) + 1, Math.ceil(r * 2) + 1, length, (u, v) =>
    (Math.floor(cx - r) + u + 0.5 - cx) ** 2 + (Math.floor(cy - r) + v + 0.5 - cy) ** 2 <= r * r, paint);

/** Seat cushion: a rounded block with a sewn edge along its upper and lower rim. */
export function seatCushion(
  grid: ArtGrid,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  colour: Rgb,
): ArtGrid {
  const weave = fabric(colour), seam = tone(colour, 0.86), piping = tone(colour, 1.14);
  return grid.softBox(x, y, z, w, h, d, 2, (px, py, pz, u, v, t) => {
    const rim = u === 0 || u === w - 1 || t === 0 || t === d - 1;
    if (rim && v === h - 2) return piping;
    if (rim && v <= 1) return seam;
    return weave(px, py, pz, u, v, t);
  });
}

/** Padded cloth with an upright seam every `field` cubes and one along the top: the outside of a back or an arm. */
export function sewn(colour: Rgb, field: number, height: number): Surface {
  const weave = fabric(colour);
  return (x, y, z, u, v, t) => {
    const seam = v < height - 3 && (u % field === 0 || t % field === field - 1) && u > 2;
    return seam || v === height - 4 ? tone(colour, 0.88) : v === height - 3 ? tone(colour, 1.1) : weave(x, y, z, u, v, t);
  };
}

/** A pillow that leans back: thick in the middle, one cube thin with a piping at the rim. */
export function pillow(print: Print, piping: Rgb, w = 13, h = 12): ArtGrid {
  const lean = (v: number) => Math.floor((h - 1 - v) / 5), art = new ArtGrid(w, h, 5 + lean(0));
  for (let v = 0; v < h; v += 1) for (let u = 0; u < w; u += 1) {
    const fromSide = Math.min(u, w - 1 - u), fromEnd = Math.min(v, h - 1 - v), rim = Math.min(fromSide, fromEnd);
    if (fromSide + fromEnd === 0) continue;
    const thick = rim === 0 ? 1 : rim === 1 ? 3 : 5;
    art.box(u, v, lean(v) + (5 - thick) / 2, 1, 1, thick, rim === 0 ? piping : print(u, v));
  }
  return art;
}

/**
 * Lays a blanket over whatever stands in the area: one cube of cloth that follows the shape below and hangs down
 * `hang` cubes where the furniture ends, with a light fringe. The print runs on over the edge.
 */
export function drape(grid: ArtGrid, x: number, z: number, w: number, d: number, print: Print, hang = 8): ArtGrid {
  const level = new Int16Array(w * d);
  for (let t = 0; t < d; t += 1) for (let u = 0; u < w; u += 1) level[t * w + u] = clothLevel(grid, x + u, z + t);
  const levelAt = (u: number, t: number) => (u < 0 || t < 0 || u >= w || t >= d ? 0 : level[t * w + u]!);
  for (let t = 0; t < d; t += 1) for (let u = 0; u < w; u += 1) {
    const own = levelAt(u, t), beside = Math.max(levelAt(u - 1, t), levelAt(u + 1, t), levelAt(u, t - 1), levelAt(u, t + 1));
    const end = Math.max(own, beside), start = own > 0 ? own : Math.max(1, end - hang + 1);
    if (end === 0) continue;
    for (let y = start; y <= end; y += 1) {
      const fringe = own === 0 && y < start + 2 && modulo(u + t, 3) < 2;
      grid.set(x + u, y, z + t, fringe ? FRINGE : print(u, t - y + 256));
    }
  }
  return grid;
}
const FRINGE = CREAM.colour;
/** Height at which cloth would lie on a column, 0 above bare floor. */
function clothLevel(grid: ArtGrid, x: number, z: number): number {
  for (let y = grid.ny - 2; y >= 0; y -= 1) if (grid.at(x, y, z)) return y + 1;
  return 0;
}


/** A round body turned on a wheel: one radius per cube of height. Vases, dolls, lamp feet, candles. */
export function lathe(
  art: ArtGrid,
  cx: number,
  y: number,
  cz: number,
  radii: readonly number[],
  paint: ArtPaint,
  effect: ArtEffect = 0,
): ArtGrid {
  radii.forEach((radius, v) => art.cylinder(cx, y + v, cz, radius, 1, paint, effect));
  return art;
}

/** A round plate on an upright front: taller than wide in cubes, because the view from above shortens upright things. */
export function disc(art: ArtGrid, cx: number, cy: number, z: number, r: number, paint: ArtPaint,
  effect: ArtEffect = 0): ArtGrid {
  const x = Math.floor(cx - r), high = r / 0.85, y = Math.floor(cy - high);
  return art.shape(x, y, z, Math.ceil(r * 2) + 1, Math.ceil(high * 2) + 1, 1,
    (u, v) => Math.hypot((x + u + 0.5 - cx) / r, (y + v + 0.5 - cy) / high) <= 1, paint, effect);
}

/** Warm steam: a few loose cubes that rise in a wave. */
export function steam(art: ArtGrid, x: number, y: number, z: number, height = 5): ArtGrid {
  for (let v = 0; v < height; v += 1) if (v % 3 !== 2) art.set(x + (v % 4 < 2 ? 0 : 1), y + v, z, STEAM, ART_EFFECT.steam);
  return art;
}
const STEAM = PAPER;

/** How far the rim of a round soft thing draws in at height `v` of `h`, with its upper edge rounded by `r` cubes. */
export function roundedRim(v: number, h: number, r: number): number {
  const over = Math.max(0, v + 1 - (h - r));
  return r - Math.sqrt(Math.max(0, r * r - over * over));
}

/**
 * Cuts empty layers off the sides and the top, so that a model blocks exactly the ground it covers. The floor stays the
 * floor: a model that floats would be a mistake, and the library test should see it.
 */
export function trimmed(art: ArtGrid): ArtGrid {
  const { nx, ny, nz } = art;
  let left = nx, right = 0, back = nz, front = 0, top = 0;
  art.cells.forEach((cell, i) => {
    if (!cell) return;
    const x = i % nx, layer = Math.floor(i / nx), z = layer % nz;
    left = Math.min(left, x);
    right = Math.max(right, x + 1); back = Math.min(back, z); front = Math.max(front, z + 1); top = Math.floor(layer / nz) + 1;
  });
  if (left === 0 && back === 0 && right === nx && front === nz && top === ny) return art;
  return new ArtGrid(right - left, top, front - back, art.frontLight).add(art, -left, 0, -back);
}

/** The same model seen in a mirror, for left and right versions. */
export function mirrored(art: ArtGrid): ArtGrid {
  const { nx, ny, nz } = art, out = new ArtGrid(nx, ny, nz, art.frontLight);
  for (let y = 0; y < ny; y += 1) for (let z = 0; z < nz; z += 1) for (let x = 0; x < nx; x += 1) {
    out.cells[(y * nz + z) * nx + (nx - 1 - x)] = art.at(x, y, z);
  }
  return out;
}

const PAW = CREAM.colour, NOSE = ROSE.colour;
/** A cat rolled up asleep, its tail around its paws and its ears up. */
export function sleepingCat(fur: Rgb, marking: Rgb): ArtGrid {
  const striped: ArtPaint = (x, y) => (y > 3 && modulo(x, 5) < 2 ? marking : fur);
  const cat = new ArtGrid(22, 14, 15).ball(13, 4, 6, 9, 5.4, 6, striped);
  cat.bar(20, 1, 8, 16, 1, 12, 3, marking).bar(16, 1, 12, 12, 1, 12, 3, marking).box(10, 1, 11, 2, 3, 3, PAW);
  cat.softBox(0, 0, 5, 12, 9, 9, 2, fur).box(5, 8, 6, 2, 1, 6, marking);
  catEars(cat, 0, 8, 8, 12, marking);
  // Closed eyes are little hooks of two cubes' height, so one row of them shows at every height the cat lies at.
  for (const eye of [2, 8]) cat.box(eye, 4, 14, 2, 1, 1, INK).set(eye === 2 ? 1 : 10, 5, 14, INK);
  return cat.box(4, 1, 14, 4, 3, 1, PAW).box(5, 3, 14, 2, 1, 1, NOSE);
}
