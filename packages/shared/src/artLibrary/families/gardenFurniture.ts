import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL,
  CREAM,
  FABRICS,
  HONEY,
  INK,
  METAL,
  MUSTARD,
  NAVY,
  OAK,
  PAPER,
  PLUM,
  ROSE,
  TEAL,
  WALNUT,
  WHITEWOOD,
  cloth,
  noise,
  rgb,
  tone,
  wood,
} from "../materials.js";
import { mug } from "../smallThings.js";
import { FRESH_GREEN, GREEN, dab, flower, leafClump, paintAt, trimmed } from "./gardenParts.js";
import { fieldStone } from "./gardenFences.js";

// Garden furniture and everything around a day outside: benches, tables, tent, fire, water.

const SEAT = 14, DECK_SEAT = 12, TABLE = 23;
const YELLOW = rgb("#ffd75e"),
  WATER = rgb("#6cc8e6"),
  WATER_LIGHT = rgb("#a9e4f2"),
  FOAM = rgb("#eefcff"),
  WATER_DEEP = rgb("#4aa6d0");
const OAK_BOARDS = wood(OAK.colour, 6);
const GLASS_BLUE = rgb("#8fcbd8");
const STONE = rgb("#d3cadb"), STONE_SHADE = rgb("#b5abc0");

// ---------- seats

/** Park bench with curled iron sides. */
function parkBench(colour: Rgb): ArtGrid {
  const w = 64,
    bench = new ArtGrid(w, 32, 26),
    board: ArtPaint = wood(colour, 30);
  for (const x of [5, w - 9]) {
    bench
      .box(x, 0, 4, 4, 12, 3, INK)
      .box(x, 0, 19, 4, 12, 3, INK)
      .box(x - 1, 0, 2, 6, 2, 6, INK)
      .box(x - 1, 0, 18, 6, 2, 6, INK)
      .box(x, 9, 4, 4, 3, 18, INK);
    bench
      .box(x, 12, 1, 4, 18, 3, INK)
      .box(x, 21, 3, 4, 3, 18, tone(INK, 1.15))
      .box(x, 14, 20, 4, 7, 3, INK)
      .softBox(x, 19, 21, 4, 5, 4, 1, tone(INK, 1.15));
  }
  for (let i = 0; i < 4; i += 1) bench.box(0, 12, 4 + i * 5, w, 2, 4, board);
  for (let i = 0; i < 3; i += 1) bench.box(0, 16 + i * 5, 2 - (i >> 1), w, 4, 2, board);
  for (const x of [6, w - 8]) {
    for (let i = 0; i < 4; i += 1) bench.set(x, 13, 6 + i * 5, METAL).set(x + 1, 13, 6 + i * 5, METAL);
    for (let i = 0; i < 3; i += 1) bench.set(x, 18 + i * 5, 4 - (i >> 1), METAL);
  }
  // Somebody left a book on it, between the two places.
  return bench
    .box(28, SEAT, 8, 8, 2, 10, (_x, y, z) => (y === SEAT && z === 17 ? PAPER : CORAL.colour))
    .box(30, SEAT + 1, 10, 4, 1, 4, MUSTARD.colour);
}

/** Stone bench: a thick light slab on two dark blocks that show in front, with moss and two flowers at its foot. */
function stoneBench(): ArtGrid {
  const bench = new ArtGrid(60, 20, 26),
    slab: ArtPaint = (x, y, z) => (y === SEAT - 1 && (x < 3 || x > 56 || z < 6 || z > 20) ? tone(STONE, 1.12) : STONE);
  for (const x of [6, 42]) bench.box(x, 0, 6, 12, 9, 17, tone(STONE_SHADE, 0.86)).box(x - 1, 0, 5, 14, 2, 19, STONE_SHADE);
  bench.roundTop(0, 9, 3, 60, 5, 20, 2, slab);
  for (const [x, petal] of [
    [25, rgb("#ff92bb")], [34, PAPER],
  ] as const) {
    bench.box(x, 0, 22, 1, 3, 1, FRESH_GREEN[1]);
    flower(bench, x, 3, 22, "small", { petal, heart: YELLOW });
  }
  leafClump(bench, 6, 1, 22, 6, 4, 4, FRESH_GREEN);
  return trimmed(bench);
}

const stripes =
  (a: Rgb, b: Rgb, size: number, along: "x" | "z" = "x"): ArtPaint =>
  (x, _y, z) =>
    Math.floor((along === "x" ? x : z) / size) % 2 ? a : b;

/** Garden swing on two trestles, with leaves over the ends of its beam. Both places lie on the cushion. */
function swingBench(colour: Rgb): ArtGrid {
  const w = 78,
    d = 44,
    swing = new ArtGrid(w, 66, d),
    white = WHITEWOOD.colour,
    middle = d / 2,
    beam = 55;
  for (const x of [2, w - 6]) {
    swing
      .bar(x + 2, 0, 5, x + 2, beam, middle, 4, wood(white, 5, "y"))
      .bar(x + 2, 0, d - 5, x + 2, beam, middle, 4, wood(white, 5, "y"))
      .box(x, 20, 9, 4, 3, d - 18, tone(white, 0.88));
  }
  swing.box(0, beam, middle - 3, w, 5, 6, (_x, y) => (y === beam + 4 ? tone(white, 1.1) : white));
  // Seat, back and two cushions hang on four chains.
  const [left, wide, back] = [11, w - 22, 11];
  swing
    .box(left, 10, back + 3, wide, 2, 20, wood(HONEY.colour, 5))
    .softBox(left, 12, back + 3, wide, 3, 20, 1, colour)
    .box(left, 10, back, wide, 20, 3, wood(HONEY.colour, 40));
  swing.softBox(left + 1, 15, back + 2, wide - 2, 13, 4, 2, (x) =>
    Math.abs(x - w / 2 + 0.5) < 1 ? tone(colour, 0.8) : tone(colour, 1.08),
  );
  for (const x of [left - 3, w - left]) {
    swing
      .box(x, 10, back + 1, 3, 12, 3, HONEY.colour)
      .box(x, 20, back + 1, 3, 2, 22, tone(HONEY.colour, 1.1))
      .box(x, 10, back + 20, 3, 12, 3, HONEY.colour);
    for (const z of [back + 2, back + 21])
      for (let y = 22; y < beam; y += 6) {
        swing.box(x + 1, y, Math.round(z + (middle - z) * ((y - 22) / (beam - 22))), 1, 6, 1, INK);
      }
  }
  swing
    .softBox(15, 15, back + 5, 11, 9, 4, 2, stripes(CORAL.colour, PAPER, 3))
    .softBox(w - 26, 15, back + 5, 11, 9, 4, 2, stripes(MUSTARD.colour, PAPER, 3));
  for (const [x, y, r] of [
    [6, 58, 7], [15, 60, 6], [w - 15, 60, 6], [w - 6, 58, 7],
  ] as const)
    leafClump(swing, x, y, middle + 1, r, r * 0.6, 7, GREEN);
  for (const x of [10, w - 11]) flower(swing, x, 64, middle + 4, "small", { petal: PAPER, heart: YELLOW });
  return trimmed(swing);
}

/** Height of the slung cloth by place from the back: steep behind, flat where one sits, a little up at the knees. */
const DECK_CLOTH = [[3, 36], [18, DECK_SEAT], [28, DECK_SEAT], [41, DECK_SEAT + 4]] as const;
function clothHeight(z: number): number {
  const next = Math.max(
      1,
      DECK_CLOTH.findIndex(([at]) => at >= z),
    ),
    [z0, y0] = DECK_CLOTH[next - 1]!,
    [z1, y1] = DECK_CLOTH[next]!;
  return Math.round(y0 + ((y1 - y0) * (z - z0)) / (z1 - z0));
}
/** Folding beach chair: crossed wooden legs and a cloth with four broad stripes slung between them. */
function deckChair(colour: Rgb): ArtGrid {
  const w = 32,
    d = 46,
    chair = new ArtGrid(w, 42, d),
    frame = HONEY.colour,
    dark = tone(frame, 0.78),
    band: ArtPaint = (x) => (((x - 4) >> 2) % 2 ? PAPER : colour);
  for (const x of [0, w - 4]) {
    chair.bar(x + 2, 0, 4, x + 2, DECK_SEAT + 3, 42, 4, dark).bar(x + 2, 0, 40, x + 2, 37, 3, 4, frame);
  }
  chair
    .box(0, 36, 1, w, 4, 4, frame)
    .box(0, DECK_SEAT + 1, 41, w, 4, 4, tone(frame, 1.1))
    .box(3, 1, 3, w - 6, 3, 3, dark);
  for (let z = 3; z < 42; z += 1) {
    const top = clothHeight(z),
      low = Math.min(top - 2, clothHeight(Math.min(41, z + 1)) - 1);
    chair.box(4, low, z, w - 8, top - low, 1, band);
  }
  return trimmed(chair.softBox(7, 30, 6, w - 14, 5, 7, 2, PAPER));
}

/** A hammock between two posts, close enough together that both places lie in the cloth. */
function hammock(colour: Rgb, second: Rgb): ArtGrid {
  const w = 78,
    d = 34,
    bed = new ArtGrid(w, 48, d),
    middle = d / 2,
    bands = [colour, PAPER, second, PAPER, colour];
  for (const x of [4, w - 4]) {
    bed
      .cylinder(x, 0, middle, 3.4, 42, wood(WALNUT.colour, 4, "y"))
      .cylinder(x, 42, middle, 4, 2, tone(WALNUT.colour, 1.25))
      .cylinder(x, 33, middle, 4, 3, CREAM.colour);
  }
  // The cloth sags to the seat height and stays level there over both places.
  const from = 9,
    to = w - 9,
    sag = (x: number) => SEAT + Math.round(Math.max(0, Math.abs(x + 1.5 - w / 2) - 23) * 2.2);
  for (const [x, edge] of [
    [5, from], [w - 6, to - 1],
  ] as const)
    for (const z of [5, middle, d - 6]) bed.bar(x, 34, middle, edge, sag(edge), z, 1, CREAM.colour);
  const bandDepth = 6,
    first = 2;
  for (let x = from; x < to; x += 3)
    bands.forEach((band, i) => {
      const lift = i === 0 || i === bands.length - 1 ? 4 : 0;
      bed.box(x, sag(x) + lift - 3, first + i * bandDepth, 3, 3, bandDepth, band);
    });
  return trimmed(bed.softBox(33, SEAT, 9, 12, 5, 16, 2, tone(MUSTARD.colour, 1.1)));
}

// ---------- tables

/**
 * Picnic table with crossed legs, a checked cloth, a jug of lemonade, a pie and a sandwich. Its benches are pieces of their
 * own.
 */
function picnicTable(colour: Rgb): ArtGrid {
  const w = 72,
    d = 34,
    table = new ArtGrid(w, 32, d),
    dark = tone(colour, 0.76),
    check = (a: number, b: number) => (((a >> 2) + (b >> 2)) % 2 ? PAPER : CORAL.colour);
  for (const x of [9, w - 13])
    table.bar(x + 2, 0, 3, x + 2, TABLE - 3, 25, 4, dark).bar(x + 2, 0, d - 4, x + 2, TABLE - 3, 8, 4, dark);
  table
    .box(0, TABLE - 3, 0, w, 3, d, wood(colour, 8))
    .box(22, TABLE - 1, 0, 28, 1, d, (x, _y, z) => check(x - 22, z))
    .box(22, TABLE - 5, d - 1, 28, 4, 1, (x, y) => check(x - 22, y + 1));
  pie(table, 31, TABLE, 17);
  return table
    .add(lemonade(), 40, TABLE, 13)
    .roundTop(6, TABLE, 11, 13, 1, 12, 3, PAPER)
    .box(8, TABLE + 1, 13, 9, 2, 8, rgb("#f0c88c"))
    .box(8, TABLE + 3, 13, 9, 1, 8, GREEN[2])
    .box(8, TABLE + 4, 13, 9, 2, 8, rgb("#d99a52"))
    .add(mug(TEAL.colour), 56, TABLE, 14);
}
/** A glass jug of lemonade with a slice on top. */
const lemonade = () =>
  new ArtGrid(11, 11, 8)
    .box(0, 0, 0, 7, 9, 7, (_x, y) => (y > 6 ? rgb("#e6f8ff") : YELLOW))
    .box(1, 8, 1, 5, 1, 5, rgb("#fff0a0"))
    .box(7, 6, 2, 3, 2, 2, rgb("#bfe6f2"))
    .box(9, 2, 2, 2, 5, 2, rgb("#bfe6f2"))
    .box(7, 1, 2, 3, 2, 2, rgb("#bfe6f2"));
/** The bench that belongs to the picnic table: one stand on each long side. */
function picnicBench(colour: Rgb): ArtGrid {
  const w = 72, d = 16, bench = new ArtGrid(w, SEAT, d), dark = tone(colour, 0.76);
  for (const x of [8, w - 13]) bench.box(x, 0, 2, 5, SEAT - 3, d - 3, dark);
  return bench.box(11, 4, 6, w - 22, 3, 4, dark).box(0, SEAT - 3, 0, w, 3, d, wood(colour, 8));
}
/** Cherry pie with one slice gone. */
function pie(grid: ArtGrid, x: number, y: number, z: number): void {
  const crust = rgb("#e2a558"),
    fill = rgb("#c9374a"),
    gone = (px: number, pz: number) => px >= x && pz >= z && px - x > (pz - z) * 0.4;
  grid.cylinder(x, y, z, 6.4, 1, METAL).shape(
    x - 6,
    y + 1,
    z - 6,
    12,
    3,
    12,
    (u, _v, t) => Math.hypot(u - 5.5, t - 5.5) < 6 && !gone(x - 6 + u, z - 6 + t),
    (px, py, pz) =>
      Math.hypot(px + 0.5 - x, pz + 0.5 - z) > 4.8
        ? crust
        : py < y + 3
          ? fill
          : (px + pz) % 4 < 2 || (px - pz + 40) % 4 === 0
            ? crust
            : fill,
  );
}

/** Café table under a parasol with four stools around it. */
function parasolSet(colour: Rgb): ArtGrid {
  const n = 80, set = new ArtGrid(n, 80, n), c = n / 2, white = WHITEWOOD.colour;
  set.cylinder(c, 0, c, 9, 2, INK).cylinder(c, 2, c, 5, 2, tone(INK, 1.2)).cylinder(c, 4, c, 1.9, 64, white);
  set.cylinder(c, TABLE - 3, c, 15, 3, (x, y, z) => (y < TABLE - 1 ? tone(OAK.colour, 0.84)
    : Math.hypot(x + 0.5 - c, z + 0.5 - c) > 13.4 ? tone(OAK.colour, 1.12)
    : paintAt(OAK_BOARDS, x, y, z)));
  for (const [x, z] of [[c, 11], [c, n - 11], [11, c], [n - 11, c]] as const) {
    for (const dx of [-4, 3]) for (const dz of [-4, 3]) set.box(x + dx, 0, z + dz, 2, SEAT - 2, 2, WALNUT.colour);
    set.cylinder(x, SEAT - 2, z, 6.6, 2, WALNUT.colour).cylinder(x, SEAT, z, 6, 2, cloth(colour));
  }
  set.add(mug(CORAL.colour), c + 5, TABLE, c + 7).add(mug(TEAL.colour), c - 11, TABLE, c + 5);
  parasol(set, c, 50, c, 35, colour);
  return trimmed(set);
}
/** Eight-part parasol: a flat cone in steps of two cubes, with hanging scallops and a wooden knob. */
export function parasol(grid: ArtGrid, cx: number, y: number, cz: number, radius: number, colour: Rgb): void {
  const wedge = (x: number, z: number) =>
    Math.floor((Math.atan2(z + 0.5 - cz, x + 0.5 - cx) + Math.PI) / (Math.PI / 4) + 0.5) % 2;
  const paint: ArtPaint = (x, _y, z) => {
    const away = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
    const seam =
      Math.abs((((Math.atan2(z + 0.5 - cz, x + 0.5 - cx) + Math.PI) / (Math.PI / 4) + 0.5) % 1) - 0.5) * away > away * 0.5 - 0.7;
    const base = wedge(x, z) ? colour : CREAM.colour;
    return seam && away > 4 ? tone(base, 0.88) : away > radius - 2 ? tone(base, 0.94) : base;
  };
  const layers = 7;
  for (let i = 0; i < layers; i += 1) grid.cylinder(cx, y + 4 + i * 2.5, cz, radius * (1 - i / layers) + 1.4, 3, paint);
  grid.shape(
    cx - radius - 1,
    y,
    cz - radius - 1,
    radius * 2 + 2,
    4,
    radius * 2 + 2,
    (u, v, t) => {
      const du = u - radius - 0.5,
        dt = t - radius - 0.5,
        away = Math.hypot(du, dt),
        scallop = Math.abs(Math.sin(Math.atan2(dt, du) * 12));
      return away < radius + 0.6 && away > radius - 1.4 && v > 1.6 - scallop * 2.2;
    },
    paint,
  );
  grid.ball(cx, y + 5 + layers * 2.5, cz, 2.4, 2.4, 2.4, HONEY.colour);
}

// ---------- camping and cooking

/** Ridge tent with an open front: sleeping bag, pillow and a lamp inside. */
function campingTent(colour: Rgb): ArtGrid {
  const w = 76,
    h = 53,
    d = 72,
    tent = new ArtGrid(w, h, d),
    middle = w / 2,
    light = tone(colour, 1.2);
  const halfAt = (y: number) => Math.max(1, (w / 2 - 6) * (1 - y / 52) + 1);
  tent.box(5, 0, 4, w - 10, 1, d - 10, tone(colour, 0.6));
  for (let y = 1; y < 52; y += 2) {
    const half = Math.round(halfAt(y));
    const canvas: ArtPaint = (_x, py, z) =>
      z % 22 === 10
        ? tone(colour, 0.84)
        : py > 40
          ? light
          : py < 5
            ? tone(colour, 0.78)
            : (z >> 3) % 2 === 0 && py > 14 && py < 17
              ? PAPER
              : colour;
    for (const side of [-1, 1]) tent.box(side < 0 ? middle - half - 1 : middle + half - 1, y, 4, 2, 2, d - 14, canvas);
    tent.box(middle - half, y, 4, half * 2, 2, 1, tone(colour, 0.9));
    // Front flaps rolled to both sides.
    const flap = Math.min(half, Math.round(4 + y * 0.18));
    for (const side of [-1, 1]) {
      tent.box(side < 0 ? middle - half - 1 : middle + half + 1 - flap, y, d - 11, flap, 2, 2, (x) =>
        (x + y) % 5 === 0 ? tone(CREAM.colour, 0.9) : CREAM.colour,
      );
    }
  }
  tent.box(middle - 1, 50, 2, 3, 3, d - 10, tone(colour, 0.76)).box(middle - 1, 0, d - 12, 2, 50, 2, HONEY.colour);
  // Round window with a flap in the back wall, and a net window on both slopes.
  tent.shape(
    middle - 7,
    12,
    4,
    14,
    14,
    1,
    (u, v) => Math.hypot(u - 6.5, v - 6.5) < 7,
    (x, y) => (Math.hypot(x + 0.5 - middle, y + 0.5 - 19) > 5 ? CREAM.colour : (x + y) % 2 ? GLASS_BLUE : tone(GLASS_BLUE, 1.12)),
  );
  for (let y = 21; y < 31; y += 1)
    for (const side of [-1, 1]) {
      const half = Math.round(halfAt(1 + Math.floor((y - 1) / 2) * 2)),
        edge = y === 21 || y === 30;
      tent.box(side < 0 ? middle - half - 1 : middle + half - 1, y, 22, 2, 1, 22, (_x, _y, z) =>
        edge || z === 22 || z === 43 ? CREAM.colour : (y + z) % 2 ? GLASS_BLUE : tone(GLASS_BLUE, 1.12),
      );
    }
  // Guy ropes and pegs.
  for (const [x, z] of [
    [2, 12], [2, d - 20], [w - 4, 12], [w - 4, d - 20],
  ] as const) {
    tent.bar(x + 1, 0, z, x < middle ? x + 10 : x - 9, 20, z, 1, PAPER).box(x, 0, z - 1, 2, 3, 2, MUSTARD.colour);
  }
  tent
    .softBox(20, 1, 22, 16, 5, 40, 2, (_x, _y, z) => (z < 34 ? PAPER : z % 7 === 0 ? tone(TEAL.colour, 0.84) : TEAL.colour))
    .softBox(21, 3, 22, 14, 5, 9, 2, MUSTARD.colour);
  tent.cylinder(48, 1, 50, 4, 2, INK).cylinder(48, 3, 50, 3, 7, rgb("#ffe08a"), ART_EFFECT.glow).cylinder(48, 10, 50, 4, 2, INK);
  return tent;
}

/** Half width of the flame, three cubes of height for each entry. */
const FLAME = [6, 8, 8.5, 8, 7, 5.5, 4, 3, 1.6];
/** Log fire in a ring of stones: big logs, one tall flame with a yellow heart and a small one on each side. */
function campfire(): ArtGrid {
  const fire = new ArtGrid(48, 40, 44),
    cx = 24,
    cz = 22,
    ring: readonly Rgb[] = [STONE, STONE_SHADE],
    glow = ART_EFFECT.glow;
  fire.cylinder(cx, 0, cz, 14, 1, INK);
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 + 0.3;
    fire.softBox(cx + Math.cos(angle) * 17 - 5, 0, cz + Math.sin(angle) * 15 - 4, 9, 6, 8, 2.4, ring[i % 2]!);
  }
  for (const [x, z] of [
    [-11, 8], [11, 8], [-10, -7], [10, -7],
  ] as const) {
    fire
      .bar(cx + x, 3, cz + z, cx - x * 0.2, 9, cz - z * 0.2, 5, WALNUT.colour)
      .box(cx + x - 2, 1, cz + z, 5, 5, 3, rgb("#f0c88c"));
  }
  const flame = (dx: number, dz: number, size: number) =>
    FLAME.forEach((half, i) => {
      const wide = Math.max(1, half * size),
        step = Math.round(3 * size),
        sway = i > 5 ? 1 : 0;
      fire.roundTop(
        Math.round(cx + dx - wide + sway),
        5 + i * step,
        Math.round(cz + dz - wide * 0.7),
        Math.round(wide * 2),
        step,
        Math.round(wide * 1.4) + 1,
        wide * 0.5,
        (x) => (i > 6 ? rgb("#ff6a3c") : i < 5 && Math.abs(x + 0.5 - cx - dx) < wide * 0.5 ? rgb("#ffe066") : rgb("#ff9a3c")),
        glow,
      );
    });
  flame(0, -1, 1);
  flame(-7, 3, 0.6);
  flame(7, 3, 0.66);
  return trimmed(fire);
}

/** Kettle barbecue: three fat sausages and a corn cob over the coals, a plate and a red bottle on its side board. */
function barbecue(colour: Rgb): ArtGrid {
  const grill = new ArtGrid(56, 46, 36),
    cx = 18,
    cz = 18,
    y = 20,
    coal = rgb("#ff7a3c"),
    sausage = rgb("#b5482f");
  for (const [x, z] of [
    [7, 8], [29, 8], [9, 28], [27, 28],
  ] as const)
    grill.bar(cx, y - 6, cz, x, 0, z, 3, INK);
  grill
    .cylinder(cx, y - 7, cz, 9, 3, tone(colour, 0.76), 0, 12)
    .cylinder(cx, y - 4, cz, 15, 4, colour)
    .cylinder(cx, y, cz, 17, 3, tone(colour, 1.12))
    .cylinder(cx, y, cz, 15, 3, null);
  grill.cylinder(cx, y, cz, 15, 1, coal, ART_EFFECT.glow).cylinder(cx, y + 1, cz, 15, 1, (x) => (x % 5 < 2 ? INK : null));
  for (const z of [7, 14, 21]) grill.softBox(6, y + 2, z, 15, 4, 5, 2, (x) => (x === 10 || x === 15 ? rgb("#7a2c20") : sausage));
  grill.softBox(24, y + 2, 9, 6, 4, 17, 2, (_x, _y, z) => (z > 22 ? GREEN[2] : YELLOW));
  grill
    .box(35, y - 1, 8, 19, 3, 21, wood(HONEY.colour, 6))
    .box(50, 0, 9, 3, y - 1, 3, INK)
    .box(50, 0, 25, 3, y - 1, 3, INK);
  grill.roundTop(37, y + 2, 16, 13, 1, 11, 4, PAPER).softBox(39, y + 3, 19, 9, 3, 5, 1.4, sausage);
  return trimmed(grill.box(46, y + 2, 9, 5, 8, 5, rgb("#e4413c")).box(47, y + 10, 10, 3, 3, 3, PAPER));
}

// ---------- water

const ripples = (cx: number, cz: number): ArtPaint => (x, _y, z) => {
  const away = Math.hypot(x + 0.5 - cx, (z + 0.5 - cz) * 1.05), ring = (away + noise(x >> 2, z >> 2) * 2) % 8;
  return ring < 1.3 ? FOAM : ring < 3 ? WATER_LIGHT : away % 16 > 11 ? WATER_DEEP : WATER;
};
function largeFountain(): ArtGrid {
  const n = 88,
    fountain = new ArtGrid(n, 57, n),
    c = n / 2,
    stoneBlock: ArtPaint = (x, y, z) => {
      const turn = Math.floor(((Math.atan2(z + 0.5 - c, x + 0.5 - c) + Math.PI) / (Math.PI * 2)) * 24 + (y > 5 ? 0.5 : 0)) % 24;
      return noise(turn, y > 5 ? 1 : 0) > 0.6 ? tone(STONE, 0.94) : STONE;
    };
  fountain
    .cylinder(c, 0, c, 41, 11, (x, y, z) => (y < 3 ? tone(STONE_SHADE, 0.95) : paintAt(stoneBlock, x, y, z)))
    .cylinder(c, 11, c, 43, 3, tone(STONE, 1.08))
    .cylinder(c, 8, c, 37, 6, null)
    .cylinder(c, 7, c, 37, 2, ripples(c, c));
  fountain
    .cylinder(c, 9, c, 9, 4, STONE_SHADE)
    .cylinder(c, 13, c, 5, 14, (x, _y, z) => ((x + z) % 3 === 0 ? tone(STONE, 0.86) : STONE))
    .cylinder(c, 26, c, 12, 2, STONE_SHADE, 0, 17)
    .cylinder(c, 28, c, 20, 4, STONE)
    .cylinder(c, 30, c, 18, 2, null)
    .cylinder(c, 29, c, 18, 2, ripples(c, c));
  fountain
    .cylinder(c, 31, c, 3.4, 9, STONE)
    .cylinder(c, 40, c, 6, 2, STONE_SHADE, 0, 8)
    .cylinder(c, 42, c, 9.4, 3, STONE)
    .cylinder(c, 44, c, 7.6, 1, WATER_LIGHT)
    .ball(c, 48, c, 4, 4, 4, FOAM)
    .box(c - 1, 50, c - 1, 2, 7, 2, FOAM);
  // Water falls in short curtains from bowl to bowl.
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.13;
    for (let y = 0; y < 21; y += 7) {
      const out = 20.5 + Math.sqrt(y / 21) * 5;
      fountain.box(c + Math.cos(angle) * out - 1.5, 24 - y, c + Math.sin(angle) * out - 1.5, 3, 7, 3, (_x, py) =>
        py % 4 < 2 ? FOAM : WATER_LIGHT,
      );
    }
  }
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2 + 0.3;
    for (let y = 0; y < 12; y += 6) {
      const out = 10 + Math.sqrt(y / 12) * 3;
      fountain.box(c + Math.cos(angle) * out - 1, 39 - y, c + Math.sin(angle) * out - 1, 2, 6, 2, FOAM);
    }
  }
  songbird(fountain, 14, 14, 73, PAPER, 1);
  return fountain;
}

/** Wall fountain: water runs from a small tiled niche into a half-round basin. */
function wallFountain(): ArtGrid {
  const w = 48,
    fountain = new ArtGrid(w, 62, 30),
    c = w / 2,
    tiles = [TEAL.colour, PAPER, rgb("#8fd0c4"), PAPER];
  fountain.shape(
    2,
    0,
    0,
    w - 4,
    62,
    7,
    (u, v) => v < 40 || Math.hypot(u + 0.5 - 22, v - 40) < 22,
    (x, y) => fieldStone(x, y, 2),
  );
  fountain.shape(
    8,
    18,
    6,
    32,
    38,
    1,
    (u, v) => v < 22 || Math.hypot(u + 0.5 - 16, v - 22) < 15.6,
    (x, y) => {
      const edge = Math.hypot(x + 0.5 - c, Math.max(0, y - 40)) > 13.4 || (y <= 40 && Math.abs(x + 0.5 - c) > 13.4);
      return edge ? STONE : tiles[((x >> 2) + (y >> 2) * 3) % 4]!;
    },
  );
  fountain
    .softBox(c - 6, 35, 6, 12, 11, 5, 3, (x, y) =>
      (x === c - 3 || x === c + 2) && y === 42 ? INK : y > 43 && x % 3 === 0 ? tone(MUSTARD.colour, 0.84) : MUSTARD.colour,
    )
    .box(c - 2, 37, 10, 4, 3, 2, tone(MUSTARD.colour, 0.7));
  for (let y = 12; y < 38; y += 1) {
    const z = 12 + Math.round((38 - y) ** 0.5 * 0.8);
    fountain.box(c - 1, y, z, 3, 1, 2, y % 4 === 0 ? WATER_LIGHT : FOAM);
  }
  fountain.shape(
    1,
    0,
    6,
    46,
    14,
    24,
    (u, _v, t) => (u - 22.5) ** 2 / 23.2 ** 2 + t ** 2 / 23.6 ** 2 < 1,
    (x, y, z) => (y > 11 ? tone(STONE, 1.08) : fieldStone(x + z, y, 3)),
  );
  fountain
    .shape(4, 10, 6, 40, 4, 20, (u, _v, t) => (u - 19.5) ** 2 / 20 ** 2 + t ** 2 / 20 ** 2 < 1, null)
    .shape(4, 9, 6, 40, 2, 20, (u, _v, t) => (u - 19.5) ** 2 / 20 ** 2 + t ** 2 / 20 ** 2 < 1, ripples(c, 18));
  for (const [x, r] of [
    [5, 6], [43, 5],
  ] as const) {
    leafClump(fountain, x, 3, 9, r, 5, 5, GREEN);
    for (const [dx, y] of [
      [-1, 6], [2, 4],
    ] as const)
      dab(fountain, x + dx, y, 13, 1, rgb("#ff92bb"));
  }
  return trimmed(fountain);
}

/** Bird bath: a stone bowl of blue water with one blue bird on its rim. */
function birdBath(): ArtGrid {
  const bath = new ArtGrid(34, 44, 34),
    c = 17;
  bath
    .cylinder(c, 0, c, 9, 3, STONE_SHADE)
    .cylinder(c, 3, c, 4, 16, tone(STONE_SHADE, 0.9))
    .cylinder(c, 18, c, 7, 3, STONE_SHADE, 0, 12)
    .cylinder(c, 21, c, 15.6, 4, STONE)
    .cylinder(c, 23, c, 12.6, 2, null)
    .cylinder(c, 22, c, 12.6, 1, ripples(c, c));
  songbird(bath, 17, 25, 9, rgb("#4f86ea"), -1);
  leafClump(bath, 9, 2, 24, 6, 4, 5, FRESH_GREEN);
  return trimmed(bath);
}
/**
 * Fat little bird, about 12 cubes long: round body, head with a black eye, orange beak, light belly; `way` 1 looks to the
 * right.
 */
export function songbird(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb, way: 1 | -1): void {
  const long = 14,
    from = (dx: number, w: number) => (way > 0 ? x + dx : x + long - dx - w),
    beak = rgb("#ff9a2e");
  grid
    .box(from(0, 4), y + 3, z - 1, 4, 2, 3, tone(colour, 0.72))
    .softBox(from(2, 9), y, z - 4, 9, 6, 8, 2.4, (px, py) =>
      py < y + 3 && (way > 0 ? px > x + 6 : px < x + 7) ? tone(CREAM.colour, 1.1) : colour,
    );
  grid.softBox(from(6, 6), y + 4, z - 3, 6, 6, 6, 2, tone(colour, 1.1)).box(from(12, 2), y + 6, z - 1, 2, 2, 2, beak);
  for (const side of [z + 2, z - 3])
    grid
      .box(from(9, 1), y + 7, side, 1, 2, 1, INK)
      .box(from(3, 4), y + 3, side + (side > z ? 1 : -1), 4, 2, 1, tone(colour, 0.72));
}

/** Bird house on a bare pole: a big round door, a perch, and its yellow bird on the roof. */
function birdHouse(colour: Rgb): ArtGrid {
  const house = new ArtGrid(30, 90, 28),
    c = 15,
    roof = tone(WALNUT.colour, 0.94);
  house.box(c - 2, 0, 12, 4, 44, 4, wood(HONEY.colour, 30, "y")).roundTop(3, 43, 3, 24, 3, 22, 2, wood(HONEY.colour, 30));
  house.box(6, 46, 5, 18, 16, 17, colour);
  for (let k = 0; k < 6; k += 1) house.box(6 + k * 2 - (k ? 1 : 0), 62 + k * 2, 5, 18 - k * 4 + (k ? 2 : 0), 2, 17, colour);
  for (let k = 0; k < 7; k += 1)
    for (const x of [1 + k * 2, 27 - k * 2]) house.box(x, 58 + k * 2, 2, 2, 4, 23, x < c ? tone(roof, 1.2) : roof);
  house
    .shape(c - 5, 50, 21, 10, 11, 1, (u, v) => Math.hypot(u - 4.5, (v - 5) * 0.9) < 5, INK)
    .box(c - 1, 46, 22, 2, 2, 4, HONEY.colour);
  songbird(house, 8, 73, 14, rgb("#ffcf4a"), 1);
  leafClump(house, c - 4, 2, 15, 6, 4, 5, GREEN);
  return trimmed(house);
}

/** Round stone well with a small red roof, a roller with a crank, and the bucket on its rope. */
function wishingWell(): ArtGrid {
  const w = 56,
    d = 50,
    well = new ArtGrid(w, 72, d),
    cx = w / 2,
    cz = d / 2,
    shingle = rgb("#c45b45");
  well
    .cylinder(cx, 0, cz, 20, 17, (x, y, z) =>
      fieldStone(Math.round(((Math.atan2(z + 0.5 - cz, x + 0.5 - cx) + Math.PI) / (Math.PI * 2)) * 121), y, 6),
    )
    .cylinder(cx, 17, cz, 21.6, 3, tone(STONE, 1.05))
    .cylinder(cx, 8, cz, 14, 12, null)
    .cylinder(cx, 9, cz, 14, 2, ripples(cx, cz));
  for (const x of [6, w - 11]) well.box(x, 18, cz - 3, 5, 38, 5, wood(WALNUT.colour, 5, "y"));
  // The roller with its rope and crank, and the bucket that hangs from it over the water.
  well
    .box(8, 36, cz - 1, w - 16, 4, 4, HONEY.colour)
    .box(cx - 5, 35, cz - 2, 10, 6, 6, CREAM.colour)
    .box(w - 6, 36, cz, 5, 2, 2, INK)
    .box(w - 3, 30, cz, 2, 8, 2, INK)
    .box(cx - 1, 24, cz, 2, 12, 2, CREAM.colour)
    .cylinder(cx, 13, cz + 1, 5, 9, (_x, y) => (y === 15 || y === 20 ? INK : HONEY.colour), 0, 6)
    .cylinder(cx, 21, cz + 1, 5, 1, WATER_LIGHT);
  // A small roof far enough back that one looks into the well.
  const eave = 54,
    rows = 5,
    reach = 14;
  for (let k = 0; k < rows; k += 1)
    for (const side of [-1, 1]) {
      const near = side < 0 ? cz - reach + k * 3 : cz + reach - 3 - k * 3;
      well.box(1, eave + k * 3, near - 1, w - 2, 4, 4, k % 2 ? tone(shingle, 0.88) : shingle);
    }
  well.box(0, eave + rows * 3 - 1, cz - 2, w, 3, 4, tone(shingle, 1.2));
  leafClump(well, 46, 4, cz + 17, 7, 6, 6, FRESH_GREEN);
  return trimmed(well);
}

/** Wooden bridge with a gentle hump; people walk over it from left to right. */
function pondBridge(colour: Rgb): ArtGrid {
  const w = 128,
    d = 46,
    bridge = new ArtGrid(w, 40, d),
    hump = (x: number) => Math.round(Math.sin((x / (w - 1)) * Math.PI) * 7),
    dark = tone(colour, 0.8);
  for (let x = 0; x < w; x += 1) {
    const y = hump(x);
    bridge
      .box(x, y, 3, 1, 2, d - 6, (px, _y, z) =>
        px % 6 === 5 ? dark : noise(Math.floor(px / 6), z >> 4) > 0.75 ? tone(colour, 0.94) : colour,
      )
      .box(x, Math.max(0, y - 4), 3, 1, Math.min(4, y), 4, dark)
      .box(x, Math.max(0, y - 4), d - 7, 1, Math.min(4, y), 4, dark);
  }
  for (const z of [2, d - 6]) {
    for (const x of [2, 32, 62, 92, 122]) {
      const y = hump(x + 2);
      bridge
        .box(x, Math.max(0, y - 4), z, 4, 26, 4, wood(CORAL.colour, 30, "y"))
        .box(x - 1, y + 21, z - 1, 6, 2, 6, tone(CORAL.colour, 1.14))
        .box(x + 1, y + 23, z + 1, 2, 2, 2, MUSTARD.colour);
    }
    for (let x = 4; x < 124; x += 1) {
      bridge
        .box(x, hump(x) + 16, z + 1, 1, 3, 2, x % 30 < 2 ? tone(CORAL.colour, 0.84) : CORAL.colour)
        .box(x, hump(x) + 9, z + 1, 1, 2, 2, tone(CORAL.colour, 0.86));
    }
  }
  return trimmed(bridge);
}

// ---------- tools

/** Wheelbarrow used as a flower pot. */
function wheelbarrow(colour: Rgb): ArtGrid {
  const barrow = new ArtGrid(40, 32, 64),
    c = 20;
  barrow.shape(
    c - 2,
    0,
    1,
    4,
    14,
    14,
    (_u, v, t) => Math.hypot(v - 6.5, t - 6.5) < 7,
    (_x, y, z) => (Math.hypot(y - 6.5, z - 7.5) < 2 ? METAL : Math.hypot(y - 6.5, z - 7.5) < 4.4 ? MUSTARD.colour : INK),
  );
  for (const x of [8, 29]) {
    barrow
      .bar(x < c ? c - 4 : c + 3, 7, 6, x, 12, 26, 3, HONEY.colour)
      .bar(x, 12, 26, x < c ? 5 : 34, 18, 60, 3, HONEY.colour)
      .box(x < c ? 3 : 32, 17, 55, 4, 4, 8, INK)
      .bar(x, 11, 42, x, 0, 44, 3, INK);
  }
  for (let y = 0; y < 11; y += 2) {
    const grow = y >> 1;
    barrow.roundTop(9 - grow, 10 + y, 14 - grow, 22 + grow * 2, 2, 28 + grow, 2, (_x, py) =>
      py > 19 ? tone(colour, 1.14) : colour,
    );
  }
  barrow.roundTop(6, 19, 11, 28, 2, 29, 2, rgb("#5a3b2e"));
  const flowers: readonly [x: number, z: number, h: number, petal: Rgb][] = [
    [11, 16, 27, CORAL.colour], [19, 14, 29, YELLOW], [28, 17, 27, rgb("#ff92bb")], [14, 24, 26, PAPER],
    [23, 25, 28, rgb("#a884ea")], [30, 28, 25, CORAL.colour], [11, 33, 25, rgb("#a884ea")], [20, 34, 26, rgb("#ff92bb")],
    [28, 36, 24, YELLOW],
  ];
  for (const [x, z] of [
    [12, 18], [22, 17], [29, 22], [15, 28], [25, 32], [12, 36],
  ] as const)
    leafClump(barrow, x, 21, z, 5.6, 3.4, 5.6, GREEN);
  for (const [x, z, h, petal] of flowers) {
    barrow
      .box(x, 20, z, 1, h - 20, 1, FRESH_GREEN[0])
      .box(x - 2, h, z - 1, 5, 1, 3, petal)
      .box(x - 1, h, z - 2, 3, 1, 5, petal)
      .box(x, h, z, 1, 2, 1, petal === YELLOW ? CORAL.colour : YELLOW);
  }
  return trimmed(barrow);
}

/** Watering can: a round body with water in it, a big handle to the left, a long spout with a broad rose to the right. */
function wateringCan(colour: Rgb): ArtGrid {
  const can = new ArtGrid(44, 28, 16),
    cx = 17,
    z = 8,
    light = tone(colour, 1.18),
    dark = tone(colour, 0.76);
  can.cylinder(cx, 0, z, 7.6, 14, (x, y) => (y < 2 ? dark : x < cx - 3 ? light : colour)).cylinder(cx, 13, z, 6, 1, WATER);
  can
    .bar(cx + 6, 3, z, 34, 17, z, 4, colour)
    .bar(33, 17, z, 38, 17, z, 3, colour)
    .box(37, 12, z - 5, 3, 9, 10, light)
    .box(40, 13, z - 4, 1, 7, 8, INK);
  // The handle leaves a wide opening behind the body.
  return trimmed(
    can
      .bar(cx - 4, 13, z, cx - 8, 20, z, 3, dark)
      .bar(cx - 8, 20, z, 4, 20, z, 3, dark)
      .bar(4, 20, z, 2, 9, z, 3, dark)
      .bar(2, 9, z, cx - 7, 4, z, 3, dark),
  );
}

const CHARCOAL = { id: "black", name: { en: "black", th: "ดำ" }, swatch: rgb("#4a4458"), colour: rgb("#4a4458") } as const;
type StripeFinish = ArtFinish & { colour: Rgb };
const CLOTHS: readonly StripeFinish[] = [TEAL, CORAL, NAVY, MUSTARD, ROSE];
const BENCH_LOOKS = [HONEY, OAK, WALNUT, WHITEWOOD, TEAL, CORAL, NAVY] as const;
const BENCH_WORDS = ["bench", "seat", "park", "ม้านั่ง", "ที่นั่ง"];

export const GARDEN_FURNITURE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(BENCH_LOOKS, ({ colour }) => ({
    model: "bench-park",
    name: { en: "Park bench", th: "ม้านั่งในสวน" },
    category: "outdoor",
    search: BENCH_WORDS,
    size: [64, 30, 24],
    solid: true,
    seat: SEAT,
    build: () => trimmed(parkBench(colour)),
  })),
  single({
    model: "bench-stone",
    name: { en: "Stone bench", th: "ม้านั่งหิน" },
    category: "outdoor",
    search: [...BENCH_WORDS, "หิน"],
    size: [60, 14, 26],
    solid: true,
    seat: SEAT,
    build: stoneBench,
  }),
  ...inFinishes(FABRICS, ({ colour }) => ({
    model: "bench-swing",
    name: { en: "Garden swing", th: "ชิงช้าสวน" },
    category: "outdoor",
    search: [...BENCH_WORDS, "swing", "ชิงช้า"],
    size: [78, 65, 38],
    solid: true,
    seat: 15,
    build: () => swingBench(colour),
  })),
  ...inFinishes([HONEY, OAK, WALNUT, WHITEWOOD], ({ colour }) => ({
    model: "picnic-table",
    name: { en: "Picnic table", th: "โต๊ะปิกนิก" },
    category: "outdoor",
    search: ["table", "bench", "food", "โต๊ะ"],
    size: [72, 32, 34],
    solid: true,
    top: TABLE,
    build: () => picnicTable(colour),
  })),
  ...inFinishes([HONEY, OAK, WALNUT, WHITEWOOD], ({ colour }) => ({
    model: "picnic-bench",
    name: { en: "Picnic bench", th: "ม้านั่งโต๊ะปิกนิก" },
    category: "outdoor",
    search: BENCH_WORDS,
    size: [72, 14, 16],
    solid: true,
    seat: SEAT,
    build: () => picnicBench(colour),
  })),
  ...inFinishes(FABRICS, ({ colour }) => ({
    model: "parasol-table",
    name: { en: "Parasol table", th: "โต๊ะร่มสนาม" },
    category: "outdoor",
    search: ["umbrella", "café", "terrace", "ร่ม", "โต๊ะ"],
    size: [72, 75, 72],
    solid: true,
    blocks: [66, 66],
    build: () => parasolSet(colour),
  })),
  ...inFinishes(CLOTHS, ({ colour }) => ({
    model: "deck-chair",
    name: { en: "Deck chair", th: "เก้าอี้ผ้าใบชายหาด" },
    category: "outdoor",
    search: ["beach", "lounger", "seat", "ทะเล", "เก้าอี้"],
    size: [32, 41, 44],
    solid: true,
    seat: 12,
    build: () => deckChair(colour),
  })),
  ...inFinishes(
    [
      { ...CORAL, second: MUSTARD.colour }, { ...TEAL, second: NAVY.colour }, { ...PLUM, second: ROSE.colour },
    ],
    ({ colour, second }) => ({
      model: "hammock",
      name: { en: "Hammock between posts", th: "เปลญวนผูกเสา" },
      category: "outdoor",
      search: ["rest", "nap", "seat", "เปล", "นอนเล่น"],
      size: [78, 44, 30],
      solid: true,
      seat: SEAT,
      build: () => hammock(colour, second),
    }),
  ),
  ...inFinishes(CLOTHS, ({ colour }) => ({
    model: "tent",
    name: { en: "Camping tent", th: "เต็นท์" },
    category: "outdoor",
    search: ["camp", "sleep", "ตั้งแคมป์"],
    size: [76, 53, 72],
    solid: true,
    light: { radiusM: 2, colour: rgb("#ffd98a") },
    build: () => campingTent(colour),
  })),
  single({
    model: "campfire",
    name: { en: "Campfire", th: "กองไฟ" },
    category: "outdoor",
    search: ["fire", "camp", "marshmallow", "ไฟ", "ตั้งแคมป์"],
    size: [42, 32, 38],
    solid: true,
    light: { radiusM: 4, colour: rgb("#ffb45e") },
    build: campfire,
  }),
  ...inFinishes([CORAL, CHARCOAL, TEAL], ({ colour }) => ({
    model: "barbecue",
    name: { en: "Barbecue", th: "เตาปิ้งย่าง" },
    category: "outdoor",
    search: ["grill", "food", "bbq", "ปิ้งย่าง", "บาร์บีคิว"],
    size: [54, 33, 34],
    solid: true,
    light: { radiusM: 1.4, colour: rgb("#ff9a5e") },
    build: () => barbecue(colour),
  })),
  single({
    model: "fountain-large",
    name: { en: "Large fountain", th: "น้ำพุใหญ่" },
    category: "outdoor",
    search: ["water", "plaza", "น้ำ", "ลานกว้าง"],
    size: [88, 57, 88],
    solid: true,
    build: largeFountain,
  }),
  single({
    model: "fountain-wall",
    name: { en: "Wall fountain", th: "น้ำพุผนัง" },
    category: "outdoor",
    search: ["water", "tiles", "น้ำ"],
    size: [48, 62, 30],
    solid: true,
    build: wallFountain,
  }),
  single({
    model: "bird-bath",
    name: { en: "Bird bath", th: "อ่างอาบน้ำนก" },
    category: "garden",
    search: ["water", "bird", "นก"],
    size: [32, 35, 32],
    solid: true,
    blocks: [18, 18],
    build: birdBath,
  }),
  ...inFinishes([TEAL, CORAL, MUSTARD, WHITEWOOD], ({ colour }) => ({
    model: "bird-house",
    name: { en: "Bird house on a pole", th: "บ้านนกบนเสา" },
    category: "garden",
    search: ["bird", "nest", "นก"],
    size: [28, 83, 24],
    solid: true,
    blocks: [10, 10],
    build: () => birdHouse(colour),
  })),
  single({
    model: "well",
    name: { en: "Wishing well", th: "บ่อน้ำมีหลังคา" },
    category: "garden",
    search: ["water", "bucket", "บ่อน้ำ"],
    size: [56, 71, 46],
    solid: true,
    build: wishingWell,
  }),
  ...inFinishes([HONEY, OAK, WALNUT], ({ colour }) => ({
    model: "pond-bridge",
    name: { en: "Pond bridge", th: "สะพานข้ามสระ" },
    category: "garden",
    search: ["water", "japanese", "สะพาน", "ญี่ปุ่น"],
    size: [128, 32, 44],
    build: () => pondBridge(colour),
  })),
  ...inFinishes([TEAL, CORAL, MUSTARD], ({ colour }) => ({
    model: "wheelbarrow",
    name: { en: "Wheelbarrow with flowers", th: "รถเข็นสวนปลูกดอกไม้" },
    category: "garden",
    search: ["flowers", "tool", "ดอกไม้", "รถเข็น"],
    size: [62, 31, 34],
    solid: true,
    build: () => wheelbarrow(colour).turned(1),
  })),
  ...inFinishes(CLOTHS, ({ colour }) => ({
    model: "watering-can",
    name: { en: "Watering can", th: "บัวรดน้ำ" },
    category: "garden",
    search: ["tool", "water", "รดน้ำต้นไม้"],
    size: [42, 23, 16],
    small: true,
    build: () => wateringCan(colour),
  })),
];
