import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, MOSS, MUSTARD, NAVY, PLUM, TEAL, WALNUT, WHITEWOOD, rgb, tone, wood } from "../materials.js";
import { STEEL, WHITE, wallGrid } from "./wallsCommon.js";
import { Painting, rowsToCubes } from "./wallsPainting.js";

// A restroom that one recognises at once: white porcelain, blue water, tiles, and a figure on every door.

/** White things need more light on their front than wood, or they look grey. */
const PORCELAIN_LIGHT = 0.88;
const PORCELAIN = rgb("#fffdf6"), RIM_SHADE = rgb("#c4cfe0"), WATER = rgb("#4fb3e6"), WATER_LIGHT = rgb("#c9f1ff"), WATER_DEEP = rgb("#2b7fb4");
const TILES = [TEAL, CORAL, NAVY, MUSTARD, PLUM] as const;

/** Cubes inside an oval whose middle lies `cx`, `cz` from the corner of the shape. */
const inOval = (cx: number, cz: number, rx: number, rz: number) => (u: number, _v: number, t: number) => ((u + 0.5 - cx) / rx) ** 2 + ((t + 0.5 - cz) / rz) ** 2 <= 1;
/** Blue water with one light bow on its left. */
const water = (cx: number, cz: number, rx: number, rz: number): ArtPaint => (_x, _y, _z, u, _v, w) => {
  const far = ((u + 0.5 - cx) / rx) ** 2 + ((w + 0.5 - cz) / rz) ** 2;
  return far > 0.62 ? WATER_DEEP : far > 0.22 && u < cx - 1 && w < cz + 1 ? WATER_LIGHT : WATER;
};

const TOILET = { w: 26, h: 33, d: 34, seat: 15, middleX: 13, middleZ: 21.5 } as const;
/** Seen from the front and above: the tank, the open lid leaning on it, and the seat around blue water. */
function toilet(seat: ArtPaint, lid: ArtPaint): ArtGrid {
  const { w, h, d, seat: top, middleX: mx, middleZ: mz } = TOILET, grid = new ArtGrid(w, h, d, PORCELAIN_LIGHT);
  grid.roundTop(mx - 7, 0, 9, 14, 3, 20, 5, RIM_SHADE);
  for (let y = 2; y < top - 2; y += 1) { const wide = (y / (top - 2)) ** 1.6; grid.shape(0, y, 0, w, 1, d, inOval(mx, mz - 1.5 + wide, 6.5 + 4.5 * wide, 9 + 2.4 * wide), y === top - 3 ? RIM_SHADE : PORCELAIN); }
  grid.box(mx - 9, 8, 2, 18, top - 9, 10, PORCELAIN);
  grid.shape(0, top - 2, 0, w, 2, d, inOval(mx, mz, 12, 12), seat);
  grid.shape(0, top - 3, 0, w, 3, d, inOval(mx, mz + 0.3, 7.6, 8), null).shape(0, top - 4, 0, w, 1, d, inOval(mx, mz + 0.3, 7.6, 8), water(mx, mz + 0.3, 7.6, 8));
  grid.softBox(1, 10, 0, w - 2, h - 14, 9, 2, PORCELAIN);
  grid.roundTop(0, h - 4, 0, w, 3, 10, 2, (_x, _y, _z, _u, v) => (v === 0 ? RIM_SHADE : PORCELAIN)).roundTop(mx - 3, h - 1, 3, 6, 1, 4, 1, STEEL);
  // The lid stands behind the seat.
  return grid.shape(mx - 10, top, 9, 20, 13, 2, (u, v) => ((u - 9.5) / 10) ** 2 + (Math.max(0, v - 3) / 9.6) ** 2 <= 1, lid);
}

const BASIN = { w: 38, h: 39, d: 25, rim: 27 } as const;
/** A wash basin on its foot: a big white bowl with water, a tap in the middle and soap beside it. */
function washBasin(accent: Rgb): ArtGrid {
  const { w, h, d, rim } = BASIN, mx = w / 2, grid = new ArtGrid(w, h, d, PORCELAIN_LIGHT);
  grid.roundTop(mx - 8, 0, 3, 16, 3, 15, 5, RIM_SHADE).cylinder(mx, 3, 10, 5.4, rim - 13, PORCELAIN, 0, 4.4);
  const bowl = (y: number, reach: number) => (u: number, _v: number, t: number) => t < 5 ? Math.abs(u + 0.5 - mx) < reach * mx - (t < 1 ? 1 : 0) : ((u + 0.5 - mx) / (reach * mx)) ** 2 + ((t - 5) / (reach * (d - 6 - (rim - y) * 0.2))) ** 2 <= 1;
  for (let y = rim - 11; y < rim; y += 1) grid.shape(0, y, 0, w, 1, d, bowl(y, Math.min(1, 0.55 + (y - rim + 11) * 0.075)), y > rim - 3 ? PORCELAIN : y === rim - 3 ? RIM_SHADE : tone(PORCELAIN, 0.96));
  const inner = inOval(mx, 13.5, 13.5, 7.6);
  grid.shape(0, rim - 3, 0, w, 3, d, inner, null).shape(0, rim - 4, 0, w, 1, d, inner, water(mx, 13.5, 13.5, 7.6));
  // The tap: a tall chrome bow over the water, with a warm and a cold handle.
  grid.roundTop(mx - 3, rim, 1, 6, 2, 5, 1, tone(STEEL, 0.75)).box(mx - 2, rim + 2, 2, 4, 8, 3, (_x, _y, _z, u) => tone(STEEL, u === 3 ? 0.8 : 1.2)).box(mx - 2, rim + 9, 2, 4, 3, 10, (_x, _y, _z, _u, v) => tone(STEEL, v === 2 ? 1.25 : 0.95)).box(mx - 2, rim + 6, 10, 4, 3, 2, STEEL).box(mx - 1, rim - 3, 10, 2, 9, 2, WATER_LIGHT);
  for (const [x, colour] of [[mx - 10, CORAL.colour], [mx + 6, NAVY.colour]] as const) grid.box(x, rim, 2, 4, 3, 3, colour).box(x + 1, rim + 3, 3, 2, 1, 1, tone(STEEL, 1.2));
  return grid.roundTop(1, rim, 1, 5, 6, 4, 1, accent).box(2, rim + 6, 2, 3, 2, 2, PORCELAIN);
}

const WALL = { length: 64, height: 36, depth: 4, tile: 8 } as const;
/** Square tiles with light joints and a wooden rail on top. */
const tiled = (colour: Rgb, tile: number): ArtPaint => (x, y, z) => { const across = (x + z) % tile, up = y % tile; return across === tile - 1 || up === tile - 1 ? tone(colour, 1.32) : (Math.floor((x + z) / tile) + Math.floor(y / tile)) % 2 ? tone(colour, 0.93) : colour; };
const tiledWall = (colour: Rgb) => new ArtGrid(WALL.length, WALL.height, WALL.depth, PORCELAIN_LIGHT).box(0, 0, 0, WALL.length, 3, WALL.depth, tone(colour, 0.6)).box(0, 3, 0, WALL.length, WALL.height - 6, WALL.depth, tiled(colour, WALL.tile)).box(0, WALL.height - 3, 0, WALL.length, 3, WALL.depth, WHITEWOOD.colour);

/** Figures in screen rows, with limbs at least three cubes wide. */
const FIGURES = {
  man: ["    ###    ", "   #####   ", "   #####   ", "    ###    ", "           ", "  #######  ", " ######### ", "###########", "## ##### ##", "## ##### ##", "## ##### ##", "   #####   ", "   ## ##   ", "   ## ##   ", "   ## ##   ", "   ## ##   "],
  woman: ["    ###    ", "   #####   ", "   #####   ", "    ###    ", "           ", "   #####   ", "  #######  ", "  #######  ", " ######### ", " ######### ", "###########", "###########", "   ## ##   ", "   ## ##   ", "   ## ##   ", "   ## ##   "],
  wheelchair: ["   ###      ", "  #####     ", "  #####     ", "   ###      ", "            ", "  ####      ", "  #######   ", "  #######   ", "  ####      ", "  ########  ", " ##  #####  ", "##     ###  ", "##     # ## ", "##    ##  ##", " ##  ##  ###", "  ####      "],
} as const satisfies Record<string, readonly string[]>;
type Figure = keyof typeof FIGURES;
const FIGURE_WORDS: Record<Figure, { en: string; th: string }> = { man: { en: "man", th: "ผู้ชาย" }, woman: { en: "woman", th: "ผู้หญิง" }, wheelchair: { en: "wheelchair", th: "รถเข็น" } };

const DOOR = { w: 38, h: 30, d: 3, gap: 4 } as const;
/** A low swing door: people walk through it, and the toilet behind stays in view. */
function swingDoor(colour: Rgb, figure: Figure): ArtGrid {
  const { w, h, d, gap } = DOOR, face = new Painting(w, h - gap, gap), rows = FIGURES[figure];
  face.fill((x, y) => { const edge = Math.min(x, y, w - 1 - x, h - gap - 1 - y); return edge < 2 ? tone(colour, 0.72) : colour; }).stamp(Math.round((w - rows[0].length) / 2), Math.round((h - gap - rowsToCubes(rows.length)) / 2), rows, { "#": WHITE });
  return new ArtGrid(w, h, d, PORCELAIN_LIGHT).box(0, gap, 0, w, h - gap, d, (_x, _y, z, u, v) => (z === d - 1 ? face.at(u, v) : z === 0 ? tone(colour, 0.9) : tone(colour, 0.72))).box(0, h - 1, 0, w, 1, d, tone(colour, 1.2)).box(1, 0, 1, 2, gap, 1, INK).box(w - 3, 0, 1, 2, gap, 1, INK).box(w - 7, h - 13, d - 1, 3, 4, 1, MUSTARD.colour);
}

const WIDE_SIGN = { w: 66, h: 42, d: 4 } as const;
/** The big sign on the wall: a man and a woman with a line between them. */
function restroomSign(colour: Rgb): ArtGrid {
  const { w, h, d } = WIDE_SIGN, face = new Painting(w, h, 0), y = Math.round((h - rowsToCubes(21)) / 2);
  const tall = (rows: readonly string[]) => rows.flatMap((row, i) => (i % 3 === 1 ? [row, row] : [row])).map((row) => [...row].flatMap((c, i) => (i % 2 ? [c] : [c, c])).join(""));
  face.fill((x, up) => { const edge = Math.min(x, up, w - 1 - x, h - 1 - up); return edge < 2 ? tone(colour, 0.62) : edge < 4 ? WHITE : colour; }).rect(w / 2 - 1, 8, 2, h - 16, WHITE);
  face.stamp(9, y, tall(FIGURES.man), { "#": WHITE }).stamp(w - 9 - 17, y, tall(FIGURES.woman), { "#": WHITE });
  return wallGrid(w, h, d).box(0, 0, 0, w, h, d, (_x, _y, z, u, v) => (z === d - 1 ? face.at(u, v) : tone(colour, 0.62)));
}

/** A white dryer with a wide dark mouth, a warm lamp and a blue button. */
const handDryer = () => wallGrid(26, 24, 9).softBox(0, 2, 0, 26, 22, 9, 3, (_x, _y, _z, _u, v) => tone(PORCELAIN, v < 4 ? 0.84 : 1)).box(6, 0, 2, 14, 4, 6, INK).box(7, 0, 7, 12, 2, 1, rgb("#ff9a4d")).roundTop(5, 12, 8, 7, 5, 1, 1, NAVY.colour).box(15, 13, 8, 6, 3, 1, STEEL);

/** Two striped towels over a rail. */
function towelRail(colour: Rgb): ArtGrid {
  const grid = wallGrid(46, 32, 6).box(0, 27, 2, 46, 3, 3, WALNUT.colour).box(2, 25, 0, 3, 6, 3, tone(WALNUT.colour, 0.8)).box(41, 25, 0, 3, 6, 3, tone(WALNUT.colour, 0.8));
  const towel = (x: number, length: number, base: Rgb, stripe: Rgb) => grid.box(x, 30 - length, 4, 16, length, 2, (_x, _y, _z, _u, v) => (v < 2 ? tone(base, 0.8) : v > 3 && v < 8 ? stripe : base)).box(x, 30, 1, 16, 1, 5, tone(base, 1.08));
  towel(6, 28, colour, CREAM.colour); towel(24, 22, CREAM.colour, colour);
  return grid.box(6, 31, 1, 16, 1, 5, tone(colour, 1.1));
}

/** Six rolls of paper in a pyramid. */
function paperRolls(): ArtGrid {
  const grid = new ArtGrid(33, 27, 9, PORCELAIN_LIGHT);
  for (const [cx, cy] of [[5.5, 4.5], [16.5, 4.5], [27.5, 4.5], [11, 13.5], [22, 13.5], [16.5, 22]] as const) grid.shape(0, 0, 0, 33, 27, 9, (u, v) => ((u + 0.5 - cx) / 5.4) ** 2 + ((v + 0.5 - cy) / 4.8) ** 2 <= 1, (_x, _y, z, u, v) => { const far = ((u + 0.5 - cx) / 5.4) ** 2 + ((v + 0.5 - cy) / 4.8) ** 2; return z === 8 && far < 0.16 ? WALNUT.colour : far > 0.75 ? RIM_SHADE : PORCELAIN; });
  return grid;
}

/** A yellow bucket on wheels with its mop. */
function mopBucket(): ArtGrid {
  const grid = new ArtGrid(22, 42, 17), yellow = MUSTARD.colour;
  for (const x of [2, 16]) grid.box(x, 0, 2, 4, 3, 4, INK).box(x, 0, 11, 4, 3, 4, INK);
  grid.roundTop(0, 3, 0, 22, 13, 17, 3, (_x, _y, _z, _u, v) => tone(yellow, v > 10 ? 1.12 : v < 2 ? 0.8 : 1)).roundTop(2, 14, 2, 18, 2, 13, 3, null).roundTop(2, 13, 2, 18, 1, 13, 3, WATER);
  return grid.bar(13, 14, 6, 18, 40, 1, 2, WALNUT.colour).softBox(7, 12, 4, 12, 7, 9, 3, (x) => (x % 3 === 0 ? RIM_SHADE : PORCELAIN));
}

const RESTROOM_WORDS = ["restroom", "toilet", "wc", "ห้องน้ำ", "สุขา"];
const woodSeat = wood(HONEY.colour, 40);
const SEATS = [{ ...WHITEWOOD, seat: rgb("#e6ebf4") as ArtPaint, lid: rgb("#dbe3f0") as ArtPaint }, { ...HONEY, seat: woodSeat, lid: woodSeat }, ...[TEAL, CORAL, NAVY].map((finish) => ({ ...finish, seat: finish.colour as ArtPaint, lid: tone(finish.colour, 1.06) as ArtPaint }))];

export const VILLAGE_RESTROOM_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(SEATS, ({ seat, lid }) => ({ model: "toilet", name: { en: "Toilet", th: "โถส้วม" }, category: "home", search: RESTROOM_WORDS, size: [TOILET.w, TOILET.h, TOILET.d], solid: true, seat: TOILET.seat, build: () => toilet(seat, lid) })),
  ...inFinishes([TEAL, CORAL, MUSTARD, MOSS], (finish) => ({ model: "wash-basin", name: { en: "Wash basin", th: "อ่างล้างมือ" }, category: "home", search: [...RESTROOM_WORDS, "sink", "tap", "ก๊อกน้ำ"], size: [BASIN.w, BASIN.h, BASIN.d], solid: true, build: () => washBasin(finish.colour) })),
  ...inFinishes(TILES, (finish) => ({ model: "tiled-wall-low", name: { en: "Low tiled wall", th: "ผนังกระเบื้องเตี้ย" }, category: "dividers", search: [...RESTROOM_WORDS, "partition"], size: [WALL.length, WALL.height, WALL.depth], solid: true, build: () => tiledWall(finish.colour) })),
  ...(Object.keys(FIGURES) as Figure[]).flatMap((figure) => inFinishes(TILES, (finish) => ({ model: `toilet-door-${figure}`, name: { en: `Toilet door, ${FIGURE_WORDS[figure].en}`, th: `ประตูห้องน้ำ รูป${FIGURE_WORDS[figure].th}` }, category: "dividers", search: RESTROOM_WORDS, size: [DOOR.w, DOOR.h, DOOR.d], build: () => swingDoor(finish.colour, figure) }))),
  ...inFinishes([TEAL, CORAL, NAVY, PLUM], (finish) => ({ model: "sign-restroom", name: { en: "Big restroom sign", th: "ป้ายห้องน้ำขนาดใหญ่" }, category: "walls", search: RESTROOM_WORDS, size: [WIDE_SIGN.w, WIDE_SIGN.h, WIDE_SIGN.d], wall: 38, build: () => restroomSign(finish.colour) })),
  single({ model: "hand-dryer", name: { en: "Hand dryer", th: "เครื่องเป่ามือ" }, category: "walls", search: RESTROOM_WORDS, size: [26, 24, 9], wall: 30, build: handDryer }),
  ...inFinishes([TEAL, CORAL, NAVY, MUSTARD], (finish) => ({ model: "towel-rail", name: { en: "Towel rail", th: "ราวแขวนผ้าเช็ดมือ" }, category: "walls", search: RESTROOM_WORDS, size: [46, 32, 6], wall: 26, build: () => towelRail(finish.colour) })),
  single({ model: "paper-rolls", name: { en: "Toilet paper", th: "กระดาษชำระ" }, category: "home", search: RESTROOM_WORDS, size: [33, 27, 9], small: true, build: paperRolls }),
  single({ model: "mop-bucket", name: { en: "Mop and bucket", th: "ไม้ถูพื้นและถังน้ำ" }, category: "home", search: [...RESTROOM_WORDS, "cleaning", "ทำความสะอาด"], size: [22, 42, 17], solid: true, build: mopBucket }),
];
