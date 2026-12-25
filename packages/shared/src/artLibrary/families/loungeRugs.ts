import { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, INK, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, SLATE, TEAL, WALNUT, noise, rgb, tone,
} from "../materials.js";
import { accentsFor, dots, heart, modulo, stripes, tartan, trimmed, zigzag, type Print } from "./loungeParts.js";

// Rugs and mats. A rug is a picture one cube thick: x runs to the right, z toward the viewer, null leaves the floor free.

type RugPicture = (x: number, z: number) => Rgb | null;

function rug(w: number, d: number, picture: RugPicture): ArtGrid {
  const art = new ArtGrid(w, 1, d);
  for (let z = 0; z < d; z += 1) {
    for (let x = 0; x < w; x += 1) { const colour = picture(x, z); if (colour !== null) art.set(x, 0, z, colour); }
  }
  return art;
}
/** Cubes to the nearest edge, 0 on the edge itself. */
const inset = (x: number, z: number, w: number, d: number) => Math.min(x, z, w - 1 - x, d - 1 - z);
/** Threads at the two short ends. */
const isFringe = (x: number, w: number, length = 3) => x < length || x >= w - length;
const fringe = (z: number, colour: Rgb): Rgb | null => (modulo(z, 3) === 2 ? null : colour);
/** Quiet weave, so that a plain field does not look like paint. */
const woven = (colour: Rgb, x: number, z: number) =>
  (modulo(x + z * 2, 7) === 0 ? tone(colour, 1.05) : modulo(x - z, 9) === 0 ? tone(colour, 0.97) : colour);
const roundedCorner = (x: number, z: number, w: number, d: number, r: number) => {
  const dx = Math.max(0, r - 0.5 - x, x - (w - r - 0.5)), dz = Math.max(0, r - 0.5 - z, z - (d - r - 0.5));
  return Math.hypot(dx, dz) > r;
};

// ---------- woven rugs

const FLOWER_STEP_X = 14, FLOWER_STEP_Z = 12;
/** Broad checked border around a plain field with rows of flowers, counted from the middle so that all margins are even. */
function borderRug(colour: Rgb, w: number, d: number): ArtGrid {
  const pale = tone(colour, 1.3), dark = tone(colour, 0.84), roomX = w / 2 - 19, roomZ = d / 2 - 16;
  return rug(w, d, (x, z) => {
    if (isFringe(x, w)) return fringe(z, CREAM.colour);
    const e = inset(x - 3, z, w - 6, d);
    if (e < 2) return dark;
    if (e < 4) return colour;
    if (e === 4 || e === 9) return CREAM.colour;
    if (e < 9) { const along = Math.abs(z - d / 2) > d / 2 - 10 ? x : z; return modulo(along, 6) < 3 ? colour : pale; }
    const dx = x + 0.5 - w / 2, dz = z + 0.5 - d / 2;
    const column = Math.round(dx / FLOWER_STEP_X) * FLOWER_STEP_X,
      row = (Math.round(dz / FLOWER_STEP_Z - 0.5) + 0.5) * FLOWER_STEP_Z;
    if (Math.abs(column) > roomX || Math.abs(row) > roomZ) return woven(pale, x, z);
    const a = Math.abs(dx - column), b = Math.abs(dz - row);
    if (a < 1 && b < 1) return MUSTARD.colour;
    return (a < 1 && b < 3) || (b < 1 && a < 3) ? CREAM.colour : woven(pale, x, z);
  });
}

type PersianLook = { ground: Rgb; border: Rgb; accent: Rgb; light: Rgb };
/** Medallion rug: a border of rosettes, four corner pieces and a scalloped middle. */
function persianRug({ ground, border, accent, light }: PersianLook): ArtGrid {
  const w = 100, d = 66, cx = w / 2, cz = d / 2;
  const rosette = (a: number, b: number) => {
    const r = Math.abs(a) + Math.abs(b);
    return r < 1.5 ? light : r < 3.5 ? accent : r < 4.5 ? light : Math.abs(a) === 6 && Math.abs(b) < 2 ? accent : null;
  };
  return rug(w, d, (x, z) => {
    if (isFringe(x, w)) return fringe(z, light);
    const e = inset(x - 3, z, w - 6, d), dx = x + 0.5 - cx, dz = z + 0.5 - cz;
    if (e < 2 || e === 13) return tone(border, 0.8);
    if (e === 2 || e === 12) return light;
    if (e < 12) {
      const ex = Math.min(x - 3, w - 4 - x), ez = Math.min(z, d - 1 - z);
      if (ex < 13 && ez < 13) return rosette(ex - 7, ez - 7) ?? border;
      return rosette(modulo((ez < ex ? dx : dz) + 6, 12) - 5.5, e - 7) ?? border;
    }
    const wave = Math.cos(Math.atan2(dz * 1.45, dx) * 8) * 0.05, r = Math.hypot(dx / 31, dz / 19) + wave;
    if (r < 0.16) return light;
    if (r < 0.3) return accent;
    if (r < 0.36) return light;
    if (r < 0.66) return modulo(Math.floor((Math.atan2(dz * 1.45, dx) + 4) * 2.55), 2) ? border : tone(border, 1.16);
    if (r < 0.74) return light;
    if (r < 0.86) return accent;
    const corner = Math.hypot((w / 2 - 17 - Math.abs(dx)) / 20, (d / 2 - 14 - Math.abs(dz)) / 13) + wave * 1.4;
    if (corner < 0.62) return corner < 0.24 ? accent : border;
    if (corner < 0.76) return light;
    const a = modulo(x, 9), b = modulo(z, 7);
    return a === 4 && b === 3 ? light
      : Math.abs(a - 4) + Math.abs(b - 3) === 1 ? accent
      : tone(ground, modulo(x + z, 2) ? 1 : 1.03);
  });
}

/** Plaits laid in a spiral, every round in another colour. */
function braidedRug(colour: Rgb): ArtGrid {
  const size = 60;
  const c = size / 2;
  const [first, second] = accentsFor(colour);
  const rounds = [CREAM.colour, colour, first, CREAM.colour, second, colour, CREAM.colour, first];
  return rug(size, size, (x, z) => {
    const dx = x + 0.5 - c, dz = z + 0.5 - c, r = Math.hypot(dx, dz);
    if (r > c) return null;
    const round = Math.floor(r / 4), across = r - round * 4, tint = rounds[round % rounds.length]!;
    if (across < 0.8) return tone(tint, 0.78);
    const strand = modulo((Math.atan2(dz, dx) * r) / 3 + (across - 2) * (round % 2 ? 0.6 : -0.6), 2);
    return strand < 0.5 ? tone(tint, 0.84) : strand < 1.3 ? tone(tint, 1.14) : tint;
  });
}

function stripedRunner(colour: Rgb): ArtGrid {
  const w = 104, d = 28, [first, second] = accentsFor(colour), band = 26;
  return rug(w, d, (x, z) => {
    if (isFringe(x, w)) return fringe(z, CREAM.colour);
    const a = modulo(x - 3, band), edge = inset(x, z, w, d) < 1;
    if (edge) return tone(colour, 0.8);
    if (a < 6) return woven(colour, x, z);
    if (a < 8 || (a >= 18 && a < 20)) return CREAM.colour;
    if (a < 18) {
      const wave = Math.abs(modulo(z, 8) - 4);
      return modulo(a - 8 + wave, 5) < 2 ? CREAM.colour : a < 13 ? first : second;
    }
    return a === 22 || a === 23 ? tone(colour, 1.3) : woven(tone(colour, 0.9), x, z);
  });
}

/** Checks that seem to swim a little. */
function checkeredRug(colour: Rgb): ArtGrid {
  const w = 76, d = 56;
  return rug(w, d, (x, z) => {
    if (roundedCorner(x, z, w, d, 5)) return null;
    if (inset(x, z, w, d) < 2) return tone(colour, 0.84);
    const a = x + Math.sin(z / 5) * 1.8;
    const b = z + Math.sin(x / 6) * 1.8;
    const dark = modulo(Math.floor((a + 2) / 9) + Math.floor((b + 2) / 9), 2) === 0;
    return dark ? woven(colour, x, z) : woven(CREAM.colour, x, z);
  });
}

const CONFETTI: readonly (readonly [x: number, z: number, r: number])[] = [
  [
    9,
    9,
    5,
  ], [
    22,
    6,
    3,
  ], [
    35,
    11,
    6,
  ], [
    50,
    7,
    4,
  ], [
    59,
    15,
    4,
  ], [
    6,
    22,
    3,
  ], [
    18,
    19,
    5,
  ], [
    29,
    24,
    3,
  ], [44, 22, 5], [57, 28, 5], [10, 33, 5], [23, 35, 6], [37, 34, 4], [49, 38, 5], [59, 42, 3], [34, 44, 3], [13, 43, 3],
];
function dottedRug(colour: Rgb): ArtGrid {
  const w = 66, d = 50, [first, second] = accentsFor(colour), tints = [colour, first, second, tone(colour, 1.3)];
  return rug(w, d, (x, z) => {
    if (roundedCorner(x, z, w, d, 7)) return null;
    if (roundedCorner(x - 2, z - 2, w - 4, d - 4, 6) || inset(x, z, w, d) < 2) return colour;
    const hit = CONFETTI.findIndex(([cx, cz, r]) => Math.hypot(x - cx - 0.5, z - cz - 0.5) < r);
    if (hit < 0) return woven(CREAM.colour, x, z);
    const [cx, cz, r] = CONFETTI[hit]!, tint = tints[hit % 4]!;
    return Math.hypot(x - cx - 0.5, z - cz - 0.5) > r - 1.3 ? tone(tint, 0.88) : tint;
  });
}

const PATCH_SIZE = 14;
/** Squares cut from old curtains and shirts, sewn together with a cream thread. */
function patchworkRug(colour: Rgb): ArtGrid {
  const columns = 6, rows = 4, w = columns * PATCH_SIZE + 5, d = rows * PATCH_SIZE + 5, [first, second] = accentsFor(colour);
  const prints: readonly Print[] = [
    (u, v) => woven(colour, u, v),
    stripes(first, tone(first, 1.3), 2),
    dots(second, PAPER, 5),
    tartan(tone(colour, 1.3), colour, CREAM.colour, 7),
    zigzag(CREAM.colour, second, 6),
    heart(CREAM.colour, first),
    dots(tone(colour, 0.86), first, 6),
  ];
  return rug(w, d, (x, z) => {
    if (inset(x, z, w, d) < 2) return tone(colour, 0.8);
    const u = x - 2, v = z - 2, a = modulo(u, PATCH_SIZE), b = modulo(v, PATCH_SIZE);
    if (a === 0 || b === 0) return modulo(x + z, 3) === 0 ? tone(CREAM.colour, 0.82) : CREAM.colour;
    const patch = Math.floor(u / PATCH_SIZE) * 3 + Math.floor(v / PATCH_SIZE) * 4;
    return prints[patch % prints.length]!(a - 1, PATCH_SIZE - 1 - b);
  });
}

/** Thick cream wool with a net of dark lines. */
function berberRug(line: Rgb): ArtGrid {
  const w = 88, d = 58, wool = rgb("#fbf1dc");
  return rug(w, d, (x, z) => {
    if (isFringe(x, w, 4)) return fringe(z, wool);
    const a = modulo(x - 4 + 10, 20) - 10, b = modulo(z + 3, 26) - 13, net = Math.abs(Math.abs(a) * 1.3 - Math.abs(b));
    if (net < 1.3) return line;
    if (Math.abs(a) * 1.3 + Math.abs(b) < 3.5) return tone(line, 1.2);
    const other = Math.abs(modulo(x - 4, 20) - 10) * 1.3 + Math.abs(modulo(z + 16, 26) - 13);
    return other < 3.5 ? tone(line, 1.2) : modulo(x * 2 + z * 3, 5) === 0 ? tone(wool, 0.93) : wool;
  });
}

/** Reed mat from the north-east of Thailand: dyed bands and rows of small diamonds, bound with cloth. */
function thaiReedMat(colour: Rgb): ArtGrid {
  const w = 88, d = 58, reed = rgb("#f2dc9c"), [first, second] = accentsFor(colour);
  const bandColour = (a: number): Rgb | null => (a === 0 || a === 11 ? tone(colour, 0.84) : a === 1 || a === 10 ? first : null);
  return rug(w, d, (x, z) => {
    if (z < 2 || z > d - 3) return modulo(x, 8) < 1 ? tone(colour, 1.3) : colour;
    if (x < 2 || x > w - 3) return tone(reed, modulo(z, 2) ? 0.8 : 0.9);
    // Bands lie across the mat, mirrored around its middle.
    const fromMiddle = Math.abs(x + 0.5 - w / 2), a = Math.floor(fromMiddle) - 26, thread = z % 2 ? 0.95 : 1;
    if (a >= 0 && a < 12) {
      const edge = bandColour(a);
      if (edge !== null) return tone(edge, thread);
      const diamond = Math.abs(a - 5.5) + Math.abs(modulo(z, 9) - 4);
      return tone(diamond < 1.8 ? PAPER : diamond < 4 ? colour : diamond < 5 ? second : reed, thread);
    }
    if (fromMiddle < 20) {
      const u = fromMiddle, v = Math.abs(z + 0.5 - d / 2), big = u * 1.15 + v;
      if (big < 3) return tone(second, thread);
      if ((big > 6 && big < 9) || (big > 13 && big < 15)) return tone(colour, thread);
      if (big > 9 && big < 11) return tone(first, thread);
      return v > 23 && modulo(Math.floor(u), 6) < 3 ? tone(first, thread) : tone(reed, thread);
    }
    return tone(reed, a === 14 || a === -3 ? 0.84 : thread);
  });
}

// ---------- rugs with a shape of their own

type Face = { fur: Rgb; dark: Rgb; light: Rgb };
const FACE_SIZE = 60;
const ink = INK;
/** What the round animal faces share: a head with a darker rim, eyes with a gleam, cheeks, and a nose with a smile. */
function faceOnHead({ fur, dark, light }: Face, x: number, z: number, cz: number, rx: number, rz: number): Rgb | null {
  const dx = x + 0.5 - FACE_SIZE / 2, dz = z + 0.5 - cz, r = Math.hypot(dx / rx, dz / rz);
  if (r > 1) return null;
  const side = Math.abs(dx), eye = Math.hypot(side - 11, (dz + 1) * 0.9);
  if (Math.hypot(side - 10, dz + 2.4) < 1.1 && eye < 3.6) return PAPER;
  if (eye < 3.6) return ink;
  if (Math.hypot(side - 18, (dz - 6) * 1.3) < 3.8) return rgb("#ff9aa8");
  if (Math.hypot(side / 1.4, dz - 5) < 2.2) return ink;
  if (Math.abs(Math.hypot(side - 3, dz - 8) - 3) < 0.7 && dz > 8) return ink;
  if (Math.hypot(dx / 10.5, (dz - 8.5) / 7.5) < 1) return light;
  return r > 0.92 ? dark : woven(fur, x, z);
}
/** Ear: an outer and an inner circle. */
const roundEar = (x: number, z: number, cx: number, cz: number, r: number, { fur, dark, light }: Face): Rgb | null => {
  const far = Math.hypot(Math.abs(x + 0.5 - FACE_SIZE / 2) - cx, z + 0.5 - cz);
  return far > r ? null : far > r - 2 ? dark : far < r - 4 ? light : fur;
};
function bearRug(face: Face): ArtGrid {
  return rug(FACE_SIZE, 58, (x, z) => faceOnHead(face, x, z, 33, 28, 24.5) ?? roundEar(x, z, 20, 11, 10, face));
}
function catRug(face: Face): ArtGrid {
  return rug(FACE_SIZE, 56, (x, z) => {
    const side = Math.abs(x + 0.5 - FACE_SIZE / 2), dz = z + 0.5 - 32;
    // Whiskers reach over the rim, three bars mark the forehead.
    if (side > 20 && side < 29.5 && (z === 36 || z === 40)) return face.dark;
    if (z > 9 && z < 20 && (side < 1.6 || (side > 5 && side < 7.6 && z < 18))) return face.dark;
    const head = faceOnHead(face, x, z, 32, 27, 23);
    if (head !== null) return head;
    const across = Math.abs(side - 17), reach = (z - 1) * 0.62;
    return dz < 0 && z >= 1 && across < reach && across < 11
      ? (across > reach - 2 || across > 9 ? face.dark : z > 7 && across < reach - 4 ? face.light : face.fur)
      : null;
  });
}
function bunnyRug(face: Face): ArtGrid {
  return rug(FACE_SIZE, 76, (x, z) => {
    const head = faceOnHead(face, x, z, 53, 26, 22.5);
    if (head !== null) return head;
    const side = Math.abs(x + 0.5 - FACE_SIZE / 2), r = Math.hypot((side - 12.5) / 8, (z + 0.5 - 19) / 19);
    return r > 1 ? null : r > 0.78 ? face.dark : r < 0.5 ? face.light : face.fur;
  });
}
function frogRug({ fur, dark, light }: Face): ArtGrid {
  return rug(FACE_SIZE, 52, (x, z) => {
    const dx = x + 0.5 - FACE_SIZE / 2, side = Math.abs(dx), eye = Math.hypot(side - 16, z + 0.5 - 11);
    if (eye < 10.4) return eye < 4.6 && !(Math.hypot(side - 15, z - 9) < 1.4) ? ink : eye < 6.6 ? PAPER : eye > 8.6 ? dark : fur;
    const r = Math.hypot(dx / 29.5, (z + 0.5 - 30) / 21.5);
    if (r > 1) return null;
    if (Math.abs(Math.hypot(dx / 1.35, z - 22) - 13) < 0.9 && z > 27) return ink;
    if (Math.hypot(side - 21, (z - 33) * 1.2) < 3.8) return rgb("#ff9aa8");
    if (side > 2 && side < 4.4 && z === 25) return ink;
    return r > 0.93 ? dark : Math.hypot(dx / 17, (z - 45) / 8) < 1 ? light : woven(fur, x, z);
  });
}

const LOCK_WIDTH = 7;
const LOCK_DEPTH = 5;
/** Two cubes of curly wool with a ragged outline. */
function sheepskin(colour: Rgb): ArtGrid {
  const w = 56, d = 36, art = new ArtGrid(w, 2, d);
  const outline = (x: number, z: number) => {
    const dx = (x + 0.5 - w / 2) / (w / 2), dz = (z + 0.5 - d / 2) / (d / 2), angle = Math.atan2(dz, dx);
    // Four soft lobes where the legs were, and a wavy edge between them.
    return Math.hypot(dx, dz) / (0.86 + Math.abs(Math.sin(angle * 2)) * 0.14 - Math.abs(Math.cos(angle * 9)) * 0.05);
  };
  /** Locks of wool: short curved strokes, each a little out of line with the next, on a soft ground. */
  const curl = (x: number, z: number): Rgb => {
    const row = Math.floor(z / LOCK_DEPTH);
    const shift = Math.floor(noise(row, 3) * LOCK_WIDTH);
    const lock = Math.floor((x + shift) / LOCK_WIDTH);
    const across = modulo(x + shift, LOCK_WIDTH) - 3;
    const down = modulo(z, LOCK_DEPTH);
    const dip = Math.abs(across) < 2 ? 3 : Math.abs(across) === 2 ? 2 : 1;
    if (noise(lock, row, 5) < 0.25) return tone(colour, 1.06);
    if (down === dip && Math.abs(across) < 3) return tone(colour, 0.89);
    return down === dip - 1 && Math.abs(across) < 2 ? tone(colour, 1.18) : tone(colour, 1.06);
  };
  return art.shape(
    0, 0, 0, w, 2, d,
    (u, v, t) => outline(u, t) < (v === 0 ? 1 : 0.86),
    (x, y, z) => (y === 0 && outline(x, z) > 0.93 ? tone(colour, 0.84) : curl(x, z)),
  );
}

const LETTERS: Readonly<Record<string, readonly string[]>> = {
  H: ["#  #", "#  #", "####", "#  #", "#  #"], I: ["###", " # ", " # ", " # ", "###"],
};
/** Letters of 2 × 2 cubes per dot. */
function lettering(word: string, x: number, z: number): boolean {
  let left = 0;
  for (const sign of word) {
    const rows = LETTERS[sign]!, width = rows[0]!.length * 2;
    if (x >= left && x < left + width) return rows[Math.floor(z / 2)]?.[Math.floor((x - left) / 2)] === "#";
    left += width + 2;
  }
  return false;
}
/** Coconut mat like a rising sun that says hello. */
function halfMoonMat(colour: Rgb): ArtGrid {
  const w = 52, d = 27, coir = rgb("#c99655");
  return rug(w, d, (x, z) => {
    const dx = x + 0.5 - w / 2, dz = d - z - 0.5, r = Math.hypot(dx, dz);
    if (r > 26) return null;
    if (r > 24 || z > d - 3) return tone(colour, 0.84);
    if (r > 22) return CREAM.colour;
    if (lettering("HI", x - 18, z - 13)) return INK;
    const ray = Math.floor((Math.atan2(dz, dx) / Math.PI) * 11);
    const straw = noise(x, z, 6) > 0.8 ? 0.93 : 1;
    return r > 17.5 ? tone(ray % 2 ? colour : coir, straw) : tone(rgb("#edc98a"), straw);
  });
}
function pawMat(colour: Rgb): ArtGrid {
  const w = 46, d = 28, coir = rgb("#c99655");
  const paw = (x: number, z: number, cx: number, cz: number) =>
    Math.hypot((x - cx) / 4.4, (z - cz - 2) / 3.4) < 1
      || [[-5, -2], [-2, -5], [2, -5], [5, -2]].some(([a, b]) => Math.hypot(x - cx - a!, z - cz - b!) < 1.7);
  return rug(w, d, (x, z) => {
    if (roundedCorner(x, z, w, d, 3)) return null;
    const e = inset(x, z, w, d);
    if (e < 2 || e === 4) return e === 4 ? CREAM.colour : colour;
    return paw(x, z, 15, 15) || paw(x, z, 31, 12) ? WALNUT.colour
      : tone(coir, noise(x, z, 8) > 0.78 ? 0.92 : e < 4 ? 0.95 : 1.06);
  });
}

/** Star with a cream fringe all around and a wide sewn seam, so that one sees it is a rug. */
function starRug(colour: Rgb): ArtGrid {
  const size = 72, c = size / 2, [first] = accentsFor(colour), sector = (Math.PI * 2) / 5;
  return rug(size, size - 5, (x, z) => {
    const dx = x + 0.5 - c, dz = z + 0.5 - c - 1, r = Math.hypot(dx, dz);
    const angle = Math.abs(modulo(Math.atan2(dx, -dz) + sector / 2, sector) - sector / 2);
    // Distance to the straight side between a tip and the notch beside it, 0 in the middle and 1 on the side.
    const reach = (r * (Math.cos(angle) * 0.485 + Math.sin(angle) * 1.02)) / 17.6 + Math.max(0, r - 32) * 0.16;
    if (reach > 1) return null;
    const along = modulo(Math.floor(r / 2), 2);
    if (reach > 0.87) return along ? CREAM.colour : tone(CREAM.colour, 0.72);
    if (reach > 0.78) return tone(colour, 0.76);
    return woven(reach > 0.52 ? colour : reach > 0.42 ? CREAM.colour : first, x, z);
  });
}

/** Eight petals around a friendly face. */
function flowerRug(colour: Rgb): ArtGrid {
  const size = 64, c = size / 2, heart = colour === MUSTARD.colour ? CORAL.colour : MUSTARD.colour;
  return rug(size, size, (x, z) => {
    const dx = x + 0.5 - c, dz = z + 0.5 - c, r = Math.hypot(dx, dz), petals = 8, step = (Math.PI * 2) / petals;
    if (r < 13) {
      const side = Math.abs(dx);
      if (Math.hypot(side - 4.5, dz + 2) < 1.7) return INK;
      if (Math.abs(Math.hypot(dx, dz - 1) - 5) < 0.8 && dz > 3) return INK;
      if (Math.hypot(side - 8, dz - 2) < 1.8) return CORAL.colour === heart ? CREAM.colour : rgb("#ff9a7a");
      return r > 11.6 ? tone(heart, 0.84) : heart;
    }
    const angle = Math.atan2(dz, dx);
    const petal = Math.round(angle / step);
    const px = Math.cos(petal * step) * 20.5;
    const pz = Math.sin(petal * step) * 20.5;
    const far = Math.hypot(dx - px, dz - pz);
    if (far > 11 && r > 21) return null;
    if (Math.abs(modulo(angle + step / 2, step) - step / 2) > step / 2 - 0.05) return tone(colour, 0.76);
    return far > 9.4 && r > 22 ? tone(colour, 0.84)
      : far < 3 ? tone(colour, 1.4)
      : woven(modulo(petal, 2) ? colour : tone(colour, 1.16), x, z);
  });
}

const RAINBOW = ["#e8735f", "#f79a4b", "#f7c843", "#7bbf6a", "#4fa6d8", "#8d62b8"].map(rgb);
function rainbowRug(): ArtGrid {
  const w = 72, d = 40;
  const cloud = (x: number, z: number, cx: number) =>
    [[-6, 0, 5], [0, -2, 7], [7, 0, 5]].some(([a, b, r]) => Math.hypot(x - cx - a!, z - 33 - b!) < r!) && z < 38;
  return rug(w, d, (x, z) => {
    if (cloud(x, z, 12) || cloud(x, z, 59)) return modulo(x + z * 2, 9) === 0 ? tone(PAPER, 0.94) : PAPER;
    const r = Math.hypot(x + 0.5 - w / 2, z + 0.5 - 36), band = Math.floor((35 - r) / 4);
    return z < 36 && r < 35 && band < 6 ? tone(RAINBOW[band]!, modulo(Math.floor(r * 2), 8) === 0 ? 0.92 : 1) : null;
  });
}
function cloudRug(colour: Rgb): ArtGrid {
  const w = 70, d = 44, lobes = [[14, 26, 13], [28, 17, 16], [45, 16, 14], [57, 27, 12], [35, 27, 13]] as const;
  return rug(w, d, (x, z) => {
    const depth = Math.max(
      ...lobes.map(([cx, cz, r]) => r - Math.hypot(x + 0.5 - cx, z + 0.5 - cz)),
      z < 41 && z > 26 && x > 9 && x < 61 ? Math.min(41 - z, 9) : -1,
    );
    if (depth <= 0) return null;
    if (depth < 2) return tone(colour, 0.82);
    const side = Math.abs(x + 0.5 - 35);
    if ((Math.abs(Math.hypot(side - 8, z - 24) - 3) < 0.8 && z > 24)
      || (Math.abs(Math.hypot(side, z - 28) - 2.4) < 0.8 && z > 28)) {
        return INK;
      }
    if (Math.hypot(side - 14, z - 29) < 2.6) return rgb("#ff9aa8");
    return depth < 4 ? tone(colour, 1.1) : woven(tone(colour, 1.24), x, z);
  });
}
/** A slice of orange, lime or grapefruit. */
function citrusRug(peel: Rgb, flesh: Rgb): ArtGrid {
  const size = 58, c = size / 2;
  return rug(size, size, (x, z) => {
    const dx = x + 0.5 - c;
    const dz = z + 0.5 - c;
    const r = Math.hypot(dx, dz);
    const turn = (Math.atan2(dz, dx) / (Math.PI * 2) + 1) * 9;
    const inWedge = Math.abs((turn % 1) - 0.5);
    if (r > c) return null;
    if (r > c - 3) return modulo(Math.floor(turn * 7), 5) === 0 ? tone(peel, 0.86) : peel;
    if (r > c - 6 || r < 2.6 || (0.5 - inWedge) * r * 0.7 < 0.9) return rgb("#fff3d2");
    return modulo(Math.floor(r / 3) + Math.floor(turn * 3), 4) === 0 ? tone(flesh, 1.2) : r > c - 8 ? tone(flesh, 0.92) : flesh;
  });
}
/** Night sky with a moon, for a corner to dream in. */
function nightRug(colour: Rgb): ArtGrid {
  const w = 80;
  const d = 56;
  const moon = MUSTARD.colour;
  const stars = [[12, 12], [34, 9], [23, 27], [47, 22], [10, 42], [32, 44], [55, 45], [70, 38], [44, 36]] as const;
  return rug(w, d, (x, z) => {
    if (roundedCorner(x, z, w, d, 8)) return null;
    if (inset(x, z, w, d) < 2 || roundedCorner(x - 2, z - 2, w - 4, d - 4, 7)) return moon;
    if (Math.hypot(x - 62, z - 16) < 11 && Math.hypot(x - 57, z - 13) > 9) {
      return Math.hypot(x - 62, z - 16) > 9.6 ? tone(moon, 0.88) : moon;
    }
    const near = stars.findIndex(([a, b], i) =>
      Math.abs(x - a) + Math.abs(z - b) < (i % 3 === 0 ? 4 : 2.5)
        && (x === a || z === b || Math.abs(x - a) + Math.abs(z - b) < 2.5));
    if (near >= 0) return near % 2 ? CREAM.colour : tone(moon, 1.2);
    const wave = d - 9 - Math.sin(x / 8) * 4;
    return z > wave + 5 ? tone(colour, 0.76) : z > wave ? tone(colour, 0.88) : woven(colour, x, z);
  });
}
/** Round rug with a broad ring and one large flower in the middle. */
function roundRug(colour: Rgb): ArtGrid {
  const size = 84, c = size / 2, pale = tone(colour, 1.38);
  return rug(size, size, (x, z) => {
    const r = Math.hypot(x + 0.5 - c, z + 0.5 - c), turn = Math.atan2(z + 0.5 - c, x + 0.5 - c),
      petal = Math.abs(Math.cos(turn * 4));
    if (r > c) return null;
    if (r > c - 3) return modulo(Math.floor(turn * 30), 2) ? CREAM.colour : tone(CREAM.colour, 0.84);
    if (r > c - 7) return colour;
    if (r > c - 9) return CREAM.colour;
    if (r > c - 11) return tone(colour, 1.2);
    if (r < 4.4) return MUSTARD.colour;
    if (r < 8 + petal * 10) return r > 6.4 + petal * 9.4 ? colour : CREAM.colour;
    return woven(pale, x, z);
  });
}

// ---------- the library entries

const PERSIANS = [
  {
    id: "ruby",
    name: { en: "ruby", th: "แดงทับทิม" },
    swatch: rgb("#b5443f"),
    ground: rgb("#c4504a"),
    border: rgb("#8f3446"),
    accent: rgb("#f0b85a"),
    light: rgb("#fbe6bf"),
  },
  {
    id: "sapphire",
    name: { en: "sapphire", th: "น้ำเงินไพลิน" },
    swatch: rgb("#3f569f"),
    ground: rgb("#4a64b4"),
    border: rgb("#364480"),
    accent: rgb("#e8866a"),
    light: rgb("#f8e8c8"),
  },
  {
    id: "emerald",
    name: { en: "emerald", th: "เขียวมรกต" },
    swatch: rgb("#3c8a6c"),
    ground: rgb("#479c78"),
    border: rgb("#2f6b62"),
    accent: rgb("#efb45c"),
    light: rgb("#fbeccb"),
  },
  {
    id: "sand",
    name: { en: "sand", th: "ทราย" },
    swatch: rgb("#e6c58e"),
    ground: rgb("#f0d7a6"),
    border: rgb("#cf7f5c"),
    accent: rgb("#5f9c96"),
    light: rgb("#fff4dc"),
  },
] as const satisfies readonly (ArtFinish & PersianLook)[];
const face = (id: string, en: string, th: string, fur: string, dark: string, light: string) =>
  ({ id, name: { en, th }, swatch: rgb(fur), fur: rgb(fur), dark: rgb(dark), light: rgb(light) });
const BEARS = [
  face("brown", "brown", "น้ำตาล", "#b9814f", "#8a5a3c", "#f0d3a8"),
  face("polar", "polar white", "หมีขาว", "#fbf3e4", "#d9c6b0", "#ffd9d2"),
  face("honey", "honey", "น้ำผึ้ง", "#eab25e", "#bf8238", "#fff0cc"),
];
const CATS = [
  face("ginger", "ginger", "ส้ม", "#f3a95f", "#cf7a3c", "#fff0da"),
  face("grey", "blue grey", "เทาฟ้า", "#93a0c0", "#6a7698", "#f2ecf4"),
  face("cream", "cream", "ครีม", "#fbe6bf", "#c08a5e", "#ffc9c4"),
];
const BUNNIES = [
  face("pink", "pink", "ชมพู", "#f8bccb", "#e08aa2", "#fff2ee"),
  face("white", "white", "ขาว", "#fff8ee", "#dcc8bc", "#ffc4cf"),
  face("lilac", "lilac", "ม่วงอ่อน", "#c9b0ea", "#9c80c8", "#fdf0ff"),
];
const FROGS = [
  face("green", "green", "เขียว", "#8ecb6b", "#5a9a52", "#dff2b4"),
  face("mint", "mint", "มินต์", "#86d8bd", "#4fa58e", "#e4fbe8"),
];
const CITRUS = [
  {
    id: "orange",
    name: { en: "orange", th: "ส้ม" },
    swatch: rgb("#f79a3c"),
    flesh: rgb("#ffb85c"),
  }, { id: "lime", name: { en: "lime", th: "มะนาว" }, swatch: rgb("#7fb94f"), flesh: rgb("#c4e37a") },
  { id: "grapefruit", name: { en: "grapefruit", th: "ส้มโอชมพู" }, swatch: rgb("#f3a65c"), flesh: rgb("#f58a86") },
] as const satisfies readonly (ArtFinish & { flesh: Rgb })[];
const WOOLS = [CREAM, MUSTARD, ROSE, SLATE] as const;

const RUG_WORDS = ["rug", "carpet", "mat", "พรม"] as const;
type RugModel = Pick<ArtModelDef,
  "model" | "name"> & { area: readonly [w: number, d: number]; height?: number; words?: readonly string[] };
const onFloor = ({ area, height = 1, words = [], ...rest }: RugModel, build: () => ArtGrid): Omit<ArtModelDef,
  "asset" | "finish"> =>
  ({
    ...rest,
    category: "rugs",
    search: [...RUG_WORDS, ...words],
    size: [area[0], height, area[1]],
    flat: true,
    build: () => trimmed(build()),
  });

export const RUG_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onFloor(
        { model: "rug-border", name: { en: "Bordered rug", th: "พรมมีขอบ" }, area: [66, 48] },
        () => borderRug(colour, 66, 48),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onFloor(
        {
          model: "rug-border-large",
          name: { en: "Large bordered rug", th: "พรมผืนใหญ่มีขอบ" },
          area: [130, 98],
          words: ["large", "ใหญ่"],
        },
        () => borderRug(colour, 130, 98),
      ),
  ),
  ...inFinishes(
    PERSIANS,
    (look) =>
      onFloor(
        {
          model: "rug-persian",
          name: { en: "Persian rug", th: "พรมเปอร์เซีย" },
          area: [100, 66],
          words: ["oriental", "เปอร์เซีย"],
        },
        () => persianRug(look),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onFloor(
        { model: "rug-round", name: { en: "Round rug", th: "พรมกลม" }, area: [84, 84], words: ["round", "กลม"] },
        () => roundRug(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onFloor(
        {
          model: "rug-braided",
          name: { en: "Braided round rug", th: "พรมถักเปียทรงกลม" },
          area: [60, 60],
          words: ["round", "braid", "ถัก", "กลม"],
        },
        () => braidedRug(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onFloor(
        {
          model: "rug-runner",
          name: { en: "Striped runner", th: "พรมทางเดินลายทาง" },
          area: [104, 28],
          words: ["hallway", "ทางเดิน"],
        },
        () => stripedRunner(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onFloor(
        { model: "rug-checkered", name: { en: "Checkered rug", th: "พรมลายตาราง" }, area: [76, 56], words: ["check", "ตาราง"] },
        () => checkeredRug(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onFloor(
        { model: "rug-dotted", name: { en: "Dotted rug", th: "พรมลายจุด" }, area: [66, 50], words: ["dots", "จุด"] },
        () => dottedRug(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      onFloor(
        {
          model: "rug-patchwork",
          name: { en: "Patchwork rug", th: "พรมผ้าต่อ" },
          area: [89, 61],
          words: ["patchwork", "quilt", "ผ้าต่อ"],
        },
        () => patchworkRug(colour),
      ),
  ),
  ...inFinishes(
    [WALNUT, NAVY, CORAL, TEAL],
    ({ colour }) =>
      onFloor(
        {
          model: "rug-berber",
          name: { en: "Wool rug with diamonds", th: "พรมขนแกะลายข้าวหลามตัด" },
          area: [88, 58],
          words: ["wool", "moroccan", "berber", "ขนแกะ"],
        },
        () => berberRug(colour),
      ),
  ),
  ...inFinishes(
    [PLUM, CORAL, TEAL, MOSS, ROSE],
    ({ colour }) =>
      onFloor(
        {
          model: "mat-thai-reed",
          name: { en: "Thai reed mat", th: "เสื่อกก" },
          area: [88, 58],
          words: ["thai", "reed", "เสื่อ", "ไทย", "กก"],
        },
        () => thaiReedMat(colour),
      ),
  ),
  ...inFinishes(
    BEARS,
    (look) =>
      onFloor(
        { model: "rug-bear", name: { en: "Bear face rug", th: "พรมหน้าหมี" }, area: [60, 56], words: ["animal", "bear", "หมี"] },
        () => bearRug(look),
      ),
  ),
  ...inFinishes(
    CATS,
    (look) =>
      onFloor(
        { model: "rug-cat", name: { en: "Cat face rug", th: "พรมหน้าแมว" }, area: [58, 53], words: ["animal", "cat", "แมว"] },
        () => catRug(look),
      ),
  ),
  ...inFinishes(
    BUNNIES,
    (look) =>
      onFloor(
        {
          model: "rug-bunny",
          name: { en: "Bunny face rug", th: "พรมหน้ากระต่าย" },
          area: [52, 75],
          words: ["animal", "rabbit", "กระต่าย"],
        },
        () => bunnyRug(look),
      ),
  ),
  ...inFinishes(
    FROGS,
    (look) =>
      onFloor(
        { model: "rug-frog", name: { en: "Frog face rug", th: "พรมหน้ากบ" }, area: [58, 50], words: ["animal", "frog", "กบ"] },
        () => frogRug(look),
      ),
  ),
  ...inFinishes(
    WOOLS,
    ({ colour }) =>
      onFloor(
        {
          model: "rug-sheepskin",
          name: { en: "Sheepskin", th: "พรมขนแกะ" },
          area: [50, 32],
          height: 2,
          words: ["fluffy", "wool", "ขนแกะ", "นุ่ม"],
        },
        () => sheepskin(colour),
      ),
  ),
  ...inFinishes(
    [CORAL, TEAL, MUSTARD, MOSS, NAVY],
    ({ colour }) =>
      onFloor(
        {
          model: "doormat-half-moon",
          name: { en: "Half-moon doormat", th: "พรมเช็ดเท้าครึ่งวงกลม" },
          area: [52, 26],
          words: ["doormat", "entrance", "พรมเช็ดเท้า"],
        },
        () => halfMoonMat(colour),
      ),
  ),
  ...inFinishes(
    [TEAL, CORAL, MUSTARD, MOSS, NAVY],
    ({ colour }) =>
      onFloor(
        {
          model: "doormat-paws",
          name: { en: "Doormat with paw prints", th: "พรมเช็ดเท้ารอยเท้าแมว" },
          area: [46, 28],
          words: ["doormat", "cat", "พรมเช็ดเท้า", "แมว"],
        },
        () => pawMat(colour),
      ),
  ),
  ...inFinishes(
    [MUSTARD, CORAL, TEAL, NAVY, ROSE, PLUM],
    ({ colour }) =>
      onFloor(
        { model: "rug-star", name: { en: "Star rug", th: "พรมรูปดาว" }, area: [62, 59], words: ["star", "ดาว"] },
        () => starRug(colour),
      ),
  ),
  ...inFinishes(
    [ROSE, CORAL, PLUM, TEAL, NAVY, MUSTARD],
    ({ colour }) =>
      onFloor(
        {
          model: "rug-flower",
          name: { en: "Smiling flower rug", th: "พรมดอกไม้ยิ้ม" },
          area: [62, 62],
          words: ["flower", "ดอกไม้"],
        },
        () => flowerRug(colour),
      ),
  ),
  single(onFloor(
    { model: "rug-rainbow", name: { en: "Rainbow rug", th: "พรมสายรุ้ง" }, area: [70, 37], words: ["rainbow", "สายรุ้ง"] },
    rainbowRug,
  )),
  ...inFinishes(
    [TEAL, ROSE, NAVY, CREAM],
    ({ colour }) =>
      onFloor(
        { model: "rug-cloud", name: { en: "Sleepy cloud rug", th: "พรมก้อนเมฆ" }, area: [68, 40], words: ["cloud", "เมฆ"] },
        () => cloudRug(colour),
      ),
  ),
  ...inFinishes(
    CITRUS,
    ({ swatch, flesh }) =>
      onFloor(
        {
          model: "rug-citrus",
          name: { en: "Citrus slice rug", th: "พรมส้มฝาน" },
          area: [58, 58],
          words: ["fruit", "orange", "ผลไม้", "ส้ม"],
        },
        () => citrusRug(swatch, flesh),
      ),
  ),
  ...inFinishes(
    [NAVY, PLUM, TEAL],
    ({ colour }) =>
      onFloor(
        {
          model: "rug-night-sky",
          name: { en: "Night sky rug", th: "พรมท้องฟ้ายามค่ำ" },
          area: [80, 56],
          words: ["moon", "stars", "พระจันทร์", "ดาว"],
        },
        () => nightRug(colour),
      ),
  ),
];
