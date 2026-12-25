import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, PAPER, TEAL, rgb, tone } from "../materials.js";
import { bowl, noodleWaves } from "./kitchenMeals.js";
import {
  CLEAR_FRONT_LIGHT,
  
  EGG_WHITE,
  GLASS,
  LEAF,
  LEAF_DARK,
  RED,
  SKY,
  STEEL,
  STEEL_DARK,
  YOLK,
  drawTop,
  oval,
  steam,
} from "./kitchenParts.js";

// Thai dishes and street snacks.

const RICE: Rgb = rgb("#fffdf6");
const PAPAYA: Rgb = rgb("#f3f7bd");
const SHRIMP: Rgb = rgb("#ff8a5c");
const BANANA_LEAF: Rgb = rgb("#4fa352");
const PEANUT: Rgb = rgb("#d99b52");

/** Oval of banana leaf with its middle rib, laid on a plate. */
function bananaLeaf(grid: ArtGrid, x: number, y: number, z: number, width: number, depth: number): void {
  const middle = Math.floor(depth / 2);
  grid.roundTop(x, y, z, width, 1, depth, 4, (px, _y, _z, u, _v, w) =>
    w === middle
      ? tone(BANANA_LEAF, 1.35)
      : (px + Math.abs(w - middle)) % 4 === 0 || u === 0
        ? tone(BANANA_LEAF, 0.85)
        : BANANA_LEAF,
  );
}

/** A big curled prawn seen from above, with light bands and a red tail. */
function prawn(grid: ArtGrid, x: number, y: number, z: number): void {
  drawTop(grid, x, y, z, [
    "..oooo...", ".oWooWo..", "oWoo.oWo.", "ooo...oo.", "oWo....rr", ".ooWo.rrr", "..oooo..r",
  ], { o: SHRIMP, W: rgb("#ffd9c2"), r: RED });
}
/** Oval plate with one coloured line inside its rim. */
function ovalPlate(grid: ArtGrid, wide: number, deep: number, line: Rgb): void {
  const [cx, cz] = [wide / 2, deep / 2];
  oval(grid, cx, 0, cz, cx - 2, cz - 2, 1, tone(PAPER, 0.88));
  oval(grid, cx, 1, cz, cx, cz, 1, PAPER);
  oval(grid, cx, 1, cz, cx - 1, cz - 1, 1, line);
  oval(grid, cx, 1, cz, cx - 2, cz - 2, 1, PAPER);
}

/** Papaya salad: a heap of long pale strips, red tomato, green beans, a wedge of lime. */
function somTam(): ArtGrid {
  const grid = new ArtGrid(24, 8, 21),
    carrot = rgb("#ff9d4a");
  ovalPlate(grid, 24, 21, TEAL.colour);
  oval(grid, 11, 2, 10, 8.5, 7, 2, rgb("#bfc963"));
  const strips: readonly [x0: number, z0: number, x1: number, z1: number, colour: Rgb][] = [
    [4, 7, 12, 4, PAPAYA], [9, 5, 17, 9, PAPAYA], [4, 11, 13, 9, PAPAYA], [6, 14, 15, 13, PAPAYA], [12, 12, 17, 6, PAPAYA],
    [7, 8, 14, 12, carrot], [5, 13, 9, 7, carrot],
  ];
  strips.forEach(([x0, z0, x1, z1, colour], i) =>
    grid.bar(x0, 4 + (i >> 2), z0, x1, 4 + (i >> 2), z1, 2, i % 2 ? tone(colour, 0.9) : colour),
  );
  for (const [x, z] of [
    [4, 7], [12, 11],
  ] as const)
    grid.roundTop(x, 6, z, 5, 2, 4, 1, (_x, _y, _z, u) => (u < 2 ? rgb("#ff8a72") : RED));
  grid.bar(10, 6, 5, 16, 6, 7, 2, LEAF_DARK).bar(6, 6, 14, 11, 6, 15, 2, LEAF_DARK);
  return grid.roundTop(17, 2, 13, 5, 3, 4, 1, (_x, _y, _z, _u, _v, w) => (w > 1 ? rgb("#e6f5a3") : LEAF));
}

/** Length and depth of the half mango and the width of one slice with its gap, in cubes. */
const MANGO_LONG = 19, MANGO_DEEP = 13, SLICE = 5;
/** Half a mango cut into four broad slices, the plate shows between them; beside it a white mound of sticky rice. */
function mangoStickyRice(): ArtGrid {
  const grid = new ArtGrid(33, 9, 22, CLEAR_FRONT_LIGHT), ripe = rgb("#ffa610");
  ovalPlate(grid, 33, 22, LEAF_DARK);
  const slices = (inset: number) => (u: number, _v: number, t: number) => (
    u % SLICE < SLICE - 1
    && ((u + 0.5 - MANGO_LONG / 2) / (MANGO_LONG / 2 - inset)) ** 2
      + ((t + 0.5 - MANGO_DEEP / 2) / (MANGO_DEEP / 2 - inset)) ** 2 < 1);
  const paint: ArtPaint = (_x, _y, _z, u) => tone(ripe, u % SLICE === 0 ? 1.3 : u % SLICE === SLICE - 2 ? 0.88 : 1);
  grid.shape(2, 2, 4, MANGO_LONG, 3, MANGO_DEEP, slices(0), paint).shape(2, 5, 4, MANGO_LONG, 1, MANGO_DEEP, slices(1.2), paint);
  oval(grid, 26, 2, 11, 6, 6.5, 4, RICE);
  oval(grid, 26, 6, 11, 4.5, 5, 2, RICE);
  oval(grid, 26, 8, 11, 3, 3, 1, rgb("#fff0c9"));
  for (const [x, z] of [[24, 9], [27, 12], [28, 8]] as const) grid.box(x, 8, z, 2, 1, 1, rgb("#c98a1e"));
  return grid;
}

/** Fried noodles in broad waves with two big prawns, a wedge of lime and a heap of peanuts. */
function padThai(): ArtGrid {
  const grid = new ArtGrid(26, 6, 22), noodle = rgb("#ffd884");
  ovalPlate(grid, 26, 22, CORAL.colour);
  oval(grid, 12, 2, 10.5, 9.5, 8, 2, noodleWaves(noodle));
  oval(grid, 12, 4, 10, 7.5, 6, 1, noodleWaves(noodle));
  prawn(grid, 4, 5, 3);
  prawn(grid, 11, 5, 9);
  grid.box(15, 5, 5, 2, 1, 2, LEAF).box(6, 5, 12, 2, 1, 2, LEAF);
  grid.roundTop(19, 2, 13, 5, 3, 4, 1, (_x, _y, _z, _u, _v, w) => (w > 1 ? rgb("#e6f5a3") : LEAF));
  return grid.softBox(19, 2, 4, 4, 3, 5, 1, PEANUT);
}

/** Hot and sour soup in the steel pot with a chimney: two big prawns, mushrooms, coals glowing below. */
function tomYumPot(): ArtGrid {
  const grid = new ArtGrid(30, 22, 24),
    cx = 15,
    cz = 12,
    soup = rgb("#f2793a"),
    glow = rgb("#ff9a3d"),
    rim = 13;
  oval(grid, cx, 0, cz, 7, 6, 5, STEEL_DARK);
  grid.box(11, 1, 17, 8, 3, 1, glow, ART_EFFECT.glow);
  oval(grid, cx, 5, cz, 10, 9, 2, STEEL_DARK);
  oval(grid, cx, 7, cz, 13, 11.5, 6, (_x, y, _z, u) =>
    y === rim - 1 ? tone(STEEL, 1.25) : u > 2 && u < 6 ? tone(STEEL, 1.25) : STEEL,
  );
  oval(grid, cx, rim - 1, cz, 11.5, 10, 1, null);
  oval(grid, cx, rim - 2, cz, 11.5, 10, 1, soup);
  for (const x of [0, 27]) grid.box(x, 9, cz - 3, 3, 2, 6, INK);
  prawn(grid, 4, rim - 1, 5);
  prawn(grid, 17, rim - 1, 12);
  for (const [x, z] of [
    [18, 4], [6, 15],
  ] as const)
    grid.roundTop(x, rim - 1, z, 5, 1, 4, 1, (_x, _y, _z, u, _v, w) => (w > 1 && (u < 1 || u > 3) ? null : EGG_WHITE));
  for (const [x, z] of [
    [11, 3], [12, 18], [22, 9],
  ] as const)
    grid.box(x, rim - 1, z, 3, 1, 2, LEAF_DARK);
  grid
    .cylinder(cx, rim - 2, cz, 3.6, 7, (x) => (x < cx - 1 ? tone(STEEL, 1.2) : tone(STEEL, 0.86)))
    .cylinder(cx, rim + 4, cz, 2.4, 1, glow, ART_EFFECT.glow);
  steam(grid, 8, rim + 2, 9, 7);
  steam(grid, 22, rim + 2, 9, 7);
  return grid;
}

/** Basil stir-fry: a white heap of rice, brown meat with basil and chilli, and a fried egg on top. */
function basilRice(): ArtGrid {
  const grid = new ArtGrid(26, 7, 22),
    meat = rgb("#9c5b38");
  ovalPlate(grid, 26, 22, SKY.colour);
  oval(grid, 9, 2, 11, 6.5, 7.5, 2, tone(RICE, 0.95));
  oval(grid, 9, 4, 11, 5, 6, 1, RICE);
  oval(grid, 18, 2, 11.5, 6, 7, 2, (x, _y, z) => (((x >> 1) + (z >> 1)) % 3 === 0 ? tone(meat, 1.3) : meat));
  for (const [x, z] of [
    [15, 7], [19, 11], [15, 15],
  ] as const)
    grid.roundTop(x, 4, z, 5, 1, 3, 1, (_x, _y, _z, _u, _v, w) => (w === 1 ? LEAF : LEAF_DARK));
  for (const [x, z] of [
    [20, 8], [16, 12],
  ] as const)
    grid.box(x, 4, z, 3, 1, 2, RED);
  oval(grid, 9, 5, 9, 6, 5, 1, EGG_WHITE);
  return grid.roundTop(7, 6, 7, 5, 1, 4, 1, (_x, _y, _z, u, _v, w) => (u < 2 && w < 2 ? rgb("#ffe08a") : YOLK));
}

/** One stick with three uneven, shiny chunks of grilled pork, its bare end toward the left. It shows between the chunks. */
function porkStick(): ArtGrid {
  const grid = new ArtGrid(29, 5, 7), meat = rgb("#d3702c"), burnt = rgb("#6b2f18");
  grid.box(0, 1, 3, 29, 2, 2, rgb("#ffe9b8"));
  for (const [x, z, wide, deep] of [[8, 0, 6, 7], [15, 1, 5, 6], [21, 0, 6, 6]] as const) {
    grid.softBox(x, 0, z, wide, 5, deep, 2, (_x, y, _z, u, _v, w) => {
      if (y < 2) return burnt;
      return tone(meat, u > 0 && u < 3 && w > 0 && w < 3 ? 1.5 : (u + w) % 5 === 4 ? 0.78 : 1.08);
    });
  }
  return grid;
}
/** Two sticks of grilled pork on a banana leaf. */
function grilledPork(): ArtGrid {
  const grid = new ArtGrid(32, 6, 21);
  bananaLeaf(grid, 2, 0, 0, 29, 21);
  return grid.add(porkStick(), 0, 1, 2).add(porkStick(), 2, 1, 12);
}

/** Coconut pancakes: four big round ones in their black iron pan, creamy white with a crisp brown rim and spring onion. */
function coconutPancakes(): ArtGrid {
  const grid = new ArtGrid(33, 7, 27), middle = 13.5;
  oval(grid, middle, 0, middle, 11, 11, 1, INK);
  oval(grid, middle, 1, middle, 13.5, 13.5, 3, INK);
  oval(grid, middle, 3, middle, 12, 12, 1, tone(INK, 1.2));
  grid.box(26, 1, 11, 7, 3, 4, HONEY.colour);
  for (const [x, z] of [[8, 8], [19, 8], [8, 19], [19, 19]] as const) {
    oval(grid, x, 3, z, 5, 5, 2, rgb("#b5651f"));
    oval(grid, x, 5, z, 4, 4, 1, rgb("#fff8e2"));
    for (const [dx, dz] of [[-2, -2], [1, -1], [-1, 1]] as const) grid.box(x + dx, 6, z + dz, 2, 1, 1, LEAF_DARK);
  }
  return grid;
}

/** Rice noodles in clear soup with three meatballs, beside it the rack with four jars of seasoning. */
function noodleSoup(): ArtGrid {
  const size = 20,
    high = 9,
    grid = new ArtGrid(34, 17, size),
    ball = rgb("#a8694a"),
    rack = 21;
  grid
    .add(bowl(size, high, PAPER, RED), 0, 0, 0)
    .cylinder(10, high - 2, 10, 9, 1, rgb("#d89a55"))
    .cylinder(10, high - 2, 10, 7.6, 1, noodleWaves(rgb("#fff0c4")));
  for (const [x, z] of [
    [4, 6], [10, 4], [10, 11],
  ] as const)
    grid.softBox(x, high - 1, z, 5, 3, 5, 1.6, (_x, _y, _z, u, _v, w) => (u < 2 && w < 2 ? tone(ball, 1.4) : ball));
  for (const [x, z] of [
    [5, 13], [8, 9],
  ] as const)
    grid.box(x, high - 1, z, 2, 1, 2, LEAF);
  steam(grid, 8, high + 3, 7, 5);
  grid
    .box(rack, 0, 3, 13, 1, 14, STEEL_DARK)
    .box(rack + 6, 1, 9, 1, 11, 2, STEEL_DARK)
    .box(rack + 4, 12, 9, 5, 2, 2, STEEL);
  [RED, rgb("#8bc061"), rgb("#fff6dc"), rgb("#c98a3f")].forEach((fill, i) =>
    grid.roundTop(rack + (i % 2) * 7, 1, 4 + Math.floor(i / 2) * 7, 6, 5, 6, 1, (_x, y) =>
      y > 3 ? fill : y > 2 ? PAPER : tone(GLASS, 0.96),
    ),
  );
  return grid;
}

/** How far the thorny shell of the durian reaches at an angle: thirteen big thorns around it. */
const DURIAN_THORNS = 13;
function thornReach(angle: number, row: number): number {
  const step = ((angle / (Math.PI * 2)) * DURIAN_THORNS + (row % 2) * 0.5 + 100) % 1;
  return 1 - Math.abs(step - 0.5) * 0.36;
}
/** An opened durian: big thorns all around its outline, a stem, and a white hollow with two golden pods. */
function durian(): ArtGrid {
  const grid = new ArtGrid(30, 16, 24), shell = rgb("#7d9a2e"), cx = 14.5, cz = 12;
  const halves = [0.7, 0.9, 1, 1, 0.92] as const;
  halves.forEach((half, row) => grid.shape(0, row * 3, 0, 29, 3, 24, (u, _v, t) => {
    const [dx, dz] = [(u + 0.5 - cx) / (14.5 * half), (t + 0.5 - cz) / (12 * half)];
    return Math.hypot(dx, dz) < thornReach(Math.atan2(dz, dx), row);
  }, (_x, _y, _z, _u, v) => tone(shell, [0.7, 1, 1.3][v]!)));
  oval(grid, cx, 13, cz, 10.5, 8, 2, null);
  oval(grid, cx, 12, cz, 10.5, 8, 1, rgb("#fffbe8"));
  for (const x of [5, 15]) {
    grid.softBox(x, 12, 6, 9, 4, 12, 3, (_x, y, _z, u, _v, w) => (
      y > 13 && u > 1 && u < 5 && w > 1 && w < 6 ? rgb("#ffe58a") : rgb("#ffc928")));
  }
  return grid.box(28, 5, 10, 2, 4, 4, HONEY.colour);
}

type Dish = { model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; build: () => ArtGrid };
const DISHES: readonly Dish[] = [
  {
    model: "food-som-tam",
    en: "Papaya salad",
    th: "ส้มตำ",
    search: ["som tam", "อีสาน"],
    size: [24, 8, 21],
    build: somTam,
  },
  {
    model: "food-mango-sticky-rice",
    en: "Mango sticky rice",
    th: "ข้าวเหนียวมะม่วง",
    search: ["dessert", "มะม่วง", "ของหวาน"],
    size: [33, 9, 22],
    build: mangoStickyRice,
  },
  {
    model: "food-pad-thai",
    en: "Pad thai",
    th: "ผัดไทย",
    search: ["noodles", "prawns", "กุ้ง"],
    size: [26, 6, 22],
    build: padThai,
  },
  {
    model: "food-tom-yum",
    en: "Tom yum hot pot",
    th: "ต้มยำกุ้งหม้อไฟ",
    search: ["soup", "prawns", "กุ้ง"],
    size: [30, 22, 24],
    build: tomYumPot,
  },
  {
    model: "food-basil-rice",
    en: "Basil stir-fry with egg",
    th: "ข้าวกะเพราไข่ดาว",
    search: ["lunch", "rice", "ผัดกะเพรา"],
    size: [26, 7, 22],
    build: basilRice,
  },
  {
    model: "food-grilled-pork",
    en: "Grilled pork skewers",
    th: "หมูปิ้ง",
    search: ["street food", "ปิ้งย่าง"],
    size: [32, 6, 21],
    build: grilledPork,
  },
  {
    model: "food-coconut-pancakes",
    en: "Coconut pancakes",
    th: "ขนมครก",
    search: ["dessert", "street food", "ขนมไทย"],
    size: [33, 7, 27],
    build: coconutPancakes,
  },
  {
    model: "food-noodle-soup",
    en: "Noodle soup",
    th: "ก๋วยเตี๋ยวลูกชิ้น",
    search: ["soup", "lunch", "เครื่องปรุง"],
    size: [34, 17, 20],
    build: noodleSoup,
  },
  { model: "food-durian", en: "Durian", th: "ทุเรียน", search: ["fruit", "ผลไม้"], size: [30, 16, 24], build: durian },
];
export const KITCHEN_THAI_FOOD_MODELS: readonly ArtModelDef[] = DISHES.map((dish) => single({
  category: "food", small: true, model: dish.model, name: { en: dish.en, th: dish.th },
  search: ["food", "thai", "อาหารไทย", ...dish.search], size: dish.size, build: dish.build,
})
);
