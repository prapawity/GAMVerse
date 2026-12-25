import { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, INK, MUSTARD, NAVY, OAK, PAPER, ROSE, SLATE, TEAL, WALNUT, WHITEWOOD, WOODS, rgb, tone, wood,
} from "../materials.js";
import { pottedSprout } from "../smallThings.js";
import { cookingPot, fryingPan } from "./kitchenCookware.js";
import {
  BRASS,
  BUTTER,
  CHALK,
  
  LEAF,
  LEAF_DARK,
  MINT,
  PEARL,
  RED,
  SKY,
  STEEL,
  STEEL_DARK,
  STEEL_LOOK,
  TOMATO,
  bottle,
  drawFront,
  framed,
  oval,
  ringHandle,
  rounded,
  wheel,
  type ColourFinish,
  type Palette,
} from "./kitchenParts.js";
import { utensilPot } from "./kitchenRun.js";

// Things that keep a kitchen running: racks, shelves, bins, a tray trolley, pots.

/** Dish rack: three large round plates lean one behind the other, a cup stands upside down beside them. */
function dishRack(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(37, 23, 19), wire = look.colour, wide = 37, deep = 19;
  grid.roundTop(0, 0, 0, wide, 2, deep, 2, tone(wire, 0.8));
  for (const [i, rim] of [CORAL.colour, MUSTARD.colour, SKY.colour].entries()) standingPlate(grid, 1 + i * 5, 2, 3 + i * 4, rim);
  oval(grid, 30.5, 2, 9, 5, 4.5, 9, rounded(RED, 10));
  oval(grid, 30.5, 11, 9, 4, 3.5, 1, tone(RED, 1.15));
  ringHandle(grid, 24, 3, 9, 3, 7, tone(RED, 0.85), -1);
  // The wire basket: a rail around it on a few posts, low enough that the plates show.
  for (const z of [0, deep - 1]) {
    for (const x of [0, 9, 18, 27, wide - 1]) grid.box(x, 2, z, 1, 4, 1, wire);
    grid.box(0, 5, z, wide, 2, 1, tone(wire, 1.1));
  }
  for (const x of [0, wide - 1]) grid.box(x, 5, 0, 1, 2, deep, tone(wire, 1.1));
  return grid;
}
/** A plate standing upright, its face toward the viewer: sixteen wide and round to the eye. */
function standingPlate(grid: ArtGrid, x: number, y: number, z: number, rim: Rgb): void {
  const far = (u: number, v: number) => Math.hypot(u - 7.5, v * 0.75 - 7.5);
  grid.shape(x, y, z, 16, 21, 2, (u, v) => far(u, v) < 8, (_x, _y, _z, u, v) => (
    far(u, v) > 7 ? PAPER : far(u, v) > 5.6 ? rim : far(u, v) > 3.6 ? PAPER : tone(PAPER, 0.88)));
}

const SPICES = [rgb("#d92b20"), rgb("#ffb81c"), rgb("#4d9a35"), rgb("#8a4b23"), rgb("#453a42"), rgb("#e8702a")];
/** Spice shelf in two steps, so that both rows show: six large glass jars with white lids, each full of one strong colour. */
function spiceShelf(look: ColourFinish): ArtGrid {
  const width = 44, step = 19, grid = new ArtGrid(width, 37, 13), timber = wood(look.colour, 40);
  grid.box(0, 0, 0, width, 36, 1, tone(look.colour, 0.62));
  for (const x of [0, width - 2]) grid.box(x, 0, 0, 2, step, 13, look.colour).box(x, step, 0, 2, 12, 8, look.colour);
  grid.box(0, 0, 0, width, 3, 13, timber).box(0, step, 0, width, 3, 8, timber);
  SPICES.forEach((spice, i) => grid.add(spiceJar(spice), 3 + (i % 3) * 13, i < 3 ? 3 : step + 3, i < 3 ? 6 : 1));
  return grid;
}

/** Glass jar with a white lid, filled to its neck with one spice. */
function spiceJar(spice: Rgb): ArtGrid {
  const grid = new ArtGrid(12, 15, 6), glass = rgb("#e9f7fb");
  grid.roundTop(0, 0, 0, 12, 12, 6, 1, (_x, _y, _z, u, v) => (
    u === 0 || u === 11 || v > 10 ? glass : u === 2 && v > 1 ? tone(spice, 1.45) : tone(spice, 1.1)));
  return grid.roundTop(1, 12, 0, 10, 3, 6, 1, PAPER);
}

/** Rail with pans, a ladle and a slice, and a row of hanging mugs. */
function panRail(look: ColourFinish): ArtGrid {
  const width = 48,
    grid = new ArtGrid(width, 27, 6);
  grid
    .box(0, 21, 0, width, 5, 2, wood(look.colour, 40))
    .box(1, 24, 3, width - 2, 2, 2, (_x, y) => tone(BRASS, y === 25 ? 1.2 : 0.8))
    .box(4, 23, 2, 2, 3, 2, BRASS)
    .box(width - 6, 23, 2, 2, 3, 2, BRASS)
    .box(0, 26, 0, width, 1, 2, tone(look.colour, 1.1));
  const pan = (x: number, radius: number, colour: Rgb): void => {
    const size = radius * 2;
    grid.shape(
      x,
      1,
      2,
      size,
      size,
      3,
      (u, v) => (u + 0.5 - radius) ** 2 + (v + 0.5 - radius) ** 2 < radius * radius,
      (_x, _y, _z, u, v) =>
        Math.hypot(u + 0.5 - radius, v + 0.5 - radius) > radius - 1.6
          ? tone(colour, 1.2)
          : (u + v) % 9 === 0
            ? tone(colour, 1.15)
            : colour,
    );
    grid.box(x + radius - 1, size, 3, 2, 24 - size, 2, HONEY.colour);
  };
  pan(1, 7, INK);
  pan(17, 5, CORAL.colour);
  grid
    .box(31, 8, 3, 1, 16, 1, STEEL)
    .box(29, 4, 2, 5, 5, 4, (_x, y) => tone(STEEL, y === 8 ? 1.25 : 0.95))
    .box(37, 10, 3, 1, 14, 1, STEEL)
    .box(36, 4, 3, 4, 7, 1, (x, y) => (x > 36 && x < 39 && y > 5 && y < 9 ? null : STEEL));
  return grid.box(43, 8, 3, 1, 16, 1, HONEY.colour).softBox(42, 2, 2, 4, 7, 3, 1, HONEY.colour);
}

/** Four big mugs on hooks under a small shelf, each with a handle one can see through; one plant stands on top. */
function mugShelf(look: ColourFinish): ArtGrid {
  const width = 54,
    board = 15,
    grid = new ArtGrid(width, 29, 12),
    timber = wood(look.colour, 9);
  grid
    .box(0, 0, 0, width, board, 1, tone(look.colour, 0.66))
    .box(0, board, 0, width, 3, 7, timber)
    .box(0, board, 6, width, 3, 1, tone(look.colour, 1.12));
  [CORAL.colour, rgb("#fffaf2"), TEAL.colour, rgb("#ffc845")].forEach((colour, i) => {
    const x = 1 + i * 13,
      cup = tone(colour, 1);
    oval(grid, x + 4.5, 1, 6.5, 4.5, 4, 11, rounded(cup, 9));
    oval(grid, x + 4.5, 11, 6.5, 3.5, 3, 1, tone(cup, 0.55));
    ringHandle(grid, x + 8, 2, 6, 4, 8, tone(cup, 0.85)).box(x + 8, 9, 6, 2, 6, 2, BRASS);
  });
  return grid.add(pottedSprout(CORAL.colour), 4, board + 3, 0).add(utensilJar(), 38, board + 3, 0);
}
/** A squat white jar with a wooden lid and a coloured band. */
function utensilJar(): ArtGrid {
  const grid = new ArtGrid(12, 12, 7);
  oval(grid, 6, 0, 3.5, 5, 3.5, 9, (_x, y) => (y > 2 && y < 6 ? SKY.colour : PAPER));
  oval(grid, 6, 9, 3.5, 4, 2.5, 2, HONEY.colour);
  return grid;
}

const MENU_BOARD = [
  "....w..w..........w...w.wwww.w...w.w...w..........",
  "...w..w...........ww.ww.w....ww..w.w...w....r.....",
  "....w..w..........w.w.w.www..w.w.w.w...w..pprppp..",
  ".wwwwwwww.........w...w.w....w..ww.w...w.pppppppp.",
  ".wccccccwww.......w...w.wwww.w...w..www..wwwwwwww.",
  ".wccccccw.w..............................bbbbbbbb.",
  ".wccccccwww..............................wwwwwwww.",
  "..wwwwwww................................bbbbbbbb.",
  "wwwwwwwwwww.............................wwwwwwwwww",
  "..................................................",
  "..................................................",
  "wwwwwwww.wwww.......yyy...ppppppp.ppp.........yyy.",
  "..................................................",
  "wwww.wwwwww.........yyy...wwwwwwwww...........yyy.",
  "..................................................",
  "ttttttt.............yyy...www.wwwwww..........yyy.",
  "..................................................",
  "wwwwww.wwwww........yyy...tttttttt............yyy.",
];
const MENU_CHALK: Palette = {
  c: rgb("#c98a5c"), w: PAPER, y: MUSTARD.colour, p: rgb("#ff9dba"), t: rgb("#8fe0cc"), b: rgb("#e2a458"), r: RED,
};
/** Wall menu in chalk: a cup, a cake, prices and a shelf for the chalk. */
function menuWall(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(60, 38, 4)
    .box(0, 0, 0, 60, 37, 2, wood(look.colour, 40))
    .box(2, 3, 2, 56, 31, 1, CHALK)
    .box(0, 35, 0, 60, 3, 4, tone(look.colour, 1.08))
    .box(0, 0, 2, 60, 3, 2, tone(look.colour, 0.92));
  drawFront(grid, 5, 5, 2, MENU_BOARD, MENU_CHALK);
  return grid.box(12, 3, 3, 3, 1, 1, PAPER).box(17, 3, 3, 2, 1, 1, ROSE.colour).box(44, 3, 3, 6, 2, 1, HONEY.colour);
}

// ---------- waste

const BIN_ICONS = [
  ["wwwww.", "w...ww", "w.w..w", "w..w.w", "w....w", "wwwwww"],
  ["..ww..", "..ww..", ".wwww.", ".w..w.", ".wwww.", ".wwww."],
  ["....ww", "..wwww", ".wwww.", "wwww..", "www...", "w....."],
] as const;

/** Three bins in one cabinet: paper, bottles, food; each hole has its shape and something sticks out. */
function recyclingStation(look: ColourFinish): ArtGrid {
  const width = 57, height = 34, grid = new ArtGrid(width, 41, 21), colours = [SKY.colour, MUSTARD.colour, rgb("#74b85a")];
  grid.box(1, 0, 2, width - 2, 2, 16, INK)
    .box(0, 2, 1, width, height - 5, 18, wood(look.colour, 9, "y"))
    .box(0, height - 3, 0, width, 3, 21, wood(tone(look.colour, 1.08), 7))
    .box(0, height - 3, 0, width, 1, 21, tone(look.colour, 0.8));
  colours.forEach((colour, i) => {
    const x = 1 + i * 19;
    grid.box(x, 3, 19, 17, height - 7, 1, framed(17, height - 7, colour, 2))
      .box(x, 3, 0, 17, height - 7, 1, framed(17, height - 7, tone(look.colour, 0.92), 2));
    drawFront(grid, x + 5, 9, 19, BIN_ICONS[i]!, { w: PAPER });
    grid.roundTop(x + 1, height - 1, 3, 15, 1, 14, 2, tone(colour, 1.05));
  });
  // Openings: a slit for paper, a ring for bottles, a flap for food.
  grid.box(4, height - 1, 8, 11, 1, 3, INK)
    .box(5, height, 9, 8, 6, 1, PAPER)
    .box(6, height + 1, 9, 5, 1, 1, SKY.colour)
    .box(6, height + 3, 9, 6, 1, 1, STEEL_DARK);
  grid.cylinder(28.5, height - 1, 10, 4, 1, INK).add(bottle(rgb("#9fdcf5"), CORAL.colour, 11, NAVY.colour), 27, height - 4, 8);
  grid.box(42, height - 1, 6, 11, 1, 8, INK)
    .box(42, height, 5, 11, 5, 1, tone(colours[2]!, 0.85))
    .box(44, height, 8, 3, 2, 4, rgb("#ffd84d"))
    .box(47, height, 9, 4, 1, 2, rgb("#ffd84d"))
    .ball(50, height + 1, 11, 1.6, 1.8, 1.6, RED);
  return grid;
}

/** Pedal bin, its lid lifted by a banana skin. */
function pedalBin(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(22, 38, 22), cx = 11, cz = 10.5, high = 20, peel = rgb("#ffd84d");
  // The lid stands open at the back, its pale inner side toward the viewer.
  grid.shape(1, high - 2, 0, 20, 20, 3, (u, v) => Math.hypot(u - 9.5, v - 9.5) < 10, (_x, _y, z, u, v) => (
    z === 2 && Math.hypot(u - 9.5, v - 9.5) < 7.5 ? tone(look.colour, 0.72) : tone(look.colour, 1.12)
  ));
  oval(grid, cx, 0, cz, 8, 6, 2, INK);
  oval(grid, cx, 2, cz, 9, 7, high - 2, rounded(look.colour, 18));
  oval(grid, cx, high, cz, 10, 8, 2, STEEL);
  oval(grid, cx, high, cz, 8, 6, 2, INK);
  grid.softBox(4, high, 6, 7, 6, 6, 2, (_x, _y, _z, u, v) => (u + v === 6 ? tone(PAPER, 0.8) : PAPER));
  grid.softBox(12, high, 6, 6, 5, 5, 2, RED).box(14, high + 5, 8, 2, 2, 2, LEAF_DARK);
  // A banana skin hangs over the front edge.
  grid.box(8, high + 1, 13, 6, 3, 6, peel).box(7, high - 5, 18, 2, 8, 1, peel).box(10, high - 7, 18, 2, 10, 1, tone(peel, 1.15))
    .box(13, high - 4, 18, 2, 7, 1, peel);
  return grid.box(8, 0, 16, 6, 2, 6, STEEL_DARK).box(7, 1, 19, 8, 2, 3, STEEL);
}

// ---------- serving

/** Trolley for used trays: an open steel frame on four big wheels, in it three coloured trays with dishes. */
function trayTrolley(look: ColourFinish): ArtGrid {
  const width = 38, depth = 32, high = 46, grid = new ArtGrid(width, high + 4, depth), frame = tone(look.colour, 0.92);
  for (const [z, sheet] of [[1, 0.7], [depth - 9, 1]] as const) for (const x of [1, width - 11]) {
    grid.add(wheel(5, tone(STEEL, sheet)), x, 0, z + 3);
  }
  grid.box(0, 9, 1, width, 3, depth - 6, frame);
  for (const x of [0, width - 3]) for (const z of [1, depth - 8]) grid.box(x, 9, z, 3, high - 9, 3, look.colour);
  for (const x of [0, width - 3]) grid.box(x, high - 2, 1, 3, 3, depth - 6, tone(look.colour, 1.1));
  for (const [i, colour] of [rgb("#2f9a86"), rgb("#f0a81c"), rgb("#d9402f")].entries()) servingTray(grid, 13 + i * 13, colour, i);
  // The bar one pushes it with.
  return grid.box(0, high + 1, 1, width, 3, 3, INK);
}
/** One tray, its lighter rim toward the viewer, with a plate and a cup near its front edge. */
function servingTray(grid: ArtGrid, y: number, colour: Rgb, order: number): void {
  grid.box(3, y, 2, 32, 2, 30, tone(colour, 0.95))
      .box(3, y + 2, 31, 32, 2, 1, tone(colour, 1.25)).box(3, y + 2, 2, 32, 2, 1, colour);
  const [plateX, cupX] = order % 2 ? [24, 11] : [14, 27];
  oval(grid, plateX, y + 2, 24, 7, 5.5, 1, PAPER);
  oval(grid, plateX, y + 3, 24, 4, 3, 1, order === 2 ? rgb("#4fae3a") : tone(PAPER, 0.85));
  oval(grid, cupX, y + 2, 24, 4, 3.5, 6, order === 1 ? CORAL.colour : PAPER);
  oval(grid, cupX, y + 7, 24, 3, 2.5, 1, rgb("#6d3f2c"));
}

/** Wide soda bottle: coloured drink, clear neck, broad cap. */
function sodaBottle(drink: Rgb, cap: Rgb): ArtGrid {
  const grid = new ArtGrid(7, 25, 6), cx = 3.5, cz = 3;
  oval(grid, cx, 0, cz, 3.5, 3, 13, (_x, _y, _z, u) => tone(drink, u === 1 ? 1.4 : u > 5 ? 0.85 : 1));
  oval(grid, cx, 6, cz, 3.5, 3, 4, PAPER);
  oval(grid, cx, 13, cz, 2.5, 2, 2, drink);
  oval(grid, cx, 15, cz, 1.5, 1.5, 8, tone(drink, 1.45));
  oval(grid, cx, 23, cz, 2.5, 2, 2, cap);
  return grid;
}
/** Crate of wide glass bottles, two rows of three; one is already gone. */
function bottleCrate(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(28, 28, 18), rim = 11, drinks = [rgb("#ff8a14"), rgb("#c9241c"), rgb("#4fae3a")];
  grid.box(0, 0, 0, 28, rim, 18, (_x, y) => tone(look.colour, y > rim - 3 ? 1.12 : y < 2 ? 0.8 : 1))
    .box(2, 2, 2, 24, rim, 14, null)
    .box(9, 5, 17, 10, 3, 1, tone(look.colour, 0.45))
    .box(9, 5, 0, 10, 3, 1, tone(look.colour, 0.45));
  drinks.forEach((drink, i) => {
    const x = 2 + i * 8 + (i > 1 ? 1 : 0);
    grid.add(sodaBottle(drink, BRASS), x, 3, 2);
    if (i !== 2) grid.add(sodaBottle(drinks[(i + 2) % 3]!, BRASS), x, 2, 10);
  });
  return grid;
}

/** Clay mortar with a big wooden pestle in the green papaya; two chillies and a head of garlic lie in front. */
function mortar(): ArtGrid {
  const grid = new ArtGrid(24, 24, 17), clay = rgb("#b5714a"), cx = 11, cz = 7;
  oval(grid, cx, 0, cz, 6, 4.5, 2, tone(clay, 0.75));
  oval(grid, cx, 2, cz, 8, 6, 4, rounded(clay, 16));
  oval(grid, cx, 6, cz, 9, 6.5, 5, rounded(clay, 18));
  oval(grid, cx, 11, cz, 10, 7, 2, tone(clay, 1.2));
  oval(grid, cx, 11, cz, 8, 5.5, 2, null);
  oval(grid, cx, 10, cz, 8, 5.5, 2, rgb("#dceda0"));
  for (const [x, z, colour] of [[5, 6, RED], [8, 10, LEAF_DARK], [13, 9, RED]] as const) grid.box(x, 11, z, 3, 1, 2, colour);
  grid.bar(11, 11, 6, 17, 20, 4, 4, WALNUT.colour).softBox(15, 18, 2, 7, 6, 5, 2, tone(WALNUT.colour, 1.25));
  grid.box(0, 0, 14, 7, 2, 2, RED).box(7, 0, 14, 2, 2, 2, LEAF_DARK);
  return grid.softBox(17, 0, 11, 6, 5, 5, 2, (_x, _y, _z, u) => (u === 3 ? tone(ROSE.colour, 1.25) : PAPER));
}

/** Chopping board: a whole carrot, three fat slices of it, half a tomato and a big knife. */
function choppingBoard(): ArtGrid {
  const grid = new ArtGrid(36, 6, 22),
    carrot = rgb("#ff8f2e"),
    wide = 31;
  grid
    .roundTop(0, 0, 0, wide, 2, 22, 2, wood(OAK.colour, 7))
    .roundTop(29, 0, 7, 7, 2, 8, 2, OAK.colour)
    .box(32, 0, 9, 2, 2, 4, null);
  grid
    .bar(4, 2, 4, 14, 2, 4, 3, tone(carrot, 0.95))
    .softBox(10, 2, 2, 7, 4, 5, 1, carrot)
    .box(17, 2, 2, 4, 3, 5, LEAF)
    .box(19, 2, 1, 3, 2, 7, LEAF_DARK);
  for (const x of [5, 11, 17]) {
    oval(grid, x, 2, 11, 3, 2.5, 2, carrot);
    grid.box(x - 1, 3, 10, 2, 1, 2, tone(carrot, 1.35));
  }
  oval(grid, 25, 2, 9, 4, 3.5, 3, RED);
  grid.box(23, 4, 8, 4, 1, 2, BUTTER.colour);
  return grid.box(3, 2, 16, 15, 1, 4, (_x, _y, _z, _u, _v, w) => (w === 3 ? PAPER : STEEL)).box(18, 2, 16, 9, 2, 3, INK);
}

// ---------- the list

type Thing = {
  model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; looks: readonly ColourFinish[];
  use: Pick<ArtModelDef, "solid" | "small" | "wall">; build: (look: ColourFinish) => ArtGrid;
};
const POT_LOOKS = [CORAL, SKY, MUSTARD, MINT, CREAM, NAVY] as const, RACK_LOOKS = [TEAL, CORAL, MUSTARD, NAVY, ROSE] as const;
const THINGS: readonly Thing[] = [
  {
    model: "kitchen-dish-rack",
    en: "Dish rack",
    th: "ที่คว่ำจาน",
    search: ["plates", "washing up", "ตะแกรงคว่ำจาน"],
    size: [37, 23, 19],
    looks: RACK_LOOKS,
    use: { small: true },
    build: dishRack,
  },
  {
    model: "kitchen-spice-shelf",
    en: "Spice shelf",
    th: "ชั้นวางเครื่องเทศ",
    search: ["jars", "herbs", "เครื่องปรุง"],
    size: [44, 37, 13],
    looks: WOODS,
    use: { wall: 42 },
    build: spiceShelf,
  },
  {
    model: "kitchen-pan-rail",
    en: "Rail with pans",
    th: "ราวแขวนกระทะ",
    search: ["ladle", "pots", "ตะหลิว", "ทัพพี"],
    size: [48, 27, 6],
    looks: WOODS,
    use: { wall: 38 },
    build: panRail,
  },
  {
    model: "kitchen-mug-shelf",
    en: "Shelf with hanging mugs",
    th: "ชั้นแขวนแก้วมัค",
    search: ["cups", "แก้ว"],
    size: [54, 29, 12],
    looks: WOODS,
    use: { wall: 40 },
    build: mugShelf,
  },
  {
    model: "cafe-menu-wall",
    en: "Chalk menu for the wall",
    th: "กระดานเมนูติดผนัง",
    search: ["chalkboard", "sign", "ป้ายเมนู", "คาเฟ่"],
    size: [60, 38, 4],
    looks: [HONEY, WALNUT, WHITEWOOD, TEAL],
    use: { wall: 34 },
    build: menuWall,
  },
  {
    model: "recycling-station",
    en: "Recycling station",
    th: "จุดแยกขยะ",
    search: ["bins", "waste", "paper", "ถังขยะ", "รีไซเคิล"],
    size: [57, 41, 21],
    looks: [HONEY, WHITEWOOD, WALNUT, SLATE],
    use: { solid: true },
    build: recyclingStation,
  },
  {
    model: "pedal-bin",
    en: "Pedal bin",
    th: "ถังขยะเหยียบ",
    search: ["trash", "waste", "ขยะ"],
    size: [22, 38, 22],
    looks: [PEARL, MINT, CORAL, SKY, MUSTARD, STEEL_LOOK],
    use: { solid: true },
    build: pedalBin,
  },
  {
    model: "tray-trolley",
    en: "Tray trolley",
    th: "รถเข็นเก็บถาด",
    search: ["canteen", "dishes", "โรงอาหาร", "ถาด"],
    size: [38, 50, 32],
    looks: [STEEL_LOOK, MINT, CREAM],
    use: { solid: true },
    build: trayTrolley,
  },
  {
    model: "bottle-crate",
    en: "Crate of bottles",
    th: "ลังขวดน้ำอัดลม",
    search: ["drinks", "soda", "ลังน้ำ"],
    size: [28, 28, 18],
    looks: [TOMATO, MUSTARD, NAVY, TEAL],
    use: { small: true },
    build: bottleCrate,
  },
  {
    model: "cooking-pot",
    en: "Cooking pot",
    th: "หม้อต้ม",
    search: ["soup", "lid", "ฝาหม้อ"],
    size: [20, 14, 13],
    looks: POT_LOOKS,
    use: { small: true },
    build: (look) => cookingPot(look.colour, false),
  },
  {
    model: "cooking-pot-soup",
    en: "Pot of soup",
    th: "หม้อซุปร้อนๆ",
    search: ["cooking", "tomato", "ซุป"],
    size: [20, 18, 13],
    looks: POT_LOOKS,
    use: { small: true },
    build: (look) => cookingPot(look.colour, true),
  },
];
const small = (
  model: string, en: string, th: string, search: readonly string[], size: ArtModelDef["size"], build: () => ArtGrid,
): ArtModelDef => single(
  { model, category: "kitchen", name: { en, th }, search, size, small: true, build },
);
export const KITCHEN_SERVICE_MODELS: readonly ArtModelDef[] = [
  ...THINGS.flatMap((thing) =>
    inFinishes(thing.looks, (look) => ({
      model: thing.model,
      category: "kitchen",
      name: { en: thing.en, th: thing.th },
      search: ["kitchen", "ครัว", ...thing.search],
      size: thing.size,
      ...thing.use,
      build: () => thing.build(look),
    })),
  ),
  small("frying-pan-eggs", "Pan with fried eggs", "กระทะไข่ดาว", ["breakfast", "cooking", "ไข่ดาว"], [16, 5, 17], () =>
    fryingPan(true),
  ),
  small(
    "kitchen-utensils",
    "Pot of kitchen tools",
    "กระปุกใส่ตะหลิวทัพพี",
    ["spoons", "whisk", "ช้อน"], [17, 24, 11],
    utensilPot,
  ),
  small("kitchen-mortar", "Clay mortar", "ครกส้มตำ", ["pestle", "papaya salad", "สาก"], [24, 24, 17], mortar),
  small(
    "kitchen-chopping-board",
    "Chopping board",
    "เขียงหั่นผัก",
    ["vegetables", "knife", "มีด", "ผัก"], [36, 6, 22],
    choppingBoard,
  ),
];
