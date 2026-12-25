import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, INK, LEAVES, METAL, MUSTARD, NAVY, PAPER, PLUM, ROSE, RUBBER, TEAL, WALNUT, rgb, tone, wood,
} from "../materials.js";
import {
  CHERRY, GOLD, NEON, NIGHT, PARTY, SNOW, balloon, bulbs, disc, gift, plushHead, sideDisc, swatch, writeText, type Swatch,
} from "./funParts.js";
import { CAT_COATS, catHead, round } from "./funAnimals.js";

// Everything for a party, a show or a ceremony.
type Mix = Swatch & { colours: readonly Rgb[] };
const mix = (base: Swatch, colours: readonly string[]): Mix => ({ ...base, colours: colours.map(rgb) });
/** Colour sets for balloons, garlands and gifts. */
const MIXES: readonly Mix[] = [
  { ...swatch("mixed", "all colours", "หลากสี", "#e8735f"), colours: PARTY },
  mix(swatch("pastel", "pastel", "สีพาสเทล", "#ffc2d6"), ["#ffc2d6", "#c4e6ff", "#fff0b8", "#cdf2d2", "#dccdff"]),
  mix(swatch("gold", "gold and white", "ทองขาว", "#f2c14e"), ["#f2c14e", "#fff7e4", "#ffd982", "#ffffff", "#e0a63a"]),
  mix(swatch("ocean", "ocean blue", "ฟ้าทะเล", "#4fa8d8"), ["#4fa8d8", "#3fa79a", "#b8ecf5", "#46569c", "#ffffff"]),
];
const pick = (m: Mix, i: number): Rgb => m.colours[i % m.colours.length]!;

function balloonBunch(m: Mix): ArtGrid {
  const grid = new ArtGrid(44, 77, 34, 0.97),
    knot = [22, 10, 17] as const;
  const places = [[22, 67, 13, 8.6], [10, 57, 14, 8], [34, 58, 14, 7.6], [15, 45, 21, 7.4], [29, 47, 23, 8]] as const;
  places.forEach(([x, y, z, r], i) => balloon(grid, x, y, z, r, pick(m, i), knot));

  // A present holds them down.
  return grid.add(gift(16, 11, 15, pick(m, 1), pick(m, 0)), 14, 0, 9);
}

/** Balloons of three sizes along an arch, on two white stands. */
function balloonArch(m: Mix): ArtGrid {
  const w = 104,
    h = 96,
    grid = new ArtGrid(w, h, 22, 0.97),
    c = w / 2,
    count = 17;
  for (const x of [4, w - 20]) grid.roundTop(x, 0, 4, 16, 3, 14, 3, SNOW).box(x + 7, 3, 10, 2, 8, 2, METAL);
  for (let i = 0; i < count; i += 1) {
    const a = Math.PI * (1.14 - (i / (count - 1)) * 1.28),
      size = [18, 14, 16][i % 3]!;
    archBalloon(grid, c + Math.cos(a) * 42, 37 + Math.sin(a) * 51, i % 2 ? 13 : 9, size, pick(m, i * 2 + Math.floor(i / 3)));
  }
  return grid;
}

/** A ball built from blocks of two cubes: a quarter of the faces of a fine one, for things made of very many. */
function archBalloon(grid: ArtGrid, x: number, y: number, z: number, size: number, colour: Rgb): void {
  const half = size / 2,
    left = Math.round(x - half),
    low = Math.max(4, Math.round(y - half)),
    back = Math.max(0, Math.min(22 - size, Math.round(z - half))),
    block = (n: number) => (n >> 1) * 2 + 1 - half;
  const shine = tone(colour, 1.5);
  grid
    .shape(
      left,
      low,
      back,
      size,
      size,
      size,
      (u, v, t) => Math.hypot(block(u), block(v), block(t)) <= half + 0.2,
      (_x, _y, _z, u, v, t) =>
        v > size * 0.62 && v < size * 0.86 && u > size * 0.2 && u < size * 0.44 && t > half ? shine : colour,
    )
    .box(left + Math.round(half) - 1, low - 2, back + Math.round(half) + 1, 3, 3, 3, tone(colour, 0.7));
}

function giftPile(m: Mix): ArtGrid {
  const grid = new ArtGrid(54, 39, 40, 0.86),
    [a, b, c, d, e] = [0, 1, 2, 3, 4].map((i) => pick(m, i));
  grid
    .add(gift(24, 20, 20, a!, b!), 2, 0, 2)
    .add(gift(20, 14, 18, c!, SNOW), 29, 0, 3)
    .add(gift(16, 15, 15, d!, a!), 5, 20, 4);
  grid
    .add(gift(14, 12, 14, b!, c!), 34, 14, 4)
    .add(gift(15, 9, 12, e!, GOLD), 20, 0, 25)
    .add(gift(11, 8, 11, a!, SNOW), 38, 0, 25);

  // An early guest looks out from behind the parcels; a striped paper bag and a card.
  grid.add(plushHead(rgb("#d99a5b"), "bear"), 23, 24, 8).box(24, 20, 9, 8, 5, 6, rgb("#d99a5b"));
  grid
    .box(3, 0, 26, 13, 14, 9, (x) => ((x >> 1) % 2 ? SNOW : c!))
    .box(4, 13, 27, 11, 1, 7, tone(c!, 0.6))
    .box(5, 13, 28, 4, 4, 3, b!)
    .box(9, 13, 30, 5, 3, 3, d!)
    .bar(6, 14, 34, 6, 17, 34, 1, INK)
    .bar(12, 14, 34, 12, 17, 34, 1, INK)
    .box(6, 17, 34, 7, 1, 1, INK);
  return grid.box(17, 0, 35, 9, 1, 5, (_x, _y, z, u) => (z === 37 && u > 1 && u < 7 ? CHERRY : PAPER));
}

/** Triangular flags on a string between two points of a front. */
function bunting(
  grid: ArtGrid,
  x0: number,
  x1: number,
  y: number,
  z: number,
  sag: number,
  colours: readonly Rgb[],
  size = 7,
): void {
  const middle = (x0 + x1) / 2,
    half = (x1 - x0) / 2,
    hang = (x: number) => Math.round(sag * (1 - ((x - middle) / half) ** 2));
  for (let x = x0; x <= x1; x += 1) grid.box(x, y - hang(x), z, 1, 2, 1, SNOW);
  for (let i = 0; x0 + i * size + size - 1 <= x1; i += 1) {
    const x = x0 + i * size,
      top = y - hang(x + size / 2);
    grid.shape(
      x,
      top - size,
      z,
      size,
      size,
      1,
      (u, v) => Math.abs(u - (size - 1) / 2) <= v / 2,
      (_x, _y, _z, u) => (u === size >> 1 && i % 2 ? SNOW : colours[i % colours.length]!),
    );
  }
}

/** A big cake in the middle, cupcakes and a bowl of punch on the left, two party hats on the right. */
function partyTable(m: Mix): ArtGrid {
  const w = 84,
    d = 36,
    top = 23,
    grid = new ArtGrid(w, 47, d, 0.9),
    [a, b, c, e] = [0, 1, 2, 3].map((i) => pick(m, i));

  // Cloth to the floor with broad folds and a coloured edge.
  grid.box(3, 0, 3, w - 6, top - 1, d - 6, (x, y, z) => {
    const along = z === 3 || z === d - 4 ? x : z;
    return y < 2 || along % 13 < 2 ? tone(SNOW, 0.86) : tone(SNOW, 0.97);
  });
  grid
    .roundTop(0, top - 2, 0, w, 2, d, 3, (x, _y, z) => (Math.min(x, z, w - 1 - x, d - 1 - z) < 3 ? b! : SNOW))
    .shape(1, top - 6, 1, w - 2, 4, d - 2, (u, _v, t) => u === 0 || u === w - 3 || t === 0 || t === d - 3, b!);
  bunting(grid, 4, w - 5, top - 6, d - 1, 5, [a!, c!, e!, CHERRY], 9);
  partyCake(grid, 42, top, 17, a!);

  // Cupcakes on a plate and a bowl of punch.
  grid.roundTop(4, top, 19, 22, 1, 13, 3, tone(METAL, 1.2));
  for (const [x, k] of [[8, ROSE.colour], [15, SNOW], [22, ROSE.colour]] as const)
    grid
      .cylinder(x, top + 1, 25, 2.4, 3, WALNUT.colour, 0, 3)
      .cylinder(x, top + 4, 25, 3.4, 2, k, 0, 2.4)
      .box(x - 1, top + 6, 24, 2, 2, 2, CHERRY);
  grid
    .cylinder(14, top, 9, 6, 8, rgb("#e6f7ff"), 0, 7.4)
    .cylinder(14, top + 6, 9, 6, 2, null)
    .cylinder(14, top + 5, 9, 6, 1, rgb("#ff7f7a"));
  for (const [x, z, k] of [[62, 12, c!], [74, 20, e!]] as const)
    grid.cylinder(x, top, z, 6, 14, (_x, y) => ((y - top) % 6 < 2 ? SNOW : k), 0, 0.8).ball(x, top + 15, z, 2.6, 2.4, 2.6, GOLD);
  return grid;
}

/** Two tiers with icing that runs down, a ring of cherries and three burning candles. */
function partyCake(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  const icing =
    (foot: number, edge: number): ArtPaint =>
    (px, py) =>
      py > edge - ((px >> 1) % 3 === 0 ? 3 : 1) ? SNOW : py < foot + 1 ? tone(colour, 0.7) : colour;
  grid
    .cylinder(x, y, z, 13, 1, tone(METAL, 1.2))
    .cylinder(x, y + 1, z, 11, 8, icing(y + 1, y + 8))
    .cylinder(x, y + 9, z, 6.6, 7, icing(y + 9, y + 15));
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 + 0.4;
    grid.box(Math.round(x + Math.cos(angle) * 8.6) - 1, y + 9, Math.round(z + Math.sin(angle) * 8.6) - 1, 3, 2, 3, CHERRY);
  }
  for (const [dx, dz] of [[-4, 0], [0, 2], [3, -2]] as const)
    grid.box(x + dx, y + 16, z + dz, 2, 5, 2, TEAL.colour).box(x + dx, y + 21, z + dz, 2, 3, 2, NEON.yellow, ART_EFFECT.glow);
}

/** The gun on two wheels has just gone off: paper snow hangs in front of the barrel. */
function confettiCannon(colour: Rgb): ArtGrid {
  const w = 34,
    d = 48,
    grid = new ArtGrid(w, 58, d, 0.9),
    c = 17;
  for (const x of [3, 27]) {
    sideDisc(grid, x, 9.5, 14, 4, 9.4, (_x, y, z) => {
      const r = Math.hypot(y + 0.5 - 9.5, z + 0.5 - 14);
      return r > 7.4
        ? WALNUT.colour
        : r < 2.4
          ? GOLD
          : Math.floor((Math.atan2(y - 9.5, z - 14) / Math.PI) * 4 + 8) % 2
            ? HONEY.colour
            : tone(HONEY.colour, 0.75);
    });
  }
  grid.box(7, 8, 12, 20, 4, 4, WALNUT.colour).box(12, 2, 0, 10, 4, 14, WALNUT.colour).box(12, 0, 0, 10, 2, 3, INK);
  for (let q = 0; q < 26; q += 1) {
    const y = 10 + q * 0.62,
      z = 6 + q * 0.9,
      r = q < 4 ? 5 + q * 0.5 : q > 22 ? 8.4 : 7 - (q > 12 ? 0.6 : 0);
    disc(grid, c, y + 4, Math.round(z), 2, r, (x, py) =>
      q > 22 || q === 11 || q === 12 ? GOLD : x < c - 3 && py > y ? tone(colour, 1.2) : colour,
    );
  }
  disc(grid, c, 30, 31, 1, 6, INK);
  disc(grid, c, 30, 30, 2, 5, tone(INK, 0.8));
  grid
    .ball(c, 13, 6, 3, 3, 3, GOLD)
    .bar(c, 18, 9, c + 3, 23, 6, 1, SNOW)
    .box(c + 3, 23, 6, 2, 2, 2, NEON.orange, ART_EFFECT.glow);

  // Big pieces of paper fly out, a few already lie on the floor.
  const bits = [[6, 36, 40], [15, 40, 37], [25, 37, 41], [10, 47, 41], [21, 48, 44], [28, 53, 40], [15, 54, 43]] as const;
  bits.forEach(([x, y, z], i) => grid.box(x, y, z, 4, 4, 2, PARTY[i % PARTY.length]!));
  for (const [x, z, k] of [[4, 34, ROSE.colour], [14, 43, GOLD], [26, 39, TEAL.colour]] as const)
    grid.box(x, 0, z, 4, 1, 4, k);
  return grid.turned(3);
}

/** An instant picture as tall as a person: stand behind it and smile. */
function photoFrame(colour: Rgb): ArtGrid {
  const w = 66,
    grid = new ArtGrid(w, 75, 20, 0.92);
  for (const x of [6, w - 12]) grid.box(x, 0, 0, 6, 3, 20, INK).box(x + 1, 3, 7, 4, 6, 5, INK);
  grid
    .softBox(0, 6, 8, w, 66, 4, 2, PAPER)
    .box(7, 24, 7, w - 14, 42, 6, null)
    .box(5, 22, 8, w - 10, 46, 4, (x, y) => (x < 7 || x > w - 8 || y < 24 || y > 65 ? tone(colour, 0.9) : null));
  writeText(grid, "SMILE!", 9, 10, 12, [CORAL.colour, MUSTARD.colour, TEAL.colour, PLUM.colour, ROSE.colour, CHERRY], {
    wide: 2,
  });

  // Flowers in one corner, a heart garland in the other, props on sticks on both sides.
  for (const [x, y, r, k] of [
    [5, 66, 6, ROSE.colour], [13, 70, 4.6, GOLD], [4, 57, 4.6, CORAL.colour], [21, 71, 3.4, SNOW], [2, 49, 3, PLUM.colour],
  ] as const) {
    disc(grid, x, y, 12, 2, r, (px, py) =>
      Math.hypot(px + 0.5 - x, py + 0.5 - y) < r * 0.36
        ? GOLD
        : Math.floor((Math.atan2(py - y, px - x) / Math.PI) * 5 + 10) % 2
          ? k
          : tone(k, 1.2),
    );
  }
  for (const [x, y] of [[9, 63], [18, 67], [2, 62], [1, 53]] as const)
    grid.box(x, y, 11, 4, 3, 2, LEAVES[(x + y) % 3]!);
  heart(grid, w - 14, 60, 12, 10, CHERRY);
  heart(grid, w - 6, 50, 12, 6, ROSE.colour);
  grid
    .box(w - 20, 28, 12, 2, 12, 1, HONEY.colour)
    .box(w - 26, 38, 12, 6, 3, 2, INK)
    .box(w - 19, 38, 12, 6, 3, 2, INK)
    .box(w - 27, 40, 12, 3, 2, 2, INK)
    .box(w - 14, 40, 12, 2, 2, 2, INK);
  grid
    .box(17, 27, 12, 2, 10, 1, HONEY.colour)
    .box(12, 36, 12, 12, 2, 2, NAVY.colour)
    .box(14, 38, 12, 8, 7, 2, (_x, y) => (y === 39 ? CHERRY : NAVY.colour));
  return grid.box(3, 9, 7, w - 6, 60, 1, (x, y) =>
    x > 6 && x < w - 7 && y > 23 && y < 66 ? null : (x + y) % 8 < 4 ? colour : tone(colour, 1.15),
  );
}

/** A flat heart that faces the viewer, `size` cubes wide. */
export function heart(
  grid: ArtGrid,
  x: number,
  y: number,
  z: number,
  size: number,
  colour: Rgb,
  depth = 2,
  effect: 0 | 2 = 0,
): void {
  const half = size / 2;
  grid.shape(
    x,
    y,
    z,
    size,
    size,
    depth,
    (u, v) => {
      const dx = Math.abs(u + 0.5 - half) / half,
        dy = (v + 0.5) / size;
      return dy < 0.55 ? dx <= dy * 1.75 + 0.08 : Math.hypot((dx - 0.48) * 1.05, (dy - 0.58) * 1.7) <= 0.56;
    },
    (_x, _y, _z, u, v) => (u > size * 0.16 && u < size * 0.38 && v > size * 0.6 && v < size * 0.86 ? tone(colour, 1.45) : colour),
    effect,
  );
}

/** Five-pointed star that faces the viewer. */
export function star(
  grid: ArtGrid,
  cx: number,
  cy: number,
  z: number,
  radius: number,
  colour: Rgb,
  effect: 0 | 2 = 0,
  depth = 1,
): void {
  const slice = (Math.PI * 2) / 5,
    n = Math.ceil(radius) * 2 + 1,
    x = Math.floor(cx) - Math.ceil(radius),
    y = Math.floor(cy) - Math.ceil(radius);
  grid.shape(
    x,
    y,
    z,
    n,
    n,
    depth,
    (u, v) => {
      const dx = x + u + 0.5 - cx,
        dy = y + v + 0.5 - cy,
        angle = Math.abs((((Math.atan2(dx, dy) % slice) + slice * 1.5) % slice) - slice / 2);

      // The edge runs from a tip to the notch between two tips.
      return Math.hypot(dx, dy) * (Math.cos(angle) + Math.sin(angle) * 1.38) <= radius;
    },
    colour,
    effect,
  );
}

/** Wooden stage with a curtain, a lamp bar and footlights. */
function stage(colour: Rgb): ArtGrid {
  const w = 150,
    d = 78,
    floor = 10,
    h = 98,
    grid = new ArtGrid(w, h, d),
    dark = tone(colour, 0.76),
    fold = (n: number) => (n % 6 < 1 ? tone(colour, 0.62) : n % 6 < 3 ? dark : n % 6 === 4 ? tone(colour, 1.12) : colour);
  grid
    .box(0, 0, 0, w, floor - 2, d, (x, y) => (y < 1 ? RUBBER : x % 25 < 1 ? tone(WALNUT.colour, 0.7) : tone(WALNUT.colour, 0.9)))
    .box(0, floor - 2, 0, w, 2, d, wood(HONEY.colour, 7));

  // Back curtain, two gathered side curtains, a valance with golden fringe.
  grid.box(6, floor, 2, w - 12, 68, 3, (x) => tone(fold(x), 0.86));
  star(grid, 75, 36, 5, 14, GOLD);
  star(grid, 75, 36, 6, 9, NEON.yellow);
  for (const [x, y, r] of [[50, 40, 5], [100, 40, 5], [57, 26, 4], [93, 26, 4]] as const)
    star(grid, x, y, 5, r, GOLD);
  for (let y = floor; y < 78; y += 1) {
    const v = (y - floor) / 68,
      reach = v < 0.42 ? 13 + (0.42 - v) * 18 : 13 + (v - 0.42) ** 1.6 * 46;
    for (const right of [0, 1]) {
      const x = right ? w - 5 - Math.round(reach) : 5;
      grid.box(x, y, 5, Math.round(reach), 1, 6, (px) => (y > 37 && y < 41 ? GOLD : fold(right ? w - px : px)));
    }
  }
  grid.shape(
    4,
    66,
    9,
    w - 8,
    14,
    3,
    (u, v) => v >= 5 - Math.sqrt(Math.max(0, 1 - (((u % 24) - 11.5) / 12) ** 2)) * 5,
    (_x, _y, _z, u, v) => {
      const edge = 5 - Math.sqrt(Math.max(0, 1 - (((u % 24) - 11.5) / 12) ** 2)) * 5;
      return v < edge + 2 ? GOLD : fold(u + 2);
    },
  );

  // Truss with lamps; every lamp has its own colour.
  for (const x of [1, w - 6])
    grid.box(x, floor, 3, 5, 74, 5, (_x, y) => (y % 10 < 2 ? tone(METAL, 0.7) : METAL)).box(x - 1, floor, 2, 7, 3, 7, INK);
  grid.box(1, 80, 3, w - 2, 5, 5, (x, y) => (y === 80 || y === 84 || x % 10 < 2 ? METAL : tone(INK, 1.2)));
  [NEON.pink, NEON.yellow, NEON.cyan, NEON.yellow, NEON.pink].forEach((light, i) => {
    const x = 20 + i * 26;
    grid.box(x + 1, 78, 8, 4, 6, 3, INK).softBox(x - 1, 73, 10, 8, 8, 8, 2, INK);
    disc(grid, x + 3, 77, 18, 1, 3.4, light, { effect: ART_EFFECT.glow });
  });
  grid.softBox(w / 2 - 25, 76, 8, 50, 22, 3, 1, NIGHT);
  writeText(grid, "SHOW", w / 2 - 17, 80, 10, NEON.yellow, { wide: 2, high: 3, effect: ART_EFFECT.glow });
  for (const y of [77, 96]) bulbs(grid, [w / 2 - 24, y, 11], [w / 2 + 22, y, 11], 9, [NEON.pink, NEON.white]);

  // Spots of light on the boards, footlights, speakers, steps and a microphone.
  for (const [x, z, light] of [[46, 40, NEON.pink], [75, 34, NEON.yellow], [104, 40, NEON.cyan]] as const)
    grid.shape(
      x - 15,
      floor - 1,
      z - 10,
      31,
      1,
      21,
      (u, _v, t) => Math.hypot((u - 15) / 15, (t - 10) / 10) <= 1,
      (px, _y, pz) => tone(light, Math.hypot((px - x) / 15, (pz - z) / 10) < 0.6 ? 1.12 : 0.93),
    );
  for (let x = 14; x < w - 12; x += 16)
    if (Math.abs(x - w / 2) > 16)
      grid.box(x, floor, d - 5, 7, 3, 4, INK).box(x + 1, floor + 1, d - 6, 5, 2, 1, NEON.yellow, ART_EFFECT.glow);
  for (const x of [3, w - 19]) {
    grid.softBox(x, floor, d - 22, 16, 24, 14, 1, tone(INK, 1.05));
    disc(grid, x + 8, floor + 8, d - 8, 1, 6, METAL);
    disc(grid, x + 8, floor + 8, d - 8, 1, 4.6, RUBBER);
    disc(grid, x + 8, floor + 18, d - 8, 1, 3.4, METAL);
    disc(grid, x + 8, floor + 18, d - 8, 1, 2.2, RUBBER);
  }
  grid
    .box(w / 2 - 15, 0, d - 1, 30, floor, 1, tone(HONEY.colour, 0.8))
    .cylinder(75, floor, 34, 5, 1, INK)
    .box(74, floor, 33, 2, 28, 2, INK)
    .bar(75, floor + 27, 34, 75, floor + 29, 38, 2, INK)
    .softBox(73, floor + 28, 37, 4, 4, 5, 1, tone(METAL, 1.15));
  return grid;
}

/** A grey cat sells the tickets: head above the counter, both paws on it. */
function cashier(grid: ArtGrid, x: number, counter: number, z: number): void {
  const grey = CAT_COATS.find((c) => c.id === "grey")!;
  grid.box(x - 7, counter, z - 5, 14, 4, 9, NAVY.colour);
  catHead(grid, [x, counter + 7, z], grey, "awake");
  for (const side of [-1, 1]) round(grid, [x + side * 9, counter + 1.6, z + 8], [3, 2, 3], grey.belly);
}

function ticketBooth(colour: Rgb): ArtGrid {
  const w = 52,
    d = 40,
    grid = new ArtGrid(w, 88, d, 0.84),
    light = tone(colour, 1.2),
    stripes = (n: number) => ((n >> 2) % 2 ? SNOW : colour);
  grid.box(1, 0, 3, w - 2, 3, 32, tone(colour, 0.6)).box(2, 3, 4, w - 4, 26, 30, (x, y, z) => {
    const n = z === 4 || z === 33 ? x : z;
    return y < 6 || y > 26 ? GOLD : stripes(n + 2);
  });

  // Counter, posts, lit room with the rolls of tickets and a cat as cashier.
  grid.roundTop(0, 29, 1, w, 3, 38, 2, wood(HONEY.colour, 9)).box(3, 32, 5, w - 6, 32, 2, light);
  for (const x of [2, w - 5]) {
    grid
      .box(x, 32, 5, 3, 32, 3, GOLD)
      .box(x, 32, 30, 3, 32, 3, GOLD)
      .box(x, 32, 8, 3, 32, 22, colour)
      .box(x, 38, 11, 3, 18, 16, null);
  }
  grid.box(5, 32, 7, w - 10, 32, 1, NEON.yellow, ART_EFFECT.glow);
  cashier(grid, w / 2, 32, 21);
  disc(grid, 10, 36, 29, 4, 4, (x, y) => (Math.hypot(x + 0.5 - 10, y + 0.5 - 36) < 1.4 ? INK : NEON.orange));
  grid.box(8, 32, 32, 5, 1, 6, NEON.orange).box(38, 32, 28, 8, 4, 6, tone(METAL, 1.1)).box(40, 36, 29, 4, 1, 4, INK);

  // Striped awning and a sign shaped like a ticket.
  for (let v = 0; v < 9; v += 1) grid.box(0, 62 + v, 0, w, 1, 31 - v * 2, (x) => (v === 8 ? GOLD : stripes(x + 2)));
  grid.shape(
    0,
    57,
    29,
    w,
    5,
    2,
    (u, v) => v >= Math.abs(((u + 2) % 4) - 1.5) * 1.2 - 0.6,
    (x) => stripes(x + 2),
  );
  grid.softBox(1, 70, 8, w - 2, 17, 6, 1, NEON.yellow).box(3, 72, 13, w - 6, 13, 1, tone(NEON.yellow, 1.12));
  writeText(grid, "TICKET", 2, 73, 13, CHERRY, { wide: 2 });
  bulbs(grid, [5, 86, 12], [w - 7, 86, 12], 7, [NEON.white, NEON.pink]);
  grid.box(18, 10, 34, 16, 12, 1, (_x, _y, _z, u, v) => {
    const r = Math.hypot(u - 7.5, v - 5.5);
    return r < 3 ? CHERRY : r < 5.4 ? GOLD : null;
  });
  return grid.box(20, 3, 2, 14, 24, 2, tone(colour, 0.72)).box(30, 13, 1, 2, 3, 1, GOLD);
}

function podium(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(84, 50, 31, 0.86);
  for (const [x, w, h, text, medal] of [
    [0, 27, 18, "2", rgb("#e3e8f3")], [28, 28, 26, "1", GOLD], [57, 27, 14, "3", rgb("#eba878")],
  ] as const) {
    grid
      .roundTop(x, 0, 2, w, h - 2, 28, 2, (_x, y) => (y < 2 ? tone(colour, 0.6) : colour))
      .roundTop(x, h - 2, 1, w, 2, 30, 2, tone(SNOW, 0.98))
      .box(x + 2, h, 4, w - 4, 1, 24, tone(CHERRY, 0.95));
    const middle = h / 2 - 1;
    disc(grid, x + w / 2, middle, 30, 1, 7, medal);
    writeText(grid, text, Math.round(x + w / 2 - 3), Math.round(middle - 5), 30, INK, { wide: 2 });
  }

  // The cup waits for the winner; medals and flowers for the others.
  const y = 27,
    c = 42;
  grid
    .box(c - 6, y, 11, 12, 3, 10, WALNUT.colour)
    .box(c - 4, y + 1, 21, 8, 1, 1, GOLD)
    .cylinder(c, y + 3, 16, 4, 2, GOLD, 0, 2)
    .cylinder(c, y + 5, 16, 1.6, 5, tone(GOLD, 0.86))
    .cylinder(c, y + 10, 16, 3.4, 13, (x) => (x < c - 3 ? tone(GOLD, 1.35) : x > c + 4 ? tone(GOLD, 0.8) : GOLD), 0, 7)
    .cylinder(c, y + 22, 16, 5.6, 1, tone(GOLD, 0.62));
  for (const side of [-1, 1])
    grid
      .bar(c + side * 7, y + 20, 16, c + side * 12, y + 18, 16, 2, GOLD)
      .bar(c + side * 12, y + 18, 16, c + side * 9, y + 13, 16, 2, GOLD)
      .bar(c + side * 9, y + 13, 16, c + side * 5, y + 12, 16, 2, GOLD);
  grid.box(c - 2, y + 14, 22, 4, 4, 1, SNOW).box(c - 1, y + 13, 22, 2, 6, 1, SNOW);
  for (const [x, base, tones] of [[13, 19, [ROSE.colour, SNOW, CHERRY]], [70, 15, [GOLD, CORAL.colour, SNOW]]] as const) {
    grid.cylinder(x, base, 15, 2.4, 7, tone(TEAL.colour, 1.2), 0, 4);
    [
      [-3, 0], [2, -1], [0, 3], [3, 3], [-2, -3],
    ].forEach(([dx, dz], i) => grid.softBox(x + dx! - 2, base + 7 + (i % 2) * 2, 15 + dz! - 2, 5, 4, 5, 1.5, tones[i % 3]!));
    grid.box(x - 6, base + 7, 14, 3, 2, 3, LEAVES[1]!).box(x + 5, base + 8, 13, 3, 2, 3, LEAVES[2]!);
  }
  return grid;
}

/** The long rug for guests of honour, with a woven golden border. */
function redCarpet(colour: Rgb): ArtGrid {
  const w = 46,
    d = 128,
    dark = tone(colour, 0.84);
  return new ArtGrid(w, 1, d).box(0, 0, 0, w, 1, d, (x, _y, z) => {
    const side = Math.min(x, w - 1 - x),
      end = Math.min(z, d - 1 - z);
    if (end < 3) return x % 2 ? GOLD : z % 2 ? null : tone(GOLD, 0.8);
    if (side < 1 || end === 3) return tone(GOLD, 0.82);
    if (side < 5) return Math.abs((((z % 8) + 8) % 8) - 3.5) + Math.abs(side - 2.5) < 2.2 ? CREAM.colour : GOLD;
    if (side === 5) return dark;
    return side < 8 ? tone(colour, 1.14) : colour;
  });
}

function buntingPoles(m: Mix): ArtGrid {
  const w = 116,
    grid = new ArtGrid(w, 70, 12, 0.92);
  for (const x of [5, w - 7])
    grid
      .cylinder(x + 1, 0, 6, 5.6, 7, rgb("#d9825b"), 0, 5)
      .cylinder(x + 1, 6, 6, 4.4, 1, WALNUT.colour)
      .box(x, 6, 5, 2, 60, 2, (_x, y) => ((y >> 2) % 2 ? SNOW : CHERRY))
      .ball(x + 1, 67, 6, 2.6, 2.6, 2.6, GOLD);
  bunting(grid, 7, w - 8, 64, 6, 14, m.colours, 9);
  for (let i = 0; i < 8; i += 1) {
    const x = 11 + i * 13,
      q = (x - w / 2) / (w / 2 - 7),
      y = 59 - Math.round((1 - q * q) * 7);
    grid.box(x, y, 5, 2, 3, 2, NEON.yellow, ART_EFFECT.glow).box(x, y + 3, 5, 2, 1, 2, INK);
  }
  return grid;
}

/** Paper fringe: rows five cubes high with a notched lower edge, each row in the next colour. */
const fringe =
  (m: Mix): ArtPaint =>
  (x, y, z) =>
    pick(m, Math.floor((y + ((x + z) % 4 < 2 ? 0 : 2)) / 5));

/** Paper donkey full of sweets, hanging from its own frame. */
function pinata(m: Mix): ArtGrid {
  const w = 72,
    c = 13,
    grid = new ArtGrid(w, 80, 26, 0.95),
    paper = fringe(m);
  for (const x of [2, w - 5])
    grid.bar(x + 1.5, 77, 12, x + 1.5, 0, 2, 3, HONEY.colour).bar(x + 1.5, 77, 13, x + 1.5, 0, 23, 3, HONEY.colour);
  grid.box(0, 76, 11, w, 3, 3, HONEY.colour).box(28, 48, c - 1, 2, 28, 2, SNOW);

  // Four legs apart, a round body, a neck that rises to the head.
  for (const [x, z] of [[14, 14], [36, 14], [21, 7], [30, 7]] as const)
    grid.softBox(x, 20, z, 6, 15, 6, 1, paper).box(x, 20, z, 6, 3, 6, INK);
  grid.softBox(12, 31, 5, 32, 17, 16, 5, paper);
  for (let i = 0; i < 6; i += 1) grid.softBox(35 + i, 40 + i * 2.4, 8, 11, 8, 10, 2, paper);

  // Head with a long pale muzzle, big eyes, two upright ears and a stiff mane.
  grid.softBox(40, 53, 7, 15, 13, 12, 3, paper).softBox(51, 52, 8, 12, 9, 10, 3, SNOW);
  for (const z of [6, 19]) grid.box(47, 59, z, 4, 4, 1, INK).box(47, 61, z, 2, 2, 1, SNOW);
  for (const z of [7, 18]) grid.box(58, 56, z, 2, 2, 1, INK);
  for (const z of [7, 15]) grid.softBox(41, 64, z, 5, 12, 4, 1, pick(m, 0)).box(42, 66, z + 3, 3, 7, 1, ROSE.colour);
  for (let i = 0; i < 7; i += 1) grid.box(33 + i, 45 + i * 3, c - 2, 4, 4, 4, pick(m, 3));
  grid.bar(13, 43, c, 8, 34, c, 3, pick(m, 3)).softBox(5, 25, c - 3, 6, 10, 6, 2, pick(m, 3));

  // Three sweets have already fallen out, the stick lies in front.
  for (const [x, z, k] of [[20, 12, CHERRY], [36, 9, TEAL.colour], [48, 14, GOLD]] as const)
    grid
      .softBox(x, 0, z, 5, 4, 5, 1, k)
      .box(x - 2, 1, z + 1, 2, 2, 3, SNOW)
      .box(x + 5, 1, z + 1, 2, 2, 3, SNOW);
  return grid.bar(14, 0, 22, 54, 0, 23, 3, (x) => ((x >> 2) % 2 ? CHERRY : SNOW));
}

const PARTY_WORDS = ["party", "birthday", "celebration", "งานเลี้ยง", "วันเกิด", "ฉลอง"] as const,
  SHOW_WORDS = ["event", "show", "ceremony", "งาน", "พิธี"] as const;
const CLOTH_COLOURS = [swatch("red", "red", "แดง", "#d1434a"), NAVY, PLUM, TEAL] as const;

export const PARTY_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(MIXES, (m) => ({
    model: "balloon-bunch",
    category: "events",
    name: { en: "Bunch of balloons", th: "ช่อลูกโป่ง" },
    search: [...PARTY_WORDS, "balloon", "ลูกโป่ง"],
    size: [44, 77, 34],
    solid: true,
    blocks: [16, 15],
    build: () => balloonBunch(m),
  })),
  ...inFinishes(MIXES, (m) => ({
    model: "balloon-arch",
    category: "events",
    name: { en: "Balloon arch", th: "ซุ้มลูกโป่ง" },
    search: [...PARTY_WORDS, "balloon", "gate", "ลูกโป่ง", "ประตู"],
    size: [104, 96, 22],
    build: () => balloonArch(m),
  })),
  ...inFinishes(MIXES, (m) => ({
    model: "gift-pile",
    category: "events",
    name: { en: "Pile of presents", th: "กองของขวัญ" },
    search: [...PARTY_WORDS, "gift", "present", "ของขวัญ"],
    size: [54, 39, 40],
    solid: true,
    build: () => giftPile(m),
  })),
  ...inFinishes(MIXES, (m) => ({
    model: "party-table",
    category: "events",
    name: { en: "Party table", th: "โต๊ะงานเลี้ยง" },
    search: [...PARTY_WORDS, "cake", "food", "เค้ก", "อาหาร"],
    size: [84, 47, 36],
    solid: true,
    top: 23,
    build: () => partyTable(m),
  })),
  ...inFinishes([CORAL, TEAL, PLUM, NAVY], (finish) => ({
    model: "confetti-cannon",
    category: "events",
    name: { en: "Confetti cannon", th: "ปืนใหญ่ยิงสายรุ้ง" },
    search: [...PARTY_WORDS, "confetti", "พลุกระดาษ"],
    size: [48, 58, 34],
    solid: true,
    build: () => confettiCannon(finish.colour),
  })),
  ...inFinishes([ROSE, TEAL, MUSTARD, PLUM], (finish) => ({
    model: "photo-booth-frame",
    category: "events",
    name: { en: "Photo frame to stand behind", th: "กรอบถ่ายรูปยักษ์" },
    search: [...PARTY_WORDS, "photo", "selfie", "ถ่ายรูป"],
    size: [66, 75, 20],
    solid: true,
    blocks: [66, 6],
    build: () => photoFrame(finish.colour),
  })),
  ...inFinishes(CLOTH_COLOURS, (finish) => ({
    model: "stage",
    category: "events",
    name: { en: "Stage with lights", th: "เวทีพร้อมไฟ" },
    search: [...SHOW_WORDS, "stage", "curtain", "concert", "เวที", "คอนเสิร์ต"],
    size: [150, 98, 78],
    solid: true,
    light: { radiusM: 4, colour: NEON.yellow },
    build: () => stage(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, NAVY, PLUM], (finish) => ({
    model: "ticket-booth",
    category: "events",
    name: { en: "Ticket booth", th: "ซุ้มขายตั๋ว" },
    search: [...SHOW_WORDS, "ticket", "cinema", "ตั๋ว", "บัตร"],
    size: [52, 88, 40],
    solid: true,
    light: { radiusM: 2, colour: NEON.yellow },
    build: () => ticketBooth(finish.colour),
  })),
  ...inFinishes([NAVY, TEAL, CORAL, PLUM], (finish) => ({
    model: "award-podium",
    category: "events",
    name: { en: "Award podium", th: "แท่นรับรางวัล" },
    search: [...SHOW_WORDS, "winner", "trophy", "medal", "รางวัล", "ถ้วยรางวัล"],
    size: [84, 50, 31],
    solid: true,
    build: () => podium(finish.colour),
  })),
  ...inFinishes(CLOTH_COLOURS, (finish) => ({
    model: "red-carpet",
    category: "rugs",
    name: { en: "Long carpet of honour", th: "พรมทางเดินเกียรติยศ" },
    search: [...SHOW_WORDS, "red carpet", "runner", "พรมแดง"],
    size: [46, 1, 128],
    flat: true,
    build: () => redCarpet(finish.colour),
  })),
  ...inFinishes(MIXES, (m) => ({
    model: "bunting-poles",
    category: "events",
    name: { en: "Flags between poles", th: "ธงราวสามเหลี่ยม" },
    search: [...PARTY_WORDS, "bunting", "flags", "ธง"],
    size: [116, 70, 12],
    light: { radiusM: 1.4, colour: NEON.yellow },
    build: () => buntingPoles(m),
  })),
  ...inFinishes(MIXES, (m) => ({
    model: "pinata",
    category: "events",
    name: { en: "Piñata donkey", th: "ลาพินญาตา" },
    search: [...PARTY_WORDS, "sweets", "candy", "ขนม"],
    size: [72, 80, 26],
    solid: true,
    build: () => pinata(m),
  })),
];
