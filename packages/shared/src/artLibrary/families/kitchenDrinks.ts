import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, INK, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, rgb, tone } from "../materials.js";
import {
  GLASS, GLASS_EDGE, HEART, LEAF, MINT, RED, SKY, STEEL, TOMATO,
  CLEAR_FRONT_LIGHT, alongWall, citrusSlice, colourFinish, decal, drawTop, oval, ringHandle, rounded, steam, type ColourFinish,
} from "./kitchenParts.js";

// Cups, glasses and bottles, a little larger than life so that one sees from above what is in them.

const COFFEE: Rgb = rgb("#7a4a30"), MILK_FOAM: Rgb = rgb("#f7e3c4"), ICE: Rgb = rgb("#f1fbff");

const KRAFT: Rgb = rgb("#edc48f");

// ---------- hot drinks

/** A mug with a heart on it. */
function bigMug(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(18, 10, 10);
  oval(grid, 6.5, 0, 5, 6.5, 5, 10, rounded(look.colour, 13));
  oval(grid, 6.5, 9, 5, 5, 3.6, 1, COFFEE);
  ringHandle(grid, 12, 1, 4, 5, 8, tone(look.colour, 0.9));
  decal(grid, 4, 2, HEART, { h: look.id === CREAM.id ? CORAL.colour : PAPER });
  return grid;
}

/** A cup of coffee on its saucer, a heart poured into the milk and steam above it. */
function hotCoffee(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(20, 16, 16);
  oval(grid, 10, 0, 8, 10, 8, 1, PAPER);
  oval(grid, 10, 0, 8, 8, 6, 1, tone(look.colour, 1.2));
  oval(grid, 9, 1, 7, 7, 5.5, 7, rounded(look.colour, 14));
  oval(grid, 9, 7, 7, 5.6, 4.2, 1, COFFEE);
  drawTop(grid, 6, 7, 5, HEART, { h: MILK_FOAM });
  ringHandle(grid, 15, 1, 6, 5, 6, tone(look.colour, 0.9));
  steam(grid, 7, 10, 6, 6);
  steam(grid, 11, 9, 6, 6);
  return grid;
}

/** Paper cup to go: narrow foot, wide coloured lid, a brown sleeve with a heart. */
export function coffeeToGo(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(13, 18, 11), white = rgb("#fbf3e6");
  oval(grid, 6.5, 0, 5.5, 4.5, 3.5, 4, rounded(white, 9));
  oval(grid, 6.5, 4, 5.5, 5.5, 4.5, 8, rounded(KRAFT, 11));
  oval(grid, 6.5, 12, 5.5, 5.5, 4.5, 2, white);
  oval(grid, 6.5, 14, 5.5, 6.5, 5.5, 2, look.colour);
  oval(grid, 6.5, 16, 5.5, 4.5, 3.5, 2, tone(look.colour, 1.16));
  grid.box(5, 17, 7, 3, 1, 1, INK);
  decal(grid, 4, 5, HEART, { h: look.colour });
  return grid;
}

/** Round tea pot: spout to the left, handle to the right, a flower on its belly. */
function teaPot(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(28, 15, 13), light = look.id === CREAM.id ? CORAL.colour : PAPER, glaze = rounded(look.colour, 16);
  oval(grid, 14, 0, 6.5, 6, 4.5, 1, tone(look.colour, 0.7));
  oval(grid, 14, 1, 6.5, 7.5, 6, 2, tone(look.colour, 0.84));
  oval(grid, 14, 3, 6.5, 8.5, 6.5, 6, glaze);
  oval(grid, 14, 9, 6.5, 7, 5.5, 2, tone(look.colour, 1.1));
  oval(grid, 14, 11, 6.5, 4.5, 3.5, 1, light);
  grid.softBox(12, 12, 5, 4, 3, 3, 1, light);
  grid.bar(6, 4, 6, 1, 10, 6, 3, look.colour).box(0, 11, 5, 3, 1, 3, INK);
  ringHandle(grid, 21, 2, 5, 6, 9, tone(look.colour, 0.9));
  decal(grid, 11, 3, [".pp.pp.", "ppyyypp", ".pyyyp.", ".ppppp.", "..p.p.."], { p: light, y: MUSTARD.colour });
  return grid;
}

// ---------- cold drinks

/** Names of what is in the glass; the swatch is its colour. */
const LATTE = colourFinish("latte", "latte", "ลาเต้", "#a8703f");
const THAI_TEA = colourFinish("thai-tea", "Thai tea", "ชาไทย", "#f08a3c");
const MATCHA = colourFinish("matcha", "matcha", "มัทฉะ", "#8cb85a");
const PINK_MILK = colourFinish("pink-milk", "pink milk", "นมชมพู", "#ff94ae");
const COCOA = colourFinish("cocoa", "cocoa", "โกโก้", "#7d4a36");
const TARO = colourFinish("taro", "taro", "เผือก", "#b594dd");
export const ORANGE = colourFinish("orange", "orange", "ส้ม", "#ff9a12");
export const MELON = colourFinish("watermelon", "watermelon", "แตงโม", "#f7626a");
const LIME = colourFinish("lime", "lime", "มะนาว", "#b5dc5b");
const BUTTERFLY_PEA = colourFinish("butterfly-pea", "butterfly pea", "อัญชัน", "#6b7be0");

const POURED_MILK = rgb("#fbeedd");
/** A straw with broad red and white bands that leans to the right. */
function straw(grid: ArtGrid, x: number, y: number, z: number, high: number, lean: number, colour: Rgb = CORAL.colour): ArtGrid {
  for (let v = 0; v < high; v += 1) grid.box(Math.round(x + (lean * v) / high), y + v, z, 2, 1, 2, v % 6 < 3 ? colour : PAPER);
  return grid;
}
/** Tall glass on ice: white milk below, the drink above it, two big ice cubes on top. */
function icedDrink(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(15, 23, 10),
    middle = tone(look.colour, 1.3);
  oval(grid, 5.5, 0, 5, 5.5, 4.5, 15, (x, y) =>
    y === 0
      ? GLASS_EDGE
      : x === 1 || x === 2
        ? tone(y < 5 ? POURED_MILK : look.colour, 1.3)
        : y < 5
          ? POURED_MILK
          : y < 8
            ? middle
            : y > 12
              ? GLASS
              : look.colour,
  );
  oval(grid, 5.5, 13, 5, 4.5, 3.5, 2, null);
  oval(grid, 5.5, 12, 5, 4.5, 3.5, 1, look.colour);
  grid.box(2, 13, 2, 4, 2, 3, ICE).box(5, 13, 5, 4, 2, 3, ICE);
  return straw(grid, 7, 13, 2, 10, 4);
}

/** Milk tea is much paler than coffee: the black pearls have to show in it. */
const MILK_TEA = colourFinish("latte", "milk tea", "ชานม", "#e3b483");
const PEARL = rgb("#2a1a1c"), DOME: Rgb = rgb("#9fc6da");
/** A heap of pearls in three rows, each row above the gaps of the last: three pixels wide with as much tea beside them. */
function isPearl(fromMiddle: number, y: number): boolean {
  const row = Math.floor((y - 1) / 6);
  return y > 0 && row < 3 && (y - 1) % 6 < 4 && (fromMiddle + 37 + row * 3) % 6 < 3;
}
/** Bubble tea: big black pearls at the bottom of pale tea, a clear blue dome and a thick straw. */
function bubbleTea(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(17, 38, 13, CLEAR_FRONT_LIGHT), cx = 8.5, cz = 6.5;
  const tea: ArtPaint = (x, y, z, u) => {
    const along = alongWall(x, z, cx, cz, 7, 5);
    if (isPearl(along - (along === x ? 8 : 6), y)) return PEARL;
    return u === 2 || u === 3 ? tone(look.colour, 1.35) : look.colour;
  };
  oval(grid, cx, 0, cz, 7.5, 5.5, 25, tea);
  oval(grid, cx, 25, cz, 8.5, 6.5, 2, PAPER);
  oval(grid, cx, 27, cz, 7.5, 5.5, 2, DOME);
  oval(grid, cx, 29, cz, 5.5, 4, 2, tone(DOME, 1.25));
  return grid.box(7, 27, 5, 4, 11, 4, (_x, _y, _z, u) => tone(CORAL.colour, u === 0 ? 1.3 : u === 3 ? 0.85 : 1));
}

/** Glass of juice, bright as the fruit, with a big round slice on its rim and a straw. */
export function juiceGlass(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(19, 25, 10, CLEAR_FRONT_LIGHT);
  oval(grid, 6, 0, 5, 6, 4.5, 16, (_x, y, _z, u) => {
    if (y < 2) return GLASS_EDGE;
    return y > 13 ? GLASS : u === 1 || u === 2 ? tone(look.colour, 1.35) : look.colour;
  });
  oval(grid, 6, 14, 5, 5, 3.5, 2, null);
  oval(grid, 6, 13, 5, 5, 3.5, 1, tone(look.colour, 1.15));
  straw(grid, 3, 14, 3, 11, -3);
  const peel = look.colour === ORANGE.colour ? rgb("#ff7400") : tone(look.colour, 0.8);
  return grid.add(citrusSlice(peel, tone(look.colour, 1.1)), 6, 6, 8);
}

/** Clear bottle with a neck, a blue label and a blue screw cap. */
function waterBottle(): ArtGrid {
  const water = rgb("#a9e2f7"),
    grid = new ArtGrid(9, 22, 8),
    clear: ArtPaint = (_x, _y, _z, u) => (u === 1 || u === 2 ? ICE : u > 6 ? tone(water, 0.86) : water);
  oval(grid, 4.5, 0, 4, 4.5, 4, 14, clear);
  oval(grid, 4.5, 5, 4, 4.5, 4, 5, (_x, y) => (y === 7 ? PAPER : SKY.colour));
  oval(grid, 4.5, 14, 4, 3.5, 3, 2, clear);
  oval(grid, 4.5, 16, 4, 2.5, 2, 2, water);
  oval(grid, 4.5, 18, 4, 2.5, 2, 4, NAVY.colour);
  return grid;
}

/** Steel flask: one plain colour between two steel bands, a dark lid with a loop to carry it. */
function flask(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(11, 25, 10);
  oval(grid, 5.5, 0, 5, 5.5, 4.5, 2, STEEL);
  oval(grid, 5.5, 2, 5, 5.5, 4.5, 14, rounded(look.colour, 11));
  oval(grid, 5.5, 16, 5, 5.5, 4.5, 2, STEEL);
  oval(grid, 5.5, 18, 5, 4.5, 3.5, 2, INK);
  return grid.box(1, 20, 4, 9, 5, 2, INK).box(3, 20, 4, 5, 3, 2, null);
}

/** Soda can: a broad white wave on the colour, silver lid with a pull tab. */
function sodaCan(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(10, 15, 9);
  oval(grid, 5, 0, 4.5, 4, 3.5, 1, STEEL);
  oval(grid, 5, 1, 4.5, 5, 4.5, 12, (_x, y, _z, u) => {
    const wave = y - 3 - Math.round(u * 0.6);
    return wave > 0 && wave < 4 ? PAPER : tone(look.colour, u === 1 || u === 2 ? 1.25 : u > 7 ? 0.84 : 1);
  });
  oval(grid, 5, 13, 4.5, 4, 3.5, 1, STEEL);
  return grid.box(3, 14, 3, 4, 1, 3, tone(STEEL, 0.66));
}

/** Beer in a thick glass mug with two light panes; the foam runs over its rim. */
export function beerMug(): ArtGrid {
  const beer = rgb("#f8b632"),
    foam = rgb("#fffbef"),
    grid = new ArtGrid(19, 16, 11);
  oval(grid, 6.5, 0, 5.5, 6.5, 5, 12, (_x, y, _z, u) =>
    y < 2 ? GLASS_EDGE : y > 2 && y < 10 && (u === 3 || u === 4 || u === 8 || u === 9) ? tone(beer, 1.3) : beer,
  );
  oval(grid, 6.5, 11, 5.5, 6.5, 5.5, 3, foam);
  oval(grid, 6.5, 14, 5.5, 5, 4, 2, foam);
  grid.box(2, 7, 9, 3, 5, 2, foam);
  return ringHandle(grid, 13, 2, 5, 5, 9, GLASS_EDGE);
}

const RED_WINE = colourFinish("red", "red", "ไวน์แดง", "#a62b46");
const WHITE_WINE = colourFinish("white", "white", "ไวน์ขาว", "#f3de8a");
const PINK_WINE = colourFinish("pink", "pink", "โรเซ่ชมพู", "#ff9f9f");
/** Wine glass: a bowl that is half full, on a thin stem with a flat foot. */
function wineGlass(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(11, 22, 8), cx = 5.5, cz = 4;
  oval(grid, cx, 0, cz, 4.5, 3, 1, GLASS_EDGE);
  grid.box(5, 1, 3, 1, 8, 1, GLASS_EDGE);
  oval(grid, cx, 9, cz, 3.5, 2, 1, look.colour);
  oval(grid, cx, 10, cz, 5.5, 3, 8, rounded(look.colour, 11));
  oval(grid, cx, 18, cz, 5.5, 3, 4, (_x, _y, _z, u) => (u === 1 || u === 2 ? ICE : GLASS));
  oval(grid, cx, 19, cz, 4.5, 2, 3, null);
  return grid;
}

/** A young coconut: round green husk, a wide white ring of flesh around the dark opening, and a long straw. */
function coconut(): ArtGrid {
  const husk = rgb("#6fb23f"), flesh = rgb("#fffdf2"), grid = new ArtGrid(24, 27, 17), cx = 11, cz = 8.5;
  const green: ArtPaint = (_x, y, _z, u) => tone(husk, y < 4 ? 0.8 : u > 1 && u < 6 ? 1.25 : u > 17 ? 0.86 : 1);
  oval(grid, cx, 0, cz, 7, 5.5, 2, tone(husk, 0.75));
  oval(grid, cx, 2, cz, 9.5, 7, 3, green);
  oval(grid, cx, 5, cz, 11, 8.5, 6, green);
  oval(grid, cx, 11, cz, 9.5, 7.5, 2, green);
  oval(grid, cx, 13, cz, 8, 6.5, 1, flesh);
  oval(grid, cx, 13, cz, 4.5, 3, 1, rgb("#5b4634"));
  return straw(grid, 11, 13, 7, 14, 10);
}

/** Half the width of the long tea bag at each height, in steps of two cubes: full below, narrow toward its neck. */
const BAG_SHAPE = [6.5, 7, 7, 7, 7, 7, 6.5, 6.5, 6, 5.5, 4.5, 3.5] as const;
const TEA_LEVEL = 17;
/** Iced tea in a long plastic bag: two pointed corners below, ice in the tea, a neck tied with a red band, a long straw. */
function teaInBag(look: ColourFinish): ArtGrid {
  const grid = new ArtGrid(22, 41, 9, CLEAR_FRONT_LIGHT), cx = 9, cz = 4.5;
  BAG_SHAPE.forEach((half, i) => oval(grid, cx, i * 2, cz, half, half * 0.56, 2, (_x, y, _z, u) => {
    if (y > TEA_LEVEL) return GLASS;
    return tone(look.colour, y === TEA_LEVEL ? 1.3 : u === 2 || u === 3 ? 1.4 : u > half * 1.7 ? 0.88 : 1);
  }));
  for (const x of [0, 15]) grid.box(x, 0, 3, 3, 2, 2, GLASS_EDGE).box(x === 0 ? 1 : 15, 2, 3, 2, 2, 2, GLASS_EDGE);
  // The free end of the bag spreads above the band.
  oval(grid, cx, 24, cz, 3, 2, 3, RED);
  grid.box(5, 27, 4, 8, 3, 2, GLASS).box(3, 30, 4, 4, 3, 2, GLASS).box(11, 30, 4, 4, 3, 2, GLASS);
  for (const [x, y] of [[4, 10], [9, 5], [9, 13]] as const) decal(grid, x, y, ["iiii", "iiii", "iiii"], { i: ICE });
  return straw(grid, 10, 27, 2, 14, 9);
}

/** Milk carton: white with two black cow patches, blue foot and gable, a round red cap on the slope. */
function milkCarton(): ArtGrid {
  const w = 12, d = 9, wall = 13, grid = new ArtGrid(w, 20, d), blue = tone(SKY.colour, 0.9);
  const patch = (x: number, y: number) => Math.hypot(x - 9.5, (y - 9) * 0.8) < 2.8 || Math.hypot(x - 2.5, (y - 5.5) * 0.8) < 2.4;
  grid.box(0, 0, 0, w, wall, d, (x, y, z) => (y < 3 ? blue : patch(z === d - 1 || z === 0 ? x : z + 1, y) ? INK : PAPER));
  for (let i = 0; i < 4; i += 1) grid.box(0, wall + i, i, w, 1, d - i * 2, blue);
  grid.box(0, wall + 4, 3, w, 3, 3, PAPER);
  return grid.box(4, wall + 1, d - 3, 4, 2, 3, RED).box(4, wall + 2, d - 3, 4, 1, 3, tone(RED, 1.25));
}

/** Glass jug: a belly, a narrower neck with a spout and a high handle; water, ice, mint and a big slice of lemon in it. */
function waterJug(): ArtGrid {
  const water = rgb("#8fd8f5"), lemon = rgb("#ffd91f"), grid = new ArtGrid(27, 34, 14, CLEAR_FRONT_LIGHT), cx = 11, cz = 7;
  const filled: ArtPaint = (_x, _y, _z, u) => (u === 2 || u === 3 ? ICE : water);
  oval(grid, cx, 0, cz, 7.5, 5.5, 2, GLASS_EDGE);
  oval(grid, cx, 2, cz, 9, 6.5, 17, filled);
  oval(grid, cx, 19, cz, 8, 6, 3, filled);
  oval(grid, cx, 22, cz, 6.5, 5, 8, GLASS);
  oval(grid, cx, 30, cz, 7.5, 5.5, 3, ICE);
  grid.box(1, 31, 5, 4, 3, 4, ICE);
  oval(grid, cx, 27, cz, 6, 4, 6, null);
  oval(grid, cx, 26, cz, 6, 4, 1, water);
  drawTop(grid, 7, 26, 5, ["yyy.iii", "ywy.iii", "yyyggii", "..ggg.."], { y: lemon, w: PAPER, i: ICE, g: LEAF });
  grid.add(citrusSlice(rgb("#f5b800"), lemon), 5, 1, 12);
  return ringHandle(grid, 18, 12, 6, 8, 20, GLASS_EDGE);
}

type Drink = {
  model: string; en: string; th: string; search: readonly string[]; size: ArtModelDef["size"]; looks: readonly ColourFinish[];
  build: (look: ColourFinish) => ArtGrid
};
const CUP_LOOKS = [CORAL, TEAL, NAVY, MUSTARD, ROSE, CREAM] as const;
const DRINKS: readonly Drink[] = [
  {
    model: "drink-mug",
    en: "Mug",
    th: "แก้วมัค",
    search: ["cup", "coffee", "ถ้วย"],
    size: [18, 10, 10],
    looks: CUP_LOOKS,
    build: bigMug,
  },
  {
    model: "drink-coffee",
    en: "Hot coffee",
    th: "กาแฟร้อน",
    search: ["cup", "latte", "กาแฟ", "ลาเต้"],
    size: [20, 16, 16],
    looks: CUP_LOOKS,
    build: hotCoffee,
  },
  {
    model: "drink-coffee-to-go",
    en: "Coffee to go",
    th: "กาแฟแก้วกระดาษ",
    search: ["cup", "take away", "กาแฟ"],
    size: [13, 18, 11],
    looks: [CORAL, TEAL, MUSTARD, NAVY],
    build: coffeeToGo,
  },
  {
    model: "drink-teapot",
    en: "Tea pot",
    th: "กาน้ำชา",
    search: ["tea", "ชา"],
    size: [28, 15, 13],
    looks: CUP_LOOKS,
    build: teaPot,
  },
  {
    model: "drink-iced",
    en: "Iced drink",
    th: "เครื่องดื่มเย็น",
    search: ["iced latte", "coffee", "tea", "กาแฟเย็น", "ชาเย็น", "นมเย็น"],
    size: [15, 23, 10],
    looks: [LATTE, THAI_TEA, MATCHA, PINK_MILK, COCOA],
    build: icedDrink,
  },
  {
    model: "drink-bubble-tea",
    en: "Bubble tea",
    th: "ชานมไข่มุก",
    search: ["boba", "milk tea", "pearls"],
    size: [17, 38, 13],
    looks: [MILK_TEA, THAI_TEA, TARO, PINK_MILK, MATCHA],
    build: bubbleTea,
  },
  {
    model: "drink-tea-bag",
    en: "Iced tea in a bag",
    th: "ชาเย็นใส่ถุง",
    search: ["street", "tea", "ชาเย็น", "โอเลี้ยง"],
    size: [22, 41, 9],
    looks: [THAI_TEA, PINK_MILK, COCOA, BUTTERFLY_PEA],
    build: teaInBag,
  },
  {
    model: "drink-juice",
    en: "Fruit juice",
    th: "น้ำผลไม้",
    search: ["orange", "glass", "น้ำส้ม"],
    size: [19, 25, 10],
    looks: [ORANGE, MELON, LIME, BUTTERFLY_PEA],
    build: juiceGlass,
  },
  {
    model: "drink-can",
    en: "Soda can",
    th: "น้ำอัดลมกระป๋อง",
    search: ["soft drink", "กระป๋อง"],
    size: [10, 15, 9],
    looks: [TOMATO, TEAL, MUSTARD, PLUM, SKY],
    build: sodaCan,
  },
  {
    model: "drink-flask",
    en: "Steel flask",
    th: "กระบอกน้ำ",
    search: ["bottle", "water", "ขวดน้ำ"],
    size: [11, 25, 10],
    looks: [TEAL, CORAL, MINT, NAVY, ROSE, MUSTARD],
    build: flask,
  },
  {
    model: "drink-wine",
    en: "Glass of wine",
    th: "แก้วไวน์",
    search: ["party"],
    size: [11, 22, 8],
    looks: [RED_WINE, WHITE_WINE, PINK_WINE],
    build: wineGlass,
  },
];
const inCategoryFood = { category: "food", small: true } as const;
export const KITCHEN_DRINK_MODELS: readonly ArtModelDef[] = [
  ...DRINKS.flatMap((drink) =>
    inFinishes(drink.looks, (look) => ({
      ...inCategoryFood,
      model: drink.model,
      name: { en: drink.en, th: drink.th },
      search: ["drink", "เครื่องดื่ม", ...drink.search],
      size: drink.size,
      build: () => drink.build(look),
    })),
  ),
  single({
    ...inCategoryFood,
    model: "drink-water-bottle",
    name: { en: "Water bottle", th: "ขวดน้ำดื่ม" },
    search: ["drink", "น้ำเปล่า"],
    size: [9, 22, 8],
    build: waterBottle,
  }),
  single({
    ...inCategoryFood,
    model: "drink-beer",
    name: { en: "Mug of beer", th: "เบียร์แก้วใหญ่" },
    search: ["drink", "party", "beer"],
    size: [19, 16, 11],
    build: beerMug,
  }),
  single({
    ...inCategoryFood,
    model: "drink-coconut",
    name: { en: "Young coconut", th: "มะพร้าวน้ำหอม" },
    search: ["drink", "beach", "น้ำมะพร้าว"],
    size: [24, 27, 17],
    build: coconut,
  }),
  single({
    ...inCategoryFood,
    model: "drink-milk",
    name: { en: "Milk carton", th: "นมกล่อง" },
    search: ["drink", "cow", "นมวัว"],
    size: [12, 20, 9],
    build: milkCarton,
  }),
  single({
    ...inCategoryFood,
    model: "drink-water-jug",
    name: { en: "Jug of lemon water", th: "เหยือกน้ำมะนาวมินต์" },
    search: ["drink", "lemon", "เหยือกน้ำ"],
    size: [27, 34, 14],
    build: waterJug,
  }),
];
