import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, INK, LAMP_LIGHT, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, TEAL, WALNUT, rgb, tone, wood,
} from "../materials.js";
import { MELON, ORANGE as ORANGE_JUICE, coffeeToGo, juiceGlass } from "./kitchenDrinks.js";
import { espressoMachine } from "./kitchenMachines.js";
import {
  BRASS, CHALK, GLASS, LEAF, LEAF_DARK, MINT, RED, SKY, STEEL, STEEL_DARK, TOMATO, awning, drawFront, framed,
  grooved, jar, steam, wheel, type ColourFinish, type Palette,
} from "./kitchenParts.js";

// Street stalls on wheels. The roof stands far back and high, so that one sees the food on the counter from above.

const WIDTH = 64, DEPTH = 29, HEIGHT = 73, COUNTER = 28, ROOF_Y = 61, ROOF_DEPTH = 18;

type Stall = { look: ColourFinish; body: ArtPaint; counter: ArtPaint; sign: readonly string[]; signColours: Palette };
/** Small lamps in a row under the edge of the roof. */
function stringOfBulbs(grid: ArtGrid, until: number): void {
  for (let x = 5; x < until; x += 8) grid.box(x, ROOF_Y - 2, 16, 2, 2, 2, LAMP_LIGHT, ART_EFFECT.glow).set(x, ROOF_Y, 16, INK);
}

/** Wheels, body with a painted sign, counter, posts and the striped roof with a string of bulbs. */
function stall({ look, body, counter, sign, signColours }: Stall): ArtGrid {
  const grid = new ArtGrid(WIDTH, HEIGHT, DEPTH);
  grid.box(3, 8, 4, 56, 18, 21, body).box(3, 8, 25, 56, 18, 1, framed(56, 18, body, 2)).box(3, 8, 3, 56, 18, 1, grooved(body, 6));
  for (const x of [3, 58]) grid.box(x, 8, 4, 1, 18, 21, framed(21, 18, body, 2, "side"));
  for (const x of [7, 41]) grid.add(wheel(8, look.colour), x, 0, 26).add(wheel(8, look.colour), x, 0, 1);
  for (const x of [28, 34]) grid.box(x, 0, 20, 2, 8, 2, STEEL_DARK);
  grid.box(1, 26, 1, 60, 2, 28, counter).box(1, 26, 28, 60, 1, 1, tone(look.colour, 0.7)).box(1, 27, 28, 60, 1, 1, BRASS);
  grid.box(60, 26, 6, 4, 2, 2, STEEL_DARK).box(60, 26, 20, 4, 2, 2, STEEL_DARK).box(62, 26, 6, 2, 2, 16, look.colour);
  drawFront(grid, 24, 11, 25, sign, signColours);
  for (const x of [2, 58]) {
    for (const z of [2, 15]) grid.box(x, 28, z, 2, ROOF_Y - 24, 2, z === 2 ? HONEY.colour : tone(HONEY.colour, 1.08));
  }
  grid.add(awning(WIDTH - 2, ROOF_DEPTH, 7, look.colour, PAPER, 6), 0, ROOF_Y, 0);
  stringOfBulbs(grid, WIDTH - 6);
  return grid;
}
const enamelSteel: ArtPaint = (_x, y, _z, u) => (y % 2 === 1 && u % 23 === 0 ? tone(STEEL, 0.85) : STEEL);

const SKEWER_SIGN = [
  "................", "..ppp..ppp......", ".sPpPssPpPsssss.", "..ppp..ppp......", "................", "......ooo..ooo..",
  ".sssssoOosoOosss", "......ooo..ooo..",
];
/** Skewers over glowing coals, a tray of finished ones, sauces and bags for the way home. */
function grillCart(look: ColourFinish): ArtGrid {
  const grid = stall({
    look,
    body: look.colour,
    counter: enamelSteel,
    sign: SKEWER_SIGN,
    signColours: { p: CREAM.colour, P: PAPER, s: rgb("#f6dfae"), o: MUSTARD.colour, O: rgb("#ffe08a") },
  });
  const meat = rgb("#b5602c"),
    ball = rgb("#e8a35a");
  grid
    .box(5, COUNTER, 8, 32, 6, 14, INK)
    .box(
      6,
      COUNTER + 5,
      9,
      30,
      1,
      12,
      (x, _y, z) => ((x * 3 + z * 5) % 7 < 3 ? rgb("#ffb02e") : rgb("#ff6b35")),
      ART_EFFECT.glow,
    );
  for (let i = 0; i < 6; i += 1) {
    const x = 7 + i * 5,
      isBall = i % 3 === 2;
    grid.box(x + 1, COUNTER + 6, 7, 1, 1, 20, rgb("#f6dfae"));
    for (let k = 0; k < 3; k += 1) {
      grid.softBox(x, COUNTER + 6, 9 + k * 4, 3, 2, 3, isBall ? 1 : 0, (px, _y, pz) =>
        tone(isBall ? ball : meat, (px + pz) % 3 === 0 ? 0.75 : 1.1),
      );
    }
  }
  steam(grid, 13, COUNTER + 11, 12, 7);
  steam(grid, 27, COUNTER + 12, 14, 6);
  grid.roundTop(39, COUNTER, 13, 19, 1, 13, 2, LEAF_DARK);
  for (let i = 0; i < 3; i += 1) {
    grid
      .box(40, COUNTER + 1, 14 + i * 4, 17, 1, 1, rgb("#f6dfae"))
      .box(43, COUNTER + 1, 14 + i * 4, 11, 2, 2, (x) => (x % 4 === 2 ? null : tone(meat, i === 1 ? 1.3 : 1.1)));
  }
  [RED, rgb("#8bc061"), MUSTARD.colour].forEach((sauce, i) =>
    grid
      .cylinder(42 + i * 6, COUNTER, 7, 2.6, 5, STEEL)
      .cylinder(42 + i * 6, COUNTER + 4, 7, 1.8, 1, sauce)
      .box(42 + i * 6, COUNTER + 5, 6, 1, 3, 1, HONEY.colour),
  );
  // Bags of sticky rice hang from the post.
  return grid.softBox(55, 44, 17, 5, 6, 4, 1, PAPER).box(56, 50, 18, 3, 2, 2, RED).box(57, 52, 17, 1, 4, 1, INK);
}

const BROTH: Rgb = rgb("#c98544");
const BOWL_SIGN = [
  "......k....k....", ".......k..k.....", "...w..nknnk.w...", ".wnnwnnnnnnwnnw.", ".rrrrrrrrrrrrrr.", "..rwwrrwwrrwwr..",
  "...rrrrrrrrrr...", ".....wwwwww.....",
];
/** Noodle cart: a steaming pot, noodles and greens behind glass, bowls and the seasoning tray. */
function noodleCart(look: ColourFinish): ArtGrid {
  const grid = stall({
    look, body: look.colour, counter: enamelSteel, sign: BOWL_SIGN,
    signColours: { k: INK, w: PAPER, n: rgb("#ffe08a"), r: look.id === TOMATO.id ? NAVY.colour : RED },
  });
  const pot: ArtPaint = (x, y) => tone(STEEL, y === COUNTER + 9 ? 1.25 : x % 11 === 4 ? 1.25 : 0.96);
  grid.cylinder(14, COUNTER, 15, 9.4, 10, pot)
    .cylinder(14, COUNTER + 9, 15, 8.4, 1, (x, _y, z) => (
      (x * 3 + z * 5) % 19 === 0 ? LEAF : (x + z * 2) % 9 === 0 ? tone(BROTH, 1.25) : BROTH
    ));
  grid.box(17, COUNTER + 10, 14, 2, 1, 12, STEEL_DARK)
    .cylinder(18, COUNTER + 9, 13, 3, 2, (_x, _y, z) => (z % 2 === 0 ? STEEL_DARK : rgb("#fff3cf")));
  steam(grid, 9, COUNTER + 12, 13, 8);
  steam(grid, 13, COUNTER + 14, 16, 7);
  glassCase(grid, 27, 6);
  // Bowls in a stack and four seasonings on a tray.
  for (let i = 0; i < 3; i += 1) grid.cylinder(33, COUNTER + i * 2, 23, 4.4, 2, (_x, y) => (y % 2 === 0 ? PAPER : RED));
  grid.cylinder(33, COUNTER + 5, 23, 3.4, 1, tone(PAPER, 0.85)).box(41, COUNTER, 20, 17, 1, 7, tone(STEEL, 0.9));
  [RED, rgb("#8bc061"), rgb("#fff6dc"), rgb("#b9783a")].forEach((spice, i) => grid.box(
      42 + i * 4, COUNTER + 1, 21, 3, 4, 4,
      (_x, y) => (y === COUNTER + 4 ? spice : y === COUNTER + 3 ? GLASS : tone(spice, 0.92)),
    )
    .box(43 + i * 4, COUNTER + 5, 22, 1, 2, 1, STEEL)
  );
  return grid;
}

/** The glass box of a noodle seller: coils of noodles, meatballs, sprouts, greens. */
function glassCase(grid: ArtGrid, x: number, z: number): void {
  const width = 31, height = 13;
  grid.box(x, COUNTER, z, width, height, 12, null)
    .box(x, COUNTER, z, width, height, 1, rgb("#fff3d6"), ART_EFFECT.glow)
    .box(x, COUNTER, z - 1, width, height, 1, GLASS);
  const coils = [rgb("#fff6dc"), rgb("#ffd985"), rgb("#fff6dc"), rgb("#ffe9b0")];
  coils.forEach((noodle, i) => grid.softBox(x + 2 + i * 7, COUNTER, z + 5, 6, 5, 6, 2, (px, y, pz) => (
    (px + pz + y) % 3 === 0 ? tone(noodle, 0.86) : noodle
  ))
  );
  grid.box(x, COUNTER + 6, z + 1, width, 1, 6, GLASS);
  for (let i = 0; i < 5; i += 1) grid.softBox(x + 1 + i * 3, COUNTER + 7, z + 2, 3, 3, 3, 1, rgb("#c98a63"));
  grid.softBox(x + 17, COUNTER + 7, z + 2, 6, 4, 4, 1, (px, y) => ((px + y) % 2 === 0 ? LEAF : LEAF_DARK))
    .softBox(x + 24, COUNTER + 7, z + 2, 6, 3, 4, 1, (px, y) => ((px + y) % 3 === 0 ? MUSTARD.colour : rgb("#fffbe8")));
  for (const px of [x, x + width - 1]) {
    grid.box(px, COUNTER, z, 1, height, 12, (_x, y, pz) => (y === COUNTER + height - 1 || pz === z + 11 ? BRASS : GLASS));
  }
  grid.box(x, COUNTER + height, z - 1, width, 1, 7, BRASS).box(x, COUNTER, z + 11, width, 1, 1, BRASS);
}

const CUP_SIGN = [
  "......w..w......", ".....w..w.......", "................", "...cccccccc.....", "...cwwcwwccccc..", "...cwwwwwcc..c..",
  "...ccwwwccccc...", "....cccccc......", "..pppppppppp....",
];
/** Coffee on wheels: machine, cups to go, a jar of biscuits, today's offer on a slate. */
function coffeeCart(look: ColourFinish): ArtGrid {
  const grid = stall({
    look, body: wood(look.id === WALNUT.id ? WALNUT.colour : OAK.colour, 40, "y"), counter: wood(HONEY.colour, 7), sign: CUP_SIGN,
    signColours: { w: PAPER, c: look.colour, p: tone(look.colour, 0.75) },
  });
  grid.add(espressoMachine(look), 6, COUNTER, 3);
  grid.add(coffeeToGo(look.id === CORAL.id ? TEAL : CORAL), 42, COUNTER, 17);
  // Paper cups stand upside down in two towers.
  for (const x of [43, 51]) grid.cylinder(x, COUNTER, 9, 2.8, 14, (_x, y) => (y % 3 === 0 ? tone(PAPER, 0.8) : PAPER));
  grid.box(6, 12, 26, 14, 12, 1, (_x, _y, _z, u, v) => (u === 0 || v === 0 || u === 13 || v === 11 ? HONEY.colour : CHALK));
  drawFront(grid, 8, 14, 26, ["ww.www..yy", "..........", "www.w...yy", "..........", "pp.ww...yy"], {
    w: PAPER, y: MUSTARD.colour, p: ROSE.colour,
  });
  return grid;
}

const FRUIT_SIGN = [
  "...gg.....g.....", "..rrrr...ggg....", ".rrkrrr.ooooo...", ".rrrrkr.oOOoo...", "wwrkrrw.oOooo...", ".wwwww..oooooo..",
  "..ggg....ooo....",
];
/** Cut fruit on ice behind glass, a board with a pineapple, bags with chilli salt. */
function fruitCart(look: ColourFinish): ArtGrid {
  const grid = stall({
    look, body: look.colour, counter: enamelSteel, sign: FRUIT_SIGN,
    signColours: { g: LEAF, r: rgb("#ff5f66"), k: INK, w: rgb("#dff5b0"), o: rgb("#ffa531"), O: rgb("#ffd08a") },
  });
  const ice: ArtPaint = (x, _y, z) => ((x * 2 + z * 3) % 7 === 0 ? PAPER : (x + z) % 5 === 0 ? tone(GLASS, 0.9) : GLASS);
  grid.box(5, COUNTER, 7, 34, 7, 18, (_x, y, _z, u, _v, w) => (
      y > COUNTER + 4 && u > 0 && u < 33 && w > 0 && w < 17 ? null : y === COUNTER + 6 ? BRASS : GLASS
    ))
    .box(6, COUNTER + 4, 8, 32, 1, 16, ice);
  const piles: readonly { x: number; z: number; colour: Rgb; edge: Rgb }[] = [
    { x: 7, z: 9, colour: rgb("#ff5f66"), edge: rgb("#5fb257") }, { x: 17, z: 9, colour: rgb("#ffd84d"), edge: rgb("#e0a030") },
    { x: 27, z: 9, colour: rgb("#ffb347"), edge: rgb("#ff9f3f") }, { x: 7, z: 16, colour: rgb("#d8efa8"), edge: rgb("#8bc061") },
    { x: 17, z: 16, colour: rgb("#ff9a6b"), edge: rgb("#e8735f") }, { x: 27, z: 16, colour: rgb("#ffb7c4"), edge: PLUM.colour },
  ];
  for (const { x, z, colour, edge } of piles) {
    for (let i = 0; i < 4; i += 1) {
      grid.box(x + i * 2, COUNTER + 5, z + (i % 2), 2, 3 + (i % 2), 5, (_x, y, pz) => (
        y === COUNTER + 5 || pz === z + 4 + (i % 2) ? edge : i % 2 === 0 ? colour : tone(colour, 1.2)
      ));
    }
  }
  grid.roundTop(42, COUNTER, 14, 17, 1, 13, 1, wood(HONEY.colour, 5))
    .add(pineapple(), 42, COUNTER + 1, 15)
    .box(52, COUNTER + 1, 17, 5, 1, 7, rgb("#ffd84d"))
    .box(51, COUNTER + 1, 25, 6, 1, 1, STEEL)
    .box(57, COUNTER + 1, 25, 2, 1, 1, INK);
  return grid.add(jar(RED, MUSTARD.colour, 5, 7), 44, COUNTER, 6).add(jar(rgb("#fff6dc"), TEAL.colour, 5, 7), 51, COUNTER, 6);
}

function pineapple(): ArtGrid {
  const grid = new ArtGrid(9, 18, 9), skin = rgb("#f0a93a");
  grid.softBox(0, 0, 0, 9, 11, 9, 3, (x, y, z) => ((x + y) % 3 === 0 || (z + y + 1) % 3 === 0 ? tone(skin, 0.74) : skin));
  return grid.box(3, 11, 3, 3, 7, 3, LEAF_DARK)
    .box(1, 11, 3, 2, 4, 2, LEAF)
    .box(6, 11, 4, 2, 5, 2, LEAF)
    .box(4, 11, 6, 2, 4, 2, LEAF)
    .box(3, 11, 1, 2, 5, 2, LEAF);
}

const STAND_WIDTH = 60;
const ORANGE: Rgb = rgb("#ff9f3f");
const JUICES = [ORANGE_JUICE, MELON] as const;

/** Juice stand of wooden crates: sloping boxes of fruit in front, glasses and a squeezer on the counter. */
function juiceStand(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(STAND_WIDTH, HEIGHT, 34), plank = wood(HONEY.colour, 6), counter = 33;
  grid.box(1, 0, 3, 58, counter - 2, 17, grooved(plank, 7)).box(0, counter - 2, 1, STAND_WIDTH, 2, 20, wood(OAK.colour, 7));
  for (const x of [1, 57]) {
    grid.box(x, counter, 2, 2, ROOF_Y - counter + 2, 2, HONEY.colour)
      .box(x, counter, 15, 2, ROOF_Y - counter + 4, 2, tone(HONEY.colour, 1.08));
  }
  grid.add(awning(STAND_WIDTH, ROOF_DEPTH, 7, look.colour, PAPER, 6), 0, ROOF_Y, 0);
  stringOfBulbs(grid, STAND_WIDTH - 4);
  const crates = [ORANGE, rgb("#9ccb4e"), RED];
  crates.forEach((fruit, i) => crateOfFruit(grid, 1 + i * 20, fruit, i));
  JUICES.forEach((juice, i) => grid.add(juiceGlass(juice), 2 + i * 19, counter, 11));
  // Squeezer with half an orange on it, and a jug under its spout.
  grid.roundTop(41, counter, 6, 13, 8, 10, 2, (_x, y) => tone(look.colour, y === counter + 7 ? 1.2 : 1))
    .cylinder(47.5, counter + 8, 11, 4, 1, PAPER)
    .ball(47.5, counter + 9.5, 11, 3, 3, 3, ORANGE)
    .box(46, counter + 1, 16, 4, 6, 3, (_x, y) => (y > counter + 4 ? GLASS : ORANGE));
  return hangingOrange(grid);
}

/** A crate that slopes toward the viewer, heaped with one kind of fruit. */
function crateOfFruit(grid: ArtGrid, x: number, fruit: Rgb, seed: number): void {
  const slats: ArtPaint = (_x, y) => (y % 4 === 3 ? tone(HONEY.colour, 0.6) : HONEY.colour);
  grid.box(x, 0, 21, 18, 10, 12, slats).box(x, 10, 21, 18, 6, 2, slats).box(x + 1, 8, 23, 16, 2, 9, tone(HONEY.colour, 0.6));
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 4 - row; i += 1) {
      const cx = x + 3.2 + i * 4 + row * 2, cy = 12 + (1 - row) * 2.6, cz = 25 + row * 4;
      grid.ball(cx, cy, cz, 2.4, 2.4, 2.4, (px, py) => (px < cx - 0.6 && py > cy ? tone(fruit, 1.35) : fruit))
        .set(Math.floor(cx), Math.floor(cy + 2), Math.floor(cz), LEAF_DARK);
    }
  }
  grid.box(x + 5, 2, 33, 8, 6, 1, (_x, _y, _z, u, v) => (
    v === 1 || v === 4 ? (u > 0 && u < 7 ? [CORAL, TEAL, NAVY][seed]!.colour : PAPER) : PAPER
  ));
}

/** A wooden orange as shop sign on the roof. */
function hangingOrange(grid: ArtGrid): ArtGrid {
  return grid.shape(23, ROOF_Y - 1, 17, 14, 13, 2, (u, v) => (u - 6.5) ** 2 + (v - 6) ** 2 < 42, (_x, _y, _z, u, v) => {
    const far = Math.hypot(u - 6.5, v - 6);
    return far > 5.3
      ? ORANGE
      : far > 4.3
      ? PAPER
      : Math.abs(u - 6.5) < 0.8 || Math.abs(v - 6) < 0.8 || Math.abs(Math.abs(u - 6.5) - Math.abs(v - 6)) < 0.6
      ? rgb("#ffe3b0")
      : rgb("#ffbf5e");
  });
}

const CART_LOOKS = [CORAL, TEAL, MUSTARD, SKY, ROSE] as const;
type Cart = {
  model: string; en: string; th: string; search: readonly string[]; looks: readonly ColourFinish[];
  width?: number; depth?: number; build: (look: ColourFinish) => ArtGrid;
};
const CARTS: readonly Cart[] = [
  {
    model: "cart-street-food", en: "Grill cart", th: "รถเข็นหมูปิ้งลูกชิ้นปิ้ง", search: ["street food", "skewers", "ปิ้งย่าง"],
    looks: CART_LOOKS, build: grillCart,
  },
  {
    model: "cart-noodles", en: "Noodle cart", th: "รถเข็นก๋วยเตี๋ยว", search: ["street food", "soup", "บะหมี่"],
    looks: [TOMATO, TEAL, NAVY, MINT], build: noodleCart,
  },
  {
    model: "cart-fruit", en: "Cut fruit cart", th: "รถเข็นผลไม้สด", search: ["street food", "pineapple", "สับปะรด", "ผลไม้"],
    looks: [MINT, SKY, MUSTARD, CORAL], build: fruitCart,
  },
  {
    model: "cart-coffee", en: "Coffee cart", th: "รถเข็นกาแฟสด", search: ["espresso", "café", "กาแฟ"],
    looks: [TEAL, CORAL, NAVY, MUSTARD, ROSE], build: coffeeCart,
  },
  {
    model: "juice-stand", en: "Juice stand", th: "ซุ้มน้ำผลไม้", search: ["oranges", "fruit", "น้ำส้ม"],
    looks: [CORAL, TEAL, MUSTARD, MINT], width: STAND_WIDTH, depth: 34, build: juiceStand,
  },
];
export const KITCHEN_CART_MODELS: readonly ArtModelDef[] = CARTS.flatMap((cart) =>
  inFinishes(cart.looks, (look) => ({
    model: cart.model,
    category: "kitchen",
    name: { en: cart.en, th: cart.th },
    search: ["stall", "market", "ตลาด", "แผงลอย", ...cart.search],
    size: [cart.width ?? WIDTH, HEIGHT, cart.depth ?? DEPTH],
    solid: true,
    light: { radiusM: 1.8, colour: LAMP_LIGHT },
    build: () => cart.build(look),
  })),
);
