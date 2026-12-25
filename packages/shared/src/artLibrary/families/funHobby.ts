import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { mixRgb, type Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  BIRCH, CORAL, CREAM, HONEY, INK, LEAVES, METAL, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, TEAL, WALNUT, WHITEWOOD, WOODS, rgb,
  tone, wood,
} from "../materials.js";
import { mug } from "../smallThings.js";
import { catSitting, type Coat } from "./funAnimals.js";
import {
  BALL_FLATNESS, BRASS, CHERRY, GOLD, NEON, NIGHT, PLASTIC, SNOW, WATER, disc, sideDisc, swatch, type Swatch,
} from "./funParts.js";
import { Painting } from "./wallsPainting.js";

// Hobbies, science and things to look at.
const SAND = rgb("#ecd29a"),
  DEEP = rgb("#3796d1"),
  SHALLOW = rgb("#86dcf2"),
  CORAL_PINK = rgb("#ff8fa3");
type Fish = readonly [x: number, y: number, size: number, colour: Rgb, facing: 1 | -1];

/** A fish painted on the glass: body, tail, fin stripe and eye. Null where the water shows. */
function fishAt(fish: readonly Fish[], u: number, v: number): Rgb | null {
  for (const [x, y, size, colour, facing] of fish) {
    const along = (u - x) * facing,
      up = v - y;
    if ((along / size) ** 2 + (up / (size * 0.62)) ** 2 <= 1)
      return along > size * 0.4 && along < size * 0.8 && up > -0.5 && up < 1.5
        ? INK
        : Math.abs(along) < 1
          ? SNOW
          : up > size * 0.2
            ? tone(colour, 1.2)
            : colour;
    if (along < -size * 0.7 && along > -size - 3 && Math.abs(up) <= (-along - size * 0.7) * 0.9 + 0.5) return tone(colour, 0.9);
  }
  return null;
}

const TANK = { width: 72, low: 20, high: 48, depth: 26 } as const;
const TANK_FISH: readonly Fish[] = [
  [14, 17, 6, NEON.orange, 1], [34, 18, 5.6, MUSTARD.colour, -1], [55, 15, 6.4, CORAL_PINK, -1],
];

/** The world behind the glass, from any side: sand, reeds, a rock arch and three big fish. */
function tankView(u: number, v: number, wide: number): Rgb {
  const x = wide < 40 ? u + 20 : u,
    floor = 3 + Math.round(Math.sin(x / 6) * 1.2);
  if (v < floor) return SAND;
  const fish = fishAt(TANK_FISH, x, v);
  if (fish) return fish;
  const arch = Math.hypot((x - 42) / 1.15, v - 2);
  if (arch < 10 && arch > 5) return arch > 8 ? rgb("#b7b3cc") : rgb("#a09dba");
  for (const [at, high, bend] of [[4, 19, 0], [25, 13, 2], [64, 21, 1], [69, 15, 2]] as const)
    if (v < high && Math.abs(x - at - Math.sin(v / 2.6 + bend) * 1.4) < 1.6) return LEAVES[1]!;
  return v > 20 ? SHALLOW : v > 10 ? mixRgb(DEEP, SHALLOW, 0.5) : DEEP;
}

function aquariumLarge(colour: Rgb): ArtGrid {
  const { width: w, low, high, depth: d } = TANK,
    grid = new ArtGrid(w, 53, d),
    light = tone(colour, 1.12),
    dark = tone(colour, 0.74);
  grid
    .box(1, 0, 1, w - 2, 3, d - 3, dark)
    .box(0, 3, 0, w, low - 3, d - 1, wood(colour, 8))
    .box(0, low - 2, 0, w, 2, d, light);
  for (let door = 0; door < 4; door += 1)
    grid.box(2 + door * 17, 4, d - 1, 16, low - 8, 1, (_x, _y, _z, u, v) =>
      u === 0 || v === 0 || u === 15 || v === low - 9 ? dark : u === (door % 2 ? 2 : 13) && v > 4 && v < 8 ? GOLD : light,
    );

  // The glass: every side of the block carries its own view, edges are brighter.
  grid.box(
    1,
    low,
    1,
    w - 2,
    high - low,
    d - 3,
    (x, y, z) => {
      const front = z === 1 || z === d - 3,
        side = x === 1 || x === w - 2;
      if (!front && !side) return DEEP;
      if (front && side) return rgb("#e2fbff");
      return front ? tankView(x - 1, y - low, w) : tankView(z - 1, y - low, d);
    },
    ART_EFFECT.glow,
  );

  // Half of the lid is open: the water's surface shows, with ripples and one curious fish.
  grid.box(
    3,
    high - 1,
    3,
    w - 6,
    1,
    d - 7,
    (x, _y, z) => (Math.hypot((x - 58) / 2, z - 11) < 3 ? NEON.orange : z % 7 === 0 && x % 14 < 5 ? SNOW : SHALLOW),
    ART_EFFECT.glow,
  );
  grid
    .box(0, high, 0, w, 3, 2, colour)
    .box(0, high, d - 3, w, 3, 2, colour)
    .box(0, high, 0, 2, 3, d - 1, colour)
    .box(w - 2, high, 0, 2, 3, d - 1, colour)
    .box(2, high, 2, 44, 4, d - 5, (_x, y) => (y === high + 3 ? light : colour))
    .box(6, high + 4, 9, 34, 1, 5, (x) => (x % 4 === 0 ? dark : tone(colour, 0.9)));
  return grid
    .box(50, high + 2, 4, 5, 3, 5, MUSTARD.colour)
    .box(51, high + 4, 5, 3, 1, 3, CHERRY)
    .box(w - 6, high, d - 5, 2, 2, 5, METAL);
}

const BOWL = { wide: 32, high: 30, deep: 18 } as const;
/** One big goldfish, in rows of the 2D view: b body, l light back, d fins, w and k the eye. */
const GOLDFISH = [
  "      ddd       ",
  "    llllll   dd ",
  "  lllbbbbbb dddd",
  " bwkbbbbbbbbddd ",
  " bkkbbbbbbbbdd  ",
  " bbbbbbbbbbbddd ",
  "   bbbbbbb  dddd",
  "     dd      dd ",
];
/** What the bowl holds: gravel, and water up to a white line. */
function bowlView(): Painting {
  const { wide, high } = BOWL,
    waterLine = 24;
  return new Painting(wide, high)
    .fill(rgb("#d9f3fb"))
    .rect(0, 0, wide, waterLine, rgb("#58b6e4"))
    .rect(0, waterLine, wide, 2, SNOW)
    .rect(0, 0, wide, 6, (x) => ((x >> 1) % 3 === 0 ? tone(SAND, 0.8) : SAND));
}
/** The same with a plant and the fish: only on the glass, not all the way through the water. */
function bowlFront(fishColour: Rgb): Painting {
  return bowlView()
    .path(
      [[25, 5], [27, 11], [25, 16], [27, 20]],
      LEAVES[0]!,
      2,
    )
    .stamp(6, 10, GOLDFISH, {
      b: fishColour,
      l: tone(fishColour, 1.2),
      d: tone(fishColour, 0.76),
      w: SNOW,
      k: INK,
    });
}
/** The bowl with two flat sides that everybody knows: a wide rim on top and one fish that swims past the glass. */
function fishBowl(fishColour: Rgb): ArtGrid {
  const { wide, high, deep } = BOWL,
    grid = new ArtGrid(wide, high, deep, 0.97),
    [cx, cy, cz] = [wide / 2, 14.6, deep / 2],
    inside = bowlView(),
    front = bowlFront(fishColour);
  for (let z = 0; z < deep; z += 1) {
    // The edges between the flat sides and the round wall are soft.
    const fromSide = Math.min(z, deep - 1 - z),
      view = fromSide < 2 ? front : inside,
      radius = 15.8 - (fromSide === 0 ? 1.6 : fromSide === 1 ? 0.6 : 0);
    grid.shape(
      0,
      0,
      z,
      wide,
      high - 3,
      1,
      (u, v) => Math.hypot(u + 0.5 - cx, (v + 0.5 - cy) * 1.06) <= radius,
      (x, y) => view.at(z < cz ? wide - 1 - x : x, y),
      ART_EFFECT.glow,
    );
  }
  const opening = (radius: number) => (u: number, _v: number, t: number) =>
    Math.hypot(u + 0.5 - cx, (t + 0.5 - cz) * 1.3) <= radius;
  return grid
    .shape(0, high - 4, 0, wide, 4, deep, opening(11.6), SNOW)
    .shape(0, high - 4, 0, wide, 4, deep, opening(9.4), null)
    .shape(0, high - 4, 0, wide, 1, deep, opening(9.4), SHALLOW, ART_EFFECT.glow);
}

function telescope(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(36, 60, 36),
    c = 17;
  for (const [x, z] of [[3, 32], [33, 30], [15, 3]] as const)
    grid
      .bar(c, 32, 18, x, 1, z, 3, wood(HONEY.colour, 9))
      .box(x - 2, 0, z - 2, 4, 2, 4, INK)
      .bar(c, 18, 18, (c + x) / 2, 17, (18 + z) / 2, 1, BRASS);
  grid
    .cylinder(c, 30, 18, 4, 4, BRASS)
    .box(c - 2, 33, 16, 4, 5, 4, INK)
    .cylinder(c, 17, 18, 5, 2, HONEY.colour);

  // The tube points up to the sky, over the viewer's right shoulder.
  const from = [6, 35, 9] as const,
    to = [30, 52, 27] as const;
  const at = (q: number) => from.map((value, i) => value + (to[i]! - value) * q) as [number, number, number];
  const tube = (a: number, b: number, thick: number, paint: Rgb) => grid.bar(...at(a), ...at(b), thick, paint);
  tube(-0.2, 0.05, 3, INK);
  tube(0, 0.12, 5, BRASS);
  tube(0.12, 0.8, 7, colour);
  tube(0.42, 0.46, 8, BRASS);
  tube(0.8, 1, 9, tone(colour, 0.85));
  tube(0.98, 1.02, 9, BRASS);
  const [ex, ey, ez] = at(1.02);
  grid.ball(ex + 0.6, ey + 4.6, ez + 2.6, 3.4, 3.4, 2.6, rgb("#bfeaff"));
  grid.bar(13, 47, 12, 20, 52, 18, 2, INK).box(11, 46, 10, 3, 3, 3, BRASS);
  return grid.box(22, 0, 10, 12, 2, 9, (_x, _y, _z, u, _v, w) =>
    u === 5 ? tone(PAPER, 0.8) : (u * 3 + w * 5) % 11 === 0 ? GOLD : NAVY.colour,
  );
}

type EaselPicture = (u: number, v: number) => Rgb;
const sunsetPainting: EaselPicture = (u, v) => {
  const sun = Math.hypot(u - 15, v - 14),
    hill = 9 + Math.sin(u / 4) * 2.4;
  if (v < 5) return u % 5 === 2 && v > 2 ? GOLD : (u + v) % 6 < 2 ? rgb("#5aa86a") : rgb("#6fbf72");
  if (v < hill) return v > hill - 2 ? rgb("#6f86c9") : rgb("#5a6bb0");
  if (sun < 5) return NEON.yellow;
  return sun < 8 ? rgb("#ffc27a") : v > 19 ? rgb("#f58aa8") : rgb("#ffa27a");
};
const catPainting: EaselPicture = (u, v) => {
  const x = u - 14.5,
    head = Math.hypot(x / 1.15, v - 11) < 7.4,
    ear = v > 14 && v < 21 - Math.abs(Math.abs(x) - 6) * 2 && Math.abs(x) > 3;
  if (v > 10 && v < 14 && Math.abs(Math.abs(x) - 3.5) < 1.2) return INK;
  if (v > 7 && v < 10 && Math.abs(x) < 1.2) return CORAL_PINK;
  if (v === 7 && Math.abs(Math.abs(x) - 1.5) < 1.2) return INK;
  if (head || ear) return Math.abs(x) < 1.4 && v > 14 ? rgb("#d97a35") : v < 9 && Math.abs(x) < 4 ? PAPER : rgb("#f0a04e");
  return (Math.floor(u / 3) + Math.floor(v / 3)) % 2 ? rgb("#9adbd0") : rgb("#86cfc4");
};
const flowerPainting: EaselPicture = (u, v) => {
  for (const [x, y, colour] of [
    [9, 17, CORAL.colour], [18, 19, GOLD], [15, 13, ROSE.colour], [22, 13, PLUM.colour], [6, 11, NEON.yellow],
  ] as const) {
    const r = Math.hypot(u - x, v - y);
    if (r < 1.6) return SNOW;
    if (r < 3.8) return colour;
  }
  if (v < 8 && Math.abs(u - 14.5) < 5 - Math.abs(v - 4) * 0.5) return TEAL.colour;
  if (v < 16 && v > 6 && (Math.abs(u - 14 - (v - 7) * 0.4) < 1 || Math.abs(u - 14 + (v - 7) * 0.6) < 1 || Math.abs(u - 14.5) < 1))
    return LEAVES[1]!;
  return v < 3 ? rgb("#c98748") : u % 6 < 3 ? rgb("#fff0d2") : rgb("#ffe5bf");
};

function easel(painting: EaselPicture): ArtGrid {
  const grid = new ArtGrid(40, 61, 32, 0.92),
    frame = HONEY.colour,
    legs = wood(HONEY.colour, 9, "y");

  // A splattered cloth protects the floor.
  grid.shape(
    0,
    0,
    2,
    40,
    1,
    30,
    (u, _v, t) => !((u < 2 || u > 37) && (t < 2 || t > 27)),
    (x, _y, z) => {
      const splash = [[6, 7], [33, 8], [22, 26]].findIndex(([sx, sz]) => Math.hypot(x - sx!, z - sz!) < 2.4);
      return splash < 0 ? CREAM.colour : [CHERRY, GOLD, TEAL.colour][splash]!;
    },
  );
  for (const [x0, x1] of [[17, 5], [22, 34]] as const)
    grid.bar(x0, 58, 9, x1, 1, 17, 3, legs);
  grid.bar(20, 56, 8, 20, 1, 1, 3, legs).box(18, 2, 9, 4, 56, 3, legs).box(9, 13, 14, 23, 3, 3, frame);
  grid
    .box(3, 18, 14, 34, 2, 6, tone(frame, 1.1))
    .box(3, 20, 19, 34, 1, 1, tone(frame, 0.9))
    .box(5, 20, 14, 30, 27, 2, tone(PAPER, 0.94))
    .box(5, 20, 16, 30, 27, 1, (_x, _y, _z, u, v) => painting(u, v))
    .box(17, 47, 11, 6, 4, 5, frame);
  grid.box(4, 19, 12, 32, 29, 2, (x, y) =>
    x < 7 || x > 32 || y < 22 || y > 44 || x === 19 || x === 20 ? BIRCH.colour : tone(PAPER, 0.88),
  );

  // Paints on the shelf, a palette and a jar of brushes on the floor.
  [CHERRY, GOLD, TEAL.colour, NAVY.colour].forEach((c, i) => grid.box(7 + i * 4, 20, 17, 2, 2, 2, c));
  grid.bar(26, 20, 18, 33, 21, 18, 1, WALNUT.colour).box(25, 20, 18, 2, 1, 1, CHERRY);
  grid.shape(
    2,
    1,
    21,
    15,
    1,
    10,
    (u, _v, t) => Math.hypot((u - 7) / 7.4, (t - 4.5) / 5) <= 1 && Math.hypot(u - 11, t - 6.5) > 1.4,
    HONEY.colour,
  );
  [
    [4, 23], [8, 22], [12, 23], [4, 27], [8, 27],
  ].forEach(([x, z], i) => grid.box(x!, 2, z!, 2, 1, 2, [CHERRY, GOLD, SNOW, NAVY.colour, TEAL.colour][i]!));
  grid.cylinder(31, 1, 26, 3.4, 6, rgb("#a9dcf2"), 0, 3.8);
  for (const [dx, dz, c] of [[-1, 0, CHERRY], [1, 1, NAVY.colour], [2, -1, GOLD]] as const)
    grid.bar(31, 5, 26, 31 + dx * 2, 13, 26 + dz * 2, 1, WALNUT.colour).box(30 + dx * 2, 13, 26 + dz * 2, 2, 3, 2, c);
  return grid;
}

const CLAY = rgb("#cf8259");

function potteryWheel(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(44, 37, 38),
    cx = 18,
    cz = 18,
    basin = 18;
  for (const [x, z] of [[4, 5], [28, 5], [4, 28], [28, 28]] as const)
    grid.box(x, 0, z, 4, 12, 4, wood(tone(colour, 0.85), 9, "y"));
  grid
    .roundTop(1, 10, 1, 34, basin - 10, 35, 5, wood(colour, 8))
    .roundTop(0, basin - 1, 0, 36, 5, 37, 6, (_x, y) => (y > basin + 2 ? tone(PLASTIC, 1.02) : tone(PLASTIC, 0.92)))
    .roundTop(2, basin + 1, 2, 32, 4, 33, 5, null)
    .roundTop(2, basin, 2, 32, 1, 33, 5, tone(PLASTIC, 0.85));
  grid.cylinder(cx, basin + 1, cz, 10.4, 2, (x, _y, z) =>
    Math.floor(Math.hypot(x + 0.5 - cx, z + 0.5 - cz)) % 3 === 2 ? tone(METAL, 0.88) : METAL,
  );

  // The vase is still wet: rings from the fingers, a shiny side, an open mouth.
  const radius = (v: number) =>
    v < 2 ? 5 : v < 10 ? 5 + Math.sin(((v - 2) / 8) * Math.PI) * 3 : v < 13 ? 4.2 : 4.2 + (v - 12) * 0.7;
  for (let v = 0; v < 16; v += 1)
    grid.cylinder(cx, basin + 3 + v, cz, radius(v), 1, (x) =>
      tone(CLAY, (v % 3 === 0 ? 0.9 : 1) * (x < cx - 3 ? 1.16 : x > cx + 3 ? 0.88 : 1)),
    );
  grid.cylinder(cx, basin + 16, cz, 4.6, 3, null).cylinder(cx, basin + 15, cz, 4.4, 1, tone(CLAY, 0.55));
  grid
    .softBox(3, basin + 1, 26, 8, 5, 8, 2, rgb("#8ecae6"))
    .box(5, basin + 5, 28, 4, 1, 4, WATER)
    .box(25, basin + 1, 28, 7, 3, 5, GOLD)
    .box(24, basin + 1, 5, 7, 5, 6, CLAY)
    .box(25, basin + 6, 6, 5, 1, 4, tone(CLAY, 1.15));

  // Finished bowls dry on a stool beside it, and the pedal waits on the floor.
  grid.box(8, 0, 32, 8, 2, 6, INK).box(9, 2, 33, 6, 1, 4, METAL);
  grid
    .box(37, 0, 14, 7, 11, 2, tone(colour, 0.8))
    .box(37, 0, 26, 7, 11, 2, tone(colour, 0.8))
    .box(36, 11, 12, 8, 2, 18, colour)
    .cylinder(40, 13, 16.5, 3, 4, TEAL.colour, 0, 3.8)
    .cylinder(40, 16, 16.5, 2.6, 1, tone(TEAL.colour, 0.6))
    .cylinder(40, 13, 25, 2.6, 8, CORAL.colour, 0, 2)
    .cylinder(40, 20, 25, 1.4, 1, tone(CORAL.colour, 0.6));
  return grid;
}

function sewingTable(colour: Rgb): ArtGrid {
  const top = 22,
    w = 60,
    d = 30,
    grid = new ArtGrid(w, 44, d),
    iron = tone(INK, 1.1),
    fabric = ROSE.colour;

  // Cast iron legs with a wheel and a treadle, as grandmother had.
  for (const x of [5, w - 8])
    grid
      .bar(x + 1.5, 0, 4, x + 1.5, top - 3, 13, 3, iron)
      .bar(x + 1.5, 0, 24, x + 1.5, top - 3, 15, 3, iron)
      .box(x, 0, 2, 3, 2, 26, iron)
      .box(x, 9, 9, 3, 2, 11, GOLD);
  grid.box(8, 7, 8, w - 16, 2, 2, iron).box(18, 3, 12, 24, 2, 12, (x, _y, z) => ((x + z) % 4 === 0 ? tone(INK, 0.7) : iron));
  disc(grid, 44, 11, 9, 2, 7, iron, { inner: 5 });
  grid.box(38, 10, 9, 12, 2, 1, iron).box(43, 5, 9, 2, 12, 1, iron);
  grid
    .roundTop(0, top - 3, 0, w, 3, d, 2, wood(colour, 8))
    .box(4, top - 9, 3, 13, 6, d - 5, colour)
    .box(5, top - 8, d - 2, 11, 5, 1, tone(colour, 1.12))
    .box(9, top - 6, d - 1, 3, 2, 1, GOLD);

  // The machine: arm, head with needle, hand wheel, golden flowers.
  const body = TEAL.colour,
    banded: ArtPaint = (_x, y) => (y === top + 13 || y === top + 14 ? GOLD : body);
  grid
    .roundTop(20, top, 9, 28, 3, 11, 2, tone(body, 0.8))
    .softBox(38, top + 2, 10, 9, 15, 9, 2, body)
    .softBox(22, top + 11, 10, 24, 7, 9, 2, banded)
    .softBox(21, top + 6, 10, 8, 10, 9, 2, body)
    .box(24, top + 3, 14, 2, 4, 2, METAL)
    .box(23, top + 3, 13, 4, 1, 5, METAL);
  sideDisc(grid, 47, top + 13, 14, 3, 5, (_x, y, z) =>
    Math.hypot(y + 0.5 - top - 13, z + 0.5 - 14) < 1.6 ? GOLD : tone(INK, 1.2),
  );
  grid.box(32, top + 18, 14, 2, 3, 2, METAL).box(31, top + 19, 13, 4, 3, 4, CHERRY);

  // A flowered cloth runs under the needle and hangs over the front edge.
  const cloth: ArtPaint = (x, y, z) => ((x % 6 === 2 || x % 6 === 3) && (z + y) % 6 < 2 ? SNOW : fabric);
  grid
    .box(18, top, 16, 16, 1, 14, cloth)
    .box(18, top + 3, 12, 14, 1, 6, cloth)
    .box(18, top + 1, 17, 14, 2, 2, cloth)
    .box(18, top - 13, d - 1, 16, 14, 1, cloth)
    .box(18, top - 14, d - 1, 16, 1, 1, SNOW);
  [CHERRY, GOLD, NAVY.colour, PLUM.colour].forEach((c, i) =>
    grid.cylinder(5 + (i % 2) * 6, top, 6 + Math.floor(i / 2) * 7, 2, 5, (_x, y) =>
      y === top || y === top + 4 ? BIRCH.colour : c,
    ),
  );
  grid
    .ball(54, top + 2, 24, 4, 3, 4, CHERRY)
    .box(53, top + 4, 22, 1, 3, 1, SNOW)
    .box(55, top + 4, 24, 1, 3, 1, GOLD)
    .box(52, top + 4, 25, 1, 2, 1, rgb("#8ecae6"));
  return grid
    .bar(39, top, 24, 46, top, 28, 1, METAL)
    .bar(39, top, 28, 46, top, 24, 1, METAL)
    .box(36, top, 23, 4, 1, 2, CORAL.colour)
    .box(36, top, 27, 4, 1, 2, CORAL.colour);
}

function workbench(colour: Rgb): ArtGrid {
  const w = 76,
    d = 32,
    top = 24,
    grid = new ArtGrid(w, 72, d),
    board = rgb("#7fc4b8"),
    dark = tone(colour, 0.78);
  for (const x of [2, w - 9]) for (const z of [3, d - 9]) grid.box(x, 0, z, 7, top - 4, 6, wood(dark, 9, "y"));
  grid
    .box(4, 5, 5, w - 8, 3, d - 10, wood(dark, 6))
    .box(0, top - 4, 0, w, 4, d, wood(colour, 8))
    .box(46, top - 11, 5, 20, 7, d - 8, colour)
    .box(47, top - 10, d - 3, 18, 5, 1, tone(colour, 1.12))
    .box(54, top - 8, d - 2, 4, 2, 1, INK);

  // Peg board with the outlines of the tools; one hook is empty.
  grid.box(2, top, 0, w - 4, 40, 3, (x, y) =>
    x < 5 || x > w - 6 || y < top + 3 || y > top + 36
      ? wood2(colour, x, y)
      : x % 4 === 1 && y % 4 === 1
        ? tone(board, 0.7)
        : board,
  );
  hammer(grid, 10, top + 11);
  saw(grid, 20, top + 23);
  wrench(grid, 47, top + 12);
  for (const [x, c] of [[57, CHERRY], [62, MUSTARD.colour], [67, NAVY.colour]] as const)
    grid.box(x, top + 24, 3, 3, 8, 3, c).box(x + 1, top + 12, 4, 1, 12, 1, METAL);
  grid
    .shape(22, top + 9, 3, 16, 10, 1, (u, v) => Math.abs(u - 7.5) + v < 10 && Math.abs(u - 7.5) + v > 7, METAL)
    .box(28, top + 19, 3, 4, 2, 2, INK);

  // Shelf over the board, with jars of screws.
  grid.box(0, top + 38, 0, w, 2, 8, tone(colour, 1.1));
  [GOLD, METAL, CORAL.colour, TEAL.colour].forEach((c, i) =>
    grid
      .box(8 + i * 9, top + 40, 1, 6, 6, 6, (_x, y) => (y < top + 43 ? c : rgb("#dff5ff")))
      .box(8 + i * 9, top + 46, 1, 6, 2, 6, INK),
  );
  grid
    .box(48, top + 40, 1, 20, 3, 6, CHERRY)
    .box(50, top + 43, 1, 16, 3, 6, MUSTARD.colour)
    .box(50, top + 43, 6, 16, 3, 1, (_x, y) => (y === top + 44 ? PAPER : MUSTARD.colour));

  // On the bench: a vice with a plank, shavings, a tool box, a drill and a pencil.
  grid
    .box(4, top, 18, 9, 6, 10, tone(NAVY.colour, 1.05))
    .box(4, top + 6, 18, 9, 2, 3, METAL)
    .box(4, top + 6, 25, 9, 2, 3, METAL)
    .box(7, top + 2, 28, 3, 3, 4, METAL)
    .box(4, top + 3, 31, 9, 1, 1, METAL);
  grid.box(2, top + 6, 21, 32, 3, 4, wood(BIRCH.colour, 9)).box(32, top + 6, 21, 2, 3, 4, tone(BIRCH.colour, 0.85));
  for (const [x, z] of [[18, 26], [22, 28], [26, 25], [30, 28], [16, 29], [36, 26]] as const)
    grid.box(x, top, z, 3, 1, 2, rgb("#ffe3b0")).box(x + 2, top + 1, z, 1, 1, 1, rgb("#ffe3b0"));
  grid
    .box(48, top, 14, 20, 9, 11, (_x, _y, _z, u, v) =>
      v === 5 ? tone(CHERRY, 0.7) : u < 2 || u > 17 ? tone(CHERRY, 0.86) : CHERRY,
    )
    .box(52, top + 9, 18, 2, 3, 2, INK)
    .box(62, top + 9, 18, 2, 3, 2, INK)
    .box(52, top + 11, 18, 12, 2, 2, INK)
    .box(56, top + 5, 25, 4, 3, 1, METAL);
  grid
    .box(38, top, 10, 5, 3, 7, MUSTARD.colour)
    .box(39, top + 3, 13, 3, 5, 4, MUSTARD.colour)
    .box(38, top + 6, 8, 5, 4, 10, MUSTARD.colour)
    .box(39, top + 7, 18, 3, 2, 3, INK)
    .box(40, top + 8, 21, 1, 1, 4, METAL);
  return grid
    .bar(38, top, 28, 45, top, 26, 1, GOLD)
    .cylinder(20, 8, 15, 6, 8, rgb("#8ecae6"))
    .cylinder(20, 16, 15, 5, 1, SNOW)
    .box(32, 8, 9, 14, 8, 13, wood(OAK.colour, 4))
    .box(34, 14, 10, 10, 4, 10, BIRCH.colour);
}

const wood2 = (colour: Rgb, x: number, y: number): Rgb => ((x + y) % 7 === 0 ? tone(colour, 0.92) : colour);
const hammer = (grid: ArtGrid, x: number, y: number) =>
  grid
    .box(x + 3, y, 3, 3, 17, 2, HONEY.colour)
    .box(x, y + 15, 3, 9, 5, 4, METAL)
    .box(x, y + 15, 3, 2, 5, 4, tone(METAL, 0.8))
    .box(x + 3, y, 3, 3, 6, 3, CHERRY);
const saw = (grid: ArtGrid, x: number, y: number) =>
  grid
    .shape(x + 6, y, 3, 18, 7, 1, (u, v) => v >= u * 0.16 && !(v < u * 0.16 + 1 && u % 2), PLASTIC)
    .box(x, y - 1, 3, 7, 9, 3, HONEY.colour)
    .box(x + 2, y + 2, 3, 3, 3, 3, null);
const wrench = (grid: ArtGrid, x: number, y: number) =>
  grid
    .box(x + 1, y + 3, 3, 3, 16, 2, tone(METAL, 1.1))
    .box(x - 1, y + 18, 3, 7, 6, 2, tone(METAL, 1.1))
    .box(x + 1, y + 21, 3, 3, 3, 2, null)
    .box(x - 1, y - 1, 3, 7, 5, 2, tone(METAL, 1.1))
    .box(x + 1, y + 1, 3, 3, 2, 2, null);

function robot(colour: Rgb): ArtGrid {
  const w = 36,
    d = 26,
    grid = new ArtGrid(w, 52, d),
    light = tone(colour, 1.22),
    dark = tone(colour, 0.76);

  // Two tracks, a round belly with a lit heart, a big friendly head.
  for (const x of [5, 23]) {
    grid.softBox(x, 0, 2, 6, 9, 22, 3, (_x, y, z) => ((y + z) % 3 === 0 ? tone(INK, 1.35) : INK));
    for (const z of [7, 13, 19]) {
      sideDisc(grid, x === 5 ? 4 : 29, 4.5, z, 1, 2.4, METAL);
    }
  }
  grid
    .box(11, 3, 5, 12, 6, 16, METAL)
    .softBox(7, 8, 4, 20, 17, 18, 4, (_x, y) => (y < 11 ? dark : colour))
    .softBox(10, 11, 21, 14, 11, 2, 1, PLASTIC);
  grid
    .box(14, 16, 23, 2, 3, 1, NEON.pink, ART_EFFECT.glow)
    .box(18, 16, 23, 2, 3, 1, NEON.pink, ART_EFFECT.glow)
    .box(14, 14, 23, 6, 3, 1, NEON.pink, ART_EFFECT.glow)
    .box(16, 12, 23, 2, 2, 1, NEON.pink, ART_EFFECT.glow);
  grid.box(12, 25, 9, 10, 2, 8, METAL).softBox(4, 27, 3, 26, 18, 20, 4, colour).softBox(7, 30, 21, 20, 12, 3, 2, NIGHT);
  grid
    .box(11, 34, 24, 3, 5, 1, NEON.cyan, ART_EFFECT.glow)
    .box(20, 34, 24, 3, 5, 1, NEON.cyan, ART_EFFECT.glow)
    .box(14, 32, 24, 6, 1, 1, NEON.cyan, ART_EFFECT.glow)
    .box(13, 33, 24, 1, 1, 1, NEON.cyan, ART_EFFECT.glow)
    .box(20, 33, 24, 1, 1, 1, NEON.cyan, ART_EFFECT.glow)
    .box(8, 32, 24, 2, 2, 1, NEON.pink, ART_EFFECT.glow)
    .box(24, 32, 24, 2, 2, 1, NEON.pink, ART_EFFECT.glow);
  for (const x of [2, 30]) grid.box(x, 33, 10, 3, 7, 7, light);
  grid.box(16, 45, 12, 2, 4, 2, METAL).ball(17, 50, 13, 2.4, 2, 2.4, CHERRY, ART_EFFECT.blink);

  // One arm waves, the other brings coffee.
  grid
    .bar(6, 20, 13, 2, 26, 14, 3, METAL)
    .box(0, 27, 12, 2, 5, 5, light)
    .box(3, 28, 12, 2, 4, 5, light)
    .box(0, 26, 12, 5, 2, 5, light);
  grid
    .bar(28, 20, 13, 31, 15, 20, 3, METAL)
    .roundTop(26, 15, 17, 10, 1, 9, 2, tone(PLASTIC, 0.95))
    .add(mug(CORAL.colour), 28, 16, 19);
  return grid.box(11, 12, 3, 12, 8, 1, (_x, _y, _z, _u, v) => (v % 3 === 0 ? dark : METAL)).box(10, 32, 2, 14, 8, 1, light);
}

function modelRocket(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(36, 76, 36),
    c = 18,
    base = 9;

  // Launch pad with yellow marks, clouds of smoke still standing around it.
  grid.cylinder(c, 0, c, 17.6, 3, (x, y, z) => {
    const r = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    return y < 2
      ? tone(INK, 1.05)
      : r > 14 && r < 16.4
        ? Math.floor((Math.atan2(z - c, x - c) / Math.PI) * 8 + 8) % 2
          ? NEON.yellow
          : INK
        : tone(METAL, 0.95);
  });
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4,
      x = c + Math.cos(a) * 10,
      z = c + Math.sin(a) * 10;
    grid
      .shape(
        0,
        base,
        0,
        36,
        18,
        36,
        (u, v, t) => {
          const out = (u + 0.5 - c) * Math.cos(a) + (t + 0.5 - c) * Math.sin(a),
            side = Math.abs(-(u + 0.5 - c) * Math.sin(a) + (t + 0.5 - c) * Math.cos(a));
          return side < 1.3 && out > 4 && out < 13 - v * 0.5;
        },
        (_x, y) => (y < base + 2 ? SNOW : colour),
      )
      .cylinder(x + Math.cos(a) * 1.6, 3, z + Math.sin(a) * 1.6, 1.6, base - 2, METAL);
  }
  const radius = (v: number) =>
    v < 34 ? 6 + Math.sin((v / 34) * Math.PI) * 2 : 6.4 * Math.sqrt(Math.max(0, 1 - ((v - 34) / 24) ** 2)) + 0.4;
  grid.cylinder(c, 5, c, 5.4, 5, tone(METAL, 0.8), 0, 3.6);
  for (let v = 0; v < 58; v += 1)
    grid.cylinder(c, base + v, c, radius(v), 1, (x) => {
      const shade = x < c - 3 ? 1.1 : x > c + 3 ? 0.88 : 1;
      return tone(v > 40 || v < 3 || (v > 9 && v < 13) ? colour : v > 37 ? GOLD : v > 13 && v < 16 ? NAVY.colour : SNOW, shade);
    });

  // Round windows on both sides.
  for (const z of [c + 6, c - 9]) disc(grid, c, base + 27, z, 3, 5, GOLD);
  for (const z of [c + 8, c - 9]) disc(grid, c, base + 27, z, 1, 3.6, (x, y) => (x < c && y > base + 27 ? SNOW : rgb("#7cc8f2")));
  grid.box(c - 1, base + 58, c - 1, 2, 8, 2, METAL).box(c - 1, base + 64, c - 1, 3, 3, 3, CHERRY, ART_EFFECT.blink);
  for (const [x, z, r] of [[7, 26, 3.4], [28, 28, 4], [29, 8, 3], [6, 9, 3]] as const)
    grid.ball(x, 4.4, z, r, r * BALL_FLATNESS, r, SNOW);
  return grid;
}

const BONE = rgb("#fff3dc"),
  BONE_SHADE = rgb("#e2cfae");

/** Skull in profile, looking to the right: a snout that grows narrow, eye and nose openings, an open jaw with teeth. */
function dinosaurSkull(grid: ArtGrid, x: number, y: number, mid: number): void {
  const hole = rgb("#5a4552"),
    half = (u: number) => (u < 16 ? 6.5 : 6.5 - (u - 16) * 0.14),
    top = (u: number) => (u < 5 ? 10 + u * 1.5 : u < 14 ? 17.5 : 17.5 - (u - 14) * 0.32 - Math.max(0, u - 31) * 1.2);
  const inHole = (u: number, v: number) =>
    Math.hypot((u - 10) / 3.6, (v - 10) / 3.8) < 1 ||
    Math.hypot((u - 20) / 3, (v - 8.5) / 2.8) < 1 ||
    Math.hypot((u - 30) / 2, (v - 8) / 1.8) < 1;
  grid.shape(
    x,
    y,
    mid - 7,
    36,
    18,
    14,
    (u, v, t) => Math.abs(t - 6.5) < half(u) && v < top(u) && v >= (u < 6 ? 0 : 2),
    (_x, _y, _z, u, v) => (inHole(u, v) ? hole : v < 4 ? BONE_SHADE : BONE),
  );
  const jaw = (u: number) => 7.5 - u * 0.24;
  grid.shape(
    x + 4,
    y - 12,
    mid - 6,
    29,
    14,
    12,
    (u, v, t) => Math.abs(t - 5.5) < half(u + 4) - 0.6 && v >= jaw(u) && v < jaw(u) + 4,
    BONE,
  );
  for (let u = 13; u < 34; u += 4)
    for (const z of [mid - Math.round(half(u)), mid + Math.round(half(u)) - 2])
      grid.box(x + u, y - 1, z, 2, 3, 2, SNOW).box(x + u - 3, y - 12 + Math.round(jaw(u - 7)) + 4, z, 2, 3, 2, SNOW);
}

/** A dinosaur of our own on its museum base: big head, short arms, long tail. */
function dinosaur(): ArtGrid {
  const w = 108,
    d = 36,
    grid = new ArtGrid(w, 70, d, 0.9),
    mid = 18,
    base = 7;
  grid.roundTop(0, 0, 0, w, base - 1, d, 4, wood(WALNUT.colour, 20)).roundTop(2, base - 1, 2, w - 4, 1, d - 4, 3, SAND);
  grid.box(42, 1, d - 1, 24, 4, 1, (_x, _y, _z, u, v) => (v === 1 && u % 4 < 3 && u > 2 && u < 21 ? WALNUT.colour : GOLD));
  const bone = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, thick: number, colour = BONE) =>
    grid.bar(x0, y0, z0, x1, y1, z1, thick, colour);

  // Spine from the tail over the hips to the neck, each vertebra with its spike.
  const spine: readonly (readonly [number, number])[] = [
    [4, 20], [14, 21], [24, 25], [34, 31], [44, 36], [54, 39], [64, 42], [71, 47], [76, 53],
  ];
  spine.slice(1).forEach(([x, y], i) => bone(spine[i]![0], spine[i]![1], mid, x, y, mid, i < 2 ? 2 : 3, BONE_SHADE));
  for (let i = 0; i < 19; i += 1) {
    const q = (i / 18) * (spine.length - 1),
      n = Math.min(spine.length - 2, Math.floor(q)),
      a = spine[n]!,
      b = spine[n + 1]!,
      x = a[0] + (b[0] - a[0]) * (q - n),
      y = a[1] + (b[1] - a[1]) * (q - n),
      size = i < 5 ? 3 : 4;
    grid
      .box(Math.round(x) - 1, Math.round(y) - 1, mid - 2, 2, size, 4, BONE)
      .box(Math.round(x) - 1, Math.round(y) + size - 1, mid - 1, 2, i < 5 ? 1 : 3, 2, BONE);
  }

  // Ribs curve down and in on both sides.
  for (let i = 0; i < 4; i += 1)
    for (const side of [-1, 1]) {
      const x = 46 + i * 6,
        y = 37 + i,
        low = 13 - Math.abs(i - 1.5) * 1.6;
      bone(x, y, mid + side * 3, x + 1, y - low * 0.55, mid + side * 9, 3);
      bone(x + 1, y - low * 0.55, mid + side * 9, x + 3, y - low, mid + side * 5, 3);
    }

  // It walks: the near leg pushes off, the far leg steps forward. Small arms hang free before the ribs.
  for (const [side, step] of [[1, 0], [-1, 1]] as const) {
    const z = mid + side * 8,
      knee = 51 + step * 9,
      ankle = 42 + step * 14;
    grid.softBox(35, 28, z - 3, 13, 9, 6, 2, BONE);
    bone(42, 30, z, knee, 21, z, 4);
    bone(knee, 21, z, ankle, 12, z, 4);
    bone(ankle, 12, z, ankle + 1, 9, z, 4);
    grid.box(ankle - 3, base, z - 3, 15, 3, 2, BONE).box(ankle - 3, base, z + 1, 15, 3, 2, BONE);
    bone(70, 41, mid + side * 6, 75, 32, mid + side * 9, 3);
    bone(75, 32, mid + side * 9, 82, 35, mid + side * 9, 3);
  }
  dinosaurSkull(grid, 72, 52, mid);

  // Steel rods hold it up.
  return grid.box(28, base, mid - 1, 2, 20, 2, METAL).box(60, base, mid - 1, 2, 33, 2, METAL);
}

const STATUE = { wide: 32, high: 50, deep: 30, plinth: 21 } as const;
/**
 * A cat of stone on a stepped plinth, all in one colour, with its name cut into the front. The 2D view drops every fourth
 * layer; a plinth of 21 keeps the line of the closed eyes.
 */
function catStatue(stone: Swatch): ArtGrid {
  const { wide, high, deep, plinth } = STATUE,
    { colour } = stone,
    carved = tone(colour, 0.24),
    grid = new ArtGrid(wide, high, deep, 0.95),
    words = new Painting(wide, plinth);
  /** One block of the plinth, `inset` cubes smaller on every side than the ground it stands on. */
  const step = (inset: number, y: number, h: number, light: number) =>
    grid.box(inset, y, inset, wide - inset * 2, h, deep - inset * 2, (_x, _y, _z, _u, v) =>
      tone(colour, v === h - 1 ? light * 1.12 : light),
    );
  step(0, 0, 4, 0.66);
  step(2, 4, 3, 0.74);
  step(4, 7, 11, 0.86);
  step(3, 18, 3, 0.74);
  words.centredText(0, wide, 8, "MEW", carved);
  grid.box(0, 0, deep - 5, wide, plinth, 1, (x, y) => words.at(x, y));
  const coat: Coat = {
    ...stone,
    colour: tone(colour, 1.1),
    dark: tone(colour, 0.9),
    belly: tone(colour, 1.24),
    marks: "plain",
    nose: carved,
    line: carved,
  };
  return grid.add(catSitting(coat, "asleep"), 5, plinth, 3);
}

/** Glass flasks with bright liquids, a burner and a microscope. */
function scienceTable(colour: Rgb): ArtGrid {
  const w = 62,
    d = 30,
    top = 23,
    grid = new ArtGrid(w, 46, d),
    slate = rgb("#4d5a78");
  grid
    .box(3, 0, 4, 18, top - 3, d - 7, wood(colour, 8, "y"))
    .box(w - 21, 0, 4, 18, top - 3, d - 7, wood(colour, 8, "y"))
    .box(21, 8, 4, 20, 12, 2, tone(colour, 0.7))
    .box(3, 0, 4, w - 6, 2, d - 8, tone(colour, 0.6))
    .roundTop(0, top - 3, 0, w, 3, d, 2, (_x, y) => (y === top - 1 ? slate : tone(slate, 0.8)));
  for (const x of [4, w - 20])
    for (const y of [3, 11]) grid.box(x, y, d - 3, 16, 7, 1, tone(colour, 1.1)).box(x + 6, y + 3, d - 2, 4, 2, 1, METAL);

  // Round flask over a flame, cone flask, tube rack.
  const glass = rgb("#dff5ff");
  grid
    .box(5, top, 9, 12, 1, 8, INK)
    .box(6, top, 9, 1, 24, 1, METAL)
    .box(6, top + 14, 9, 6, 1, 5, METAL)
    .cylinder(12, top + 1, 14, 2, 4, METAL)
    .box(11, top + 5, 13, 2, 3, 2, NEON.orange, ART_EFFECT.glow)
    .ball(12, top + 12, 14, 5, 4.4, 5, (_x, y) => (y > top + 12 ? glass : NEON.green), ART_EFFECT.glow)
    .box(11, top + 16, 13, 2, 5, 2, glass);
  grid
    .cylinder(25, top, 19, 5.4, 9, (_x, y) => (y < top + 5 ? NEON.pink : glass), ART_EFFECT.glow, 1.8)
    .box(24, top + 9, 18, 2, 3, 2, glass);
  grid
    .box(20, top, 5, 18, 2, 5, HONEY.colour)
    .box(20, top + 7, 5, 18, 1, 5, HONEY.colour)
    .box(20, top, 5, 1, 8, 5, HONEY.colour)
    .box(37, top, 5, 1, 8, 5, HONEY.colour);
  [NEON.cyan, NEON.yellow, NEON.violet, NEON.orange].forEach((c, i) =>
    grid.box(22 + i * 4, top + 2, 6, 2, 10, 2, (_x, y) => (y < top + 7 + (i % 2) ? c : glass), ART_EFFECT.glow),
  );

  // Microscope and notebook.
  grid
    .box(42, top, 10, 11, 2, 13, INK)
    .bar(47, top + 2, 12, 47, top + 14, 11, 3, SNOW)
    .bar(47, top + 14, 12, 47, top + 7, 18, 4, SNOW)
    .bar(47, top + 14, 12, 47, top + 18, 8, 3, INK)
    .box(43, top + 5, 14, 9, 1, 8, INK)
    .box(45, top + 6, 17, 4, 1, 3, NEON.cyan, ART_EFFECT.glow)
    .box(50, top + 8, 11, 3, 3, 3, METAL);
  grid.box(32, top, 20, 9, 1, 8, (_x, _y, _z, u, _v, z) =>
    u === 4 ? METAL : z % 2 && u !== 0 && u !== 8 ? rgb("#b9c0d4") : PAPER,
  );
  return grid;
}

const FISH_COLOURS = [
  swatch("goldfish", "goldfish", "ปลาทอง", "#ff9a4a"),
  swatch("rose", "pink fish", "ปลาสีชมพู", "#ff7f9c"),
  swatch("blue", "blue betta", "ปลากัดสีน้ำเงิน", "#5f7bff"),
] as const;
const PAINTINGS = [
  { ...swatch("sunset", "sunset", "พระอาทิตย์ตก", "#ffa27a"), painting: sunsetPainting },
  { ...swatch("cat", "cat portrait", "ภาพแมว", "#f0a04e"), painting: catPainting },
  { ...swatch("flowers", "flowers", "ดอกไม้", "#ec93a5"), painting: flowerPainting },
] as const;
const STATUES = [
  swatch("stone", "grey stone", "หินเทา", "#bfc0d0"),
  swatch("sandstone", "sandstone", "หินทราย", "#e2b98a"),
  swatch("gold", "gold", "สีทอง", "#f0bf4c"),
  swatch("jade", "jade", "หยก", "#74c2a0"),
] as const;
const HOBBY = ["hobby", "craft", "งานอดิเรก", "งานฝีมือ"] as const,
  SCIENCE = ["science", "maker", "วิทยาศาสตร์"] as const;

export const HOBBY_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(WOODS, (finish) => ({
    model: "aquarium-large",
    category: "home",
    name: { en: "Large aquarium", th: "ตู้ปลาใหญ่" },
    search: ["fish", "tank", "aquarium", "ปลา", "ตู้ปลา"],
    size: [72, 53, 26],
    solid: true,
    light: { radiusM: 1.8, colour: SHALLOW },
    build: () => aquariumLarge(finish.colour),
  })),
  ...inFinishes(FISH_COLOURS, (finish) => ({
    model: "fish-bowl",
    category: "tabletop",
    name: { en: "Fish bowl", th: "โหลปลา" },
    search: ["fish", "goldfish", "ปลา", "ปลาทอง", "ปลากัด"],
    size: [BOWL.wide, BOWL.high, BOWL.deep],
    small: true,
    light: { radiusM: 0.5, colour: SHALLOW },
    build: () => fishBowl(finish.colour),
  })),
  ...inFinishes([NAVY, TEAL, CORAL, WHITEWOOD], (finish) => ({
    model: "telescope",
    category: "fun",
    name: { en: "Telescope", th: "กล้องดูดาว" },
    search: [...SCIENCE, "stars", "sky", "ดาว", "ท้องฟ้า"],
    size: [36, 60, 36],
    solid: true,
    build: () => telescope(finish.colour),
  })),
  ...inFinishes(PAINTINGS, (finish) => ({
    model: "easel",
    category: "fun",
    name: { en: "Easel with painting", th: "ขาตั้งวาดภาพ" },
    search: [...HOBBY, "art", "paint", "ศิลปะ", "วาดรูป"],
    size: [40, 61, 32],
    solid: true,
    build: () => easel(finish.painting),
  })),
  ...inFinishes([HONEY, OAK, WALNUT, WHITEWOOD], (finish) => ({
    model: "pottery-wheel",
    category: "fun",
    name: { en: "Pottery wheel", th: "แป้นหมุนปั้นดินเผา" },
    search: [...HOBBY, "clay", "vase", "ปั้น", "เซรามิก"],
    size: [44, 37, 38],
    solid: true,
    build: () => potteryWheel(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "sewing-table",
    category: "fun",
    name: { en: "Sewing table", th: "โต๊ะจักรเย็บผ้า" },
    search: [...HOBBY, "sewing machine", "fabric", "เย็บผ้า", "จักร"],
    size: [60, 44, 30],
    solid: true,
    top: 22,
    build: () => sewingTable(finish.colour),
  })),
  ...inFinishes([HONEY, OAK, WALNUT], (finish) => ({
    model: "workbench",
    category: "fun",
    name: { en: "Workbench with tools", th: "โต๊ะช่างพร้อมเครื่องมือ" },
    search: [...HOBBY, "tools", "hammer", "wood", "ช่าง", "ค้อน"],
    size: [76, 72, 32],
    solid: true,
    top: 24,
    build: () => workbench(finish.colour),
  })),
  ...inFinishes([TEAL, CORAL, MUSTARD, PLUM, ROSE], (finish) => ({
    model: "robot-helper",
    category: "fun",
    name: { en: "Helper robot", th: "หุ่นยนต์ผู้ช่วย" },
    search: [...SCIENCE, "robot", "coffee", "หุ่นยนต์", "กาแฟ"],
    size: [36, 52, 26],
    solid: true,
    build: () => robot(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, NAVY, MUSTARD], (finish) => ({
    model: "model-rocket",
    category: "fun",
    name: { en: "Model rocket", th: "จรวดจำลอง" },
    search: [...SCIENCE, "space", "launch", "อวกาศ", "จรวด"],
    size: [36, 76, 36],
    solid: true,
    build: () => modelRocket(finish.colour),
  })),
  single({
    model: "dinosaur-skeleton",
    category: "fun",
    name: { en: "Dinosaur skeleton", th: "โครงกระดูกไดโนเสาร์" },
    search: [...SCIENCE, "museum", "bones", "fossil", "พิพิธภัณฑ์", "ฟอสซิล"],
    size: [108, 70, 36],
    solid: true,
    build: dinosaur,
  }),
  ...inFinishes(STATUES, (finish) => ({
    model: "statue-cat",
    category: "fun",
    name: { en: "Statue of a happy cat", th: "รูปปั้นแมวยิ้ม" },
    search: ["statue", "sculpture", "museum", "รูปปั้น", "พิพิธภัณฑ์"],
    size: [STATUE.wide, STATUE.high, STATUE.deep],
    solid: true,
    build: () => catStatue(finish),
  })),
  ...inFinishes([WHITEWOOD, OAK, TEAL], (finish) => ({
    model: "science-table",
    category: "fun",
    name: { en: "Science table", th: "โต๊ะทดลองวิทยาศาสตร์" },
    search: [...SCIENCE, "lab", "microscope", "ทดลอง", "กล้องจุลทรรศน์"],
    size: [62, 46, 30],
    solid: true,
    top: 23,
    light: { radiusM: 0.8, colour: NEON.green },
    build: () => scienceTable(finish.colour),
  })),
];
