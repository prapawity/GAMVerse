import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, INK, LEAVES, METAL, MOSS, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, TEAL, WALNUT, rgb, tone, wood,
} from "../materials.js";
import {
  CHERRY, GOLD, NEON, NIGHT, SNOW, WATER, disc, eyes, gift, lathe, roundLight, sideDisc, steam, swatch, writeText,
} from "./funParts.js";
import { round, type Place } from "./funAnimals.js";
import { heart, star } from "./funParty.js";

// Decorations for the feasts of the year, winter to winter.
const SOFT_LIGHT = 0.9,
  GINGER = rgb("#c98248"),
  ICING = rgb("#fffaf2"),
  PUMPKIN = rgb("#f08a2c"),
  JADE = rgb("#4fae72");

// ---- Christmas and winter
/** Four skirts of branches; balls, lamps and a little snow sit on their edges. */
function christmasTree(colour: Rgb): ArtGrid {
  const w = 56,
    c = 28,
    grid = new ArtGrid(w, 96, w, SOFT_LIGHT),
    [dark, green, light] = [tone(LEAVES[0]!, 0.76), LEAVES[0]!, tone(LEAVES[1]!, 1.04)];
  grid
    .cylinder(c, 0, c, 8, 8, (x, y) => (y === 7 || y === 0 ? GOLD : (x >> 1) % 2 ? CHERRY : tone(CHERRY, 0.85)), 0, 9)
    .cylinder(c, 8, c, 3, 6, WALNUT.colour);
  const tiers = [[12, 25, 5], [31, 20.5, 5], [49, 16, 4], [64, 11.5, 5]] as const,
    step = 4;
  const slope = (r: number, slices: number, i: number) => r * (1 - i / (slices + 0.6)) ** 0.85;
  for (const [y, r, slices] of tiers)
    for (let i = 0; i < slices; i += 1) {
      const reach = slope(r, slices, i);
      grid.cylinder(c, y + i * step, c, reach, step, (x, yy, z) => {
        const edge = Math.hypot(x + 0.5 - c, z + 0.5 - c) > reach - 2.2,
          v = yy - y - i * step;
        if (v === 0 && (i === 0 || edge)) return i === 0 ? tone(dark, 0.86) : dark;
        return edge && v === step - 1 ? light : green;
      });
    }
  tiers.forEach(([y, r, slices], tier) => {
    const count = [11, 9, 7, 5][tier]!;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + tier * 0.7 + 0.2,
        up = i % 2,
        reach = slope(r, slices, up * 2),
        x = Math.round(c + Math.cos(angle) * reach),
        z = Math.round(c + Math.sin(angle) * reach),
        top = y + up * 8,
        k = [colour, GOLD, colour][(i + tier) % 3]!;
      if (i % 3 === 2) grid.box(x - 1, top + 1, z - 1, 2, 3, 2, NEON.yellow, ART_EFFECT.glow);
      else
        grid.box(x - 2, top, z - 2, 4, 4, 4, (px, py) =>
          px === x - 1 && py === top + 2 ? tone(k, 1.8) : py === top ? tone(k, 0.8) : k,
        );
    }
  });
  star(grid, c, 89, c - 1, 8, GOLD, 0, 3);
  star(grid, c, 89, c + 2, 5, NEON.yellow, ART_EFFECT.glow);
  return grid
    .add(gift(12, 9, 10, colour, SNOW), 2, 0, 42)
    .add(gift(10, 7, 10, CHERRY, GOLD), 40, 0, 44)
    .add(gift(9, 11, 9, NAVY.colour, GOLD), 45, 0, 30)
    .add(gift(9, 6, 8, GOLD, CHERRY), 16, 0, 47);
}

/** Three balls of snow with a scarf in the neck, a long carrot and a black hat. */
function snowman(colour: Rgb): ArtGrid {
  const c = 21,
    z = 15,
    grid = new ArtGrid(42, 64, 32, 0.97),
    coal = tone(INK, 1.1),
    blue = rgb("#cfdcf3");
  const snowball = (y: number, r: number) =>
    round(grid, [c, y, z], [r, r * 0.8, r], (dx, dy) => (dy < -r * 0.4 || dx > r * 0.72 ? blue : SNOW));
  grid.cylinder(c, 0, z, 15, 1, blue);
  snowball(11, 14);
  snowball(28, 11);
  snowball(43, 9.4);

  // Scarf, buttons, stick arms with mittens.
  grid
    .cylinder(c, 34, z, 9, 4, (x) => ((x >> 2) % 2 ? colour : tone(colour, 1.25)))
    .box(c + 3, 23, z + 9, 5, 13, 3, (_x, y) => (y < 25 ? GOLD : colour));
  for (const [y, front] of [[29, 25], [23, 24], [14, 28]] as const)
    grid.box(c - 2, y, front, 3, 3, 2, coal);
  for (const side of [-1, 1])
    grid
      .bar(c + side * 10, 28, z, c + side * 17, 36, z + 1, 2, WALNUT.colour)
      .softBox(c + side * 17 - 3, 35, z - 2, 6, 7, 6, 1.5, colour);

  // Face: eyes, a carrot that points at you, a smile of coal, rosy cheeks.
  eyes(grid, c - 5, c + 3, 43, z + 8, 4);
  grid.box(c - 2, 40, z + 7, 3, 3, 4, PUMPKIN).box(c - 1, 40, z + 11, 2, 2, 2, tone(PUMPKIN, 1.15));
  for (const [x, y] of [[-6, 38], [-3, 36], [1, 36], [4, 38]] as const)
    grid.box(c + x, y, z + 6, 2, 2, 2, coal);

  // Hat with a coloured band.
  return grid
    .cylinder(c, 50, z - 3, 8.4, 2, INK)
    .cylinder(c, 52, z - 3, 6, 11, (_x, y) => (y < 56 ? colour : INK))
    .cylinder(c, 63, z - 3, 6, 1, tone(INK, 1.3));
}

function sleigh(colour: Rgb): ArtGrid {
  const w = 84,
    d = 42,
    grid = new ArtGrid(w, 50, d, 0.86);

  // Runners curl up at the front (to the right).
  for (const z of [4, d - 7]) {
    grid.box(4, 0, z, 62, 2, 3, GOLD);
    for (let i = 0; i <= 16; i += 1) {
      const a = (i / 16) * Math.PI * 1.25;
      grid.box(Math.round(66 + Math.sin(a) * 13) - 1, Math.round(13 - Math.cos(a) * 13), z, 3, 3, 3, GOLD);
    }
    for (const x of [16, 34, 52]) grid.bar(x, 2, z + 1.5, x + 3, 11, z + 1.5, 2, GOLD);
  }
  const top = (u: number) => (u < 18 ? 34 - ((u - 4) / 14) ** 2 * 6 : u < 44 ? 18 : 18 + ((u - 44) / 16) ** 2 * 9);
  const shape = (u: number, v: number) =>
    u >= 0 && u < 62 && v >= Math.max(0, u < 8 ? (8 - u) * 0.9 : 0, u > 48 ? (u - 48) * 0.7 : 0) && v < top(u);
  for (const z of [4, d - 8])
    grid.shape(
      5,
      10,
      z,
      62,
      38,
      4,
      (u, v) => shape(u, v),
      (_x, _y, _z, u, v) =>
        !shape(u, v + 2)
          ? GOLD
          : !shape(u, v - 2) || !shape(u - 2, v) || !shape(u + 2, v)
            ? tone(colour, 0.78)
            : v === 9 && u > 12 && u < 52
              ? GOLD
              : Math.hypot(u - 30, v - 9) < 4
                ? SNOW
                : v > 11
                  ? tone(colour, 1.14)
                  : colour,
    );
  grid.shape(
    5,
    10,
    8,
    62,
    38,
    d - 16,
    (u, v) => shape(u, v) && (v < 5 || u < 9 || u > 56),
    (_x, _y, _z, u, v) => (u < 9 && v > 6 ? (v % 6 === 0 ? tone(MUSTARD.colour, 0.8) : MUSTARD.colour) : tone(colour, 0.86)),
  );
  grid.softBox(14, 15, 8, 16, 7, d - 16, 2, MUSTARD.colour);

  // Santa's sack and parcels.
  grid
    .softBox(34, 15, 10, 17, 19, 20, 5, OAK.colour)
    .softBox(38, 32, 15, 9, 3, 10, 1, CHERRY)
    .softBox(37, 34, 13, 11, 5, 13, 2, OAK.colour)
    .box(34, 21, 28, 8, 7, 3, TEAL.colour);
  grid
    .add(gift(9, 9, 9, TEAL.colour, GOLD), 40, 37, 15)
    .add(gift(11, 10, 10, SNOW, CHERRY), 45, 15, 25)
    .bar(35, 34, 26, 35, 46, 24, 2, (_x, y) => ((y >> 1) % 2 ? CHERRY : SNOW))
    .bar(35, 46, 24, 31, 46, 24, 2, CHERRY);
  for (const x of [22, 30, 38, 46]) grid.box(x, 24, d - 4, 2, 2, 1, GOLD);
  return grid
    .softBox(60, 32, 8, 3, 6, 5, 1, GOLD)
    .softBox(60, 32, d - 13, 3, 6, 5, 1, GOLD)
    .box(61, 33, 13, 1, 4, 1, NEON.yellow, ART_EFFECT.glow);
}

/** Fireplace with a fire; the stockings hang from the shelf on both sides of it. */
function stockings(colour: Rgb): ArtGrid {
  const w = 82,
    d = 24,
    shelf = 42,
    grid = new ArtGrid(w, 57, d, SOFT_LIGHT),
    brick = (x: number, y: number) => {
      const row = Math.floor(y / 4),
        at = x + (row % 2) * 5;
      return y % 4 === 0 || at % 10 === 0 ? rgb("#efd7bf") : rgb("#d57359");
    };
  grid
    .box(20, 0, 0, 42, 2, d, (x, _y, z) => (x % 10 === 9 || z % 8 === 7 ? tone(METAL, 0.8) : tone(METAL, 1.08)))
    .box(2, 0, 0, w - 4, shelf, 13, (x, y, z) => brick(z === 12 || z === 0 ? x : z, y))
    .roundTop(0, shelf, 0, w, 3, 16, 1, wood(WALNUT.colour, 9));

  // Arched opening with a dark back, logs and layered flames that lean out a little.
  grid
    .shape(26, 2, 4, 30, 32, 9, (u, v) => v < 20 || Math.hypot((u - 14.5) / 15, (v - 20) / 11) <= 1, null)
    .box(26, 2, 3, 30, 32, 1, rgb("#5b3440"));
  grid.shape(
    23,
    2,
    12,
    36,
    36,
    2,
    (u, v) => {
      const inside = v < 20 ? Math.abs(u - 17.5) < 15 : Math.hypot((u - 17.5) / 15, (v - 20) / 11) <= 1,
        outside = v < 20 ? Math.abs(u - 17.5) < 18 : Math.hypot((u - 17.5) / 18, (v - 20) / 14) <= 1;
      return outside && !inside;
    },
    (_x, y, _z, u) => ((y < 22 ? y >> 2 : u >> 2) % 2 ? CREAM.colour : tone(CREAM.colour, 0.86)),
  );
  grid
    .bar(30, 4, 8, 52, 4, 12, 5, WALNUT.colour)
    .bar(30, 4, 13, 52, 4, 8, 5, tone(WALNUT.colour, 1.25))
    .box(29, 3, 11, 2, 3, 4, HONEY.colour)
    .box(51, 3, 11, 2, 3, 4, HONEY.colour);
  const flame = (x: number, z: number, half: number, h: number, k: Rgb): void => {
    grid.shape(
      x - half,
      6,
      z,
      half * 2 + 1,
      h,
      2,
      (u, v) => Math.abs(u - half + Math.sin(v * 0.5) * 0.8) <= half * Math.sin(Math.PI * (0.32 + (v / h) * 0.68)) ** 0.8,
      k,
      ART_EFFECT.glow,
    );
  };
  flame(41, 9, 10, 22, NEON.orange);
  flame(33, 9, 5, 13, rgb("#ff7a3c"));
  flame(49, 9, 5, 12, rgb("#ff7a3c"));
  flame(41, 11, 6, 14, NEON.yellow);
  flame(41, 13, 3, 7, SNOW);
  // Each stocking has a pale cuff, a leg, and a foot that points to the right.
  [colour, GOLD, GOLD, colour].forEach((k, i) => {
    const x = [1, 11, 61, 71][i]!,
      z = 13,
      y = 15;
    grid
      .softBox(x, y, z, 9, 6, 4, 1.5, (px) => (px > x + 5 ? SNOW : k))
      .box(x, y + 4, z, 6, shelf - y - 8, 4, k)
      .box(x, y + 2, z + 3, 2, 4, 1, SNOW)
      .box(x - 1, shelf - 7, z, 8, 6, 5, SNOW);
  });
  for (const [y, z] of [[2, 18], [2, 22], [5, 20]] as const)
    grid.box(23, y, z - 2, 12, 4, 4, (x) => (x === 34 ? HONEY.colour : y > 2 ? tone(WALNUT.colour, 1.25) : WALNUT.colour));

  // Garland along the edge, candles, a snow globe and cards on the shelf.
  for (let x = 1; x < w - 4; x += 5)
    grid
      .box(x, shelf + 1 - (x % 2), 14, 5, 3, 3, LEAVES[(x >> 2) % 3]!)
      .box(x + 1, shelf + 2 - (x % 2), 17, 2, 2, 1, x % 3 ? colour : NEON.yellow, x % 3 ? 0 : ART_EFFECT.glow);
  for (const [x, h] of [[6, 9], [11, 6], [71, 8]] as const)
    grid.box(x, shelf + 3, 5, 4, h, 4, PAPER).box(x + 1, shelf + 3 + h, 6, 2, 3, 2, NEON.yellow, ART_EFFECT.glow);
  grid
    .cylinder(41, shelf + 3, 7, 5.4, 2, WALNUT.colour)
    .cylinder(41, shelf + 5, 7, 5, 7, (x, y, z) =>
      y < shelf + 7 ? SNOW : x < 39 && y > shelf + 8 && z > 7 ? SNOW : rgb("#a9dcf6"),
    )
    .cylinder(41, shelf + 12, 7, 3.6, 1, SNOW);
  return grid
    .box(22, shelf + 3, 5, 9, 8, 1, CREAM.colour)
    .box(25, shelf + 5, 6, 3, 4, 1, LEAVES[0]!)
    .box(53, shelf + 3, 5, 8, 9, 1, tone(colour, 1.2))
    .box(55, shelf + 6, 6, 4, 3, 1, SNOW);
}

const SWEETS = [CHERRY, NEON.yellow, JADE] as const;
/** Biscuit brown with white icing on every edge and a few big sweets. */
function gingerbreadHouse(): ArtGrid {
  const w = 48,
    d = 42,
    grid = new ArtGrid(w, 45, d, SOFT_LIGHT),
    c = 24,
    wall = 20,
    roof = tone(GINGER, 0.82);
  grid.roundTop(0, 0, 0, w, 3, d, 5, (_x, y) => (y === 0 ? tone(METAL, 1.1) : ICING)).box(8, 3, 8, 32, wall, 24, GINGER);
  for (const x of [8, 38]) for (const z of [8, 30]) grid.box(x, 3, z, 2, wall, 2, ICING);

  // Steep roof: a wavy line of icing along its edges, three round sweets on each side.
  for (let v = 0; v < 20; v += 1)
    grid.box(4 + v, wall + v, 4, 40 - v * 2, 2, 31, (_x, _y, z) => {
      const wave = Math.floor(z / 4) % 2,
        sweet = [11, 20, 29].findIndex((at) => Math.hypot(z - at + 0.5, (v - 10) * 1.3) < 3.4);
      return v < 2 + wave * 2 || v > 17 || z < 6 || z > 32 ? ICING : sweet >= 0 ? SWEETS[sweet]! : roof;
    });
  [8, 17, 26].forEach((z, i) => grid.softBox(c - 3, wall + 20, z, 6, 5, 6, 2, SWEETS[(i + 1) % 3]!));
  grid.shape(
    8,
    23,
    31,
    32,
    17,
    2,
    (u, v) => Math.abs(u - 15.5) < 16 - v,
    (_x, _y, _z, u, v) => (Math.abs(u - 15.5) > 12.6 - v + (Math.floor(v / 3) % 2) ? ICING : GINGER),
  );

  // Door of chocolate with a round sweet above, two lit windows on every side.
  grid
    .box(c - 6, 3, 32, 12, 15, 1, ICING)
    .box(c - 4, 3, 32, 8, 13, 2, WALNUT.colour)
    .box(c + 1, 8, 34, 2, 2, 1, GOLD);
  disc(grid, c, 28, 33, 1, 5, ICING);
  disc(grid, c, 28, 34, 1, 3.6, CHERRY);
  for (const x of [10, 31]) grid.box(x, 8, 32, 7, 9, 1, ICING).box(x + 1, 9, 32, 5, 7, 2, NEON.yellow, ART_EFFECT.glow);
  for (const x of [7, w - 8])
    for (const z of [12, 22]) grid.box(x, 8, z, 1, 9, 7, ICING).box(x, 10, z + 1, 1, 6, 5, NEON.yellow, ART_EFFECT.glow);
  grid.box(16, 8, 7, 16, 9, 1, ICING).box(17, 9, 7, 14, 7, 1, NEON.yellow, ART_EFFECT.glow);

  // Two big candy canes and two gumdrops in the snow.
  for (const [x, turn] of [[12, -1], [33, 1]] as const) {
    const striped: ArtPaint = (_x, y) => ((y >> 1) % 2 ? CHERRY : ICING);
    grid
      .box(x, 3, 37, 3, 14, 3, striped)
      .box(x + turn * 4, 13, 37, 3, 4, 3, striped)
      .box(Math.min(x, x + turn * 4), 15, 37, 7, 3, 3, CHERRY);
  }
  for (const [x, k] of [[2, JADE], [41, NEON.yellow]] as const)
    grid.softBox(x, 3, 34, 6, 5, 6, 2, k);
  return grid;
}

// ---- Halloween
/** Ribbed pumpkin; with `face` it is hollow and lit. */
function pumpkin(r: number, colour: Rgb, face: "smile" | "wow" | "none"): ArtGrid {
  const w = Math.ceil(r * 2),
    high = r * 0.76,
    grid = new ArtGrid(w, Math.ceil(high * 2) + 5, w, 0.95),
    c = w / 2,
    cut = (x: number, y: number) => {
      const dx = Math.abs(x + 0.5 - c) / r / 1.12,
        dy = ((y + 0.5 - high) / high - 0.16) / 1.15;
      if (face === "none") return false;
      const eye = dx > 0.2 && dx < 0.56 && dy > 0.12 && dy < 0.56 - Math.abs(dx - 0.38) * 1.6;
      const mouth =
        face === "wow"
          ? Math.hypot(dx / 0.24, (dy + 0.34) / 0.26) < 1
          : dy > -0.62 + dx * dx * 0.7 && dy < -0.2 + dx * 0.32 && dx < 0.64 && !(dx > 0.12 && dx < 0.28 && dy > -0.34);
      return eye || mouth;
    };
  grid.ball(c, high, c, r, high, r * 0.94, (x, y, z) => {
    if (z > c && cut(x, y)) return NEON.yellow;
    const angle = Math.atan2(z + 0.5 - c, x + 0.5 - c),
      rib = Math.cos(angle * 10);
    return rib < -0.62
      ? tone(colour, 0.76)
      : (c - x) * 0.4 + (y - high) > high * 0.35
        ? tone(colour, 1.16)
        : y < high * 0.45
          ? tone(colour, 0.88)
          : colour;
  });
  if (face !== "none")
    grid.shape(
      0,
      0,
      Math.floor(c),
      w,
      Math.ceil(high * 2),
      Math.ceil(c),
      (u, v, t) => cut(u, v) && Math.hypot((u + 0.5 - c) / r, (v + 0.5 - high) / high, (t + 0.5) / (r * 0.94)) <= 1,
      NEON.yellow,
      ART_EFFECT.glow,
    );
  return grid
    .box(Math.floor(c) - 1, Math.round(high * 2) - 1, Math.floor(c) - 1, 3, 4, 3, MOSS.colour)
    .box(Math.floor(c), Math.round(high * 2) + 2, Math.floor(c) - 1, 3, 2, 3, tone(MOSS.colour, 0.85));
}

function pumpkins(): ArtGrid {
  const grid = new ArtGrid(58, 37, 38, 0.97),
    witch = PLUM.colour;
  grid
    .add(pumpkin(14, PUMPKIN, "smile"), 11, 0, 4)
    .add(pumpkin(8.6, rgb("#ffb35c"), "wow"), 0, 0, 18)
    .add(pumpkin(8, rgb("#f3e3c0"), "none"), 38, 0, 2);

  // A small witch's hat worn at the back of the biggest one, a black cat beside.
  grid
    .cylinder(24, 21, 12, 8.6, 2, witch)
    .cylinder(24, 23, 12, 5.4, 2, NEON.orange)
    .cylinder(24, 25, 12, 5, 8, witch, 0, 2)
    .box(22, 33, 9, 6, 2, 4, witch)
    .box(26, 35, 9, 4, 2, 3, tone(witch, 1.2))
    .box(22, 23, 17, 4, 2, 1, GOLD);
  grid
    .softBox(40, 0, 22, 10, 11, 10, 3, INK)
    .softBox(39, 8, 23, 12, 10, 9, 3, INK)
    .box(39, 16, 27, 3, 4, 3, INK)
    .box(48, 16, 27, 3, 4, 3, INK)
    .box(40, 16, 30, 1, 2, 1, ROSE.colour)
    .box(49, 16, 30, 1, 2, 1, ROSE.colour)
    .box(41, 11, 31, 2, 4, 1, NEON.yellow, ART_EFFECT.glow)
    .box(47, 11, 31, 2, 4, 1, NEON.yellow, ART_EFFECT.glow)
    .box(44, 10, 32, 2, 1, 1, ROSE.colour)
    .box(42, 6, 31, 6, 2, 1, NEON.orange)
    .box(44, 5, 32, 2, 2, 1, GOLD)
    .bar(49, 1, 25, 55, 2, 24, 2, INK)
    .bar(55, 2, 24, 55, 11, 23, 2, INK);
  return grid;
}

/** From one place to another, with the thickness at both ends. */
type Limb = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number, end: number];
/** Bare, friendly-spooky tree with a lit face, an owl and hanging lanterns. */
function hauntedTree(): ArtGrid {
  const w = 76,
    grid = new ArtGrid(w, 101, 46, SOFT_LIGHT),
    bark = rgb("#7a5a78"),
    c = 37,
    z = 20,
    front = 29;
  const skin: ArtPaint = (x, _y, zz) => ((x + zz) % 8 === 0 ? tone(bark, 0.8) : bark);
  for (const [x, zz] of [[18, 14], [57, 16], [22, 35], [53, 36], [37, 4]] as const)
    grid.bar(c, 6, z, x, 2.5, zz, 5, skin);

  // The face is flat on the bark, so it stays clear from the front.
  const face: ArtPaint = (x, y, zz, u, v, t) => {
    if (zz < front - 1) return typeof skin === "function" ? skin(x, y, zz, u, v, t) : bark;
    const dx = Math.abs(x + 0.5 - c),
      mouth = 13 + (dx / 9) ** 2 * 5;
    const eye = dx > 1.6 && dx < 7.4 && y > 25 && y < 34 - Math.max(0, 5 - dx) * 0.9,
      grin = dx < 8 && y >= mouth && y < mouth + 4.6 && !(y > mouth + 2.6 && dx > 3 && dx < 5);
    if (eye) return dx > 3 && dx < 5 && y > 26 && y < 31 ? INK : NEON.orange;
    return grin
      ? NEON.orange
      : dx < 1.2 && y > 20 && y < 25
        ? tone(bark, 1.35)
        : typeof skin === "function"
          ? skin(x, y, zz, u, v, t)
          : bark;
  };
  grid
    .softBox(c - 12, 0, z - 9, 24, 12, 18, 5, skin)
    .softBox(c - 10, 5, z - 8, 20, 36, front - z + 8, 4, face)
    .softBox(c - 9, 36, z - 8, 18, 16, 15, 4, skin);

  // Branches fork, and every one grows thinner toward its end.
  const branch = (...[x0, y0, z0, x1, y1, z1, thick, end]: Limb): void => {
    for (let i = 0; i < 4; i += 1) {
      const at = (q: number) => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, z0 + (z1 - z0) * q] as const;
      grid.bar(...at(i / 4), ...at((i + 1) / 4), Math.round(thick + (end - thick) * (i / 3)), skin);
    }
  };
  for (const limb of [
    [37, 46, 19, 15, 64, 18, 8, 5], [38, 47, 20, 60, 66, 20, 8, 5], [37, 46, 19, 38, 74, 14, 8, 5], [15, 64, 18, 3, 79, 16, 4, 2],
    [15, 64, 18, 21, 84, 18, 4, 2], [60, 66, 20, 73, 80, 22, 4, 2], [60, 66, 20, 55, 88, 18, 4, 2],
    [38, 74, 14, 29, 96, 14, 4, 2], [38, 74, 14, 47, 99, 12, 4, 2], [24, 57, 19, 6, 56, 26, 4, 3], [52, 60, 20, 71, 57, 24, 4, 3],
  ] as const)
    branch(...(limb as Limb));

  // Owl, lanterns, a bat with two pointed wings, toadstools at the foot.
  const owl = rgb("#c08a5c");
  grid
    .softBox(55, 68, 18, 12, 13, 9, 3, (_x, y) => (y < 74 && y % 2 ? tone(owl, 0.8) : owl))
    .box(56, 74, 27, 4, 5, 1, SNOW)
    .box(62, 74, 27, 4, 5, 1, SNOW)
    .box(58, 75, 28, 2, 3, 1, INK)
    .box(62, 75, 28, 2, 3, 1, INK)
    .box(60, 72, 27, 2, 3, 2, NEON.orange)
    .box(55, 80, 20, 3, 3, 3, owl)
    .box(64, 80, 20, 3, 3, 3, owl);
  for (const [x, y, zz, k] of [[7, 42, 26, PUMPKIN], [69, 42, 24, PLUM.colour], [21, 47, 24, MOSS.colour]] as const)
    grid
      .box(x, y + 9, zz, 1, 6, 1, INK)
      .box(x - 4, y, zz - 4, 9, 9, 8, (px, yy) =>
        yy === y || yy === y + 8 ? INK : px === x - 4 || px === x + 4 ? tone(k, 0.8) : k,
      )
      .box(x - 2, y + 2, zz + 4, 5, 4, 1, NEON.yellow, ART_EFFECT.glow);
  grid
    .shape(
      4,
      82,
      27,
      25,
      12,
      2,
      (u, v) => {
        const out = Math.abs(u - 12),
          top = out < 2.5 ? 8 : 11 - Math.abs(out - 7) * 0.7,
          low = out < 2.5 ? 0 : 3 + Math.abs(((out - 2.5) % 5) - 2.5) * -1 + out * 0.42;
        return v <= top && v >= low;
      },
      INK,
    )
    .box(13, 89, 27, 2, 3, 2, INK)
    .box(18, 89, 27, 2, 3, 2, INK)
    .box(14, 86, 29, 2, 2, 1, NEON.yellow)
    .box(17, 86, 29, 2, 2, 1, NEON.yellow);
  for (const [x, zz, k] of [[12, 38, CHERRY], [19, 41, PLUM.colour], [60, 39, CHERRY]] as const)
    grid
      .box(x, 0, zz, 3, 4, 3, CREAM.colour)
      .box(x - 2, 4, zz - 2, 7, 2, 7, k)
      .box(x - 1, 6, zz - 1, 5, 1, 5, k)
      .box(x, 6, zz + 1, 2, 1, 2, SNOW);
  return grid;
}

function cauldron(brew: Rgb): ArtGrid {
  const w = 44,
    c = 22,
    grid = new ArtGrid(w, 54, w, 0.95),
    iron = rgb("#4b4668");
  grid.cylinder(c, 0, c, 17, 1, rgb("#6a5562"));

  // Logs and fire, three feet, a round pot with a thick lip.
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    grid.bar(
      c + Math.cos(a) * 17,
      1.5,
      c + Math.sin(a) * 17,
      c + Math.cos(a) * 5,
      4,
      c + Math.sin(a) * 5,
      4,
      i % 2 ? WALNUT.colour : tone(WALNUT.colour, 1.2),
    );
  }
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    grid.shape(
      Math.round(c + Math.cos(a) * 11) - 2,
      1,
      Math.round(c + Math.sin(a) * 11) - 1,
      5,
      9 + (i % 3) * 2,
      3,
      (u, v) => Math.abs(u - 2) <= 2.4 * (1 - v / 13),
      i % 2 ? NEON.orange : NEON.yellow,
      ART_EFFECT.glow,
    );
  }
  grid
    .ball(c, 20, c, 16.5, 12, 16.5, (x, y, z) => {
      const light = roundLight(iron, c, 20, c, 1.5);
      return y < 14 ? rgb("#8a4a4e") : typeof light === "function" ? light(x, y, z, 0, 0, 0) : iron;
    })
    .cylinder(c, 29, c, 16.5, 4, tone(iron, 1.2))
    .cylinder(c, 26, c, 13.4, 8, null)
    .cylinder(
      c,
      26,
      c,
      13.4,
      5,
      (x, _y, z) => {
        const swirl = Math.sin(Math.atan2(z - c, x - c) * 2 + Math.hypot(x - c, z - c) * 0.7);
        return swirl > 0.6 ? tone(brew, 1.4) : swirl < -0.6 ? tone(brew, 0.85) : brew;
      },
      ART_EFFECT.glow,
    );
  for (const [x, z, r] of [[16, 18, 3], [27, 15, 2.4], [25, 27, 3.4], [14, 26, 2], [31, 24, 2]] as const)
    grid.ball(x, 31, z, r, r * 0.9, r, tone(brew, 1.35), ART_EFFECT.glow);
  grid
    .box(1, 24, c - 2, 5, 3, 4, METAL)
    .box(1, 17, c - 2, 3, 8, 4, METAL)
    .box(w - 6, 24, c - 2, 5, 3, 4, METAL)
    .box(w - 4, 17, c - 2, 3, 8, 4, METAL);

  // Skull-shaped lock, wooden spoon, brew running over the lip, steam.
  grid
    .box(c - 3, 18, c + 15, 6, 5, 2, PAPER)
    .box(c - 2, 16, c + 15, 4, 2, 2, PAPER)
    .box(c - 2, 20, c + 17, 1, 2, 1, INK)
    .box(c + 1, 20, c + 17, 1, 2, 1, INK)
    .box(c + 6, 21, c + 14, 3, 11, 3, brew)
    .box(c + 6, 19, c + 15, 2, 3, 2, tone(brew, 1.3))
    .box(c - 11, 25, c + 11, 3, 8, 3, brew);
  grid.bar(26, 30, 19, 36, 50, 12, 3, HONEY.colour).softBox(34, 49, 9, 6, 5, 5, 1, HONEY.colour);
  steam(grid, 18, 36, 20, 12);
  steam(grid, 25, 40, 24, 12);
  return grid;
}

/** A ghost is a smooth sheet: a round top, a hem cut in waves, and nothing under it but its own light. */
function ghost(grid: ArtGrid, [x, y, z]: Place, r: number, high: number, colour: Rgb): void {
  const deep = r * 0.85,
    dome = r * 0.9,
    n = Math.ceil(r) + 1;
  grid.cylinder(x, 0, z, r * 0.7, 1, NEON.violet, ART_EFFECT.glow);
  grid.shape(
    Math.round(x) - n,
    y,
    Math.round(z) - n,
    n * 2,
    high,
    n * 2,
    (u, v, t) => {
      const dx = u + 0.5 - n,
        dz = t + 0.5 - n,
        up = (v & ~1) + 1 - (high - dome);
      const wide = up > 0 ? Math.sqrt(Math.max(0, 1 - (up / dome) ** 2)) : 1;
      return Math.hypot(dx / r, dz / deep) <= wide && (v >= 5 || (u + 2) % 8 < 5);
    },
    colour,
  );
  for (const side of [-1, 1])
    grid.softBox(Math.round(x + side * r) - 3, Math.round(y + high * 0.42), Math.round(z + deep * 0.3), 6, 6, 6, 2, colour);
}

function ghosts(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(54, 60, 28, 0.98);
  const face = (c: number, y: number, z: number, gap: number, mouth: number): void => {
    for (const side of [-1, 1]) {
      const x = side < 0 ? c - gap - 3 : c + gap;
      grid.box(x, y, z - 2, 3, 6, 3, INK).box(x, y + 4, z + 1, 1, 2, 1, SNOW);
    }
    grid.softBox(c - (mouth >> 1), y - mouth - 1, z - 1, mouth, mouth + 1, 2, 1, tone(PLUM.colour, 0.7));
  };
  ghost(grid, [17, 7, 14], 12, 37, colour);
  face(17, 28, 24, 2, 6);
  ghost(grid, [42, 6, 16], 8.6, 27, colour);
  face(42, 20, 23, 1, 3);

  // A pointed hat, bent to one side; a sweet basket for the small one.
  grid.cylinder(17, 42, 13, 10, 2, PLUM.colour).cylinder(17, 44, 13, 6.4, 3, NEON.orange);
  for (let i = 0; i < 13; i += 1) grid.cylinder(17 + i * i * 0.05, 47 + i, 12, 6 - i * 0.44, 1, PLUM.colour);
  return grid
    .box(47, 6, 22, 7, 7, 6, PUMPKIN)
    .box(48, 9, 27, 2, 2, 1, INK)
    .box(51, 9, 27, 2, 2, 1, INK)
    .box(47, 13, 24, 1, 4, 1, INK)
    .box(53, 13, 24, 1, 4, 1, INK)
    .box(47, 16, 24, 7, 1, 1, INK);
}

// ---- Thai festivals
/** Songkran: a big water jar with a floating bowl, one more bowl with a garland on a stool, and a water gun. */
function songkranBarrel(colour: Rgb): ArtGrid {
  const w = 60,
    d = 44,
    c = 20,
    z = 19,
    grid = new ArtGrid(w, 37, d, SOFT_LIGHT),
    clay = rgb("#cf7a4c");
  lathe(
    grid,
    c,
    0,
    z,
    34,
    4,
    (v) => 12.6 + Math.sin((v / 34) * Math.PI * 0.92) * 6.2,
    (_x, y) => (y < 2 ? tone(clay, 0.7) : y > 31 ? tone(clay, 1.2) : y > 17 && y < 22 ? GOLD : clay),
  );
  grid.cylinder(c, 26, z, 11.6, 9, null).cylinder(c, 26, z, 11.6, 5, (x, _y, pz) => {
    const r = Math.hypot(x + 0.5 - c, pz + 0.5 - z);
    return r > 8 && r < 9.4 ? SNOW : WATER;
  });
  silverBowl(grid, c, 30, z, 6);

  // Stool with a second bowl; a garland of jasmine hangs over its front edge.
  for (const x of [41, 55]) for (const pz of [6, 19]) grid.box(x, 0, pz, 3, 13, 3, HONEY.colour);
  grid.roundTop(39, 13, 4, 21, 3, 20, 3, wood(HONEY.colour, 5));
  silverBowl(grid, 49, 16, 13, 7);
  for (const [x, y] of [[44, 14], [51, 14], [44, 10], [51, 10], [46, 6], [49, 6]] as const)
    grid.box(x, y, 23, 4, 4, 3, SNOW);
  grid.box(47, 1, 23, 5, 5, 3, CHERRY);
  waterGun(grid, 24, 0, 37, colour, NEON.orange);
  return grid;
}

function silverBowl(grid: ArtGrid, x: number, y: number, z: number, r: number, fill: Rgb = WATER): void {
  const silver = tone(METAL, 1.3);
  grid
    .cylinder(x, y, z, r * 0.6, r + 1, (_x, py) => (py === y + 2 ? tone(silver, 0.76) : silver), 0, r)
    .cylinder(x, y + 3, z, r - 1.2, r, null)
    .cylinder(x, y + 3, z, r - 1.2, Math.max(1, r - 4), fill);
}

/** Plump toy water gun that lies on its side against the ground. */
function waterGun(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb, tank: Rgb): void {
  grid
    .softBox(x + 4, y + 6, z, 17, 6, 5, 1, colour)
    .box(x + 21, y + 7, z + 1, 4, 3, 3, SNOW)
    .box(x + 25, y + 8, z + 2, 1, 1, 1, WATER)
    .softBox(x + 6, y + 11, z, 11, 5, 5, 1.5, tank)
    .box(x + 8, y + 14, z + 5, 4, 1, 1, tone(tank, 1.4))
    .box(x + 3, y, z + 1, 5, 7, 3, tone(colour, 0.8))
    .box(x + 10, y + 3, z + 1, 1, 4, 3, INK)
    .box(x + 7, y + 3, z + 1, 4, 1, 3, INK)
    .box(x + 6, y + 8, z + 5, 10, 2, 1, SNOW);
}

/** Where a pole stands, from which height it shows, where it ends and the colour of its flag. */
const SAND_FLAGS = [[33, 17, 28, 60, CHERRY], [15, 28, 14, 36, TEAL.colour], [52, 28, 14, 36, PLUM.colour]] as const;

/** Sand pagodas with paper flags, built at the temple in April. */
function sandPagoda(): ArtGrid {
  const w = 66,
    d = 44,
    grid = new ArtGrid(w, 60, d, SOFT_LIGHT),
    sand = rgb("#eccb92"),
    shade = tone(sand, 0.66);
  grid.shape(0, 0, 0, 60, 2, d, (u, _v, t) => Math.hypot((u - 29.5) / 30, (t - 21.5) / 22) <= 1, tone(sand, 0.9));

  // Three clear steps, each with a dark foot and a light edge, then a smooth cone with a golden tip.
  const pagoda = (x: number, z: number, r: number, step: number): void => {
    let y = 1;
    for (const scale of [1, 0.8, 0.6]) {
      grid.cylinder(x, y, z, r * scale, step, (_x, py) => (py < y + 2 ? shade : py === y + step - 1 ? tone(sand, 1.12) : sand));
      y += step;
    }
    grid
      .cylinder(x, y, z, r * 0.42, r, tone(sand, 1.06), 0, r * 0.18)
      .cylinder(x, y + Math.floor(r), z, r * 0.22, 6, GOLD, 0, 0.8);
  };
  pagoda(29, 18, 16, 6);
  pagoda(11, 29, 9, 4);
  pagoda(48, 29, 9, 4);
  for (const [x, z, from, top, colour] of SAND_FLAGS) {
    grid.box(x, from, z, 2, top - from, 2, HONEY.colour);
    grid.shape(
      x + 2,
      top - 10,
      z,
      12,
      10,
      1,
      (u, v) => Math.abs(v - 4.5) <= 4.8 - u * 0.36,
      (_x, _y, _z, u) => (u > 2 && u < 6 ? SNOW : colour),
    );
  }

  // Small flags stick in the steps of the big one.
  for (const [x, y, z, k] of [[18, 7, 26, GOLD], [27, 7, 31, ROSE.colour], [37, 7, 28, JADE]] as const)
    grid.box(x, y, z, 1, 9, 1, HONEY.colour).box(x + 1, y + 5, z, 5, 4, 1, k);
  return grid;
}

/** Loy Krathong: a lotus of banana leaf with a candle, three sticks of incense and marigolds, on a round pond. */
function krathong(colour: Rgb): ArtGrid {
  const w = 58,
    c = 29,
    grid = new ArtGrid(w, 41, w, 0.95),
    leaf = JADE;
  grid
    .cylinder(c, 0, c, 28.6, 3, (_x, y) => (y < 1 ? tone(NAVY.colour, 0.8) : tone(NAVY.colour, 1.1)))
    .cylinder(c, 1, c, 26.6, 2, (x, _y, z) => {
      const r = Math.hypot(x + 0.5 - c, z + 0.5 - c),
        wave = Math.sin(r * 1.1 + Math.sin(Math.atan2(z - c, x - c) * 3) * 0.8);
      return r < 20 ? tone(NEON.yellow, wave > 0 ? 0.92 : 0.82) : wave > 0.72 ? SNOW : wave < -0.5 ? tone(WATER, 0.82) : WATER;
    });
  grid.cylinder(c, 3, c, 14, 4, tone(leaf, 0.8), 0, 16);

  // Two rings of folded leaves; every petal is a small pointed wedge.
  const ring = (count: number, radius: number, y: number, h: number, shift: number, paints: readonly Rgb[]): void => {
    for (let i = 0; i < count; i += 1) {
      const a = ((i + shift) / count) * Math.PI * 2;
      for (let v = 0; v < h; v += 1) {
        const half = Math.max(1, Math.round((1 - v / h) * 3.4)),
          r = radius + v * 0.42;
        const x = Math.round(c + Math.cos(a) * r),
          z = Math.round(c + Math.sin(a) * r);
        grid.box(
          x - half,
          y + v,
          z - half,
          half * 2,
          1,
          half * 2,
          v > h - 3 ? tone(paints[i % paints.length]!, 1.3) : paints[i % paints.length]!,
        );
      }
    }
  };
  ring(14, 15.6, 4, 11, 0, [leaf, tone(leaf, 0.84)]);
  ring(12, 11.4, 6, 12, 0.5, [colour, tone(colour, 1.2)]);
  grid.cylinder(c, 6, c, 11, 6, tone(leaf, 1.1));
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    grid.softBox(
      Math.round(c + Math.cos(a) * 8) - 2,
      11,
      Math.round(c + Math.sin(a) * 8) - 2,
      5,
      4,
      5,
      1.5,
      i % 3 ? NEON.orange : SNOW,
    );
  }
  grid
    .cylinder(c, 11, c, 3, 15, (x, y) => (y > 23 && x < c ? tone(NEON.yellow, 1.1) : MUSTARD.colour))
    .box(c - 1, 26, c - 1, 2, 5, 2, NEON.yellow, ART_EFFECT.glow)
    .box(c, 31, c, 1, 2, 1, NEON.orange, ART_EFFECT.glow);
  for (const [x, z] of [[c - 6, c - 2], [c + 5, c - 3], [c + 1, c - 7]] as const)
    grid
      .box(x, 12, z, 1, 24, 1, CHERRY)
      .box(x, 36, z, 1, 1, 1, NEON.orange, ART_EFFECT.glow)
      .box(x, 38, z, 2, 3, 1, SNOW, ART_EFFECT.steam);
  for (const [x, z] of [[8, 40], [48, 14], [44, 46]] as const)
    grid.cylinder(x, 3, z, 3, 1, JADE).box(x - 1, 4, z - 1, 2, 2, 2, ROSE.colour);
  return grid;
}

/** A khom loi: a tall paper tube with a soft flat top, darker ribs, an open ring below and a flame that shines through. */
function skyLantern(grid: ArtGrid, [x, y, z]: Place, r: number, high: number): void {
  const deep = r * 0.8,
    n = Math.ceil(r) + 1,
    [low, middle, top, rib] = [rgb("#fff3bd"), rgb("#ffd27a"), rgb("#ffb35c"), rgb("#e8843c")];
  const oval = (wide: number) => (u: number, _v: number, t: number) =>
    Math.hypot((u + 0.5 - n) / r, (t + 0.5 - n) / deep) <= wide;
  grid.shape(
    x - n,
    y,
    z - n,
    n * 2,
    high,
    n * 2,
    (u, v, t) => oval(v > high - 4 ? 0.98 - (v - high + 4) * 0.07 : 0.9 + Math.floor((v / high) * 3) * 0.04)(u, v, t),
    (px, _y, pz, _u, v) => {
      const dx = px + 0.5 - x,
        dz = pz + 0.5 - z,
        side = Math.min(Math.abs(dx), Math.abs(dz)),
        up = v / high;
      if (up < 0.5 && side < 3.4 * (1 - up * 2) + 0.4 && up > 0.12) return SNOW;
      if (up < 0.9 && Math.abs(Math.cos(Math.atan2(dz / deep, dx / r) * 4)) < 0.17) return rib;
      return up < 0.34 ? low : up < 0.72 ? middle : top;
    },
    ART_EFFECT.glow,
  );
  grid.shape(x - n, y - 2, z - n, n * 2, 2, n * 2, (u, v, t) => oval(0.9)(u, v, t) && !oval(0.7)(u, v, t), WALNUT.colour);
}

/** Paper sky lanterns rising from a mat; the lowest one is just being let go. */
function skyLanterns(): ArtGrid {
  const grid = new ArtGrid(62, 90, 34, 0.98);
  skyLantern(grid, [16, 12, 17], 11, 26);
  skyLantern(grid, [46, 36, 15], 10, 24);
  skyLantern(grid, [21, 68, 14], 9, 22);
  for (const [x, z, top] of [[16, 26, 10], [46, 23, 34], [21, 21, 66]] as const)
    grid.box(x, 2, z, 1, top - 2, 1, tone(PAPER, 0.92));
  return grid.roundTop(3, 0, 3, 56, 2, 28, 5, (x, _y, z) => (Math.min(x - 3, 58 - x, z - 3, 30 - z) < 2 ? GOLD : PLUM.colour));
}

// ---- New Year
/** Big sign with bulbs, a clock at two minutes to twelve and rockets on both sides. */
function newYearSign(colour: Rgb): ArtGrid {
  const w = 112,
    d = 24,
    grid = new ArtGrid(w, 88, d, 0.86);
  for (const x of [22, w - 28]) grid.box(x, 0, 4, 6, 24, 6, INK).box(x - 3, 0, 1, 12, 3, 20, INK);
  grid.softBox(8, 20, 4, w - 16, 34, 9, 2, NIGHT).box(11, 23, 12, w - 22, 28, 2, colour);
  writeText(grid, "HAPPY", 37, 38, 13, SNOW, { wide: 2, effect: ART_EFFECT.glow });
  writeText(grid, "NEW YEAR", 22, 25, 13, NEON.yellow, { wide: 2, effect: ART_EFFECT.glow });
  for (let x = 9; x < w - 9; x += 6)
    for (const y of [21, 52]) grid.box(x, y, 13, 2, 2, 1, (x / 3) % 2 ? NEON.white : NEON.pink, ART_EFFECT.glow);
  for (let y = 27; y < 50; y += 6)
    for (const x of [9, w - 11]) grid.box(x, y, 13, 2, 2, 1, y % 4 ? NEON.white : NEON.pink, ART_EFFECT.glow);

  // The back is a painted night sky between two battens.
  grid
    .box(12, 24, 3, w - 24, 26, 1, tone(NIGHT, 1.35))
    .box(8, 30, 2, w - 16, 3, 2, WALNUT.colour)
    .box(8, 42, 2, w - 16, 3, 2, WALNUT.colour);
  for (const [x, y, r] of [[24, 37, 5], [44, 37, 3], [68, 37, 3], [88, 37, 5]] as const)
    star(grid, x, y, 2, r, GOLD);

  // The clock crowns the sign.
  const c = w / 2;
  disc(grid, c, 71, 4, 8, 17.4, GOLD);
  disc(grid, c, 71, 12, 1, 14.6, SNOW);
  disc(grid, c, 71, 3, 1, 14, tone(GOLD, 0.8));
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    grid.box(
      Math.round(c + Math.sin(a) * 12.4) - 1,
      Math.round(71 + Math.cos(a) * 12.4) - 1,
      13,
      2,
      2,
      1,
      i % 3 ? tone(colour, 0.9) : CHERRY,
    );
  }
  grid
    .bar(c, 71, 14, c - 2, 81, 14, 2, INK)
    .bar(c, 71, 14, c - 1, 78, 14, 3, INK)
    .box(c - 2, 69, 14, 4, 4, 2, CHERRY);

  // Rockets and bursts of gold.
  for (const [x, k] of [[12, CHERRY], [w - 13, TEAL.colour]] as const) {
    grid
      .box(x, 0, 14, 2, 34, 2, HONEY.colour)
      .cylinder(x + 1, 30, 15, 4, 18, (_x, y) => (y % 6 < 2 ? GOLD : k))
      .cylinder(x + 1, 48, 15, 5, 7, NEON.yellow, 0, 0.7)
      .box(x - 4, 0, 10, 10, 3, 10, WALNUT.colour);
  }
  for (const [x, y, k] of [[22, 72, NEON.pink], [w - 22, 74, NEON.cyan]] as const)
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      for (const r of [4, 8, 11])
        grid.box(
          Math.round(x + Math.cos(a) * r) - 1,
          Math.round(y + Math.sin(a) * r) - 1,
          7,
          2,
          2,
          2,
          r === 8 ? NEON.yellow : k,
          ART_EFFECT.glow,
        );
    }
  for (const x of [22, w - 22]) grid.box(x - 1, 53, 7, 2, 20, 2, tone(GOLD, 0.8));
  return grid;
}

/** Three red lanterns with gold on a carved stand. */
function chineseLanterns(): ArtGrid {
  const w = 72,
    grid = new ArtGrid(w, 78, 26, 0.95),
    red = rgb("#e0343c"),
    frame = rgb("#8e2f35");
  for (const x of [3, w - 7])
    grid
      .box(x, 0, 11, 4, 74, 4, frame)
      .box(x - 2, 0, 4, 8, 3, 18, tone(frame, 0.85))
      .box(x - 1, 3, 8, 6, 5, 10, frame)
      .box(x - 1, 74, 10, 6, 4, 6, GOLD);
  grid
    .box(0, 67, 11, w, 4, 4, (x) => (x % 12 < 2 ? GOLD : frame))
    .box(7, 59, 12, w - 14, 8, 2, (x, y) => ((x + y) % 6 < 1 || (x - y + 60) % 6 < 1 || y === 59 ? GOLD : tone(frame, 0.85)));
  for (const x of [0, w - 5]) grid.box(x, 69, 10, 5, 4, 6, GOLD);
  const lantern = (x: number, y: number, r: number, z = 13): void => {
    const high = Math.round(r * 0.8);
    lathe(
      grid,
      x,
      y - high,
      z,
      high * 2,
      3,
      (v) => r * Math.sqrt(1 - ((v - high) / (high + 1.5)) ** 2),
      (px, py, pz) => {
        const rib = Math.cos(Math.atan2(pz + 0.5 - z, px + 0.5 - x) * 8);
        return rib < -0.6 ? tone(red, 0.78) : py > y ? tone(red, 1.2) : red;
      },
      ART_EFFECT.glow,
    );
    grid
      .cylinder(x, y + high - 1, z, r * 0.5, 3, GOLD)
      .cylinder(x, y - high - 2, z, r * 0.5, 3, GOLD)
      .box(x - 1, y + high + 1, z - 1, 2, Math.max(1, 67 - y - high), 2, frame)
      .box(x - 2, y - high - 8, z - 2, 4, 6, 4, (px) => (px % 2 ? GOLD : red))
      .box(x - 1, y - high - 11, z - 1, 2, 3, 2, tone(GOLD, 0.8));

    // A lucky diamond in gold.
    grid.shape(
      x - 4,
      y - 4,
      z + Math.round(r) - 2,
      9,
      9,
      3,
      (u, v) => {
        const n = Math.abs(u - 4) + Math.abs(v - 4);
        return n < 4.6 && (n > 2.6 || n < 1.4);
      },
      GOLD,
    );
  };
  lantern(36, 42, 12);
  lantern(16, 34, 8.6);
  lantern(56, 34, 8.6);

  // Firecrackers, oranges on a plate, a red envelope.
  for (const x of [26, 46])
    for (let i = 0; i < 5; i += 1)
      grid
        .box(x - 1, 52 - i * 4 + 2, 14, 1, 3, 2, red)
        .box(x + 1, 50 - i * 4 + 2, 14, 1, 3, 2, red)
        .box(x, 49 - i * 4 + 4, 14, 1, 4, 1, GOLD);
  grid.cylinder(36, 0, 14, 8, 4, frame, 0, 10).cylinder(36, 4, 14, 10, 1, GOLD);
  for (const [x, y, z] of [[31, 5, 11], [36, 5, 16], [41, 5, 11], [36, 10, 12]] as const)
    grid.softBox(x - 3, y, z - 3, 6, 6, 6, 2, PUMPKIN).box(x - 1, y + 6, z - 1, 2, 1, 2, LEAVES[1]!);
  return grid;
}

/** The head of a dancing lion on a stand: horn, mirror, big lashes, open mouth and a beard. */
function lionHead(colour: Rgb): ArtGrid {
  const w = 54,
    c = 27,
    grid = new ArtGrid(w, 64, 38, 0.97),
    fur = SNOW,
    trim = tone(colour, 0.72);
  grid.cylinder(c, 0, 16, 13, 3, WALNUT.colour).cylinder(c, 3, 16, 3, 14, WALNUT.colour);

  // Back of the head, then brow, cheeks and jaws in front of it.
  grid
    .softBox(8, 22, 4, 38, 30, 22, 9, (_x, _y, z) => (z % 8 < 2 ? tone(colour, 0.8) : colour))
    .softBox(6, 22, 14, 42, 10, 18, 4, colour)
    .softBox(9, 12, 14, 36, 7, 19, 3, tone(colour, 0.92));
  grid
    .box(11, 19, 14, 32, 4, 17, rgb("#7c2334"))
    .box(16, 18, 18, 22, 2, 15, ROSE.colour)
    .box(12, 21, 31, 30, 2, 2, (x) => (x % 5 === 1 ? null : SNOW))
    .box(12, 18, 32, 30, 2, 1, (x) => (x % 5 === 3 ? null : SNOW));
  for (let x = 6; x < 48; x += 4) grid.softBox(x, 28, 30, 5, 5, 4, 1.5, fur);
  for (let x = 9; x < 45; x += 4) grid.softBox(x, 8 - (x % 3), 29, 4, 8, 4, 1, fur);

  // Nose, eyes with lids and lashes, brows, forehead mirror, horn.
  grid
    .softBox(20, 30, 30, 14, 9, 7, 2.5, GOLD)
    .box(22, 32, 37, 3, 2, 1, trim)
    .box(29, 32, 37, 3, 2, 1, trim)
    .box(23, 36, 36, 8, 1, 1, SNOW);
  for (const x of [15, 39]) {
    const inner = x < c ? 1 : -1;
    disc(grid, x, 41, 24, 5, 8, GOLD);
    disc(grid, x, 41, 28, 2, 7, SNOW);
    disc(grid, x + inner, 41, 30, 1, 4.4, INK);
    grid
      .box(x + inner - 3, 42, 31, 3, 3, 1, SNOW)
      .box(x + inner + 1, 39, 31, 1, 1, 1, SNOW)
      .softBox(x - 7, 49, 23, 14, 3, 6, 1, JADE)
      .box(x - 6, 48, 28, 12, 1, 2, INK)
      .softBox(x - 6, 52, 23, 12, 3, 4, 1, fur);
  }
  disc(grid, c, 48, 27, 2, 5, GOLD);
  disc(grid, c, 48, 29, 1, 3.4, rgb("#cdefff"));
  grid
    .box(c - 2, 49, 30, 2, 2, 1, SNOW)
    .softBox(c - 3, 53, 12, 7, 8, 8, 2, JADE)
    .softBox(c - 2, 58, 13, 5, 6, 6, 1.5, GOLD);
  for (const x of [2, 44])
    grid
      .softBox(x, 38, 10, 8, 14, 5, 2, colour)
      .box(x + 2, 41, 15, 4, 8, 1, GOLD)
      .softBox(x, 50, 9, 8, 4, 7, 1.5, fur);

  // Pompoms, and the first folds of the cloth behind.
  for (const [x, y, z, k] of [[10, 53, 12, CHERRY], [40, 53, 12, CHERRY], [4, 32, 24, GOLD], [46, 32, 24, GOLD]] as const)
    grid.softBox(x - 1, y, z, 6, 5, 6, 2, k);
  for (let i = 0; i < 4; i += 1) grid.softBox(10 + i, 18 - i * 4, 3 - Math.min(3, i), 34 - i * 2, 9, 8, 2, i % 2 ? GOLD : colour);
  return grid;
}

// ---- Spring and school
/** Two garlands of round roses rise from one box and meet as a big heart; people stand in front of it. */
function valentineArch(colour: Rgb): ArtGrid {
  const w = 92,
    c = w / 2,
    grid = new ArtGrid(w, 95, 22, 0.95),
    deep = tone(colour, 0.76),
    count = 32;
  grid.softBox(c - 20, 0, 2, 40, 9, 18, 2, SNOW).box(c - 18, 6, 1, 36, 2, 20, GOLD);
  const place = (q: number) => {
    const t = -Math.PI + q * Math.PI * 2;
    return [
      c + 16 * Math.sin(t) ** 3 * 2.5,
      55 + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 3.05,
    ] as const;
  };

  // A green stem carries the roses; leaves look out between them.
  for (let i = 0; i < count * 1.5; i += 1) {
    const [x, y] = place((i + 0.5) / (count * 1.5));
    grid.box(Math.round(x) - 3, Math.max(5, Math.round(y) - 3), 8, 6, 6, 5, LEAVES[1]!);
  }
  for (let i = 0; i < count; i += 1) {
    const [x, y] = place((i + 0.5) / count);
    if (y > 10) rose(grid, x, y, 12, i % 3 ? 3.5 : 4.5, [colour, SNOW, deep][i % 3]!);
  }
  heart(grid, c - 9, 46, 10, 18, CHERRY, 3);
  return grid.box(c - 1, 62, 11, 2, 14, 1, GOLD);
}

/** A round rose with a dark heart and one lighter ring of petals. */
function rose(grid: ArtGrid, x: number, y: number, z: number, r: number, colour: Rgb): void {
  const size = Math.round(r * 2),
    middle = (size - 1) / 2,
    dark = tone(colour, 0.66),
    light = tone(colour, 1.2);
  grid.softBox(
    Math.round(x - r),
    Math.round(y - r),
    Math.round(z - r),
    size,
    size,
    size,
    Math.round(r * 0.8),
    (_x, _y, _z, u, v, w) => {
      const from =
        w === size - 1 || w === 0 ? Math.hypot(u - middle, v - middle) : v === size - 1 ? Math.hypot(u - middle, w - middle) : 9;
      return from < 1.5 ? dark : from < 2.6 ? light : colour;
    },
  );
}

/** Painted egg: every pattern is different. */
function egg(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb, pattern: number, r = 4): void {
  grid.ball(x, y + r * 1.2, z, r, r * 1.22, r, (px, py) => {
    const v = py - y,
      u = Math.round(px - x + 20);
    return pattern === 0
      ? v % 4 < 1
        ? SNOW
        : colour
      : pattern === 1
        ? v > 3 && v < 7
          ? SNOW
          : colour
        : pattern === 2
          ? Math.abs((u % 4) - 1.5) + (v % 4) < 2 && v > 2 && v < 8
            ? NEON.yellow
            : colour
          : v > 3 && v < 7
            ? u % 2
              ? SNOW
              : GOLD
            : colour;
  });
}

function easterBasket(colour: Rgb): ArtGrid {
  const w = 48,
    d = 36,
    grid = new ArtGrid(w, 40, d, 0.92),
    c = 22;
  grid
    .cylinder(
      c,
      0,
      15,
      12,
      12,
      (x, y, z) => ((Math.round(Math.atan2(z - 15, x - c) * 8) + (y >> 1)) % 2 ? HONEY.colour : tone(HONEY.colour, 0.8)),
      0,
      15,
    )
    .cylinder(c, 11, 15, 15.6, 3, (x, _y, z) => ((x + z) % 4 < 2 ? tone(HONEY.colour, 1.16) : HONEY.colour))
    .cylinder(c, 6, 15, 13, 8, null)
    .cylinder(c, 6, 15, 13, 5, LEAVES[1]!);
  for (let i = 0; i <= 26; i += 1) {
    const a = (i / 26) * Math.PI;
    grid.box(Math.round(c - Math.cos(a) * 14.4) - 1, 12 + Math.round(Math.sin(a) * 25), 14, 3, 3, 3, i % 4 < 2 ? colour : SNOW);
  }
  egg(grid, 14, 9, 20, ROSE.colour, 0, 5);
  egg(grid, 24, 9, 22, TEAL.colour, 1, 5);
  egg(grid, 16, 10, 10, PLUM.colour, 2, 5);

  // A chick just hatched and a rabbit's ears behind.
  grid
    .softBox(24, 11, 8, 10, 10, 9, 3, rgb("#ffd84d"))
    .box(26, 17, 17, 1, 2, 1, INK)
    .box(31, 17, 17, 1, 2, 1, INK)
    .box(28, 15, 17, 2, 2, 2, PUMPKIN)
    .box(25, 20, 9, 8, 3, 7, SNOW)
    .box(28, 23, 11, 3, 1, 3, CREAM.colour);
  grid
    .box(c - 5, 9, 29, 4, 5, 3, colour)
    .box(c + 2, 9, 29, 4, 5, 3, colour)
    .box(c - 1, 10, 29, 3, 3, 4, tone(colour, 0.8));
  egg(grid, 41, 0, 25, CORAL.colour, 1);
  egg(grid, 34, 0, 31, rgb("#8fc4f0"), 3);
  egg(grid, 6, 0, 30, JADE, 2);
  return grid;
}

/** A tall pile of books with a cap on top, a diploma, flowers and a proud owl. */
function graduation(colour: Rgb): ArtGrid {
  const w = 60,
    d = 40,
    grid = new ArtGrid(w, 36, d, 0.88);
  [
    [4, 0, 5, 34, 7, 26, colour], [6, 7, 7, 30, 6, 24, CHERRY], [3, 13, 6, 32, 7, 24, TEAL.colour],
    [7, 20, 8, 27, 5, 22, MUSTARD.colour],
  ].forEach(([x, y, z, bw, h, bd, k]) =>
    grid
      .box(x!, y!, z!, bw!, h!, bd!, (px, _py, pz, _u, v) =>
        v === 0 || v === h! - 1 || (pz === z! + bd! - 1 && px < x! + 3) || px < x! + 1 ? k! : v % 2 ? PAPER : tone(PAPER, 0.86),
      )
      .box(x!, y!, z! + bd! - 1, bw!, h!, 1, (px) => (px === x! + 5 || px === x! + bw! - 6 ? GOLD : k!)),
  );

  // The cap: a skull band and the board, turned so that a corner looks at you.
  grid
    .cylinder(21, 25, 19, 9, 7, NIGHT)
    .cylinder(21, 26, 19, 9.2, 2, GOLD)
    .shape(
      3,
      32,
      1,
      36,
      2,
      36,
      (u, _v, t) => Math.abs(u - 17.5) + Math.abs(t - 17.5) <= 17.6,
      (_x, _y, _z, u, _v, t) => {
        const n = Math.abs(u - 17.5) + Math.abs(t - 17.5);
        return n > 16 ? tone(NIGHT, 1.5) : n > 13 && n < 14.6 ? colour : NIGHT;
      },
    )
    .box(20, 34, 18, 3, 2, 3, GOLD)
    .bar(21, 34, 20, 31, 34, 25, 1.4, GOLD)
    .bar(31, 34, 25, 31, 24, 27, 1.4, GOLD)
    .box(30, 19, 26, 3, 6, 3, (x) => (x % 2 ? GOLD : tone(GOLD, 0.8)));
  sideDisc(grid, 5, 3.5, 35, 24, 3.4, (x) => (x > 14 && x < 19 ? CHERRY : x < 6 || x > 27 ? tone(PAPER, 0.8) : PAPER));
  grid.box(15, 2, 38, 5, 4, 2, CHERRY).box(13, 1, 38, 2, 3, 1, CHERRY).box(20, 1, 38, 2, 3, 1, CHERRY);

  // The owl stands in front: big round eyes, a pale belly, two tufts of feathers.
  const brown = rgb("#b9834f"),
    owlX = 49,
    owlZ = 28;
  round(grid, [owlX, 9, owlZ - 1], [9, 11, 7.4], brown);
  round(grid, [owlX, 7, owlZ + 4], [5.6, 7, 3.6], CREAM.colour);
  for (const side of [-1, 1]) {
    round(grid, [owlX + side * 9, 9, owlZ], [2, 6, 4.4], tone(brown, 0.76));
    grid.shape(owlX + side * 6 - 2, 18, owlZ - 5, 4, 8, 4, (u, v) => Math.abs(u - 1.5) < 2.6 - v * 0.3, tone(brown, 0.76));
    disc(grid, owlX + side * 4, 16, owlZ + 4, 4, 4.4, SNOW);
    grid.box(owlX + side * 4 - 1, 15, owlZ + 8, 3, 4, 1, INK);
    grid.box(owlX + side * 4 - 2, 0, owlZ + 4, 4, 2, 5, PUMPKIN);
  }
  return grid.box(owlX - 1, 11, owlZ + 6, 3, 4, 3, PUMPKIN);
}

const YULE = ["christmas", "winter", "xmas", "คริสต์มาส", "ฤดูหนาว"] as const,
  SPOOKY = ["halloween", "spooky", "october", "ฮาโลวีน"] as const,
  THAI = ["thai", "festival", "ไทย", "เทศกาล"] as const,
  LUNAR = ["chinese new year", "lunar", "festival", "ตรุษจีน", "เทศกาล"] as const;
const RED = swatch("red", "red", "แดง", "#e04a4f"),
  PINK = swatch("pink", "pink", "ชมพู", "#f58aa8");

export const SEASON_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([RED, TEAL, PINK, swatch("blue", "blue", "ฟ้า", "#6aaee8")], (finish) => ({
    model: "christmas-tree",
    category: "events",
    name: { en: "Christmas tree with lights", th: "ต้นคริสต์มาสประดับไฟ" },
    search: [...YULE, "tree", "presents", "ต้นสน"],
    size: [56, 96, 56],
    solid: true,
    blocks: [22, 22],
    light: { radiusM: 2.6, colour: NEON.yellow },
    build: () => christmasTree(finish.colour),
  })),
  ...inFinishes([RED, TEAL, PLUM, MUSTARD], (finish) => ({
    model: "snowman",
    category: "events",
    name: { en: "Snowman", th: "ตุ๊กตาหิมะ" },
    search: [...YULE, "snow", "หิมะ"],
    size: [42, 64, 32],
    solid: true,
    build: () => snowman(finish.colour),
  })),
  ...inFinishes([RED, NAVY, MOSS, PLUM], (finish) => ({
    model: "sleigh",
    category: "events",
    name: { en: "Sleigh full of presents", th: "รถเลื่อนขนของขวัญ" },
    search: [...YULE, "sledge", "santa", "ซานตา"],
    size: [84, 50, 42],
    solid: true,
    light: { radiusM: 1, colour: NEON.yellow },
    build: () => sleigh(finish.colour),
  })),
  ...inFinishes([RED, TEAL, PLUM, MOSS], (finish) => ({
    model: "stockings-fireplace",
    category: "events",
    name: { en: "Fireplace with stockings", th: "เตาผิงแขวนถุงเท้าของขวัญ" },
    search: [...YULE, "stocking", "fireplace", "ถุงเท้า", "เตาผิง"],
    size: [82, 57, 24],
    solid: true,
    light: { radiusM: 3, colour: NEON.orange },
    build: () => stockings(finish.colour),
  })),
  single({
    model: "gingerbread-house",
    category: "events",
    name: { en: "Gingerbread house", th: "บ้านขนมปังขิง" },
    search: [...YULE, "candy", "sweets", "ขนม", "บ้าน"],
    size: [48, 45, 42],
    solid: true,
    light: { radiusM: 1.2, colour: NEON.yellow },
    build: gingerbreadHouse,
  }),
  single({
    model: "halloween-pumpkins",
    category: "events",
    name: { en: "Lit pumpkins and a black cat", th: "ฟักทองฮาโลวีนกับแมวดำ" },
    search: [...SPOOKY, "pumpkin", "lantern", "ฟักทอง"],
    size: [58, 37, 38],
    solid: true,
    light: { radiusM: 1.6, colour: NEON.orange },
    build: pumpkins,
  }),
  single({
    model: "haunted-tree",
    category: "events",
    name: { en: "Friendly haunted tree", th: "ต้นไม้ผีใจดี" },
    search: [...SPOOKY, "tree", "owl", "ต้นไม้", "ผี"],
    size: [76, 101, 46],
    solid: true,
    blocks: [20, 18],
    light: { radiusM: 2, colour: NEON.orange },
    build: hauntedTree,
  }),
  ...inFinishes(
    [swatch("green", "green", "เขียว", "#7be05a"), swatch("violet", "violet", "ม่วง", "#b67bff"), PINK],
    (finish) => ({
      model: "cauldron",
      category: "events",
      name: { en: "Bubbling cauldron", th: "หม้อปรุงยาแม่มด" },
      search: [...SPOOKY, "witch", "potion", "แม่มด", "หม้อ"],
      size: [44, 54, 44],
      solid: true,
      light: { radiusM: 2, colour: finish.colour },
      build: () => cauldron(finish.colour),
    }),
  ),
  ...inFinishes(
    [
      swatch("white", "white", "ขาว", "#f6f4ff"),
      swatch("mint", "mint", "เขียวมินต์", "#c9f5df"),
      swatch("lilac", "lilac", "ม่วงอ่อน", "#ddceff"),
    ],
    (finish) => ({
      model: "ghost-pair",
      category: "events",
      name: { en: "Two little ghosts", th: "ผีน้อยสองตัว" },
      search: [...SPOOKY, "ghost", "ผี"],
      size: [54, 60, 28],
      solid: true,
      light: { radiusM: 1.2, colour: NEON.violet },
      build: () => ghosts(finish.colour),
    }),
  ),
  ...inFinishes([swatch("blue", "blue", "ฟ้า", "#3f9fe8"), swatch("green", "green", "เขียว", "#57c26a"), PINK], (finish) => ({
    model: "songkran-water",
    category: "events",
    name: { en: "Songkran water jar with bowls and water guns", th: "โอ่งน้ำสงกรานต์พร้อมขันและปืนฉีดน้ำ" },
    search: [...THAI, "songkran", "water", "april", "สงกรานต์", "ปืนฉีดน้ำ", "ขัน"],
    size: [60, 37, 44],
    solid: true,
    build: () => songkranBarrel(finish.colour),
  })),
  single({
    model: "sand-pagoda",
    category: "events",
    name: { en: "Sand pagodas with flags", th: "เจดีย์ทรายปักธง" },
    search: [...THAI, "songkran", "temple", "sand", "สงกรานต์", "เจดีย์", "ทราย"],
    size: [66, 60, 44],
    solid: true,
    build: sandPagoda,
  }),
  ...inFinishes([PINK, swatch("violet", "violet", "ม่วง", "#9b72d8"), swatch("gold", "gold", "ทอง", "#f2b53c")], (finish) => ({
    model: "krathong",
    category: "events",
    name: { en: "Krathong on the water", th: "กระทงลอยน้ำ" },
    search: [...THAI, "loy krathong", "candle", "lotus", "ลอยกระทง", "กระทง"],
    size: [58, 41, 58],
    solid: true,
    light: { radiusM: 2, colour: NEON.yellow },
    build: () => krathong(finish.colour),
  })),
  single({
    model: "sky-lanterns",
    category: "events",
    name: { en: "Rising sky lanterns", th: "โคมลอย" },
    search: [...THAI, "lantern", "yi peng", "ยี่เป็ง", "โคม"],
    size: [62, 90, 34],
    solid: true,
    light: { radiusM: 3, colour: NEON.orange },
    build: skyLanterns,
  }),
  ...inFinishes([NAVY, PLUM, RED], (finish) => ({
    model: "new-year-sign",
    category: "events",
    name: { en: "New Year countdown sign", th: "ป้ายนับถอยหลังปีใหม่" },
    search: ["new year", "countdown", "fireworks", "clock", "ปีใหม่", "เคาต์ดาวน์", "นับถอยหลัง"],
    size: [112, 88, 24],
    solid: true,
    light: { radiusM: 3, colour: NEON.yellow },
    build: () => newYearSign(finish.colour),
  })),
  single({
    model: "chinese-lanterns",
    category: "events",
    name: { en: "Red lantern stand", th: "ชุดโคมแดงตรุษจีน" },
    search: [...LUNAR, "lantern", "orange", "โคมแดง", "ส้ม"],
    size: [72, 78, 26],
    solid: true,
    light: { radiusM: 2.6, colour: NEON.orange },
    build: chineseLanterns,
  }),
  ...inFinishes([RED, swatch("gold", "gold", "ทอง", "#f0ae35"), swatch("jade", "jade", "หยก", "#3fae7c"), PINK], (finish) => ({
    model: "lion-head",
    category: "events",
    name: { en: "Dancing lion head", th: "หัวสิงโตเชิด" },
    search: [...LUNAR, "lion dance", "เชิดสิงโต", "สิงโต"],
    size: [54, 64, 38],
    solid: true,
    build: () => lionHead(finish.colour),
  })),
  ...inFinishes([PINK, RED, swatch("peach", "peach", "พีช", "#ffb08a")], (finish) => ({
    model: "valentine-arch",
    category: "events",
    name: { en: "Heart arch of roses", th: "ซุ้มกุหลาบรูปหัวใจ" },
    search: ["valentine", "love", "wedding", "roses", "วาเลนไทน์", "ความรัก", "แต่งงาน", "กุหลาบ"],
    size: [92, 95, 22],
    solid: true,
    blocks: [40, 18],
    build: () => valentineArch(finish.colour),
  })),
  ...inFinishes([PINK, TEAL, MUSTARD], (finish) => ({
    model: "easter-basket",
    category: "events",
    name: { en: "Basket of painted eggs", th: "ตะกร้าไข่อีสเตอร์" },
    search: ["easter", "eggs", "spring", "chick", "อีสเตอร์", "ไข่", "ลูกเจี๊ยบ"],
    size: [48, 40, 36],
    solid: true,
    build: () => easterBasket(finish.colour),
  })),
  ...inFinishes([NAVY, PLUM, MOSS, CORAL], (finish) => ({
    model: "graduation-set",
    category: "events",
    name: { en: "Graduation books, cap and owl", th: "ชุดฉลองรับปริญญา" },
    search: ["graduation", "school", "diploma", "cap", "รับปริญญา", "เรียนจบ", "นกฮูก"],
    size: [60, 36, 40],
    solid: true,
    build: () => graduation(finish.colour),
  })),
];
