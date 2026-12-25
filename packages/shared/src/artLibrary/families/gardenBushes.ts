import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, INK, MUSTARD, PAPER, noise, rgb, tone } from "../materials.js";
import {
  DEEP_GREEN, FRESH_GREEN, GOLD_LEAF, GOLDEN_ANGLE, GREEN, OLIVE_GREEN, PINK_BLOSSOM, RED_LEAF, TERRACOTTA_POT, VIOLET_BLOSSOM,
  archingLeaf, flower, leafClump, paintFlower, pot, ribbed, roundFruit, topAt, trimmed, type LeafTones,
} from "./gardenParts.js";
import { leafFinish } from "./gardenTrees.js";

// Bushes, clipped figures, hedge pieces that join, flower patches, grasses, mushrooms, stones and water plants.

const YELLOW = rgb("#ffd75e"),
  WHITE = rgb("#fff9f0"),
  PINK = rgb("#ff92bb"),
  LILAC = rgb("#a884ea"),
  RED = rgb("#e8415a"),
  BLUE = rgb("#6f8df0");
const GREEN_LEAF = leafFinish("green", "green", "เขียว", GREEN),
  SPRING_LEAF = leafFinish("spring", "spring green", "เขียวใบอ่อน", FRESH_GREEN);
const DEEP_LEAF = leafFinish("deep", "deep green", "เขียวเข้ม", DEEP_GREEN);
const BUSH_LEAVES = [
  GREEN_LEAF,
  SPRING_LEAF,
  DEEP_LEAF,
  leafFinish("gold", "gold", "เหลืองทอง", GOLD_LEAF),
  leafFinish("red", "red", "แดง", RED_LEAF),
] as const;

export type Petal = ArtFinish & { petal: Rgb; heart: Rgb };
export const petal = (id: string, en: string, th: string, colour: Rgb, heart: Rgb): Petal => ({
  id,
  name: { en, th },
  swatch: colour,
  petal: colour,
  heart,
});
const PETALS = [
  petal("pink", "pink", "ชมพู", PINK, YELLOW),
  petal("white", "white", "ขาว", WHITE, YELLOW),
  petal("yellow", "yellow", "เหลือง", YELLOW, rgb("#e58a2e")),
  petal("red", "red", "แดง", RED, YELLOW),
  petal("violet", "violet", "ม่วง", LILAC, YELLOW),
  petal("blue", "blue", "น้ำเงิน", BLUE, WHITE),
] as const;

// ---------- bushes

type Bunch = readonly [x: number, y: number, z: number, size: number];
function bushShape(bunches: readonly Bunch[], leaves: LeafTones): ArtGrid {
  const bush = new ArtGrid(60, 44, 52);
  for (const [x, y, z, size] of bunches) leafClump(bush, x, y, z, size, size * 0.52, size * 0.9, leaves);
  return bush;
}
/** One high dome of three storeys. */
const ROUND_BUSH: readonly Bunch[] = [[28, 8, 20, 14], [17, 6, 26, 10], [39, 6, 26, 10], [28, 5, 31, 10], [28, 17, 20, 10.5]];
/** Three low lobes side by side. */
const WIDE_BUSH: readonly Bunch[] = [[29, 8, 19, 13], [14, 6, 24, 12], [44, 6, 24, 12], [29, 4, 32, 10]];

/** Berries in groups of three, big enough to count. */
function berryBush(berry: Rgb): ArtGrid {
  const bush = bushShape(WIDE_BUSH, DEEP_GREEN);
  for (const [x, z] of [[10, 22], [20, 28], [28, 15], [31, 36], [38, 22], [48, 25], [26, 25], [46, 17]] as const) {
    for (const [dx, dz] of [[0, 0], [4, 1], [1, 4]] as const) {
      const top = topAt(bush, x + dx + 1, z + dz + 1);
      if (top > 2) roundFruit(bush, x + dx, top - 1, z + dz, 4, berry);
    }
  }
  return trimmed(bush);
}

/** Hydrangea: big round balls of blossom above broad leaves. */
function hydrangea({ petal: colour }: Petal): ArtGrid {
  const bush = bushShape([[28, 7, 21, 14], [17, 5, 26, 10], [40, 5, 25, 10], [28, 4, 31, 10]], GREEN);
  const tones: LeafTones = [tone(colour, 0.7), tone(colour, 0.88), colour, tone(colour, 1.25)];
  const balls: readonly Bunch[] = [[15, 13, 24, 7], [28, 18, 16, 8], [42, 13, 23, 7], [23, 10, 34, 7], [36, 11, 32, 7]];
  for (const [x, y, z, size] of balls) {
    leafClump(bush, x, y, z, size, size * 0.62, size, tones);
    for (const [dx, dz] of [[-3, -1], [2, -3], [1, 3]] as const) paintSpot(bush, x + dx, z + dz, tone(colour, 0.8));
  }
  return trimmed(bush);
}
/** A dark gap of two cubes between the small flowers of a ball. */
function paintSpot(grid: ArtGrid, x: number, z: number, colour: Rgb): void {
  for (const dx of [0, 1]) grid.set(x + dx, topAt(grid, Math.round(x + dx), Math.round(z)), z, colour);
}

/** Hibiscus: large open flowers with a dark throat and a long yellow staff. */
function hibiscus({ petal: colour }: Petal): ArtGrid {
  const bush = bushShape([[28, 9, 20, 14], [17, 7, 26, 10], [40, 8, 25, 11], [28, 5, 32, 11], [28, 20, 20, 11]], DEEP_GREEN);
  const blooms: readonly [x: number, z: number][] = [[28, 17], [14, 25], [42, 22], [23, 33], [36, 34]];
  for (const [x, z] of blooms) {
    const y = topAt(bush, x, z) + 1;
    flower(bush, x, y, z, "hibiscus", { petal: colour, heart: YELLOW });
    bush.box(x + 1, y + 1, z, 2, 2, 2, YELLOW);
  }
  return trimmed(bush);
}

// ---------- clipped figures

/** Leaves clipped smooth: light above, dark below, with a soft leafy edge between the two. */
const clipped = (leaves: LeafTones, low: number, high: number): ArtPaint => (x, y, z) => {
  const up = (y - low) / (high - low) + (noise(x >> 2, y >> 2, z >> 2) - 0.5) * 0.16;
  return leaves[up > 0.72 ? 2 : up > 0.26 ? 1 : 0];
};
/** The pot that every clipped figure stands in: it says that somebody cares for this plant. */
function figurePot(grid: ArtGrid, c: number): void {
  pot(grid, c, c, 10, 9, TERRACOTTA_POT);
}
/** Two big eyes with a white spot, `apart` cubes from the middle. */
function figureEyes(grid: ArtGrid, c: number, y: number, z: number, apart: number): void {
  for (const x of [c - apart - 3, c + apart]) grid.box(x, y, z, 3, 4, 2, INK).box(x, y + 2, z + 1, 1, 2, 1, PAPER);
}

/** A sitting rabbit: long ears, a round white muzzle, light paws and a white tail behind. */
function topiaryBunny(leaves: LeafTones): ArtGrid {
  const bunny = new ArtGrid(40, 62, 40),
    c = 20,
    body = clipped(leaves, 2, 30),
    head = clipped(leaves, 14, 40),
    inner = rgb("#ffb8d2");
  figurePot(bunny, c);
  bunny.softBox(c - 11, 8, c - 9, 22, 16, 18, 6, body).softBox(c - 12, 24, c - 8, 24, 15, 17, 5, head);
  for (const side of [-1, 1]) {
    const left = side < 0 ? c - 9 : c + 3;
    bunny.softBox(left, 36, c - 8, 6, 22, 5, 2, leaves[2]).box(left + 2, 40, c - 3, 2, 14, 1, inner);
    bunny.softBox(side < 0 ? c - 9 : c + 3, 9, c + 6, 6, 7, 5, 2, leaves[2]);
  }
  figureEyes(bunny, c, 30, c + 8, 4);
  bunny.softBox(c - 4, 25, c + 8, 8, 5, 3, 1, PAPER).box(c - 1, 28, c + 10, 2, 2, 1, rgb("#ff7f9f"));
  return trimmed(bunny.ball(c, 15, 9, 5, 4, 4, PAPER));
}

/** A sitting cat: pointed ears, a white muzzle with whiskers, a collar well below the face and a tail that curls up. */
function topiaryCat(leaves: LeafTones): ArtGrid {
  const cat = new ArtGrid(48, 60, 40),
    c = 22,
    body = clipped(leaves, 2, 30),
    head = clipped(leaves, 14, 40),
    inner = rgb("#ffb8d2"),
    face = c + 8;
  figurePot(cat, c);
  cat.softBox(c - 10, 8, c - 9, 20, 15, 18, 6, body).softBox(c - 13, 24, c - 8, 26, 15, 17, 5, head);
  // Ears stand at the back of the head, so that they break its outline: triangles with a pink middle.
  for (const side of [-1, 1])
    for (let row = 0; row < 11; row += 1) {
      const width = 11 - row,
        x = side < 0 ? c - 13 + (row >> 2) : c + 13 - width - (row >> 2);
      cat.box(x, 37 + row, c - 8, width, 1, 5, leaves[row > 7 ? 3 : 2]);
      if (width > 5) cat.box(x + 3, 37 + row, c - 3, width - 5, 1, 1, inner);
    }
  figureEyes(cat, c, 30, face, 4);
  cat.softBox(c - 5, 25, face, 10, 5, 3, 1, PAPER).box(c - 1, 28, face + 2, 2, 2, 1, rgb("#ff7f9f"));
  for (const side of [-1, 1]) for (const y of [25, 28]) cat.box(side < 0 ? c - 17 : c + 10, y, face, 7, 1, 1, PAPER);
  cat.softBox(c - 9, 21, c - 8, 18, 3, 18, 2, CORAL.colour).softBox(c - 2, 17, c + 9, 5, 5, 3, 1, MUSTARD.colour);
  cat
    .bar(c + 8, 10, c - 2, c + 16, 13, c + 2, 5, leaves[1])
    .bar(c + 16, 13, c + 2, c + 18, 26, c + 2, 5, leaves[2])
    .box(c + 16, 29, c, 5, 3, 5, leaves[3]);
  return trimmed(cat);
}

/** A cone in a pot with one dark groove that winds up around it: between its turns the leaves swell and catch the light. */
function topiarySpiral(leaves: LeafTones): ArtGrid {
  const spiral = new ArtGrid(34, 74, 34), c = 17, foot = 10, turns = 3.5, height = 54;
  pot(spiral, c, c, 11, foot + 1, TERRACOTTA_POT);
  for (let y = 0; y < height; y += 1) {
    const radius = 14 * (1 - (y / height) * 0.72);
    spiral.box(0, foot + y, 0, 34, 1, 34, (x, _y, z) => {
      const dx = x + 0.5 - c, dz = z + 0.5 - c, away = Math.hypot(dx, dz);
      // 0 at the lower edge of the band, 1 where the next turn begins; its upper part is the groove.
      const place = (((y / height) * turns - Math.atan2(dz, dx) / (Math.PI * 2)) % 1 + 1) % 1, isGroove = place > 0.7;
      if (away > (isGroove ? radius - 2 : radius)) return null;
      return isGroove ? tone(leaves[0], 0.72) : place > 0.48 ? leaves[3] : place > 0.16 ? leaves[2] : leaves[1];
    });
  }
  return trimmed(spiral.ball(c, foot + height + 2, c, 5, 3.6, 5, leaves[2]));
}

// ---------- hedges: every piece has the same cross-section and joins on its middle line

const HEDGE_DEPTH = 20, HEDGE_HEIGHT = 40, LOW_HEDGE = 16, HEDGE_LENGTH = 64, CORNER = 48, HEDGE_END = 48;
/** A corner blocks only the middle of its square, so that nobody bumps into the empty outer side. */
const CORNER_BLOCKS = [32, 32] as const;
/** Distance between two bunches: BUNCH on straight pieces, closer on the arms of a corner. */
const BUNCH = 16, CORNER_BUNCH = 12;
/** Kerb stones that a low hedge stands between: they tell it from the high one even when it stands alone. */
const kerb: ArtPaint = (x, y, _z) => tone(rgb("#d8cfc4"), x % 12 === 11 ? 0.6 : y === 3 ? 1.1 : 0.95);
/** A row of round bunches, one every `apart` cubes. A bunch sits on every open end, so the next piece carries it on. */
function hedgeRow(grid: ArtGrid, from: number, to: number, height: number, leaves: LeafTones, apart = BUNCH): void {
  const half = HEDGE_DEPTH / 2, isHigh = height > LOW_HEDGE, topBunch = isHigh ? 7 : 5;
  grid.box(from, 0, 2, to - from, height - 4, HEDGE_DEPTH - 4, leaves[0]);
  for (let x = from; x <= to; x += apart) {
    leafClump(grid, x, height - topBunch, half, 9.6, topBunch, half + 0.4, leaves);
    if (x < to && isHigh) leafClump(grid, x + apart / 2, 18, half, 9.6, 8, half - 0.4, leaves);
    if (isHigh) leafClump(grid, x, 7, half, 9, 7, half - 0.4, leaves);
  }
  if (!isHigh) for (const z of [0, HEDGE_DEPTH - 3]) grid.box(from, 0, z, to - from, 4, 3, kerb);
}
/** Flowers on top of a hedge that runs along x, and hanging on both long sides. */
function hedgeFlowers(grid: ArtGrid, from: number, to: number, z: number, height: number, bloom: Petal | null): void {
  if (!bloom) return;
  for (let x = from + 4, i = 0; x < to - 2; x += 10, i += 1) {
    paintFlower(grid, x, z + 6 + (i * 5) % 9, "small", bloom);
    if (height > LOW_HEDGE) for (const way of [-1, 1] as const) wallFlower(grid, x + 4, 7 + (i % 3) * 7, way, bloom);
  }
}
/** A blossom, five cubes wide, on the outermost leaves met from the front (-1) or from the back (1). */
function wallFlower(grid: ArtGrid, x: number, y: number, way: -1 | 1, { petal: colour, heart }: Petal): void {
  let z = way < 0 ? grid.nz - 1 : 0;
  while (z > 0 && z < grid.nz - 1 && !grid.at(x, y, z)) z += way;
  const front = Math.max(0, Math.min(grid.nz - 1, z - way));
  grid.box(x - 2, y - 2, front, 5, 5, 1, (_x, _y, _z, u, v) => {
    const [du, dv] = [Math.abs(u - 2), Math.abs(v - 2)];
    return du + dv > 3 ? null : du + dv < 1 ? heart : u + v < 3 ? tone(colour, 0.88) : colour;
  });
}

type HedgeKind = "straight" | "corner" | "end";
function hedge(kind: HedgeKind, height: number, leaves: LeafTones, bloom: Petal | null): ArtGrid {
  const length = { straight: HEDGE_LENGTH, corner: CORNER, end: HEDGE_END }[kind], run = new ArtGrid(length, height, HEDGE_DEPTH);
  if (kind === "corner") return hedgeCorner(run, height, leaves, bloom);
  // An end piece starts inside its square, so its round end can be seen, and leaves at the edge.
  hedgeRow(run, kind === "end" ? BUNCH : 0, length, height, leaves);
  hedgeFlowers(run, kind === "end" ? BUNCH : 0, length, 0, height, bloom);
  return run;
}
/** Both arms of a corner start in the middle of the square: one leaves to the right, one toward the viewer. */
function hedgeCorner(run: ArtGrid, height: number, leaves: LeafTones, bloom: Petal | null): ArtGrid {
  hedgeRow(run, CORNER / 2, CORNER, height, leaves, CORNER_BUNCH);
  const corner = new ArtGrid(CORNER, height, CORNER), off = (CORNER - HEDGE_DEPTH) / 2;
  corner.add(run.turned(3), off, 0, 0).add(run, 0, 0, off);
  hedgeFlowers(corner, CORNER / 2, CORNER, off, height, bloom);
  return corner;
}
/** A walk-through arch of the same bunches, with flowers climbing over it. */
function hedgeArch(leaves: LeafTones, bloom: Petal): ArtGrid {
  const arch = new ArtGrid(80, 90, HEDGE_DEPTH),
    middle = 40,
    half = HEDGE_DEPTH / 2,
    turnAt = 46,
    reach = 30;
  for (const x of [middle - reach, middle + reach])
    for (let y = 6; y < turnAt; y += 10) leafClump(arch, x, y, half, 9.6, 6.4, half - 1, leaves);
  for (let i = 0; i <= 8; i += 1) {
    const angle = (i / 8) * Math.PI;
    leafClump(arch, middle + Math.cos(angle) * reach, turnAt + Math.sin(angle) * reach, half, 9.6, 7, half, leaves);
  }
  for (const [x, y] of [
    [9, 7], [12, 26], [8, 44], [72, 44], [68, 26], [71, 7],
  ] as const) {
    for (const way of [-1, 1] as const) wallFlower(arch, x, y, way, bloom);
  }
  for (const x of [18, 29, 40, 51, 62]) paintFlower(arch, x, half + (x % 3) - 1, "small", bloom);
  return trimmed(arch);
}

// ---------- flower patches

type Stalk = (grid: ArtGrid, x: number, z: number, i: number) => void;
/** Plants in rows over a patch, further ones first; `room` is the distance between them. Few and big, so each can be seen. */
function patch(nx: number, ny: number, nz: number, room: number, stalk: Stalk, seed = 0): ArtGrid {
  const bed = new ArtGrid(nx, ny, nz),
    edge = 5;
  let i = 0;
  // Every second row is shifted by half a plant, and no plant stands exactly in line.
  for (let z = edge, row = 0; z <= nz - edge; z += room - 1, row += 1)
    for (let x = edge + (row % 2 ? room / 2 : 0); x <= nx - edge; x += room) {
      stalk(bed, Math.round(x), Math.round(z + (noise(i, seed, 2) - 0.5) * 3), i);
      i += 1;
    }
  return bed;
}
/** Three broad blades at the foot of a flower. */
const blades = (grid: ArtGrid, x: number, z: number, h: number, leaves: LeafTones) => grid.box(x - 3, 0, z, 2, h, 2, leaves[1])
  .box(x + 2, 0, z + 1, 2, h - 1, 2, leaves[2]).box(x + 1, 0, z - 2, 2, h - 2, 2, leaves[0]);

const tulip = (colour: (i: number) => Rgb): Stalk => (grid, x, z, i) => {
  const h = 9 + ((i * 5) % 4), cup = colour(i);
  grid.box(x, 0, z, 1, h, 1, FRESH_GREEN[1]);
  blades(grid, x, z, 8, FRESH_GREEN);
  // A cup that opens above into two pointed halves.
  grid.softBox(x - 2, h, z - 2, 5, 4, 5, 1, (px, y) => (y === h ? tone(cup, 0.78) : px < x ? tone(cup, 1.14) : cup));
  grid.box(x - 2, h + 3, z - 1, 2, 3, 3, tone(cup, 1.2)).box(x + 1, h + 3, z - 1, 2, 3, 3, cup);
};
const daisy = (look: Pick<Petal, "petal" | "heart">): Stalk => (grid, x, z, i) => {
  const h = 6 + ((i * 3) % 4);
  grid.box(x, 0, z, 1, h, 1, GREEN[1]);
  blades(grid, x, z, 5, GREEN);
  flower(grid, x, h, z, "daisy", look);
};
const LAVENDER: LeafTones = [rgb("#5f43a8"), rgb("#7f5fd0"), rgb("#a283e8"), rgb("#cdb8f8")];
const lavender: Stalk = (grid, x, z, i) => {
  leafClump(grid, x, 3, z, 5, 3, 5, OLIVE_GREEN);
  for (const [dx, dz, up] of [
    [-3, 0, 0], [0, 2, -2], [3, -1, 2],
  ] as const)
    lavenderSpike(grid, x + dx, z + dz, 9 + up + (i % 2), 8);
};
/** A violet spike, three cubes wide, that narrows to a light tip. */
function lavenderSpike(grid: ArtGrid, x: number, z: number, y: number, tall: number): void {
  grid
    .box(x, 2, z, 1, y - 2, 1, OLIVE_GREEN[1])
    .box(x - 1, y, z - 1, 3, tall - 2, 3, (px, py) => (py === y ? LAVENDER[0] : px < x ? LAVENDER[2] : LAVENDER[1]))
    .box(x, y + tall - 2, z, 1, 2, 1, LAVENDER[3]);
}
/** One rose above an uneven bush: outer petals, and a smaller ring wound around a dark middle on top. */
const rose = (colour: Rgb): Stalk => (grid, x, z, i) => {
  const h = 10 + ((i * 3) % 5), look = { petal: colour, heart: tone(colour, 0.6) };
  leafClump(grid, x, 5, z, 7, 5, 6.4, DEEP_GREEN);
  grid.box(x, 8, z, 1, Math.max(1, h - 8), 1, DEEP_GREEN[1]).roundTop(x - 3, h, z - 3, 7, 2, 7, 2, tone(colour, 0.76));
  flower(grid, x, h + 2, z, "rose", look);
};
/** A round pompon in three storeys, orange below and yellow on top. */
const marigold =
  (colour: Rgb): Stalk =>
  (grid, x, z, i) => {
    const h = 7 + (i % 3) * 2,
      wide = i % 2 ? 3.5 : 4.5,
      [mx, mz] = [x + 0.5, z + 0.5];
    leafClump(grid, x, 3, z, 5.6, 3, 5.4, GREEN);
    grid
      .box(x, 5, z, 1, h - 5, 1, GREEN[1])
      .cylinder(mx, h, mz, wide, 2, tone(colour, 0.8))
      .cylinder(mx, h + 2, mz, wide - 1, 1, colour)
      .cylinder(mx, h + 3, mz, wide - 2.2, 1, tone(colour, 1.25));
  };
/** Daisies, tulips and marigolds side by side. */
const meadow: Stalk = (grid, x, z, i) =>
  [
    daisy({ petal: WHITE, heart: YELLOW }),
    tulip(() => CORAL.colour),
    daisy({ petal: PINK, heart: YELLOW }),
    marigold(rgb("#ff9f2e")),
    daisy({ petal: LILAC, heart: YELLOW }),
  ][i % 5]!(grid, x, z, i);

/** Sunflowers that all look the same way, with bent heads and big heart leaves. */
function sunflowers(): ArtGrid {
  const bed = new ArtGrid(56, 58, 24),
    gold = rgb("#ffc62e"),
    seeds = rgb("#6b4030");
  const plants: readonly [x: number, z: number, h: number][] = [
    [9, 9, 36], [22, 6, 45], [36, 8, 39], [47, 10, 33], [15, 16, 26], [30, 16, 30], [43, 17, 22],
  ];
  for (const [x, z, h] of plants) {
    bed.box(x - 1, 0, z - 1, 2, h, 2, (_x, y) => (y % 7 === 0 ? FRESH_GREEN[0] : FRESH_GREEN[1]));
    for (const [side, y] of [
      [-1, h * 0.35], [1, h * 0.55],
    ] as const) {
      bed.roundTop(side < 0 ? x - 7 : x + 1, Math.round(y), z - 2, 6, 1, 5, 2, (_px, _y, pz) =>
        pz === z ? FRESH_GREEN[3] : GREEN[2],
      );
    }
    // The head: a ring of petals in front of a dark disc.
    bed.shape(
      x - 7,
      h - 5,
      z + 1,
      14,
      14,
      2,
      (u, v) => {
        const du = u - 6.5,
          dv = v - 6.5,
          away = Math.hypot(du, dv);
        return away < 5 + 1.8 * Math.abs(Math.cos(Math.atan2(dv, du) * 5));
      },
      (_px, _y, _z, u, v) => (Math.hypot(u - 6.5, v - 6.5) > 5.2 ? tone(gold, 1.16) : tone(gold, 0.9)),
    );
    bed
      .shape(
        x - 4,
        h - 2,
        z + 3,
        8,
        8,
        1,
        (u, v) => Math.hypot(u - 3.5, v - 3.5) < 3.9,
        (_px, _y, _z, u, v) => (Math.hypot(u - 3.5, v - 3.5) < 2 ? tone(seeds, 0.8) : seeds),
      )
      .box(x - 3, h - 1, z, 6, 6, 1, FRESH_GREEN[0]);
  }
  for (let i = 0; i < 6; i += 1) blades(bed, 6 + i * 8, 5 + ((i * 7) % 14), 7, GREEN);
  return trimmed(bed);
}

// ---------- grasses and mushrooms

/** One tuft: long blades that all start at one point; low ones bend over to every side, high ones rise in the middle. */
function grassTuft(grid: ArtGrid, x: number, z: number, height: number, leaves: LeafTones): void {
  const paint = (along: number) => leaves[along > 0.7 ? 3 : along > 0.3 ? 2 : 1];
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + 0.25;
    archingLeaf(grid, { from: [x, 0, z], angle, reach: 18, rise: height * 1.5, droop: height * 1.2, half: 2, belly: 0.3, paint });
  }
  for (const [angle, up] of [[3.4, 1], [6, 0.9], [5.3, 1.15]] as const) {
    archingLeaf(grid, {
      from: [x, 0, z], angle, reach: 9, rise: height * 1.4 * up, droop: height * 0.4, half: 2, belly: 0.3, paint,
    });
  }
}
/** A clump of three tufts of long grass, a tall one behind on each side and a low one in front. */
function tallGrass(leaves: LeafTones): ArtGrid {
  const grass = new ArtGrid(92, 76, 64);
  for (const [x, z, h] of [[30, 26, 38], [58, 24, 45], [44, 42, 27]] as const) grassTuft(grass, x, z, h, leaves);
  return trimmed(grass);
}

const RED_CAP = rgb("#e0503f"), BROWN_CAP = rgb("#c98a5a");
/** A group of toadstools: red caps with big white dots high on their stems, and two small brown ones. */
function toadstoolRing(): ArtGrid {
  const ring = new ArtGrid(48, 28, 40);
  const caps: readonly [x: number, z: number, h: number, r: number, cap: Rgb][] = [
    [17, 14, 24, 8.5, RED_CAP], [33, 13, 17, 6.6, RED_CAP], [27, 27, 15, 6.6, RED_CAP], [11, 27, 10, 4.6, BROWN_CAP],
    [40, 25, 9, 4.6, BROWN_CAP],
  ];
  for (const [x, z, h, r, cap] of caps) mushroomCap(ring, x, z, h, r, cap, cap === RED_CAP);
  for (const [x, z] of [
    [6, 18], [20, 33],
  ] as const)
    blades(ring, x, z, 6, GREEN);
  return trimmed(ring);
}
/** Dots of a big mushroom cap: middle, left, right, front, in shares of its radius. */
const CAP_DOTS = [[-0.35, -0.3], [0.35, 0], [-0.3, 0.42]] as const;
/** One mushroom: a cream stem in sight, a dark rim, a wide flat cap and big dots on its top. */
export function mushroomCap(grid: ArtGrid, x: number, z: number, h: number, r: number, cap: Rgb, hasDots = true): void {
  const under = h - 5,
    dot = r > 7 ? 3 : 2,
    depth = 0.8;
  const disc = (y: number, radius: number, tall: number, colour: Rgb) =>
    grid.box(Math.floor(x - r), y, Math.floor(z - r), Math.ceil(r * 2) + 1, tall, Math.ceil(r * 2) + 1, (px, _y, pz) =>
      Math.hypot(px + 0.5 - x, (pz + 0.5 - z) / depth) < radius ? colour : null,
    );
  grid.cylinder(x, 0, z, Math.max(1.6, r * 0.34), under, (_x, y) => (y === 0 ? tone(PAPER, 0.84) : PAPER));
  disc(under, r - 0.4, 1, tone(cap, 0.7));
  disc(under + 1, r, 2, cap);
  disc(under + 3, r * 0.8, 2, tone(cap, 1.08));
  for (const [dx, dz] of hasDots ? CAP_DOTS : []) {
    const [left, back] = [Math.round(x + dx * r) - (dot >> 1), Math.round(z + dz * r * depth) - (dot >> 1)];
    for (let k = 0; k < dot * dot; k += 1) {
      const px = left + (k % dot),
        pz = back + Math.floor(k / dot);
      if (topAt(grid, px, pz) >= under) grid.set(px, topAt(grid, px, pz), pz, PAPER);
    }
  }
}

// ---------- stones

const STONE_LIGHT = rgb("#d5cddb"), STONE_MID = rgb("#b5abc0"), STONE_DARK = rgb("#8f85a0");
/** From the ground up: how much of the height each storey of a boulder takes and how wide it is. */
const BOULDER_STOREYS = [[0.5, 1], [0.32, 0.86], [0.18, 0.62]] as const;
/** A boulder with six flat sides in three storeys, so that it shows a few large planes. Moss lies on its upper storeys. */
function boulder(grid: ArtGrid, cx: number, cz: number, rx: number, ry: number, rz: number, seed: number, moss = false): void {
  const turn = noise(seed) * 2,
    side = Math.PI / 3;
  let low = 0;
  BOULDER_STOREYS.forEach(([share, wide], storey) => {
    const tall = Math.round(ry * share),
      shift = (1 - wide) * rx * (noise(seed, 3) - 0.6);
    grid.box(Math.floor(cx - rx), low, Math.floor(cz - rz), Math.ceil(rx * 2) + 1, tall, Math.ceil(rz * 2) + 1, (x, y, z) => {
      const dx = (Math.floor((x - cx) / 2) * 2 + 1 - shift) / (rx * wide),
        dz = (Math.floor((z - cz) / 2) * 2 + 1) / (rz * wide);
      const toMiddle = ((Math.atan2(dz, dx) + turn + Math.PI * 4) % side) - side / 2;
      if (Math.hypot(dx, dz) * Math.cos(toMiddle) > 0.9) return null;
      const isTop = y === low + tall - 1,
        isCrack = storey === 0 && Math.abs(x - cx - rx * 0.3 + (y >> 2)) < 1;
      if (moss && (storey === 2 || (storey === 1 && y > low + tall * 0.3)))
        return FRESH_GREEN[isTop && dx < 0.1 ? 3 : isTop ? 2 : 1];
      return isCrack ? tone(STONE_DARK, 0.8) : isTop ? STONE_LIGHT : storey === 0 && y < tall * 0.45 ? STONE_DARK : STONE_MID;
    });
    low += tall;
  });
}
function rocks(kind: "small" | "big" | "mossy"): ArtGrid {
  if (kind === "small") {
    const few = new ArtGrid(40, 16, 30);
    boulder(few, 13, 11, 11, 12, 9, 1);
    boulder(few, 29, 16, 8, 8, 7, 2);
    boulder(few, 15, 23, 5, 5, 4, 3);
    blades(few, 35, 9, 6, GREEN);
    return trimmed(few);
  }
  const group = new ArtGrid(62, 34, 50),
    isMossy = kind === "mossy";
  boulder(group, 25, 20, 20, 26, 17, 5, isMossy);
  boulder(group, 45, 26, 13, 16, 12, 6, isMossy);
  boulder(group, 17, 39, 8, 8, 7, 7);
  for (const [x, z] of [
    [7, 31], [33, 42],
  ] as const)
    blades(group, x, z, 8, FRESH_GREEN);
  return trimmed(group);
}
/** Flat stones in the grass, a step apart. */
function steppingStones(): ArtGrid {
  const path = new ArtGrid(64, 2, 26);
  for (const [cx, cz, rx, rz] of [
    [9, 10, 8.4, 7], [27, 15, 8.6, 7.4], [45, 9, 7.6, 7], [58, 17, 5.6, 6],
  ] as const)
    for (const y of [0, 1]) {
      path.shape(
        Math.floor(cx - rx),
        y,
        Math.floor(cz - rz),
        18,
        1,
        16,
        (u, _v, t) => Math.abs((u - rx + 0.5) / (rx - y)) ** 2.4 + Math.abs((t - rz + 0.5) / (rz - y)) ** 2.4 < 1,
        () => (y === 0 ? STONE_DARK : cx % 2 ? STONE_LIGHT : tone(STONE_LIGHT, 0.92)),
      );
    }
  return path;
}

// ---------- water plants

const PAD_RIM = rgb("#2f7f4a");
function lilyPad(grid: ArtGrid, cx: number, cz: number, radius: number, turn: number): void {
  grid.shape(cx - radius, 0, cz - radius, radius * 2 + 1, 1, radius * 2 + 1, null, (x, _y, z) => {
    const dx = x - cx,
      dz = z - cz,
      away = Math.hypot(dx, dz),
      angle = ((Math.atan2(dz, dx) - turn + Math.PI * 5) % (Math.PI * 2)) - Math.PI;
    if (away > radius + 0.3 || (Math.abs(angle) < 0.34 && away > 1)) return null;
    return away > radius - 0.9
      ? PAD_RIM
      : Math.abs((((angle + Math.PI) / (Math.PI / 4)) % 1) - 0.5) > 0.42
        ? FRESH_GREEN[2]
        : angle > 0
          ? GREEN[1]
          : GREEN[2];
  });
}
const PADS: readonly (readonly [x: number, z: number, radius: number, turn: number])[] = [
  [9, 9, 7, 0.6], [25, 17, 8, 2.2], [40, 8, 6, 4], [42, 22, 5, 1.2], [10, 24, 4, 5.4],
];
const lilyPads = () => PADS.reduce((water, [x, z, radius, turn]) => {
  lilyPad(water, x, z, radius, turn);
  return water;
}, new ArtGrid(48, 1, 30));

/** Lotus: pads on the water, two buds and one wide open flower on a stalk. */
function lotus({ petal: colour }: Petal): ArtGrid {
  const pond = new ArtGrid(48, 24, 34),
    tip = tone(colour, 0.8),
    light = tone(colour, 1.35),
    [x, y, z] = [25, 6, 15];
  for (const [px, pz, radius, turn] of PADS) lilyPad(pond, px, pz, radius, turn);
  pond.box(x, 0, z, 1, y, 1, FRESH_GREEN[0]);
  // Eight wide petals lie open around a cup of five upright ones.
  leafClump(pond, x + 0.5, y + 1.5, z + 0.5, 9, 1.5, 8.4, [tip, tip, colour, light], { tongues: 8, depth: 3.4 });
  leafClump(pond, x + 0.5, y + 4.5, z + 0.5, 5.6, 2, 5.2, [tip, colour, light, light], { tongues: 5, depth: 2 });
  pond.cylinder(x + 0.5, y + 6, z + 0.5, 2, 1, YELLOW);
  for (const [bx, bz, h] of [
    [40, 15, 14], [8, 18, 9],
  ] as const) {
    pond
      .box(bx, 0, bz, 1, h, 1, FRESH_GREEN[0])
      .softBox(bx - 2, h, bz - 2, 5, 6, 5, 2, (px, py) => (py < h + 2 ? tip : px < bx ? light : colour))
      .box(bx, h + 6, bz, 1, 1, 1, tip);
  }
  return trimmed(pond);
}
/** Reeds and cattails at the edge of a pond. */
function reeds(): ArtGrid {
  const clump = new ArtGrid(46, 50, 36),
    tail = rgb("#8a5636");
  for (const [x, z] of [
    [14, 16], [24, 13], [31, 19], [20, 23],
  ] as const)
    for (let i = 0; i < 5; i += 1) {
      archingLeaf(clump, {
        from: [x, 0, z],
        angle: i * GOLDEN_ANGLE + z,
        reach: 7 - (i % 3),
        rise: 31 - (i % 4) * 4,
        droop: 6,
        half: 1.1,
        rung: 4,
        paint: ribbed(i % 2 ? GREEN : FRESH_GREEN),
      });
    }
  for (const [x, z, h] of [
    [12, 14, 34], [19, 18, 42], [26, 12, 46], [33, 17, 38], [25, 23, 32],
  ] as const) {
    clump
      .box(x, 0, z, 1, h, 1, FRESH_GREEN[0])
      .softBox(x - 1, h - 9, z - 1, 3, 9, 3, 1, (px, y) =>
        px === x - 1 ? tone(tail, 1.2) : y % 4 === 0 ? tone(tail, 0.9) : tail,
      )
      .box(x, h, z, 1, 3, 1, rgb("#c9b26a"));
  }
  return trimmed(clump);
}

type HedgeFinish = ArtFinish & { leaves: LeafTones; bloom: Petal | null };
const HEDGES: readonly HedgeFinish[] = [
  { ...GREEN_LEAF, bloom: null }, { ...DEEP_LEAF, bloom: null }, { ...SPRING_LEAF, bloom: null },
  { ...PETALS[0], id: "pink-flowers", name: { en: "pink flowers", th: "ดอกสีชมพู" }, leaves: GREEN, bloom: PETALS[0] },
  { ...PETALS[1], id: "white-flowers", name: { en: "white flowers", th: "ดอกสีขาว" }, leaves: DEEP_GREEN, bloom: PETALS[1] },
];

const PATCH_WORDS = ["flowers", "bed", "patch", "ดอกไม้", "แปลงดอกไม้"],
  HEDGE_WORDS = ["hedge", "border", "join", "รั้วต้นไม้", "พุ่มไม้"];
const BUSH_WORDS = ["bush", "shrub", "พุ่มไม้"];
const ROSES = [
  petal("red", "red", "แดง", RED, YELLOW),
  petal("pink", "pink", "ชมพู", PINK, YELLOW),
  petal("white", "white", "ขาว", WHITE, YELLOW),
  petal("yellow", "yellow", "เหลือง", YELLOW, WHITE),
] as const;
const TULIPS = [petal("mixed", "mixed", "คละสี", CORAL.colour, YELLOW), ...ROSES] as const;
const MIXED_TULIPS = [CORAL.colour, YELLOW, PINK, LILAC, WHITE];

function floweringBush(look: Petal): ArtGrid {
  const bush = bushShape(ROUND_BUSH, GREEN);
  for (const [x, z] of [
    [29, 14], [22, 21], [35, 21], [12, 25], [44, 25], [15, 32], [40, 32], [24, 36], [32, 35],
  ] as const)
    flower(bush, x, topAt(bush, x, z) + 1, z, "open", look);
  return trimmed(bush);
}

export const BUSH_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(BUSH_LEAVES, ({ leaves }) => ({
    model: "bush-round",
    name: { en: "Round bush", th: "พุ่มไม้กลม" },
    category: "garden",
    search: BUSH_WORDS,
    size: [46, 23, 36],
    solid: true,
    build: () => trimmed(bushShape(ROUND_BUSH, leaves)),
  })),
  ...inFinishes(BUSH_LEAVES, ({ leaves }) => ({
    model: "bush-wide",
    name: { en: "Wide bush", th: "พุ่มไม้กว้าง" },
    category: "garden",
    search: BUSH_WORDS,
    size: [56, 15, 36],
    solid: true,
    build: () => trimmed(bushShape(WIDE_BUSH, leaves)),
  })),
  ...inFinishes(PETALS, (look) => ({
    model: "bush-flowers",
    name: { en: "Flowering bush", th: "พุ่มไม้ดอก" },
    category: "garden",
    search: [...BUSH_WORDS, "flowers", "ดอกไม้"],
    size: [46, 24, 36],
    solid: true,
    build: () => floweringBush(look),
  })),
  ...inFinishes(
    [
      petal("red", "red berries", "ผลสีแดง", rgb("#ea3f4d"), WHITE),
      petal("blue", "blue berries", "ผลสีน้ำเงิน", rgb("#5a6fe0"), WHITE),
      petal("gold", "golden berries", "ผลสีทอง", rgb("#ffbf3a"), WHITE),
    ],
    (look) => ({
      model: "bush-berries",
      name: { en: "Berry bush", th: "พุ่มเบอร์รี" },
      category: "garden",
      search: [...BUSH_WORDS, "berries", "เบอร์รี"],
      size: [56, 16, 36],
      solid: true,
      build: () => berryBush(look.petal),
    }),
  ),
  ...inFinishes([PETALS[5], PETALS[0], PETALS[4], PETALS[1]], (look) => ({
    model: "bush-hydrangea",
    name: { en: "Hydrangea", th: "ไฮเดรนเยีย" },
    category: "garden",
    search: [...BUSH_WORDS, "flowers", "ดอกไม้"],
    size: [46, 23, 36],
    solid: true,
    build: () => hydrangea(look),
  })),
  ...inFinishes([PETALS[3], PETALS[0], PETALS[2]], (look) => ({
    model: "bush-hibiscus",
    name: { en: "Hibiscus", th: "ต้นชบา" },
    category: "garden",
    search: [...BUSH_WORDS, "flowers", "thai", "ชบา", "ดอกไม้"],
    size: [46, 28, 36],
    solid: true,
    build: () => hibiscus(look),
  })),
  ...inFinishes(
    [
      GREEN_LEAF,
      SPRING_LEAF,
      leafFinish("pink", "pink blossom", "ดอกชมพู", PINK_BLOSSOM),
      leafFinish("violet", "violet blossom", "ดอกม่วง", VIOLET_BLOSSOM),
    ],
    ({ leaves }) => ({
      model: "topiary-bunny",
      name: { en: "Bunny topiary", th: "พุ่มไม้ตัดรูปกระต่าย" },
      category: "garden",
      search: [...BUSH_WORDS, "rabbit", "clipped", "กระต่าย", "น่ารัก"],
      size: [24, 58, 30],
      solid: true,
      blocks: [22, 22],
      build: () => topiaryBunny(leaves),
    }),
  ),
  ...inFinishes([GREEN_LEAF, SPRING_LEAF, DEEP_LEAF], ({ leaves }) => ({
    model: "topiary-cat",
    name: { en: "Cat topiary", th: "พุ่มไม้ตัดรูปแมว" },
    category: "garden",
    search: [...BUSH_WORDS, "clipped", "แมว", "น่ารัก"],
    size: [38, 48, 28],
    solid: true,
    blocks: [26, 26],
    build: () => topiaryCat(leaves),
  })),
  ...inFinishes([GREEN_LEAF, SPRING_LEAF, DEEP_LEAF], ({ leaves }) => ({
    model: "topiary-spiral",
    name: { en: "Spiral topiary", th: "ต้นไม้ตัดทรงเกลียว" },
    category: "garden",
    search: [...BUSH_WORDS, "clipped", "ดัดเกลียว"],
    size: [28, 70, 28],
    solid: true,
    blocks: [22, 22],
    build: () => topiarySpiral(leaves),
  })),
  ...(
    [
      ["straight", "Hedge, straight", "รั้วต้นไม้ แนวตรง", [HEDGE_LENGTH, HEDGE_HEIGHT, HEDGE_DEPTH]],
      ["corner", "Hedge, corner", "รั้วต้นไม้ หัวมุม", [CORNER, HEDGE_HEIGHT, CORNER]],
      ["end", "Hedge, end", "รั้วต้นไม้ ปลายรั้ว", [HEDGE_END, HEDGE_HEIGHT, HEDGE_DEPTH]],
    ] as const
  ).flatMap(([kind, en, th, size]) =>
    inFinishes(HEDGES, ({ leaves, bloom }) => ({
      model: `hedge-${kind}`,
      name: { en, th },
      category: "garden",
      search: HEDGE_WORDS,
      size,
      solid: true,
      ...(kind === "corner" ? { blocks: CORNER_BLOCKS } : {}),
      build: () => hedge(kind, HEDGE_HEIGHT, leaves, bloom),
    })),
  ),
  ...(
    [
      ["straight", "Low hedge, straight", "รั้วต้นไม้เตี้ย แนวตรง", [HEDGE_LENGTH, LOW_HEDGE, HEDGE_DEPTH]],
      ["corner", "Low hedge, corner", "รั้วต้นไม้เตี้ย หัวมุม", [CORNER, LOW_HEDGE, CORNER]],
      ["end", "Low hedge, end", "รั้วต้นไม้เตี้ย ปลายรั้ว", [HEDGE_END, LOW_HEDGE, HEDGE_DEPTH]],
    ] as const
  ).flatMap(([kind, en, th, size]) =>
    inFinishes(HEDGES, ({ leaves, bloom }) => ({
      model: `hedge-low-${kind}`,
      name: { en, th },
      category: "garden",
      search: [...HEDGE_WORDS, "low", "เตี้ย"],
      size,
      solid: true,
      ...(kind === "corner" ? { blocks: CORNER_BLOCKS } : {}),
      build: () => hedge(kind, LOW_HEDGE, leaves, bloom),
    })),
  ),
  ...inFinishes([PETALS[0], PETALS[1], PETALS[4]], (look) => ({
    model: "hedge-arch",
    name: { en: "Hedge arch", th: "ซุ้มประตูรั้วต้นไม้" },
    category: "garden",
    search: [...HEDGE_WORDS, "gate", "ซุ้ม"],
    size: [80, 83, 20],
    build: () => hedgeArch(GREEN, look),
  })),
  ...inFinishes(TULIPS, (look) => ({
    model: "flowers-tulips",
    name: { en: "Tulips", th: "ทิวลิป" },
    category: "garden",
    search: PATCH_WORDS,
    size: [50, 18, 26],
    build: () =>
      trimmed(
        patch(
          54,
          26,
          28,
          10,
          tulip((i) => (look.id === "mixed" ? MIXED_TULIPS[(i * 3) % 5]! : look.petal)),
        ),
      ),
  })),
  ...inFinishes([PETALS[1], PETALS[0], PETALS[2], PETALS[4]], (look) => ({
    model: "flowers-daisies",
    name: { en: "Daisies", th: "ดอกเดซี่" },
    category: "garden",
    search: PATCH_WORDS,
    size: [50, 10, 28],
    build: () => trimmed(patch(54, 20, 28, 10, daisy(look), 3)),
  })),
  ...inFinishes(ROSES, (look) => ({
    model: "flowers-roses",
    name: { en: "Roses", th: "ดอกกุหลาบ" },
    category: "garden",
    search: PATCH_WORDS,
    size: [56, 17, 32],
    build: () => trimmed(patch(56, 26, 32, 12, rose(look.petal), 5)),
  })),
  ...inFinishes(
    [petal("orange", "orange", "ส้ม", rgb("#ff9f2e"), YELLOW), petal("yellow", "yellow", "เหลือง", rgb("#ffcf3a"), YELLOW)],
    (look) => ({
      model: "flowers-marigolds",
      name: { en: "Marigolds", th: "ดาวเรือง" },
      category: "garden",
      search: [...PATCH_WORDS, "thai"],
      size: [54, 15, 32],
      build: () => trimmed(patch(54, 24, 32, 13, marigold(look.petal), 9)),
    }),
  ),
  single({
    model: "flowers-lavender",
    name: { en: "Lavender", th: "แปลงลาเวนเดอร์" },
    category: "garden",
    search: [...PATCH_WORDS, "purple", "ม่วง"],
    size: [54, 20, 28],
    build: () => trimmed(patch(54, 30, 28, 11, lavender, 7)),
  }),
  single({
    model: "flowers-meadow",
    name: { en: "Mixed flowers", th: "ดอกไม้คละชนิด" },
    category: "garden",
    search: [...PATCH_WORDS, "meadow", "wild", "ทุ่งดอกไม้"],
    size: [54, 18, 30],
    build: () => trimmed(patch(54, 26, 30, 11, meadow, 11)),
  }),
  single({
    model: "flowers-sunflowers",
    name: { en: "Sunflowers", th: "ทานตะวัน" },
    category: "garden",
    search: [...PATCH_WORDS, "yellow", "tall"],
    size: [52, 53, 18],
    build: sunflowers,
  }),
  ...inFinishes([GREEN_LEAF, SPRING_LEAF, leafFinish("gold", "dry gold", "หญ้าแห้งสีทอง", GOLD_LEAF)], ({ leaves }) => ({
    model: "tall-grass",
    name: { en: "Tall grass", th: "กอหญ้าสูง" },
    category: "garden",
    search: ["grass", "หญ้า"],
    size: [66, 56, 56],
    build: () => tallGrass(leaves),
  })),
  single({
    model: "mushrooms",
    name: { en: "Mushrooms", th: "กลุ่มเห็ด" },
    category: "garden",
    search: ["toadstool", "red", "เห็ด"],
    size: [42, 24, 32],
    build: toadstoolRing,
  }),
  single({
    model: "rocks-small",
    name: { en: "Small rocks", th: "หินก้อนเล็ก" },
    category: "garden",
    search: ["stone", "หิน"],
    size: [38, 12, 24],
    build: () => rocks("small"),
  }),
  single({
    model: "rocks-big",
    name: { en: "Big rocks", th: "หินก้อนใหญ่" },
    category: "garden",
    search: ["stone", "boulder", "หิน"],
    size: [54, 26, 44],
    solid: true,
    build: () => rocks("big"),
  }),
  single({
    model: "rocks-mossy",
    name: { en: "Mossy rocks", th: "หินมอสเกาะ" },
    category: "garden",
    search: ["stone", "boulder", "moss", "หิน", "มอส"],
    size: [54, 26, 44],
    solid: true,
    build: () => rocks("mossy"),
  }),
  single({
    model: "stepping-stones",
    name: { en: "Stepping stones", th: "แผ่นหินทางเดิน" },
    category: "garden",
    search: ["path", "stone", "ทางเดิน", "หิน"],
    size: [64, 2, 26],
    flat: true,
    build: steppingStones,
  }),
  single({
    model: "lily-pads",
    name: { en: "Lily pads", th: "ใบบัวลอยน้ำ" },
    category: "garden",
    search: ["pond", "water", "บัว", "สระน้ำ"],
    size: [48, 1, 30],
    flat: true,
    build: lilyPads,
  }),
  ...inFinishes([PETALS[0], PETALS[1], PETALS[4]], (look) => ({
    model: "lotus",
    name: { en: "Lotus", th: "ดอกบัว" },
    category: "garden",
    search: ["pond", "water", "flower", "บัว", "สระน้ำ"],
    size: [48, 21, 30],
    build: () => lotus(look),
  })),
  single({
    model: "reeds",
    name: { en: "Reeds", th: "กอธูปฤๅษีริมน้ำ" },
    category: "garden",
    search: ["pond", "water", "cattail", "ริมน้ำ", "กก"],
    size: [30, 49, 22],
    build: reeds,
  }),
];
