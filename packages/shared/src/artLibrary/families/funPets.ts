import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, LEAVES, METAL, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, WALNUT, WHITEWOOD, cloth, rgb, tone,
  wood,
} from "../materials.js";
import {
  BLUSH, CAT_COATS, CAT_SITTING_SIZE, CAT_SLEEPING_SIZE, CAT_STRETCHING_SIZE, DOG_COATS, HEDGEHOG_SIZE, NOSE, PARROTS,
  PARROT_SIZE, PUPIL, SQUIRREL_SIZE, animalGrid, catHead, catSitting, catSleeping, catStretching, coat, dogSitting,
  dogSittingSize, dogSleeping, dogSleepingSize, dogStanding, dogStandingSize, head, hedgehog, parrot, profileSkin, round,
  squirrel, type Coat, type Skin,
} from "./funAnimals.js";
import { CHERRY, GOLD, NEON, SNOW, STRAW, WATER, disc, eyes, paintAt, swatch } from "./funParts.js";
import { screenRow } from "./wallsPainting.js";

// Pets, and the things pets need. They sit still; the front of an animal shows its face.

/** Fur of a rabbit: a little darker near the floor. */
const fur =
  (c: Coat): ArtPaint =>
  (_x, y) =>
    y < 2 ? tone(c.colour, 0.93) : c.colour;

const RABBIT_COATS: readonly Coat[] = [
  coat(swatch("white", "white", "ขาว", "#fbf5ee"), "#e6d8cf", "#ffffff", "plain"),
  coat(swatch("brown", "brown", "น้ำตาล", "#c08d63"), "#9c6c48", "#f3dfc6", "plain"),
  coat(swatch("grey", "grey", "เทา", "#a9aec2"), "#858ba6", "#eef0f7", "plain"),
];

function rabbit(c: Coat): ArtGrid {
  const grid = animalGrid(18, 28, 20);
  grid
    .softBox(1, 0, 2, 16, 13, 13, 5, fur(c))
    .softBox(5, 1, 12, 8, 8, 4, 2, c.belly)
    .softBox(0, 0, 9, 5, 4, 8, 1.5, c.colour)
    .softBox(13, 0, 9, 5, 4, 8, 1.5, c.colour)
    .box(6, 0, 15, 2, 3, 3, c.belly)
    .box(10, 0, 15, 2, 3, 3, c.belly)
    .ball(9, 5, 2.4, 3, 3, 2.4, c.belly);
  grid
    .softBox(2, 8, 6, 14, 11, 9, 3, c.colour)
    .softBox(6, 9, 14, 6, 4, 2, 1, c.belly)
    .box(8, 11, 16, 2, 1, 1, NOSE)
    .box(8, 8, 15, 2, 2, 1, PAPER);
  eyes(grid, 4, 12, 12, 15, 4);
  grid.box(3, 10, 15, 2, 2, 1, BLUSH).box(13, 10, 15, 2, 2, 1, BLUSH);

  // One ear up, one folded over.
  grid
    .softBox(3, 18, 9, 4, 10, 3, 1, c.colour)
    .box(4, 19, 12, 2, 7, 1, NOSE)
    .softBox(11, 18, 9, 4, 7, 3, 1, c.colour)
    .box(12, 19, 12, 2, 4, 1, NOSE)
    .softBox(11, 21, 11, 5, 5, 4, 1, c.dark);
  return grid.bar(12, 2, 18, 16, 4, 18, 2, NEON.orange).box(15, 5, 18, 3, 3, 1, LEAVES[2]!);
}

const CAGE = [46, 40, 30] as const;
/** A running wheel that faces the viewer: a broad rim and a cross of white spokes. It is taller than wide, as the 2D view
 * makes everything upright lower. */
function runningWheel(grid: ArtGrid, x: number, y: number, z: number, radius: number, colour: Rgb): void {
  const from = (u: number, v: number) => Math.hypot(u + 0.5 - radius, (v + 0.5) * 0.78 - radius),
    size = radius * 2,
    high = Math.ceil(size / 0.78);
  grid
    .shape(x - radius, y, z, size, high, 3, (u, v) => from(u, v) <= radius && from(u, v) > radius - 2.4, colour)
    .shape(x - radius, y, z + 1, size, high, 1, (u, v) => from(u, v) <= radius - 2.4, tone(colour, 0.45));
  for (const side of [z, z + 2])
    grid
      .box(x - 1, y + 2, side, 2, high - 4, 1, SNOW)
      .box(x - radius + 2, y + high / 2 - 1, side, size - 4, 3, 1, SNOW)
      .box(x - 2, y + high / 2 - 2, side, 4, 5, 1, GOLD);
}
/** A round hamster in brown and cream with small round ears and a seed between its paws. */
function hamster(grid: ArtGrid, x: number, z: number): void {
  const fur = rgb("#cc8f55"),
    cream = rgb("#fff1d8"),
    at = [x, 10, z] as const;
  // Brown on the back and the brow, cream on the cheeks and the belly.
  head(
    grid,
    at,
    [7.6, 7, 6.4],
    (dx, dy, dz) => (dz > -1 && (dy < 0.6 || Math.abs(dx) < 1.2) && dy < 5 ? cream : fur),
    "awake",
    { apart: 3.8, up: 1.4 },
  );
  for (const side of [-1, 1]) {
    round(grid, [x + side * 6, 16.4, z - 1], [2.6, 2.8, 1.8], tone(fur, 0.8));
    round(grid, [x + side * 6, 16.4, z + 0.4], [1.6, 1.8, 1], NOSE);
    round(grid, [x + side * 3, 4, z + 5], [1.8, 1.4, 1.8], NOSE);
  }
  grid.box(x - 1, 10, z + 6, 2, 2, 1, NOSE).box(x - 1, 5, z + 6, 2, 3, 2, rgb("#6b4636"));
}
/** The wheel stands at the back of the cage, the hamster sits in front of it. */
function hamsterCage(colour: Rgb): ArtGrid {
  const [w, h, d] = CAGE,
    base = 7,
    top = h - 4,
    grid = new ArtGrid(w, h, d, 0.95);
  grid
    .roundTop(0, 0, 0, w, base, d, 3, (_x, y) => (y === base - 1 ? tone(colour, 1.2) : colour))
    .roundTop(2, 4, 2, w - 4, base, d - 4, 2, null)
    .roundTop(2, 3, 2, w - 4, 1, d - 4, 2, STRAW);
  runningWheel(grid, 13, 4, 3, 10, colour === TEAL.colour ? CORAL.colour : TEAL.colour);
  hamster(grid, 33, 19);

  // Corner posts and one bar on each long side, under a rim with a handle.
  for (const x of [0, 23, w - 2])
    for (const at of [0, d - 2]) grid.box(x, base - 1, at, 2, top - base + 1, 2, x === 23 ? METAL : colour);
  grid
    .box(0, top, 0, w, 2, 2, colour)
    .box(0, top, d - 2, w, 2, 2, colour)
    .box(0, top, 0, 2, 2, d, colour)
    .box(w - 2, top, 0, 2, 2, d, colour)
    .box(16, h - 2, 0, 14, 2, 2, colour);
  return grid;
}

const TURTLE = [30, 12, 32] as const;
/** A turtle walks toward a lettuce leaf. Its shell has one plate in the middle and six around it, between dark lines. */
function turtle(): ArtGrid {
  const grid = animalGrid(...TURTLE),
    skin = rgb("#8cc457"),
    plate = rgb("#b07a35"),
    line = rgb("#5b3a1f"),
    cx = 12,
    cz = 13;
  for (const [x, z] of [[0, 3], [17, 3], [0, 17], [17, 17]] as const)
    grid.softBox(x, 0, z, 7, 4, 7, 1.5, tone(skin, 0.86));
  grid.box(11, 1, 0, 2, 2, 4, skin).cylinder(cx, 2, cz, 11, 3, rgb("#e9cf8c"));
  round(grid, [cx, 4, cz], [10, 7.6, 10], (dx, dy, dz) => {
    const far = Math.hypot(dx, dz),
      turn = ((Math.atan2(dz, dx) / Math.PI + 1) * 3) % 1,
      isSeam = far > 5 && Math.min(turn, 1 - turn) * far < 0.9;
    if (dy < 0) return line;
    return Math.abs(far - 5) < 0.9 || isSeam ? line : far < 5 ? tone(plate, 1.3) : plate;
  });
  head(grid, [cx, 6, 23], [6.4, 5, 5], () => skin, "awake", { apart: 3.6, up: 0.6 });
  // The leaf: pale ribs in a frilly green.
  const isLeaf = (u: number, _v: number, t: number) =>
    Math.hypot((u - 5) / 5.5, (t - 3) / 3.6) <= ((u + t) % 3 ? 1 : 0.86);
  return grid.shape(19, 0, 25, 11, 2, 7, isLeaf, (_x, _y, _z, u, _v, t) =>
    t === 3 || (u + t) % 5 === 0 ? rgb("#d8efa0") : rgb("#5fb63f"),
  );
}

const DUCKS = [
  { ...swatch("yellow", "yellow", "เหลือง", "#ffd34f"), head: rgb("#ffe07a"), wing: rgb("#eda92a"), breast: rgb("#ffe07a") },
  {
    ...swatch("mallard", "green head", "หัวเขียว", "#d9cdbd"),
    head: rgb("#2f8f5b"),
    wing: rgb("#a98568"),
    breast: rgb("#8a5238"),
  },
  { ...swatch("white", "white", "ขาว", "#fdf8ee"), head: rgb("#ffffff"), wing: rgb("#ddd6e2"), breast: rgb("#ffffff") },
] as const;

const DUCK = [32, 25, 18] as const;
/** A duck stands on its webbed feet and looks to the left: a flat bill, a round breast, folded wings, a tail that turns up. */
function duck(d: (typeof DUCKS)[number]): ArtGrid {
  const grid = animalGrid(...DUCK),
    orange = rgb("#f58a2c"),
    feather = tone(d.wing, 0.72),
    mid = 9;
  for (const [x, side] of [[17, 1], [20, -1]] as const) {
    const z = mid + side * 3 - 1;
    grid.box(x, 1, z, 2, 5, 2, orange).box(x - 4, 0, z - 1, 7, 1, 4, orange);
  }
  round(grid, [19, 9.6, mid], [9.4, 5.6, 6.2], d.colour);
  for (const [x, y] of [[26, 12], [28, 14], [29, 16]] as const) round(grid, [x, y, mid], [2.4, 2.2, 3], d.wing);
  // Folded wings on both sides; two dark bars are the tips of their feathers.
  for (const side of [-1, 1])
    round(grid, [20, 11, mid + side * 5], [7.4, 4.6, 2.4], (dx) => (dx > 5 || (dx > 1.4 && dx < 3) ? feather : d.wing));
  round(grid, [11.4, 12.4, mid], [4.4, 5, 4.4], d.breast);
  if (d.id === "mallard") grid.cylinder(10.6, 15, mid, 4, 2, SNOW);
  round(grid, [10, 19.6, mid], [5.4, 5, 5], profileSkin(() => d.head, 1));
  return grid.softBox(0, 17, mid - 2, 6, 3, 4, 1, orange).box(0, 17, mid - 2, 5, 1, 4, tone(orange, 0.76));
}

/** A hen with three chicks that follow her. */
function henAndChicks(): ArtGrid {
  const grid = animalGrid(42, 25, 24),
    white = rgb("#fff4e2"),
    bill = rgb("#ffad42");
  for (const x of [8, 14]) grid.box(x, 0, 9, 2, 4, 2, bill).box(x - 1, 0, 10, 4, 1, 4, bill);
  grid.softBox(3, 3, 1, 18, 13, 15, 5, white).softBox(7, 11, 0, 10, 8, 4, 2, tone(white, 0.9));
  for (const x of [1, 20])
    grid.softBox(x, 5, 3, 3, 7, 10, 1, (_x, _y, z) => (z % 4 === 1 ? tone(rgb("#e8b98a"), 0.9) : rgb("#f0cfa4")));
  grid
    .softBox(6, 11, 6, 12, 11, 8, 3, white)
    .box(9, 21, 7, 6, 2, 5, CHERRY)
    .box(10, 23, 8, 2, 2, 3, CHERRY)
    .box(13, 23, 9, 2, 1, 2, CHERRY)
    .box(10, 14, 14, 4, 3, 3, bill)
    .box(11, 11, 14, 2, 3, 2, CHERRY);
  eyes(grid, 7, 15, 16, 14, 3);
  for (const [x, z] of [[24, 15], [33, 1], [33, 16]] as const) {
    const yellow = rgb("#ffdb5c");
    grid
      .box(x + 2, 0, z + 3, 1, 1, 2, bill)
      .box(x + 5, 0, z + 3, 1, 1, 2, bill)
      .softBox(x, 1, z, 8, 8, 7, 2, yellow)
      .box(x - 1, 3, z + 2, 1, 3, 3, tone(yellow, 0.88))
      .box(x + 8, 3, z + 2, 1, 3, 3, tone(yellow, 0.88))
      .box(x + 3, 4, z + 7, 2, 2, 1, bill)
      .box(x + 1, 5, z + 7, 1, 2, 1, PUPIL)
      .box(x + 6, 5, z + 7, 1, 2, 1, PUPIL)
      .box(x + 3, 9, z + 3, 2, 1, 1, tone(yellow, 0.86));
  }
  return grid;
}

const FROG = [26, 26, 18] as const;
/** Three tall points on a band, with a red stone in the middle. */
function smallCrown(grid: ArtGrid, x: number, y: number, z: number): void {
  grid.box(x - 5, y, z, 10, 3, 5, GOLD);
  for (const at of [x - 5, x - 1, x + 3])
    grid.box(at, y + 3, z + 1, 2, 3, 3, tone(GOLD, 1.12)).box(at, y + 6, z + 1, 2, 2, 2, tone(GOLD, 1.3));
  grid.box(x - 1, y, z + 5, 2, 2, 1, CHERRY);
}
/** A frog sits with its eyes like two balls on top of its head, a wide thin smile and a golden crown: perhaps a prince. */
function frog(): ArtGrid {
  const grid = animalGrid(...FROG),
    green = rgb("#6fbf4d"),
    dark = tone(green, 0.76),
    lips = tone(green, 0.36),
    cx = 13;
  round(grid, [cx, 5, 8], [8.4, 5.6, 7], green);
  round(grid, [cx, 4, 12], [5.4, 4, 4], rgb("#f1f8c0"));
  for (const side of [-1, 1]) {
    round(grid, [cx + side * 8.4, 3.4, 8], [3.6, 3.6, 5.4], dark);
    grid.softBox(side < 0 ? 2 : 17, 0, 13, 7, 2, 5, 2, green);
  }
  round(grid, [cx, 12, 9.4], [10, 4.8, 8], (dx, dy, dz) => {
    const smile = dx * dx * 0.05 - 1.4;
    return dz > 0 && Math.abs(dx) < 7.6 && Math.abs(dy - smile) < 0.75 ? lips : green;
  });
  for (const side of [-1, 1]) {
    const x = cx + side * 6.6;
    round(grid, [x, 17, 11], [4, 3.8, 3.8], green);
    disc(grid, x, 17, 14, 1, 3, SNOW);
    grid.box(x - 1.4, 16, 15, 3, 3, 1, PUPIL).box(x - 1.4, 18, 15, 1, 1, 1, SNOW);
  }
  smallCrown(grid, cx, 18, 4);
  return grid;
}

function catTree(colour: Rgb): ArtGrid {
  const w = 50,
    d = 38,
    grid = new ArtGrid(w, 91, d, 0.88),
    plush = cloth(colour),
    light = tone(colour, 1.2),
    rope: ArtPaint = (_x, y) => (y % 3 === 0 ? tone(STRAW, 0.74) : STRAW);
  grid.roundTop(0, 0, 0, w, 4, d, 4, (_x, y) => (y === 3 ? light : colour));
  for (const [x, z, y0, y1] of [[8, 8, 4, 72], [42, 9, 4, 50], [40, 29, 4, 26]] as const)
    grid.cylinder(x, y0, z, 3.4, y1 - y0, rope);

  // Den with a round door, platforms at three heights, a nest on top.
  grid.softBox(3, 4, 14, 26, 21, 22, 3, plush).box(6, 25, 16, 20, 1, 18, light);
  disc(grid, 16, 15, 34, 2, 8, tone(colour, 0.36));
  disc(grid, 16, 15, 35, 1, 9.4, light, { inner: 8 });
  grid.box(12, 10, 35, 2, 3, 1, NEON.yellow).box(18, 10, 35, 2, 3, 1, NEON.yellow);
  grid
    .roundTop(28, 26, 18, 22, 3, 20, 5, (_x, y) => (y === 28 ? light : colour))
    .roundTop(26, 50, 0, 24, 3, 24, 5, (_x, y) => (y === 52 ? light : colour))
    .roundTop(0, 70, 0, 28, 9, 24, 7, plush)
    .roundTop(3, 73, 3, 22, 8, 18, 6, null)
    .roundTop(3, 73, 3, 22, 1, 18, 6, CREAM.colour);

  // A cat naps in the nest, its tail hangs over the edge.
  const ginger = CAT_COATS[0]!;
  grid
    .softBox(6, 74, 4, 17, 8, 13, 4, ginger.colour)
    .bar(22, 77, 15, 27, 71, 24, 3, ginger.colour)
    .bar(27, 71, 24, 26, 62, 25, 3, ginger.dark);
  catHead(grid, [13, 80, 13], ginger, "asleep");
  grid
    .bar(37, 50, 21, 37, 38, 22, 1, SNOW)
    .softBox(35, 33, 20, 5, 5, 5, 1, CHERRY)
    .box(37, 31, 22, 1, 2, 1, SNOW)
    .cylinder(33, 29, 27, 3, 3, TEAL.colour)
    .cylinder(33, 31, 27, 2, 1, rgb("#c98748"));

  // Claw marks at the lowest post, a ball on the floor.
  for (const y of [12, 16, 20]) grid.box(38, y, 32, 3, 1, 1, tone(STRAW, 1.3));
  return grid.softBox(33, 4, 30, 5, 5, 5, 2, (x, y) => ((x + y) % 4 < 2 ? MUSTARD.colour : NAVY.colour));
}

function dogHouse(colour: Rgb): ArtGrid {
  const w = 46,
    d = 46,
    grid = new ArtGrid(w, 46, d),
    wall = 24,
    c = 23,
    planks = wood(CREAM.colour, 6, "x");
  grid
    .box(3, 0, 3, w - 6, 3, 36, WALNUT.colour)
    .box(4, 3, 4, w - 8, wall - 3, 34, (x, y, z) => (y % 6 === 2 ? tone(CREAM.colour, 0.82) : paintAt(planks, x, y, z)));
  grid.shape(
    4,
    wall,
    4,
    w - 8,
    17,
    34,
    (u, v) => Math.abs(u - 18.5) < 19 - v * 1.1,
    (_x, y) => (y % 6 === 2 ? tone(CREAM.colour, 0.82) : CREAM.colour),
  );

  // Doorway with an arch; the roof has two overlapping sides of shingles.
  grid
    .shape(13, 3, 24, 20, 20, 14, (u, v) => (v < 11 ? true : Math.hypot(u - 9.5, v - 11) < 9.6), null)
    .shape(13, 3, 24, 20, 20, 1, (u, v) => (v < 11 ? true : Math.hypot(u - 9.5, v - 11) < 9.6), tone(WALNUT.colour, 0.5))
    .box(13, 3, 25, 20, 1, 13, tone(WALNUT.colour, 0.8))
    .softBox(15, 4, 25, 16, 3, 12, 1, ROSE.colour);
  for (let i = 0; i < 22; i += 1)
    for (const side of [-1, 1]) {
      const x = side < 0 ? i : w - 2 - i,
        y = wall - 1 + Math.round(i * 0.95);
      grid.box(x, y, 0, 2, 3, 43, (_x, py, z) =>
        i % 5 === 0
          ? tone(colour, 0.76)
          : (z + (Math.floor(i / 5) % 2) * 3) % 7 === 0
            ? tone(colour, 0.84)
            : z === 42 && py >= y
              ? tone(colour, 1.12)
              : colour,
      );
    }
  grid.box(c - 2, 43, 0, 4, 3, 43, tone(colour, 1.15));

  // Bone-shaped name board and a small heart.
  grid
    .box(15, 26, 38, 16, 4, 2, SNOW)
    .softBox(12, 24, 38, 5, 5, 2, 1, SNOW)
    .softBox(12, 28, 38, 5, 5, 2, 1, SNOW)
    .softBox(29, 24, 38, 5, 5, 2, 1, SNOW)
    .softBox(29, 28, 38, 5, 5, 2, 1, SNOW)
    .box(20, 27, 40, 2, 2, 1, CHERRY)
    .box(23, 27, 40, 2, 2, 1, CHERRY)
    .box(21, 26, 40, 3, 1, 1, CHERRY);
  grid
    .softBox(33, 0, 38, 10, 5, 8, 2, TEAL.colour)
    .box(35, 4, 40, 6, 1, 4, WATER)
    .box(10, 0, 41, 8, 2, 2, SNOW)
    .box(9, 0, 40, 2, 2, 4, SNOW)
    .box(17, 0, 40, 2, 2, 4, SNOW);
  return grid;
}

/** Two bowls on a mat: brown food in one, water in the other, a paw print on both. */
function foodBowls(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(40, 9, 20, 0.88),
    food = rgb("#a4633a");
  grid.roundTop(0, 0, 1, 40, 1, 19, 3, (x, _y, z) =>
    x < 2 || x > 37 || z < 3 || z > 17 ? tone(CREAM.colour, 0.82) : CREAM.colour,
  );
  for (const cx of [11, 29])
    grid
      .cylinder(cx, 1, 10, 8, 6, (_x, y) => (y === 6 ? tone(colour, 1.2) : colour), 0, 6.6)
      .cylinder(cx, 5, 10, 5.6, 2, null)
      .box(cx - 1, 1, 17, 3, 3, 1, SNOW)
      .box(cx - 3, 4, 16, 2, 2, 1, SNOW)
      .box(cx, 5, 16, 1, 2, 2, SNOW)
      .box(cx + 2, 4, 16, 2, 2, 1, SNOW);
  grid.cylinder(29, 5, 10, 5.4, 1, WATER).box(26, 5, 7, 4, 1, 2, SNOW);
  return grid
    .cylinder(11, 5, 10, 5.4, 2, food)
    .box(8, 7, 8, 3, 1, 3, tone(food, 1.25))
    .box(12, 7, 6, 3, 1, 3, tone(food, 1.25))
    .box(11, 7, 11, 3, 2, 3, tone(food, 1.4));
}

const TOY_BASKET = [34, 19, 32] as const;
/** The curved seam of a tennis ball, as one sees it from the front and above. */
const tennisBall =
  (colour: Rgb): Skin =>
  (dx, dy, dz) =>
    Math.abs(Math.hypot(dx + 9, dy * 0.75 - dz + 6) - 10) < 1 ? SNOW : colour;
/** A bone that lies on the floor: two round knobs at each end. */
function bigBone(grid: ArtGrid, x: number, z: number, length: number): void {
  const inBone = (u: number, t: number) =>
      (u > 3 && u < length - 3 && Math.abs(t) < 2.6) ||
      [3.6, length - 3.6].some((end) => [-2.8, 2.8].some((side) => Math.hypot(u - end, t - side) < 3.5)),
    high = 4;
  // The same shape one cube further back is the dark line between the bone and what stands behind it.
  grid
    .shape(x, 0, z - 9, length, high, 16, (u, _v, t) => inBone(u + 0.5, t - 7.5), rgb("#6b4636"))
    .shape(x, 0, z - 8, length, high, 16, (u, _v, t) => inBone(u + 0.5, t - 7.5), SNOW);
}
const PAW = [" ##   ## ", " ##   ## ", "##     ##", "## ### ##", "  #####  ", " ####### ", "  #####  "];
/** Basket with a paw on its front, a tennis ball in it, and a big bone before it. */
function petToys(): ArtGrid {
  const [w, h, d] = TOY_BASKET,
    grid = new ArtGrid(w, h, d, 0.95),
    blue = rgb("#3f7fbf"),
    deep = 16;
  grid
    .roundTop(2, 0, 0, w - 4, 13, deep, 4, (_x, y) => (y > 10 ? tone(blue, 1.25) : blue))
    .roundTop(4, 3, 2, w - 8, 10, deep - 4, 3, null)
    .roundTop(4, 3, 2, w - 8, 4, deep - 4, 3, tone(blue, 0.5));
  round(grid, [w / 2, 12, 8], [7.6, 6.6, 6.6], tennisBall(rgb("#c3dc3c")));
  grid.box(w / 2 - 5, 1, deep - 1, 9, 9, 1, (_x, _y, _z, u, v) => (PAW[6 - screenRow(v)]?.[u] === "#" ? SNOW : null));
  bigBone(grid, 3, 24, 28);
  return grid;
}

const CAT_WORDS = ["cat", "kitten", "pet", "แมว", "สัตว์เลี้ยง"] as const,
  DOG_WORDS = ["dog", "puppy", "pet", "หมา", "สุนัข", "สัตว์เลี้ยง"] as const,
  PET_WORDS = ["pet", "animal", "สัตว์", "สัตว์เลี้ยง"] as const;

export const PET_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(CAT_COATS, (c) => ({
    model: "cat-sitting",
    category: "home",
    name: { en: "Sitting cat", th: "แมวนั่ง" },
    search: CAT_WORDS,
    size: CAT_SITTING_SIZE,
    small: true,
    build: () => catSitting(c),
  })),
  ...inFinishes(CAT_COATS, (c) => ({
    model: "cat-sleeping",
    category: "home",
    name: { en: "Sleeping cat", th: "แมวนอนขด" },
    search: [...CAT_WORDS, "sleep", "นอน"],
    size: CAT_SLEEPING_SIZE,
    small: true,
    build: () => catSleeping(c),
  })),
  ...inFinishes(CAT_COATS, (c) => ({
    model: "cat-stretching",
    category: "home",
    name: { en: "Stretching cat", th: "แมวบิดขี้เกียจ" },
    search: CAT_WORDS,
    size: CAT_STRETCHING_SIZE,
    small: true,
    build: () => catStretching(c),
  })),
  ...inFinishes(DOG_COATS, (c) => ({
    model: "dog-sitting",
    category: "home",
    name: { en: "Sitting dog", th: "หมานั่ง" },
    search: DOG_WORDS,
    size: dogSittingSize(c),
    solid: true,
    build: () => dogSitting(c),
  })),
  ...inFinishes(DOG_COATS, (c) => ({
    model: "dog-sleeping",
    category: "home",
    name: { en: "Sleeping dog", th: "หมานอนหลับ" },
    search: [...DOG_WORDS, "sleep", "นอน"],
    size: dogSleepingSize(c),
    solid: true,
    build: () => dogSleeping(c),
  })),
  ...inFinishes(DOG_COATS, (c) => ({
    model: "dog-standing",
    category: "home",
    name: { en: "Standing dog", th: "หมายืน" },
    search: DOG_WORDS,
    size: dogStandingSize(c),
    solid: true,
    build: () => dogStanding(c),
  })),
  ...inFinishes(RABBIT_COATS, (c) => ({
    model: "rabbit",
    category: "home",
    name: { en: "Rabbit with a carrot", th: "กระต่ายกับแครอท" },
    search: [...PET_WORDS, "bunny", "กระต่าย"],
    size: [18, 28, 20],
    small: true,
    build: () => rabbit(c),
  })),
  ...inFinishes([CORAL, TEAL, PLUM, MUSTARD], (finish) => ({
    model: "hamster-cage",
    category: "home",
    name: { en: "Hamster cage", th: "กรงหนูแฮมสเตอร์" },
    search: [...PET_WORDS, "hamster", "แฮมสเตอร์"],
    size: CAGE,
    small: true,
    solid: true,
    build: () => hamsterCage(finish.colour),
  })),
  ...inFinishes(PARROTS, (p) => ({
    model: "parrot",
    category: "home",
    name: { en: "Parrot on its perch", th: "นกแก้วบนคอน" },
    search: [...PET_WORDS, "bird", "นก", "นกแก้ว"],
    size: PARROT_SIZE,
    solid: true,
    blocks: [18, 18],
    build: () => parrot(p),
  })),
  single({
    model: "turtle",
    category: "home",
    name: { en: "Turtle", th: "เต่า" },
    search: [...PET_WORDS, "tortoise"],
    size: TURTLE,
    small: true,
    build: turtle,
  }),
  ...inFinishes(DUCKS, (d) => ({
    model: "duck",
    category: "home",
    name: { en: "Duck", th: "เป็ด" },
    search: [...PET_WORDS, "bird", "นก"],
    size: DUCK,
    small: true,
    build: () => duck(d),
  })),
  single({
    model: "hedgehog",
    category: "home",
    name: { en: "Hedgehog with an apple", th: "เม่นแคระกับแอปเปิล" },
    search: [...PET_WORDS, "เม่น"],
    size: HEDGEHOG_SIZE,
    small: true,
    build: hedgehog,
  }),
  single({
    model: "hen-chicks",
    category: "home",
    name: { en: "Hen with chicks", th: "แม่ไก่กับลูกเจี๊ยบ" },
    search: [...PET_WORDS, "chicken", "bird", "ไก่"],
    size: [42, 25, 24],
    solid: true,
    build: henAndChicks,
  }),
  single({
    model: "squirrel",
    category: "home",
    name: { en: "Squirrel with a nut", th: "กระรอกกับลูกโอ๊ก" },
    search: [...PET_WORDS, "กระรอก"],
    size: SQUIRREL_SIZE,
    small: true,
    build: squirrel,
  }),
  single({
    model: "frog-prince",
    category: "home",
    name: { en: "Frog with a crown", th: "กบสวมมงกุฎ" },
    search: [...PET_WORDS, "prince", "กบ"],
    size: FROG,
    small: true,
    build: frog,
  }),
  ...inFinishes([TEAL, ROSE, CREAM, PLUM, MOSS], (finish) => ({
    model: "cat-tree",
    category: "home",
    name: { en: "Cat tree", th: "คอนโดแมว" },
    search: [...CAT_WORDS, "climb", "scratch", "ที่ลับเล็บ"],
    size: [50, 91, 38],
    solid: true,
    build: () => catTree(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, NAVY, MUSTARD], (finish) => ({
    model: "dog-house",
    category: "home",
    name: { en: "Dog house", th: "บ้านหมา" },
    search: [...DOG_WORDS, "kennel", "บ้าน"],
    size: [46, 46, 46],
    solid: true,
    build: () => dogHouse(finish.colour),
  })),
  ...inFinishes([TEAL, CORAL, NAVY, ROSE, WHITEWOOD], (finish) => ({
    model: "pet-bowls",
    category: "home",
    name: { en: "Food and water bowls", th: "ชามอาหารและน้ำ" },
    search: [...PET_WORDS, "food", "อาหาร"],
    size: [40, 9, 20],
    small: true,
    build: () => foodBowls(finish.colour),
  })),
  single({
    model: "pet-toys",
    category: "home",
    name: { en: "Basket of pet toys", th: "ตะกร้าของเล่นสัตว์" },
    search: [...PET_WORDS, "toy", "ball", "ของเล่น"],
    size: TOY_BASKET,
    small: true,
    build: petToys,
  }),
];
