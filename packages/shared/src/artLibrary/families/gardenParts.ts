import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import type { ArtFinish } from "../artModelTypes.js";
import { CREAM, MUSTARD, NAVY, PAPER, ROSE, TEAL, noise, rgb, tone, wood } from "../materials.js";

// Building blocks that all plants, trees and garden things share: leaves, pots, soil, trunks.

/** Turning by the golden angle spreads leaves and branches evenly without a visible pattern. */
export const GOLDEN_ANGLE = 2.39996;
const FULL_TURN = Math.PI * 2;

/** Colour of a paint at one place, for paints that build on another one such as wood. */
export const paintAt = (paint: ArtPaint, x: number, y: number, z: number): Rgb | null =>
  typeof paint === "function" ? paint(x, y, z, 0, 0, 0) : paint;

// ---------- leaves

/** Four tones of one kind of leaf, from the shaded underside to the sunlit tip. */
export type LeafTones = readonly [deep: Rgb, base: Rgb, light: Rgb, tip: Rgb];
const leafTones = (deep: string, base: string, light: string, tip: string): LeafTones => [
  rgb(deep),
  rgb(base),
  rgb(light),
  rgb(tip),
];
export const GREEN = leafTones("#245f41", "#37884a", "#4fa953", "#82cc62");
export const DEEP_GREEN = leafTones("#1f5147", "#2b6c4e", "#3c8f58", "#64b566");
export const FRESH_GREEN = leafTones("#4b9444", "#6cb84a", "#93d058", "#c2e878");
export const OLIVE_GREEN = leafTones("#58734f", "#789663", "#9bb67b", "#c8d8a2");
export const BLUE_GREEN = leafTones("#2b6568", "#3d877c", "#5aab96", "#93d1b4");
export const PINK_BLOSSOM = leafTones("#d0669a", "#ee8bb0", "#f9aecb", "#ffdbe7");
export const WHITE_BLOSSOM = leafTones("#d39cbd", "#efc9da", "#fdebf0", "#fffcf5");
export const VIOLET_BLOSSOM = leafTones("#6c4cab", "#8f6fcb", "#b093e3", "#d7c2f6");
export const RED_LEAF = leafTones("#a2352f", "#cf4f38", "#ea784b", "#fbac6b");
export const ORANGE_LEAF = leafTones("#b65428", "#e07b34", "#f5a24a", "#ffd07a");
export const GOLD_LEAF = leafTones("#b67c28", "#dca237", "#f3c650", "#fde58c");

/**
 * How far the rows of a leaf bunch step in, from its top row down, for a rim cut in cells of one, two or three cubes.
 * Few steps on purpose: every step draws a light line, and many of them would look like stripes.
 */
const SHOULDERS = { 1: [3.2, 1.2, 1.2], 2: [2.2], 3: [3.2, 3.2] } as const;
/** Bunches with this radius or more have the full steps, smaller ones get smaller steps. */
const FULL_STEPS_FROM = 9;
/** Pointed or round tongues around the rim of a leaf bunch, and how deep the gaps between them are. */
type Rim = { tongues: number; depth: number };
/**
 * One bunch of leaves: a light cap with a sunny spot, a darker scalloped front and a dark lower rim. Seen from above the
 * three areas stay clear at any size, and bunches that overlap stay apart.
 */
export function leafClump(
  grid: ArtGrid,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  palette: LeafTones,
  rim?: Rim,
): void {
  const height = Math.max(3, Math.round(ry * 2)),
    bottom = Math.round(cy - ry),
    size = Math.min(rx, rz);
  // Big bunches have a coarser rim: their outline looks the same and costs half the faces.
  const cell = size >= 15 ? 3 : size >= 13 ? 2 : 1,
    middleOf = (cube: number) => Math.floor(cube / cell) * cell + cell / 2;
  const soft = Math.min(1, size / FULL_STEPS_FROM),
    shoulder: readonly number[] = SHOULDERS[cell],
    capRows = height > 5 ? 3 : 1;
  const { tongues, depth } = rim ?? { tongues: Math.max(5, Math.round((rx + rz) * 0.3)), depth: Math.min(1.8, size * 0.14) };
  const wave = (dx: number, dz: number) => Math.abs(Math.cos(((Math.atan2(dz, dx) + cx) * tongues) / 2));
  const [x0, z0, w, d] = [Math.floor(cx - rx) - 1, Math.floor(cz - rz) - 1, Math.ceil(rx * 2) + 3, Math.ceil(rz * 2) + 3];
  for (let row = 0; row < height; row += 1) {
    const fromTop = height - 1 - row,
      step = soft * (row === 0 && height > 3 ? 2.2 : height > 5 || fromTop === 0 ? (shoulder[fromTop] ?? 0) : 0);
    grid.box(x0, bottom + row, z0, w, 1, d, (x, _y, z, u, _v, t) => {
      const cellX = x0 + middleOf(u) - cx,
        cellZ = z0 + middleOf(t) - cz,
        away = Math.hypot(cellX / (rx - step), cellZ / (rz - step));
      if (away > 1) return null;
      const isCap = fromTop < capRows;
      // The middle is never seen, only the rim and the cap need their scallops worked out.
      if (!isCap && away < 0.6) return palette[1];
      if (away > 1 - (depth * (1 - wave(cellX, cellZ))) / size) return null;
      const dx = x + 0.5 - cx,
        dz = z + 0.5 - cz,
        scallop = wave(dx, dz);
      if (isCap) return Math.hypot(dx / rx + 0.16, dz / rz + 0.14) + 0.12 * (1 - scallop) < 0.6 ? palette[3] : palette[2];
      return row > height * 0.42 + (scallop - 0.5) * 2.4 ? palette[1] : palette[0];
    });
  }
}

export type Ring = { count: number; radius: number; y: number; size: number; turn?: number };
/** A tree crown: rings of leaf bunches around the trunk, each a little higher or lower than its neighbour. */
export function crown(grid: ArtGrid, cx: number, cz: number, rings: readonly Ring[], palette: LeafTones, flatness = 0.4): void {
  for (const { count, radius, y, size, turn = 0 } of rings)
    for (let i = 0; i < count; i += 1) {
      const angle = turn + (i / count) * FULL_TURN,
        wobble = noise(i, y, radius) - 0.5;
      leafClump(
        grid,
        cx + Math.cos(angle) * radius,
        y + wobble * 5,
        cz + Math.sin(angle) * radius,
        size + wobble,
        size * flatness,
        size + wobble,
        palette,
      );
    }
}

// ---------- flowers, drawn as seen from above: the 2D view shows a level drawing without any shortening

export type FlowerLook = { petal: Rgb; heart: Rgb };
/** p petal, l light petal, d dark petal, h heart. The first row lies at the back. */
const FLOWER_DRAWINGS = {
  /** A round blossom, five cubes wide: on bushes and hedges. */
  small: [".lll.", "lllpp", "llhpp", "lpppp", ".ppp."],
  /** Five round petals, seven cubes wide: frangipani, orchids. */
  open: ["..lll..", "..lll..", "lldhdpp", "llhhhpp", ".ldhdp.", ".ppdpp.", ".pp.pp."],
  /** Not a flower but a heart-shaped leaf with a rib, for climbers. */
  heartLeaf: [".ll.pp.", "lllhppp", "lllhppp", "lllhppp", ".llhpp.", "..lhp..", "...h..."],
  /** Many narrow petals around a wide heart. */
  daisy: ["..p.p..", ".ppppp.", "pphhhpp", ".phhhp.", "pphhhpp", ".ppppp.", "..p.p.."],
  /** Petals wound around a dark middle. */
  rose: ["..lll..", ".lppppp", "llpdddp", "lpdpldp", "lpddddp", ".ppppp.", "..ppd.."],
  /** Five big soft petals with a dark throat. */
  hibiscus: ["...lll...", "..lllpp..", ".lllppll.", "lllpdpppp", "lllddhdpp", "llppdpppp", ".lppdpppd", ".lpppdppd", "..pp.dpp."],
} as const satisfies Record<string, readonly string[]>;
export type FlowerShape = keyof typeof FLOWER_DRAWINGS;

const lookUp = (shape: FlowerShape, { petal, heart }: FlowerLook) => {
  const drawing: readonly string[] = FLOWER_DRAWINGS[shape], half = Math.floor(drawing.length / 2);
  const colours: Readonly<Record<string, Rgb>> = { p: petal, l: tone(petal, 1.16), d: tone(petal, 0.72), h: heart };
  return { half, size: drawing.length, at: (u: number, t: number): Rgb | null => colours[drawing[t]![u]!] ?? null };
};
/** One open flower whose middle lies at (x, z). Its petals float level at height y. */
export function flower(grid: ArtGrid, x: number, y: number, z: number, shape: FlowerShape, look: FlowerLook): void {
  const { half, size, at } = lookUp(shape, look);
  grid.box(Math.round(x) - half, y, Math.round(z) - half, size, 1, size, (_x, _y, _z, u, _v, t) => at(u, t));
}
/** The same flower painted on whatever lies on top there. It costs no extra faces, so a bush can be full of them. */
export function paintFlower(grid: ArtGrid, x: number, z: number, shape: FlowerShape, look: FlowerLook): void {
  const { half, size, at } = lookUp(shape, look), [x0, z0] = [Math.round(x) - half, Math.round(z) - half];
  for (let t = 0; t < size; t += 1) for (let u = 0; u < size; u += 1) {
    const colour = at(u, t), top = topAt(grid, x0 + u, z0 + t);
    if (colour !== null && top >= 0) grid.set(x0 + u, top, z0 + t, colour);
  }
}
/** Round fruit with a light spot, hanging on the outside of the leaves at height y. */
export function hangFruit(grid: ArtGrid, cx: number, cz: number, angle: number, y: number, size: number, colour: Rgb): void {
  const spot = surfaceAt(grid, cx, cz, angle, y);
  if (!spot) return;
  const x = Math.round(spot[0] + Math.cos(angle) * size * 0.4 - size / 2),
    z = Math.round(spot[2] + Math.sin(angle) * size * 0.4 - size / 2);
  roundFruit(grid, x, y - size, z, size, colour);
}
/** A round fruit with its corner at (x, y, z). It is lower than wide, because the view adds its depth to its height. */
export function roundFruit(grid: ArtGrid, x: number, y: number, z: number, size: number, colour: Rgb): void {
  const height = Math.max(3, Math.round(size * 0.75));
  grid.softBox(x, y, z, size, height, size, size * 0.38, (_x, _y, _z, u, v, t) =>
    v >= height - 2 && u > 0 && u <= size / 2 && t > 0 && t <= size / 2
      ? tone(colour, 1.4)
      : v === 0
        ? tone(colour, 0.78)
        : colour,
  );
}

export type Leaf = {
  from: readonly [x: number, y: number, z: number];
  /** Direction seen from above, 0 = +x, a quarter turn = +z (toward the viewer). */
  angle: number;
  reach: number;
  /** Height gained at the tip if the leaf were straight, and how much it bends down again. */
  rise: number;
  droop: number;
  /** Widest half width, reached at `belly` (0 stem .. 1 tip). */
  half: number;
  belly?: number;
  /** How far the edges hang below the middle line, per cube. */
  fold?: number;
  /** Height of one step; large leaves take 2 or 3, which keeps them cheap. */
  rung?: number;
  /** Colour by place on the leaf: `along` 0 stem .. 1 tip, `across` -1 .. 1; null cuts a gap. */
  paint: (along: number, across: number, cubeAlong: number, cubeAcross: number) => Rgb | null;
};
/** Steep leaves climb in taller steps: the picture is the same and the shape needs far fewer faces. */
const steepRung = (rise: number, reach: number) => Math.max(1, Math.min(4, Math.round(rise / Math.max(1, reach) + 0.4)));
/**
 * One long leaf that arches out from its stem: ferns, palms, bananas, paddle leaves. Goes over the ground below the
 * leaf and looks up the place on the leaf for every column, so gaps between leaflets stay clean at any angle.
 */
export function archingLeaf(
  grid: ArtGrid,
  { from, angle, reach, rise, droop, half, belly = 0.45, fold = 0, rung = steepRung(rise, reach), paint }: Leaf,
): void {
  const dx = Math.cos(angle),
    dz = Math.sin(angle),
    length = Math.hypot(reach, rise) * 1.05 + droop * 0.3;
  const heightAt = (q: number) => Math.round((from[1] + rise * q - droop * q * q) / rung) * rung;
  const [x0, z0] = [Math.floor(from[0]), Math.floor(from[2])],
    far = Math.ceil(reach + half) + 1;
  for (let z = z0 - far; z <= z0 + far; z += 1)
    for (let x = x0 - far; x <= x0 + far; x += 1) {
      const along = (x - x0) * dx + (z - z0) * dz,
        across = (z - z0) * dx - (x - x0) * dz,
        q = along / reach;
      if (q < 0 || q > 1) continue;
      const width = Math.max(
        0.55,
        half * Math.sin(Math.PI * (q < belly ? (q / belly) * 0.5 : 0.5 + ((q - belly) / (1 - belly)) * 0.5)) ** 0.7,
      );
      if (Math.abs(across) > width) continue;
      const colour = paint(q, half ? across / half : 0, Math.round(q * length), Math.round(across));
      if (colour === null) continue;
      const y = heightAt(q),
        next = heightAt(Math.min(1, q + 1 / reach)),
        low = Math.min(y, next);
      grid.box(x, low - Math.round(Math.abs(across) * fold), z, 1, Math.max(rung, Math.abs(next - y)), 1, colour);
    }
}

/**
 * Leaf paint: dark near the stem, one half lighter than the other and a pale middle line, so leaves stay apart where they
 * overlap.
 */
export const ribbed = (palette: LeafTones, shade = 0): Leaf["paint"] => (along, across, _cubeAlong, cubeAcross) => {
  if (along < 0.16) return palette[0];
  if (cubeAcross === 0) return palette[along > 0.3 ? 3 : 1]!;
  return palette[Math.min(3, Math.max(0, (across < 0 ? 2 : 1) + (along > 0.8 ? 1 : 0) + shade))]!;
};

/** Feather leaf of ferns and palms: a light rib, one half lighter than the other, and an edge cut like a saw. */
export const toothed = (palette: LeafTones, tooth = 5): Leaf["paint"] => (_along, across, cubeAlong, cubeAcross) => {
  if (cubeAcross === 0) return palette[3];
  return Math.abs(across) > 0.45 + ((cubeAlong % tooth) / tooth) * 0.55 ? null : palette[across < 0 ? 2 : 1];
};

/** Recolours what is already there inside a small ball: blossoms, berries and light spots cost no extra faces. */
export function dab(grid: ArtGrid, cx: number, cy: number, cz: number, radius: number, colour: Rgb): void {
  const reach = Math.ceil(radius);
  grid.shape(
    Math.round(cx) - reach,
    Math.round(cy) - reach,
    Math.round(cz) - reach,
    reach * 2 + 1,
    reach * 2 + 1,
    reach * 2 + 1,
    (u, v, t) => (u - reach) ** 2 + (v - reach) ** 2 + (t - reach) ** 2 <= radius * radius,
    (x, y, z) => (grid.at(x, y, z) ? colour : null),
  );
}

/** The first cube met when walking toward the middle line (cx, cz) at height y: where fruit hangs and flowers open. */
export function surfaceAt(
  grid: ArtGrid,
  cx: number,
  cz: number,
  angle: number,
  y: number,
): [x: number, y: number, z: number] | null {
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  for (let r = Math.hypot(grid.nx, grid.nz) / 2; r > 0; r -= 0.5) {
    const x = Math.floor(cx + dx * r),
      z = Math.floor(cz + dz * r);
    if (grid.at(x, Math.round(y), z)) return [x, Math.round(y), z];
  }
  return null;
}
/** The highest cube of a column, -1 when it is empty. */
export function topAt(grid: ArtGrid, x: number, z: number): number {
  let y = grid.ny - 1;
  while (y >= 0 && !grid.at(Math.round(x), y, Math.round(z))) y -= 1;
  return y;
}

/** Cuts off empty rows around a plant, the same number on opposite sides so that the pot stays in the middle. */
export function trimmed(grid: ArtGrid): ArtGrid {
  const { nx, ny, nz, cells } = grid;
  let marginX = nx, marginZ = nz, top = 0;
  for (let y = 0, i = 0; y < ny; y += 1) for (let z = 0; z < nz; z += 1) for (let x = 0; x < nx; x += 1, i += 1) {
    if (cells[i] === 0) continue;
    marginX = Math.min(marginX, x, nx - 1 - x); marginZ = Math.min(marginZ, z, nz - 1 - z); top = y;
  }
  const out = new ArtGrid(nx - marginX * 2, top + 1, nz - marginZ * 2, grid.frontLight);
  for (let y = 0; y <= top; y += 1) for (let z = 0; z < out.nz; z += 1) {
    const start = (y * nz + z + marginZ) * nx + marginX;
    out.cells.set(cells.subarray(start, start + out.nx), (y * out.nz + z) * out.nx);
  }
  return out;
}

// ---------- trunks

/** Bark with upright cracks. */
export const bark = (colour: Rgb): ArtPaint => wood(colour, 4, "y");

type Point = readonly [x: number, y: number, z: number];
/** A branch built from short upright pieces, `thick` cubes wide: cheaper than a bar and it looks knotty. */
export function limb(grid: ArtGrid, [x0, y0, z0]: Point, [x1, y1, z1]: Point, thick: number, paint: ArtPaint): void {
  const longest = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)),
    pieces = Math.max(1, Math.ceil(longest / 3));
  for (let i = 0; i <= pieces; i += 1) {
    const q = i / pieces;
    grid.roundTop(
      Math.round(x0 + (x1 - x0) * q - thick / 2),
      Math.round(y0 + (y1 - y0) * q),
      Math.round(z0 + (z1 - z0) * q - thick / 2),
      thick,
      Math.max(3, Math.ceil(Math.abs(y1 - y0) / pieces) + 1),
      thick,
      1,
      paint,
    );
  }
}

/** Slim feathery ear of a grass: it leans with the wind, and tufts stand off left and right in turn, so its edge is ragged. */
export function looseEar(grid: ArtGrid, x: number, y: number, z: number, lean: number, tufts: number, tones: LeafTones): void {
  for (let k = tufts - 1; k >= 0; k -= 1) {
    const q = k / tufts, middle = Math.round(x + lean * q * q), up = y + k * 4, isTip = k === tufts - 1;
    const left = middle - (isTip ? 0 : k % 2 ? 2 : 1), right = middle + (isTip ? 2 : k % 2 ? 3 : 4);
    grid.box(left, up, z + Math.round(lean * q * q * 0.5), right - left, 4, isTip ? 2 : 4, (px) => tones[px <= middle ? 3 : 2]);
  }
}

/** A trunk that spreads into roots at the ground. */
export function trunk(
  grid: ArtGrid,
  cx: number,
  cz: number,
  height: number,
  radius: number,
  topRadius: number,
  colour: Rgb,
  roots = 5,
): void {
  grid.cylinder(cx, 0, cz, radius, height, bark(colour), 0, topRadius);
  for (let i = 0; i < roots; i += 1) {
    const angle = 0.5 + (i / roots) * FULL_TURN,
      reach = radius * 1.75;
    grid.bar(cx, 3, cz, cx + Math.cos(angle) * reach, 0, cz + Math.sin(angle) * reach, 3, bark(tone(colour, 0.94)));
  }
}

// ---------- pots

type PotPattern = (colour: Rgb, share: number, up: number, height: number) => Rgb;
export type PotFinish = ArtFinish & { colour: Rgb; pattern: PotPattern };

/** Position inside pattern cell `share × repeats` around the pot, 0..1. */
const cell = (share: number, repeats: number) => (share * repeats) % 1;
const CLAY = rgb("#e9c9a2");

const rimmed: PotPattern = (colour, _share, up, height) =>
  up >= height - 3 ? tone(colour, 1.12) : up === height - 4 ? tone(colour, 0.84) : colour;
const dotted: PotPattern = (colour, share, up, height) => {
  const row = Math.floor((up - 1) / 4);
  return up < height - 2 && (up - 1) % 4 < 2 && Math.abs(cell(share, 9) - (row % 2 ? 0.25 : 0.75)) < 0.2 ? PAPER
    : up >= height - 2 ? tone(colour, 1.15)
    : colour;
};
const striped: PotPattern = (colour, _share, up, height) => (up === height - 5 || up === height - 6 || up === 2 ? CREAM.colour
  : up >= height - 2 ? tone(colour, 1.1)
  : colour);
/** Glaze that ran down over pale clay. */
const glazed: PotPattern = (colour, share, up, height) => {
  const edge = height * 0.42 - Math.round(noise(Math.floor(share * 18), 7) * 4);
  return up > edge ? (up >= height - 2 ? tone(colour, 1.14) : colour) : up === Math.floor(edge) ? tone(colour, 0.84) : CLAY;
};
const zigzag: PotPattern = (colour, share, up, height) => {
  const line = Math.floor(height * 0.3 + Math.abs(cell(share, 8) * 2 - 1) * 4);
  return up === line || up === line + 1 ? PAPER : up >= height - 2 ? tone(colour, 1.12) : colour;
};
const woven: PotPattern = (colour, share, up, height) => (up >= height - 2 ? tone(colour, 0.86)
  : (Math.floor(share * 26) + (up >> 1)) % 2 ? tone(colour, 0.88)
  : tone(colour, 1.05));

const potFinish = (id: string, en: string, th: string, colour: Rgb, pattern: PotPattern): PotFinish => ({
  id,
  name: { en, th },
  swatch: colour,
  colour,
  pattern,
});
export const TERRACOTTA_POT = potFinish("clay", "clay", "ดินเผา", rgb("#dd7b52"), rimmed);
const WHITE_POT = potFinish("white", "white zigzag", "ขาวลายซิกแซก", rgb("#f3e6d2"), (colour, share, up, height) => {
  const c = zigzag(colour, share, up, height);
  return c === PAPER ? rgb("#e8735f") : c;
});
export const POTS: readonly PotFinish[] = [
  TERRACOTTA_POT,
  WHITE_POT,
  potFinish("teal", "teal glaze", "เคลือบเขียวน้ำทะเล", TEAL.colour, glazed),
  potFinish("navy", "navy dots", "กรมท่าลายจุด", NAVY.colour, dotted),
  potFinish("mustard", "mustard stripes", "เหลืองมัสตาร์ดลายทาง", MUSTARD.colour, striped),
  potFinish("rose", "rose zigzag", "ชมพูลายซิกแซก", ROSE.colour, zigzag),
  potFinish("basket", "wicker basket", "ตะกร้าสาน", rgb("#d6a35f"), woven),
];

export const SOIL: ArtPaint = (x, _y, z) => (noise(x, z, 9) > 0.8 ? rgb("#7d5540") : rgb("#5a3b2e"));

/** Radius of a pot at each height, as a share of its full radius. */
const POT_SHAPES = {
  classic: (q: number) => (q > 0.72 ? 1 : 0.78 + q * 0.14),
  belly: (q: number) => (q < 0.2 ? 0.76 : q < 0.75 ? 1 : 0.86),
  tall: (q: number) => 0.7 + Math.floor(q * 3) * 0.1 + (q > 0.85 ? 0.1 : 0),
  barrel: () => 1,
} as const;
export type PotShape = keyof typeof POT_SHAPES;

/** A round pot with soil inside, standing on `y0`. Plants grow from y0 + height - 1. */
export function pot(
  grid: ArtGrid,
  cx: number,
  cz: number,
  radius: number,
  height: number,
  look: PotFinish,
  shape: PotShape = "classic",
  y0 = 0,
): void {
  const paint: ArtPaint = (x, y, z) =>
    look.pattern(look.colour, (Math.atan2(z + 0.5 - cz, x + 0.5 - cx) + Math.PI) / FULL_TURN, y - y0, height);
  for (let v = 0; v < height; v += 1) grid.cylinder(cx, y0 + v, cz, radius * POT_SHAPES[shape](v / (height - 1)), 1, paint);
  const inner = radius * POT_SHAPES[shape](1) - 1.3;
  grid.cylinder(cx, y0 + height - 1, cz, inner, 1, null).cylinder(cx, y0 + height - 2, cz, inner, 1, SOIL);
}

/** A square planter box with the same patterns as the round pots. */
export function boxPot(grid: ArtGrid, x: number, z: number, w: number, d: number, height: number, look: PotFinish, y0 = 0): void {
  const around = 2 * (w + d);
  grid.roundTop(x, y0, z, w, height, d, 1, (px, y, pz) =>
    look.pattern(look.colour, ((((px - x + pz - z) % around) + 0.5) / around) * 2, y - y0, height),
  );
  grid.box(x + 2, y0 + height - 1, z + 2, w - 4, 1, d - 4, null).box(x + 2, y0 + height - 2, z + 2, w - 4, 1, d - 4, SOIL);
}
