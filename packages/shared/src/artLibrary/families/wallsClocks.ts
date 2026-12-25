import { ART_EFFECT, type ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, HONEY, INK, LAMP_LIGHT, MUSTARD, NAVY, PAPER, ROSE, TEAL, WALNUT, WOODS, foliage, rgb, tone, wood,
} from "../materials.js";
import { BLACK, BRASS, FRAMES, GOLD, LEAF_DARK, LEAF_MID, WHITE, colourFinish, wallGrid } from "./wallsCommon.js";
import { Painting } from "./wallsPainting.js";

// Clocks and mirrors.

/** A round thing on the wall: rim, a dark line inside it and a painted face one cube deeper. */
function roundPlate(grid: ArtGrid, cx: number, cy: number, r: number, edge: number, rim: Rgb, face: Painting, depth = 3): void {
  const size = Math.ceil(r * 2),
    x = Math.round(cx - r),
    y = Math.round(cy - r);
  const from = (u: number, v: number) => Math.hypot(x + u + 0.5 - cx, y + v + 0.5 - cy);
  grid.shape(
    x,
    y,
    0,
    size,
    size,
    depth,
    (u, v) => from(u, v) <= r,
    (_x, _y, _z, u, v) => {
      const inward = r - from(u, v),
        lit = v - u > -size * 0.1;
      return inward < 1.2 ? tone(rim, lit ? 1.14 : 0.84) : inward > edge - 1 ? tone(rim, 0.74) : rim;
    },
  );
  grid.shape(x, y, depth - 1, size, size, 1, (u, v) => from(u, v) <= r - edge, null);
  grid.shape(
    x,
    y,
    depth - 2,
    size,
    size,
    1,
    (u, v) => from(u, v) <= r - edge,
    (px, py) => face.at(px - x, py - y),
  );
}

/** Dial with four bold marks, small ones between them on big dials, and two thick hands; angles are given in hours. */
function dial(size: number, hour: number, minute: number, paper: Rgb = PAPER): Painting {
  const face = new Painting(size, size),
    c = size / 2;
  face.fill(paper);
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6,
      r = c - 5.4,
      main = i % 3 === 0;
    if (main || size > 24) face.rect(c - 1 + Math.sin(a) * r, c - 1 + Math.cos(a) * r, 2, 2, main ? INK : rgb("#c3bacf"));
  }
  const hand = (at: number, length: number) =>
    face.line(c - 1, c - 1, c - 1 + Math.sin((at * Math.PI) / 6) * length, c - 1 + Math.cos((at * Math.PI) / 6) * length, INK, 2);
  hand(hour, c * 0.36);
  hand(minute, c * 0.6);
  return face;
}

const CLOCK = 30;
function roundClock(rim: Rgb): ArtGrid {
  const grid = wallGrid(CLOCK, CLOCK, 4),
    c = CLOCK / 2;
  roundPlate(grid, c, c, c, 3, rim, dial(CLOCK, 10, 2));
  return grid.box(c - 1, c - 1, 2, 2, 2, 1, CORAL.colour);
}

const CUCKOO_W = 32,
  CUCKOO_H = 56,
  CUCKOO_DEPTH = 13;
/** The roof is short, or it would hide the bird from the viewer, who looks down on it. */
const ROOF_DEPTH = 7;
/** A little house with a bird on a perch, a swinging leaf and two fir-cone weights. */
function cuckooClock(colour: Rgb): ArtGrid {
  const grid = wallGrid(CUCKOO_W, CUCKOO_H, CUCKOO_DEPTH),
    base = 22,
    wallW = 22,
    c = CUCKOO_W / 2,
    roof = rgb("#c8553d");
  grid
    .box(c - wallW / 2, base, 0, wallW, 20, 6, wood(colour, 5, "y"))
    .shape(
      c - wallW / 2,
      base + 20,
      0,
      wallW,
      12,
      6,
      (u, v) => Math.abs(u + 0.5 - wallW / 2) < wallW / 2 - v,
      wood(colour, 5, "y"),
    );
  grid.box(c - 13, base - 2, 0, 26, 2, 8, tone(colour, 0.8));
  // Shingled roof: two slopes that stand out over the front.
  for (let step = 0; step < 15; step += 1)
    for (const x of [c - 16 + step, c + 15 - step])
      grid.box(x, base + 15 + step, 0, 1, 4, ROOF_DEPTH, (_x, _y, z) => (z % 4 === 0 ? tone(roof, 0.8) : roof));
  grid.box(c - 1, base + 29, 0, 2, 5, ROOF_DEPTH, tone(roof, 1.2));
  const small = dial(18, 3, 0, CREAM.colour);
  grid.shape(
    c - 9,
    base + 1,
    6,
    18,
    18,
    1,
    (u, v) => Math.hypot(u - 8.5, v - 8.5) <= 8.6,
    (_x, _y, _z, u, v) => (Math.hypot(u - 8.5, v - 8.5) > 7.4 ? tone(colour, 0.6) : small.at(u, v)),
  );
  // The open door, and the bird that has come out of it on its arm.
  grid
    .box(c - 6, base + 19, 5, 12, 10, 1, rgb("#4a2f3c"))
    .box(c - 9, base + 19, 6, 3, 9, 2, tone(roof, 1.25))
    .box(c + 6, base + 19, 6, 3, 9, 2, tone(roof, 1.25));
  const blue = rgb("#3f9be0");
  grid
    .box(c - 1, base + 18, 6, 2, 2, 4, BRASS)
    .softBox(c - 5, base + 20, 6, 10, 9, 5, 2, blue)
    .box(c - 3, base + 20, 10, 6, 4, 1, WHITE)
    .box(c - 4, base + 25, 10, 2, 2, 1, INK)
    .box(c + 2, base + 25, 10, 2, 2, 1, INK)
    .box(c - 1, base + 23, 11, 2, 2, 2, MUSTARD.colour)
    .box(c - 1, base + 29, 8, 2, 2, 2, blue);
  for (const side of [-1, 1])
    grid.ball(c + side * 11, base + 1, 7, 3.4, 2.6, 2, foliage()).box(c + side * 11 - 1, base + 1, 8, 2, 2, 1, CORAL.colour);
  // The pendulum has swung to one side; the chains hang straight.
  grid
    .bar(c, base - 2, 3, c + 5, 9, 3, 1, BRASS)
    .shape(c, 3, 2, 10, 9, 2, (u, v) => (u - 4.5) ** 2 / 20 + (v - 4) ** 2 / 17 < 1, tone(BRASS, 1.1));
  for (const [x, end] of [[c - 9, 6], [c - 4, 0]] as const)
    grid
      .box(x, end + 7, 3, 1, base - 9 - end, 1, (_x, y) => (y % 2 ? BRASS : tone(BRASS, 0.76)))
      .softBox(x - 2, end, 1, 5, 8, 4, 2, (_x, y) => (y % 3 === 0 ? tone(WALNUT.colour, 0.7) : WALNUT.colour));
  return grid;
}

const DIGITAL_W = 48,
  DIGITAL_H = 20;
function digitalClock(light: Rgb): ArtGrid {
  const grid = wallGrid(DIGITAL_W, DIGITAL_H, 4),
    dim = tone(light, 0.24),
    face = new Painting(DIGITAL_W - 6, DIGITAL_H - 5, 3);
  face.fill(rgb("#2a2440")).text(3, 1, "88:88", dim, 2).text(3, 1, "09:41", light, 2);
  // The colon stands closer than a letter would.
  grid.softBox(0, 0, 0, DIGITAL_W, DIGITAL_H, 3, 1, (_x, _y, _z, u, v) => (v >= DIGITAL_H - 1 || u === 0 ? tone(INK, 1.2) : INK));
  return grid
    .box(3, 3, 3, face.w, face.h, 1, face.paint(), ART_EFFECT.glow)
    .box(DIGITAL_W - 6, 1, 3, 2, 1, 1, light, ART_EFFECT.blink);
}

const WORLD_W = 80,
  WORLD_H = 42;
/** Three clocks for three offices, each with the letters of its city on a plate below it. */
function worldClocks(colour: Rgb): ArtGrid {
  const grid = wallGrid(WORLD_W, WORLD_H, 5),
    r = 11;
  grid
    .box(0, 2, 0, WORLD_W, WORLD_H - 4, 2, wood(colour, 9, "x"))
    .box(0, WORLD_H - 2, 0, WORLD_W, 2, 3, tone(colour, 1.1))
    .box(0, 0, 0, WORLD_W, 2, 3, tone(colour, 0.86));
  const cities: readonly [name: string, hour: number, minute: number, rim: Rgb][] = [
    ["BKK", 10, 0, CORAL.colour], ["LON", 3, 0, TEAL.colour], ["NYC", 10.5, 6, NAVY.colour],
  ];
  cities.forEach(([city, hour, minute, rim], i) => {
    const cx = 14 + i * 26,
      layer = wallGrid(WORLD_W, WORLD_H, 3),
      label = new Painting(19, 10, 3).fill(WHITE).centredText(0, 19, 2, city, INK);
    roundPlate(layer, cx, WORLD_H - 14, r, 2, rim, dial(r * 2, hour, minute));
    grid.add(layer, 0, 0, 1).box(cx - 9, 3, 2, 19, 10, 1, label.paint());
  });
  return grid;
}

const CAT_W = 20,
  CAT_H = 48;
/** Its tail is the pendulum. */
function catClock(fur: Rgb): ArtGrid {
  const grid = wallGrid(CAT_W, CAT_H, 6),
    c = CAT_W / 2,
    shade = tone(fur, 0.78);
  grid.softBox(c - 9, 12, 0, 18, 21, 4, 4, fur).softBox(c - 10, 29, 0, 20, 16, 5, 4, fur);
  for (const side of [0, 1])
    grid.shape(
      side ? c + 3 : c - 10,
      41,
      0,
      7,
      7,
      3,
      (u, v) => (side ? 6 - u : u) <= 7 - v && v < 7,
      (_x, _y, _z, u, v) => {
        const a = side ? 6 - u : u;
        return a > 0 && a < 5 - v ? ROSE.colour : fur;
      },
    );
  // Eyes that look to the side, whiskers and a bow.
  for (const x of [c - 7, c + 2])
    grid.box(x, 35, 5, 5, 5, 1, (_x, _y, _z, u, v) =>
      (u === 0 || u === 4) && (v === 0 || v === 4) ? null : u > 2 && v > 0 && v < 4 ? INK : WHITE,
    );
  grid
    .box(c - 1, 33, 5, 2, 1, 1, ROSE.colour)
    .box(c - 3, 31, 5, 6, 2, 1, WHITE)
    .box(c - 1, 31, 5, 2, 1, 1, INK)
    .box(c - 5, 27, 3, 4, 4, 2, CORAL.colour)
    .box(c + 1, 27, 3, 4, 4, 2, CORAL.colour)
    .box(c - 1, 28, 3, 2, 2, 3, tone(CORAL.colour, 1.2));
  const belly = dial(14, 3, 0);
  grid.shape(c - 7, 13, 4, 14, 14, 1, (u, v) => Math.hypot(u - 6.5, v - 6.5) < 7, belly.paint());
  grid.box(c - 7, 10, 1, 4, 3, 4, WHITE).box(c + 3, 10, 1, 4, 3, 4, WHITE);
  return grid
    .bar(c, 12, 2, c - 5, 6, 2, 3, fur)
    .bar(c - 5, 6, 2, c - 8, 1, 2, 3, shade)
    .box(c - 10, 0, 1, 3, 2, 2, WHITE);
}

const SUNBURST = 42;
function sunburstClock(colour: Rgb): ArtGrid {
  const grid = wallGrid(SUNBURST, SUNBURST, 4),
    c = SUNBURST / 2;
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8,
      reach = i % 2 ? c - 5 : c - 1.5;
    grid.bar(
      c + Math.cos(a) * 8,
      c + Math.sin(a) * 8,
      1,
      c + Math.cos(a) * reach,
      c + Math.sin(a) * reach,
      1,
      2,
      i % 2 ? tone(colour, 0.84) : colour,
    );
    if (i % 2)
      grid.box(Math.round(c + Math.cos(a) * reach) - 1, Math.round(c + Math.sin(a) * reach) - 1, 0, 3, 3, 3, CORAL.colour);
  }
  roundPlate(grid, c, c, 11, 2, tone(colour, 0.9), dial(22, 2, 9, CREAM.colour));
  return grid
    .box(c - 1, c - 1, 2, 2, 2, 2, CORAL.colour)
    .box(c - 1, 0, 1, 2, 2, 1, colour)
    .box(c - 1, SUNBURST - 2, 1, 2, 2, 1, colour);
}

// ---- mirrors

/** What a mirror shows: the pale room, a blurred plant and lamp, and slanting light across it. */
function reflection(w: number, h: number): Painting {
  const glass = new Painting(w, h);
  glass.fill((_x, y) => (y < h * 0.22 ? rgb("#cdb7a4") : y < h * 0.26 ? rgb("#b3a2c0") : rgb("#bfdcec")));
  glass
    .disc(w * 0.22, h * 0.36, Math.max(3, w * 0.13), rgb("#8cc3a0"))
    .rect(w * 0.18, h * 0.16, Math.max(2, w * 0.08), h * 0.1, rgb("#d99a80"));
  glass.rect(w * 0.6, h * 0.52, w * 0.26, h * 0.2, rgb("#e6f6fb")).rect(w * 0.72, h * 0.52, 1, h * 0.2, rgb("#a9c8dc"));
  const streak = (x: number, y: number) => {
    const s = x + y * 0.6 - w * 0.62;
    return (s > 0 && s < w * 0.16) || (s > w * 0.24 && s < w * 0.3);
  };
  return glass.where(streak, (x, y) => tone(glass.at(x, y)!, 1.3));
}

const MIRROR = 38;
function roundMirror(colour: Rgb): ArtGrid {
  const grid = wallGrid(MIRROR, MIRROR + 5, 4),
    c = MIRROR / 2;
  roundPlate(grid, c, c, c, 3, colour, reflection(MIRROR, MIRROR));
  // It hangs on a leather strap.
  return grid
    .bar(c - 7, MIRROR - 3, 1, c - 1, MIRROR + 2, 1, 2, WALNUT.colour)
    .bar(c + 7, MIRROR - 3, 1, c + 1, MIRROR + 2, 1, 2, WALNUT.colour)
    .box(c - 1, MIRROR + 2, 0, 3, 3, 4, BRASS);
}

const TALL_W = 32,
  TALL_H = 64;
function tallMirror(colour: Rgb): ArtGrid {
  const grid = wallGrid(TALL_W, TALL_H, 4),
    r = TALL_W / 2,
    spring = TALL_H - r,
    glass = reflection(TALL_W, TALL_H);
  const inside = (margin: number) => (u: number, v: number) =>
    u >= margin && u < TALL_W - margin && v >= margin && (v < spring || Math.hypot(u + 0.5 - r, v + 0.5 - spring) < r - margin);
  const frame: ArtPaint = (_x, _y, _z, u, v) =>
    inside(1)(u, v) ? (inside(2)(u, v) ? tone(colour, 0.74) : colour) : tone(colour, u < r ? 1.14 : 0.88);
  grid
    .shape(0, 0, 0, TALL_W, TALL_H, 3, inside(0), frame)
    .shape(0, 0, 1, TALL_W, TALL_H, 2, inside(3), null)
    .shape(0, 0, 1, TALL_W, TALL_H, 1, inside(3), glass.paint());
  // A jacket sleeve of dried flowers in one corner.
  return grid
    .bar(3, 4, 3, 8, 14, 3, 1, LEAF_DARK)
    .bar(4, 4, 3, 5, 17, 3, 1, LEAF_MID)
    .box(7, 14, 3, 3, 3, 1, ROSE.colour)
    .box(4, 17, 3, 3, 3, 1, MUSTARD.colour)
    .box(9, 9, 3, 2, 2, 1, WHITE);
}

const SUN = 48;
function sunMirror(colour: Rgb): ArtGrid {
  const grid = wallGrid(SUN, SUN, 4),
    c = SUN / 2;
  const rays = new Painting(SUN, SUN);
  for (let i = 0; i < 16; i += 1) {
    const a = (i * Math.PI) / 8,
      long = i % 2 === 0,
      tip = long ? c + 1.5 : c - 3.5,
      foot = long ? 3.6 : 2.6;
    const across = [Math.cos(a + Math.PI / 2) * foot, Math.sin(a + Math.PI / 2) * foot] as const,
      from = [c + Math.cos(a) * 12, c + Math.sin(a) * 12] as const;
    rays.polygon(
      [
        [from[0] + across[0], from[1] + across[1]], [c + Math.cos(a) * tip, c + Math.sin(a) * tip],
        [from[0] - across[0], from[1] - across[1]],
      ],
      long ? colour : tone(colour, 0.8),
    );
  }
  grid.box(0, 0, 0, SUN, SUN, 2, rays.paint());
  roundPlate(grid, c, c, 14.5, 3, colour, reflection(29, 29), 4);
  return grid;
}

const VANITY_W = 56,
  VANITY_H = 56;
/** Dressing-room mirror: round bulbs in brass sockets around it, brush, lipstick and powder on its ledge. */
function bulbMirror(colour: Rgb): ArtGrid {
  const grid = wallGrid(VANITY_W, VANITY_H, 10),
    ledge = 6,
    glass = reflection(VANITY_W - 22, VANITY_H - ledge - 18);
  grid
    .softBox(0, ledge, 0, VANITY_W, VANITY_H - ledge, 3, 3, (_x, _y, _z, u, v) =>
      Math.min(u, VANITY_W - 1 - u, v, VANITY_H - ledge - 1 - v) === 0 ? tone(colour, 1.15) : colour,
    )
    .box(10, ledge + 8, 2, VANITY_W - 20, glass.h + 2, 1, tone(colour, 0.6))
    .box(11, ledge + 9, 2, glass.w, glass.h, 1, glass.paint());
  const bulb = (x: number, y: number) =>
    grid
      .box(x - 3, y - 3, 3, 6, 6, 1, BRASS)
      .ball(x, y, 4, 3.2, 3.6, 2.4, (bx, by) => (bx < x && by >= y ? WHITE : LAMP_LIGHT), ART_EFFECT.glow);
  for (let i = 0; i < 4; i += 1) bulb(7 + i * 14, VANITY_H - 5);
  for (const y of [15, 28]) for (const x of [5, VANITY_W - 5]) bulb(x, y);
  grid.box(4, ledge - 2, 0, VANITY_W - 8, 3, 10, (_x, _y, _z, _u, v) => tone(colour, v === 2 ? 1.12 : 0.72));
  grid
    .box(17, ledge + 1, 5, 3, 7, 3, TEAL.colour)
    .box(17, ledge + 8, 5, 3, 4, 3, ROSE.colour)
    .box(25, ledge + 1, 5, 3, 4, 3, BRASS)
    .box(25, ledge + 5, 5, 3, 3, 3, CORAL.colour)
    .box(33, ledge + 1, 4, 8, 4, 5, (_x, _y, _z, _u, v) => (v === 3 ? WHITE : ROSE.colour));
  for (const x of [8, VANITY_W - 12]) grid.box(x, 0, 0, 4, ledge - 1, 5, tone(colour, 0.7));
  return grid;
}

const LIGHTS = [
  colourFinish("mint", "mint", "เขียวมิ้นต์", "#7dffc0"),
  colourFinish("amber", "amber", "ส้มอำพัน", "#ffb84d"),
  colourFinish("ice", "ice blue", "ฟ้าน้ำแข็ง", "#8fe3ff"),
  colourFinish("pink", "pink", "ชมพู", "#ff9fd0"),
] as const;
const FURS = [BLACK, colourFinish("ginger", "ginger", "ส้มอมน้ำตาล", "#f0a25a"), TEAL, ROSE] as const;
const CLOCK_WORDS = ["clock", "time", "นาฬิกา", "เวลา"],
  MIRROR_WORDS = ["mirror", "กระจก", "กระจกเงา"];

export const CLOCK_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(FABRICS, (finish) => ({
    model: "clock-round",
    category: "walls",
    name: { en: "Round wall clock", th: "นาฬิกาแขวนทรงกลม" },
    search: CLOCK_WORDS,
    size: [CLOCK, CLOCK, 4],
    wall: 44,
    build: () => roundClock(finish.colour),
  })),
  ...inFinishes([HONEY, WALNUT, TEAL], (finish) => ({
    model: "clock-cuckoo",
    category: "walls",
    name: { en: "Cuckoo clock", th: "นาฬิกานกกาเหว่า" },
    search: [...CLOCK_WORDS, "bird", "pendulum", "นก", "ลูกตุ้ม"],
    size: [CUCKOO_W, CUCKOO_H, CUCKOO_DEPTH],
    wall: 20,
    build: () => cuckooClock(finish.colour),
  })),
  ...inFinishes(LIGHTS, (finish) => ({
    model: "clock-digital",
    category: "walls",
    name: { en: "Digital wall clock", th: "นาฬิกาดิจิทัลติดผนัง" },
    search: [...CLOCK_WORDS, "led", "ตัวเลข"],
    size: [DIGITAL_W, DIGITAL_H, 4],
    wall: 50,
    build: () => digitalClock(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "clock-world",
    category: "walls",
    name: { en: "World clocks", th: "นาฬิกาบอกเวลาสามเมือง" },
    search: [...CLOCK_WORDS, "time zones", "เขตเวลา"],
    size: [WORLD_W, WORLD_H, 5],
    wall: 36,
    build: () => worldClocks(finish.colour),
  })),
  ...inFinishes(FURS, (finish) => ({
    model: "clock-cat",
    category: "walls",
    name: { en: "Cat clock with a swinging tail", th: "นาฬิกาแมวแกว่งหาง" },
    search: [...CLOCK_WORDS, "cat", "แมว"],
    size: [CAT_W, CAT_H, 6],
    wall: 28,
    build: () => catClock(finish.colour),
  })),
  ...inFinishes([GOLD, ...WOODS.slice(0, 3), TEAL], (finish) => ({
    model: "clock-sunburst",
    category: "walls",
    name: { en: "Sunburst clock", th: "นาฬิกาทรงแสงตะวัน" },
    search: [...CLOCK_WORDS, "retro", "star", "ย้อนยุค"],
    size: [SUNBURST, SUNBURST, 4],
    wall: 34,
    build: () => sunburstClock(finish.colour),
  })),
  ...inFinishes([...FRAMES, TEAL], (finish) => ({
    model: "mirror-round",
    category: "walls",
    name: { en: "Round mirror", th: "กระจกกลม" },
    search: MIRROR_WORDS,
    size: [MIRROR, MIRROR + 5, 4],
    wall: 30,
    build: () => roundMirror(finish.colour),
  })),
  ...inFinishes([...FRAMES, ROSE], (finish) => ({
    model: "mirror-tall",
    category: "walls",
    name: { en: "Tall arched mirror", th: "กระจกทรงสูงยอดโค้ง" },
    search: [...MIRROR_WORDS, "full length", "เต็มตัว"],
    size: [TALL_W, TALL_H, 4],
    wall: 8,
    build: () => tallMirror(finish.colour),
  })),
  ...inFinishes([GOLD, ...WOODS.slice(0, 3), CORAL], (finish) => ({
    model: "mirror-sun",
    category: "walls",
    name: { en: "Sun mirror", th: "กระจกทรงพระอาทิตย์" },
    search: [...MIRROR_WORDS, "sun", "พระอาทิตย์"],
    size: [SUN, SUN, 4],
    wall: 28,
    build: () => sunMirror(finish.colour),
  })),
  ...inFinishes([CREAM, ROSE, BLACK, HONEY], (finish) => ({
    model: "mirror-bulbs",
    category: "walls",
    name: { en: "Mirror with light bulbs", th: "กระจกแต่งหน้ามีหลอดไฟ" },
    search: [...MIRROR_WORDS, "vanity", "makeup", "แต่งหน้า"],
    size: [VANITY_W, VANITY_H, 10],
    wall: 22,
    light: { radiusM: 1.6, colour: LAMP_LIGHT },
    build: () => bulbMirror(finish.colour),
  })),
];
