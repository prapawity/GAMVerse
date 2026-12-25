import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, MUSTARD, PAPER, PLUM, TEAL, rgb, tone } from "../materials.js";
import {
  BREAD, CHOCOLATE, CLEAR_FRONT_LIGHT, CRUST, GLASS, GLASS_EDGE, LEAF, PLATE_TOP, RED, SKY, alongWall,
  colourFinish, oval, painter, plate,
  puffy, type ColourFinish, type Palette,
} from "./kitchenParts.js";

// Cakes, pastries and sweets. The 2D view looks down on food, so the picture on top matters most.

const CREAM_WHITE: Rgb = rgb("#fff6e6");

// ---------- cakes and sweets

type CakeColours = { icing: Rgb; sponge: Rgb; filling: Rgb; topping: Rgb };
export const STRAWBERRY_CAKE = colourFinish("strawberry", "strawberry", "สตรอว์เบอร์รี", "#ffb6c6");
export const CHOCOLATE_CAKE = colourFinish("chocolate", "chocolate", "ช็อกโกแลต", "#7a4632");
export const PANDAN_CAKE = colourFinish("pandan", "pandan", "ใบเตย", "#a5d46a");
const ORANGE_CAKE = colourFinish("orange", "orange", "ส้ม", "#ffb347");
export const BLUEBERRY_CAKE = colourFinish("blueberry", "blueberry", "บลูเบอร์รี", "#8f9be8");
const CAKE_LOOKS = [STRAWBERRY_CAKE, CHOCOLATE_CAKE, PANDAN_CAKE, ORANGE_CAKE, BLUEBERRY_CAKE] as const;
function cakeColours(look: ColourFinish): CakeColours {
  const sponge = look.id === CHOCOLATE_CAKE.id ? rgb("#5c3427") : look.id === PANDAN_CAKE.id ? rgb("#8fc255") : rgb("#f6cf8b");
  return { icing: look.colour, sponge, filling: CREAM_WHITE, topping: look.id === BLUEBERRY_CAKE.id ? rgb("#4d5bb8") : RED };
}

/** Sponge and cream in layers, seen where a cake is cut. */
const layers = (cake: CakeColours): ArtPaint => (_x, _y, _z, _u, v) => (
  v % 4 === 3 ? cake.filling : v % 4 === 1 ? tone(cake.sponge, 1.08) : cake.sponge
);

/** A whole small cake for a shop window: icing runs down its side, berries on top. */
export function wholeCake(look: ColourFinish): ArtGrid {
  const cake = cakeColours(look), grid = new ArtGrid(13, 11, 13);
  grid.cylinder(6.5, 0, 6.5, 6.4, 1, PAPER)
    .cylinder(6.5, 1, 6.5, 5.6, 7, (x, y, z) => (y > ((x * 3 + z) % 7 < 3 ? 3 : 5) ? cake.icing : CREAM_WHITE));
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    grid.box(
      Math.floor(6.5 + Math.cos(angle) * 3.9) - 1, 8, Math.floor(6.5 + Math.sin(angle) * 3.9) - 1, 2, 2, 2,
      i % 2 === 0 ? cake.topping : CREAM_WHITE,
    );
  }
  return grid.box(6, 8, 6, 2, 3, 2, cake.topping);
}

/** A slice, its cut side toward the viewer. */
export function cakeSlice(look: ColourFinish): ArtGrid {
  const cake = cakeColours(look);
  const grid = new ArtGrid(12, 12, 9);
  const wedge = (inset: number) => (u: number, _v: number, t: number) => t >= 8 - 1.5 - u * 0.72 + inset;
  grid.shape(0, 0, 0, 12, 7, 9, wedge(0), layers(cake))
    .shape(0, 7, 0, 12, 2, 9, wedge(0), (_x, _y, _z, _u, v) => (v === 0 ? tone(cake.icing, 0.95) : cake.icing));
  grid.shape(10, 0, 0, 2, 8, 9, (u, _v, t) => t >= 8 - 1.5 - (u + 10) * 0.72, cake.icing);
  for (const x of [2, 5, 9]) grid.box(x, 6, 8, 1, 1, 1, cake.icing);
  return grid.softBox(7, 8, 3, 4, 4, 4, 1, cake.topping)
    .set(8, 11, 4, tone(cake.topping, 1.4))
    .box(9, 11, 5, 1, 1, 1, LEAF)
    .box(3, 9, 6, 2, 1, 2, CREAM_WHITE);
}

function cakeOnPlate(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(16, 14, 14).add(plate(14, TEAL.colour), 0, 0, 0).add(cakeSlice(look), 1, PLATE_TOP, 2);
  // A fork leans on the rim.
  return grid.box(14, 2, 3, 1, 1, 9, tone(GLASS, 0.8))
    .box(13, 2, 3, 3, 1, 3, (_x, _y, _z, u, _v, w) => (w < 2 && u === 1 ? null : tone(GLASS, 0.85)));
}

const FLAME: Rgb = rgb("#ffd54a");
/** Angles, seen from above, between which the first slice of the birthday cake is gone. */
const CUT_FROM = 0.35, CUT_TO = 0.95;
/**
 * Birthday cake: icing that runs down in broad drops, a ring of strawberries, three candles; one slice is gone and shows
 * the layers.
 */
function birthdayCake(look: ColourFinish): ArtGrid {
  const w = 26,
    d = 22,
    grid = new ArtGrid(w, 23, d),
    cake = cakeColours(look),
    cx = w / 2,
    cz = d / 2,
    rx = 11,
    rz = 9,
    top = 12;
  const inside = painter(layers(cake)),
    turn = (x: number, z: number) => Math.atan2((z + 0.5 - cz) / rz, (x + 0.5 - cx) / rx);
  oval(grid, cx, 0, cz, cx, cz, 1, PAPER);
  oval(grid, cx, 1, cz, rx, rz, top - 1, (x, y, z, u, v, t) => {
    const far = Math.hypot((x + 0.5 - cx) / rx, (z + 0.5 - cz) / rz),
      drop = Math.floor(((turn(x, z) + Math.PI) / (Math.PI * 2)) * 16) % 2 ? 7 : 3;
    if (y === top - 1) return cake.icing;
    return far < 0.84 ? inside(x, y, z, u, v, t) : y >= top - drop ? cake.icing : CREAM_WHITE;
  });
  for (const [x, z] of [
    [2, 9], [4, 14], [9, 17], [20, 7], [15, 2], [7, 3],
  ] as const) {
    grid.roundTop(x, top, z, 4, 3, 3, 1, cake.topping);
  }
  grid.shape(0, 1, 0, w, top + 2, d, (u, _v, t) => turn(u, t) > CUT_FROM && turn(u, t) < CUT_TO, null);
  for (const [x, z, colour] of [
    [8, 9, TEAL.colour], [12, 11, CORAL.colour], [16, 9, PLUM.colour],
  ] as const) {
    grid
      .box(x, top, z, 2, 7, 2, (_x, y) => (y % 4 < 2 ? colour : PAPER))
      .box(x, top + 7, z, 2, 4, 2, (_x, y) => (y === top + 7 ? rgb("#ff9a3d") : FLAME), ART_EFFECT.glow);
  }
  return grid;
}

/** A plain white plate with a soft grey well: nothing on it may compete with the food. Food stands on it at PLATE_TOP. */
function whitePlate(grid: ArtGrid, wide: number, deep: number): void {
  const [cx, cz] = [wide / 2, deep / 2];
  oval(grid, cx, 0, cz, cx - 2, cz - 2, 1, tone(PAPER, 0.85));
  oval(grid, cx, 1, cz, cx, cz, 1, PAPER);
  oval(grid, cx, 1, cz, cx - 2, cz - 2, 1, tone(PAPER, 0.92));
}

const SPRINKLES = [CORAL.colour, MUSTARD.colour, TEAL.colour, PAPER, SKY.colour];
export function donut(icing: Rgb): ArtGrid {
  const grid = new ArtGrid(8, 5, 8), dough = rgb("#eab265");
  grid.cylinder(4, 0, 4, 3.6, 1, CRUST)
    .cylinder(4, 1, 4, 4, 2, dough)
    .cylinder(4, 3, 4, 4, 1, icing)
    .cylinder(4, 4, 4, 3.2, 1, (x, _y, z) => ((x * 2 + z * 3) % 5 === 0 ? SPRINKLES[(x + z) % SPRINKLES.length]! : icing));
  return grid.box(3, 3, 3, 2, 2, 2, null).box(3, 2, 3, 2, 1, 2, tone(CRUST, 0.75));
}

/** A large doughnut lying flat: dough edge, thick icing with a few sprinkles, a hole one can see through. */
function bigDonut(icing: Rgb, sprinkle: Rgb): ArtGrid {
  const dough = rgb("#cf8a3e"), grid = new ArtGrid(11, 5, 11);
  const ring = (reach: number, hole: number) => (u: number, _v: number, t: number) => {
    const far = Math.hypot(u - 5, t - 5);
    return far < reach && far > hole;
  };
  grid.shape(0, 0, 0, 11, 1, 11, ring(5, 1.5), tone(dough, 0.8)).shape(0, 1, 0, 11, 2, 11, ring(5.6, 1.5), dough)
    .shape(0, 3, 0, 11, 2, 11, ring(4.8, 1.5), icing);
  for (const [x, z] of [[3, 1], [8, 3], [1, 5], [7, 8], [3, 8]] as const) grid.box(x, 4, z, 2, 1, 1, sprinkle);
  return grid;
}
/** Three doughnuts lying flat beside each other on a plain plate. */
function donutPlate(): ArtGrid {
  const grid = new ArtGrid(28, 7, 25);
  whitePlate(grid, 28, 25);
  return grid
    .add(bigDonut(rgb("#ff6f9f"), PAPER), 2, 2, 3)
    .add(bigDonut(rgb("#6b3a26"), rgb("#ffd9a0")), 14, 2, 1)
    .add(bigDonut(rgb("#ffe2a6"), RED), 9, 2, 13);
}

const CROISSANT = [
  "......ddd......",
  "...dddBdBddd...",
  "..dBBdBBBdBBd..",
  ".dbBBdBBBdBBbd.",
  "ddbbdbBBBbdbbdd",
  "dbddbdbbbdbddbd",
  "dbbdbd...dbdbbd",
  "dbbdd.....ddbbd",
  ".dbd.......dbd.",
  "..d.........d..",
];
/** Rolled dough bent into a crescent, dark along its folds. */
export const croissant = (): ArtGrid => puffy(CROISSANT, { d: rgb("#b8692c"), b: rgb("#dd9443"), B: rgb("#f3bd6c") }, 4);
function croissantPlate(): ArtGrid {
  const grid = new ArtGrid(18, 6, 18).add(plate(18, SKY.colour), 0, 0, 0).add(croissant(), 1, 2, 3);
  // Jam and a pat of butter lie between its tips.
  grid.cylinder(9, 2, 13.5, 2.8, 2, PAPER).cylinder(9, 3, 13.5, 1.9, 1, RED);
  return grid
    .box(3, 2, 14, 3, 2, 2, (_x, y) => (y === 3 ? rgb("#fff0a8") : MUSTARD.colour))
    .box(13, 2, 13, 1, 1, 4, tone(GLASS, 0.8));
}

/** A round flat cookie with four big chunks of chocolate; one can have a bite taken out. */
function cookie(bitten: boolean): ArtGrid {
  const grid = new ArtGrid(12, 3, 11), chocolate = rgb("#4a2417");
  oval(grid, 6, 0, 5.5, 6, 5.5, 2, tone(CRUST, 0.9));
  oval(grid, 6, 2, 5.5, 5.5, 5, 1, rgb("#e9a94f"));
  for (const [x, z] of [[3, 2], [7, 3], [2, 6], [6, 7]] as const) grid.box(x, 2, z, 2, 1, 2, chocolate);
  return bitten ? grid.cylinder(10.5, 0, 2, 3, 3, null) : grid;
}

/** Three big cookies beside each other on a plain plate. */
function cookiePlate(): ArtGrid {
  const grid = new ArtGrid(28, 6, 24);
  whitePlate(grid, 28, 24);
  return grid.add(cookie(false), 2, 2, 2).add(cookie(true), 15, 2, 3).add(cookie(false), 9, 3, 11);
}

export function macaron(colour: Rgb): ArtGrid {
  return new ArtGrid(5, 5, 5)
    .cylinder(2.5, 0, 2.5, 2.4, 2, colour)
    .cylinder(2.5, 2, 2.5, 2, 1, CREAM_WHITE)
    .cylinder(2.5, 3, 2.5, 2.4, 1, colour)
    .cylinder(2.5, 4, 2.5, 1.7, 1, tone(colour, 1.15));
}
/** A large macaron from the side: two smooth shells and a broad stripe of cream between them. */
function bigMacaron(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(12, 12, 9), cx = 6, cz = 4.5;
  oval(grid, cx, 0, cz, 5.5, 4, 1, colour);
  oval(grid, cx, 1, cz, 6, 4.5, 3, colour);
  oval(grid, cx, 4, cz, 5.5, 4.5, 3, rgb("#fffdf5"));
  oval(grid, cx, 7, cz, 6, 4.5, 3, colour);
  oval(grid, cx, 10, cz, 5, 3.5, 2, tone(colour, 1.15));
  return grid;
}
/** Three macarons in a little pyramid on a plain plate. */
function macaronPlate(): ArtGrid {
  const grid = new ArtGrid(30, 26, 17, CLEAR_FRONT_LIGHT);
  whitePlate(grid, 30, 17);
  return grid
    .add(bigMacaron(rgb("#ef5f97")), 2, 2, 5)
    .add(bigMacaron(rgb("#46ab78")), 16, 2, 5)
    .add(bigMacaron(rgb("#f7b52c")), 9, 14, 4);
}

/** Three thick pancakes with dark edges, a pool of syrup that runs down in front and a square of butter. */
function pancakes(): ArtGrid {
  const grid = new ArtGrid(24, 14, 22),
    syrup = rgb("#a8481a"),
    cx = 12,
    cz = 10;
  oval(grid, 12, 0, 11, 12, 11, 1, PAPER);
  oval(grid, 12, 1, 11, 12, 11, 1, (x, _y, z) =>
    Math.hypot((x + 0.5 - 12) / 12, (z + 0.5 - 11) / 11) > 0.88 ? TEAL.colour : PAPER,
  );
  for (let i = 0; i < 3; i += 1)
    oval(grid, cx + [0, 1, 0][i]!, 2 + i * 3, cz, 9, 7.5, 3, (_x, _y, _z, _u, v) => (v === 1 ? rgb("#ffdf9c") : rgb("#d98f3f")));
  oval(grid, cx, 10, cz, 8, 6.5, 1, rgb("#f0b45e"));
  oval(grid, cx, 10, cz, 6, 5, 1, syrup);
  for (const [x, length] of [
    [7, 5], [13, 8],
  ] as const)
    grid.box(x, 11 - length, 16, 3, length, 2, syrup).box(x, 10, 13, 3, 1, 4, syrup);
  return grid.box(9, 11, 7, 6, 3, 5, (_x, y) => (y === 13 ? rgb("#fff3b0") : MUSTARD.colour));
}

export function cupcake(icing: Rgb, paper: Rgb): ArtGrid {
  const grid = new ArtGrid(8, 11, 8).cylinder(4, 0, 4, 3.2, 4, (x, y) => (
    y === 3 ? tone(paper, 1.2) : x % 2 === 0 ? paper : tone(paper, 0.82)
  ));
  return grid.cylinder(4, 4, 4, 4, 2, icing)
    .cylinder(4, 6, 4, 3, 2, tone(icing, 1.1))
    .cylinder(4, 8, 4, 1.7, 1, tone(icing, 1.2))
    .box(3, 9, 3, 2, 2, 2, RED);
}

/** A larger cupcake for the plate: pleated paper, icing in three clear steps, a cherry. */
function bigCupcake(icing: Rgb, paper: Rgb): ArtGrid {
  const grid = new ArtGrid(12, 17, 10);
  oval(grid, 6, 0, 5, 4.5, 3.5, 6, (_x, _y, _z, u) => (u % 4 < 2 ? paper : tone(paper, 1.3)));
  oval(grid, 6, 6, 5, 6, 5, 3, icing);
  oval(grid, 6, 9, 5, 4.5, 3.5, 2, tone(icing, 1.12));
  oval(grid, 6, 11, 5, 2.5, 2, 2, tone(icing, 1.22));
  return grid.softBox(4, 13, 3, 4, 3, 4, 1, RED);
}
function cupcakePlate(): ArtGrid {
  const grid = new ArtGrid(28, 18, 14);
  oval(grid, 14, 0, 7, 14, 7, 2, (_x, y) => (y === 0 ? PLUM.colour : PAPER));
  return grid.add(bigCupcake(rgb("#ff9dba"), TEAL.colour), 1, 2, 2).add(bigCupcake(rgb("#9fdcc0"), MUSTARD.colour), 15, 2, 2);
}

const VANILLA = colourFinish("vanilla", "vanilla", "วานิลลา", "#ffe9b0");
/** One scoop with a light spot. */
function scoop(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  grid.softBox(x, y, z, 9, 8, 8, 3, (_x, _y, _z, u, v) =>
    v < 2 ? tone(colour, 0.84) : u > 1 && u < 4 && v > 4 ? tone(colour, 1.2) : colour,
  );
}
/** Three scoops in a glass bowl on a foot, with chocolate sauce, a cherry and a wafer. */
function iceCreamCup(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(20, 25, 13),
    second = look.id === STRAWBERRY_CAKE.id ? VANILLA.colour : STRAWBERRY_CAKE.colour,
    cx = 10,
    cz = 6.5;
  oval(grid, cx, 0, cz, 6, 4.5, 1, GLASS);
  oval(grid, cx, 1, cz, 2, 2, 4, GLASS);
  grid.box(15, 12, 2, 4, 13, 2, (_x, y) => (y % 4 === 0 ? CRUST : BREAD));
  scoop(grid, 1, 9, 3, look.colour);
  scoop(grid, 10, 9, 3, second);
  scoop(grid, 5, 14, 2, look.colour);
  oval(grid, cx, 5, cz, 8, 5, 2, GLASS);
  oval(grid, cx, 7, cz, 10, 6.5, 4, (_x, y, _z, u) => (y === 10 ? PAPER : u === 2 || u === 3 ? PAPER : GLASS));
  grid.roundTop(6, 21, 3, 7, 1, 6, 2, CHOCOLATE).box(6, 17, 9, 2, 5, 1, CHOCOLATE).box(10, 18, 9, 2, 4, 1, CHOCOLATE);
  return grid.softBox(8, 22, 4, 4, 3, 4, 1, RED);
}

/** One big scoop with a drop running down, on a waffle cone that gets narrow below. */
function iceCreamCone(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(14, 30, 12), cx = 7, cz = 6;
  const waffle: ArtPaint = (_x, y, _z, u) => ((u + y) % 4 === 0 || (u - y + 40) % 4 === 0 ? CRUST : BREAD);
  [[2, 1.5], [3, 2.5], [4, 3.5], [5, 4.5]].forEach(([rx, rz], i) => oval(grid, cx, i * 4, cz, rx!, rz!, 4, waffle));
  oval(grid, cx, 16, cz, 7, 5, 2, tone(look.colour, 0.84));
  oval(grid, cx, 18, cz, 7, 5, 5, (_x, _y, _z, u) => (u > 1 && u < 5 ? tone(look.colour, 1.2) : look.colour));
  oval(grid, cx, 23, cz, 5.5, 3.5, 3, tone(look.colour, 1.1));
  return grid.box(8, 12, 9, 3, 5, 2, look.colour).softBox(5, 26, 4, 4, 4, 4, 1, RED);
}

/** Round sweets heaped in the jar, each five pixels wide with a light spot and glass around it. */
const SWEETS_IN_JAR = [
  "....rrr...bbb......",
  "...rwrrr.bwbbb.....",
  "...rrrrr.bbbbb.ggg.",
  ".yyyrrr...bbb.gwggg",
  "ywyyy..ggg....ggggg",
  "yyyyy.gwggg.rrrggg.",
  ".yyy..gggggrwrrr...",
  "...bbb.ggg.rrrrryyy",
  "..bwbbb.....rrrywyy",
  "..bbbbb.yyy....yyyy",
  "...bbb.ywyyy.bbbyy.",
  ".rrr...yyyyybwbbb..",
  "rwrrr...yyy.bbbbb..",
  "rrrrr........bbb...",
] as const;
const SWEET_COLOURS: Palette = {
  r: rgb("#e0322f"), b: rgb("#2f7fd0"), g: rgb("#2f9a4a"), y: rgb("#f5ab00"), w: rgb("#fffdf5"),
};
/** What one sees of the sweets at a place on the wall of the jar: `along` counts from its left edge, two rows stay glass. */
function sweetInJar(along: number, y: number): Rgb | undefined {
  const row = SWEETS_IN_JAR[SWEETS_IN_JAR.length - 1 - Math.floor((y - 2) * 0.75)];
  return SWEET_COLOURS[row?.[along - 2] ?? "."];
}
/** Clear glass jar full of round sweets below a red lid; one sweet in twisted paper lies beside it. */
function candyJar(): ArtGrid {
  const grid = new ArtGrid(33, 32, 21, CLEAR_FRONT_LIGHT), cx = 11.5, cz = 9.5, glass = rgb("#dff3f8");
  oval(grid, cx, 0, cz, 10, 8, 2, GLASS_EDGE);
  oval(grid, cx, 2, cz, 11.5, 9.5, 20, (x, y, z) => sweetInJar(alongWall(x, z, cx, cz, 11.5, 9.5), y) ?? glass);
  oval(grid, cx, 22, cz, 9, 7.5, 2, GLASS_EDGE);
  oval(grid, cx, 24, cz, 10, 8, 4, (_x, y) => tone(RED, y > 26 ? 1.1 : 0.95));
  grid.softBox(9, 28, 7, 6, 4, 5, 1.5, tone(RED, 1.15));
  return grid.add(puffy(WRAPPED_SWEET, { c: rgb("#8a4bc0"), w: PAPER, p: rgb("#e4c6ff") }, 4), 20, 0, 15);
}
/** A sweet seen from above: a round middle and two ends of twisted paper. */
const WRAPPED_SWEET = [
  "p...ccccc...p",
  "pp.cwwcccc.pp",
  "pppcwcccccppp",
  "pppcccccccppp",
  "pp.ccccccc.pp",
  "p...ccccc...p",
] as const;

type Sweet = {
  model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; looks?: readonly ColourFinish[];
  build: (look: ColourFinish) => ArtGrid
};
const SWEET_THINGS: readonly Sweet[] = [
  {
    model: "food-birthday-cake",
    en: "Birthday cake",
    th: "เค้กวันเกิด",
    search: ["party", "candles", "เทียน"],
    size: [26, 23, 22],
    looks: CAKE_LOOKS,
    build: birthdayCake,
  },
  {
    model: "food-cake-slice",
    en: "Slice of cake",
    th: "เค้กชิ้น",
    search: ["dessert", "ขนมหวาน"],
    size: [16, 14, 14],
    looks: CAKE_LOOKS,
    build: cakeOnPlate,
  },
  { model: "food-donuts", en: "Doughnuts", th: "โดนัท", search: ["donuts", "dessert"], size: [28, 7, 25], build: donutPlate },
  {
    model: "food-croissants",
    en: "Croissants",
    th: "ครัวซองต์",
    search: ["bakery", "breakfast", "ขนมอบ"],
    size: [18, 6, 18],
    build: croissantPlate,
  },
  {
    model: "food-cookies",
    en: "Cookies",
    th: "คุกกี้",
    search: ["biscuits", "chocolate"],
    size: [28, 6, 24],
    build: cookiePlate,
  },
  {
    model: "food-macarons",
    en: "Macarons",
    th: "มาการอง",
    search: ["dessert", "ขนมหวาน"],
    size: [30, 26, 17],
    build: macaronPlate,
  },
  {
    model: "food-pancakes",
    en: "Pancakes",
    th: "แพนเค้ก",
    search: ["breakfast", "syrup", "อาหารเช้า"],
    size: [24, 14, 22],
    build: pancakes,
  },
  {
    model: "food-cupcakes",
    en: "Cupcakes",
    th: "คัพเค้ก",
    search: ["party", "dessert"],
    size: [28, 18, 14],
    build: cupcakePlate,
  },
  {
    model: "food-ice-cream",
    en: "Ice cream in a glass",
    th: "ไอศกรีมถ้วย",
    search: ["sundae", "dessert", "ไอติม"],
    size: [20, 25, 13],
    looks: [STRAWBERRY_CAKE, VANILLA, PANDAN_CAKE, BLUEBERRY_CAKE],
    build: iceCreamCup,
  },
  {
    model: "food-ice-cream-cone",
    en: "Ice cream cone",
    th: "ไอศกรีมโคน",
    search: ["dessert", "ไอติม"],
    size: [14, 30, 12],
    looks: [STRAWBERRY_CAKE, VANILLA, PANDAN_CAKE, CHOCOLATE_CAKE, BLUEBERRY_CAKE],
    build: iceCreamCone,
  },
  {
    model: "food-candy-jar",
    en: "Candy jar",
    th: "โหลลูกอม",
    search: ["sweets", "ลูกกวาด"],
    size: [33, 32, 21],
    build: candyJar,
  },
];
export const KITCHEN_SWEET_MODELS: readonly ArtModelDef[] = SWEET_THINGS.flatMap((sweet) => {
  const shared = {
    category: "food",
    small: true,
    model: sweet.model,
    name: { en: sweet.en, th: sweet.th },
    search: sweet.search,
    size: sweet.size,
  } as const;
  return sweet.looks
    ? inFinishes(sweet.looks, (look) => ({ ...shared, build: () => sweet.build(look) }))
    : [single({ ...shared, build: () => sweet.build(VANILLA) })];
});
