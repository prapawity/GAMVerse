import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, METAL, MUSTARD, NAVY, PAPER, PLUM, TEAL, WALNUT, rgb, tone, wood } from "../materials.js";
import { CHERRY, GOLD, WATER, eyes } from "./funParts.js";
import { parasol } from "./gardenFurniture.js";
import { FRESH_GREEN, GREEN, TERRACOTTA_POT, leafClump, paintFlower, pot, roundFruit, type LeafTones } from "./gardenParts.js";
import { VILLAGE_BED_MODELS } from "./villageBeds.js";
import { VILLAGE_COURT_MODELS } from "./villageCourt.js";

// Things for the gardens of the village: a parasol that leaves room for real chairs, a hen house, the potting place, the
// harvest, and flowers in the colours of the rainbow.

const EARTH = rgb("#5d3a29"), STONE = rgb("#c9bfd0"), STONE_DARK = rgb("#a197ad"), DARK = rgb("#3b2418"), STRAW = rgb("#e3b64f"), APPLE = rgb("#d8322c");

/** Stands behind a table, so that one sees the table and the people at it. */
function gardenParasol(colour: Rgb): ArtGrid {
  const n = 58, c = n / 2, grid = new ArtGrid(n, 76, n);
  grid.cylinder(c, 0, c, 9, 3, STONE_DARK).cylinder(c, 3, c, 7.4, 2, STONE).cylinder(c, 5, c, 2, 50, tone(WALNUT.colour, 1.1));
  parasol(grid, c, 51, c, 27, colour);
  return grid;
}

const HEN_HOUSE = { width: 66, depth: 42, front: 25, floor: 9, eave: 44 } as const;
/** On legs, with a ramp to the door. A hen looks out of the nest beside it, eggs lie in the other one. */
function henHouse(colour: Rgb): ArtGrid {
  const { width: w, depth: d, front, floor, eave } = HEN_HOUSE, grid = new ArtGrid(w, 55, d), boards: ArtPaint = (x) => (x % 6 === 0 ? tone(colour, 0.78) : colour);
  for (const x of [5, w - 10]) for (const z of [3, front - 7]) grid.box(x, 0, z, 5, floor, 5, WALNUT.colour);
  grid.box(3, floor, 2, w - 6, eave - floor, front - 2, boards).box(2, floor, 1, w - 4, 3, front, tone(WALNUT.colour, 1.1)).box(3, eave - 3, front, w - 6, 3, 1, PAPER);
  for (const x of [3, w - 6]) grid.box(x, floor + 3, front - 2, 3, eave - floor - 3, 3, PAPER);
  // The door in the middle and a nest on each side.
  const arch = (wide: number, high: number) => (u: number, v: number) => v < high - wide / 2 || Math.hypot(u + 0.5 - wide / 2, v - high + wide / 2) < wide / 2 + 0.2;
  const opening = (x: number, y: number, wide: number, high: number, round: boolean) => { const shape = (more: number) => (round ? arch(wide + more, high + more / 2) : null); grid.shape(x - 2, y, front, wide + 4, high + 2, 1, shape(4), PAPER).shape(x, y, front - 5, wide, high, 6, shape(0), null).box(x, y, front - 6, wide, high, 1, DARK); };
  opening(26, floor + 3, 14, 23, true); opening(9, floor + 9, 13, 15, false); opening(44, floor + 9, 13, 15, false);
  for (const x of [9, 44]) grid.box(x, floor + 9, front - 5, 13, 4, 7, STRAW).box(x - 2, floor + 7, front, 17, 2, 4, HONEY.colour);
  grid.softBox(10, floor + 12, front - 5, 11, 10, 8, 3, rgb("#fff6e6")).box(14, floor + 21, front - 3, 3, 3, 3, CHERRY).box(14, floor + 14, front + 3, 3, 3, 2, rgb("#ff9d2e")); eyes(grid, 11, 18, floor + 16, front + 3, 3);
  for (const [x, z] of [[45, 0], [50, 1], [47, 3]] as const) grid.softBox(x, floor + 12, front - 5 + z, 5, 5, 4, 1, rgb("#fff1dc"));
  // The ramp with its rungs comes toward the viewer.
  const long = d - front - 1;
  for (let i = 0; i < long; i += 1) grid.box(27, Math.round((floor + 2) * (1 - i / long)), front + 1 + i, 12, 2, 1, i % 4 === 3 ? PAPER : HONEY.colour);
  roof(grid, w, eave, front + 3);
  return grid;
}
/** Two slopes of straw-coloured shingles; the ridge runs from west to east, so that the front stays free. */
function roof(grid: ArtGrid, width: number, eave: number, deep: number): void {
  const middle = deep / 2, rise = 10, shingle = rgb("#7a4a2c");
  for (let v = 0; v < rise; v += 1) { const half = middle * (1 - v / rise) + 1; grid.box(0, eave + v, Math.max(0, Math.round(middle - half)), width, 2, Math.min(deep, Math.round(half * 2)), (x, y) => (y % 5 === 0 ? tone(shingle, 0.78) : (x + (Math.floor(y / 5) % 2) * 5) % 10 === 0 ? tone(shingle, 0.86) : tone(shingle, 1.1))); }
  grid.box(0, eave + rise - 1, middle - 2, width, 3, 4, tone(shingle, 1.35));
}

/** Pots, earth and seedlings on a high table with a shelf below. */
function pottingTable(): ArtGrid {
  const w = 72, d = 28, top = 23, grid = new ArtGrid(w, 46, d), board = HONEY.colour;
  for (const x of [1, w - 5]) for (const z of [2, d - 6]) grid.box(x, 0, z, 4, top - 3, 4, tone(board, 0.8));
  grid.box(1, 7, 3, w - 2, 2, d - 6, tone(board, 0.9)).box(0, top - 3, 1, w, 3, d - 1, wood(board, 7)).box(0, top, 0, w, 14, 3, (_x, y) => (y % 7 === 1 ? tone(board, 0.8) : board));
  for (const [x, high] of [[12, 9], [26, 9], [40, 9]] as const) pot(grid, x, 14, 6, high, TERRACOTTA_POT, "classic", 9);
  grid.roundTop(50, 9, 6, 16, 8, 16, 3, rgb("#b98f5a")).box(54, 11, 22, 8, 4, 1, FRESH_GREEN[2]);
  // On top: a heap of earth with a trowel, two young plants and packets of seeds.
  grid.cylinder(17, top, 15, 11, 3, EARTH, 0, 9).cylinder(17, top + 3, 15, 8, 3, tone(EARTH, 1.2), 0, 4).box(20, top + 5, 12, 3, 8, 3, CORAL.colour).box(19, top + 3, 12, 5, 3, 2, METAL);
  for (const [x, size] of [[38, 6], [54, 7]] as const) { pot(grid, x, 15, size, 8, TERRACOTTA_POT, "classic", top); leafClump(grid, x, top + 11, 15, size + 1, 4, size, FRESH_GREEN, { tongues: 5, depth: 1.6 }); }
  for (const [x, colour] of [[29, CORAL.colour], [46, MUSTARD.colour], [63, PLUM.colour]] as const) grid.box(x - 3, top + 4, 3, 7, 9, 1, (_x, _y, _z, u, v) => (u > 1 && u < 5 && v > 2 && v < 6 ? colour : PAPER));
  return cropTop(grid);
}
/** Without the empty rows on top. */
function cropTop(grid: ArtGrid): ArtGrid { let high = grid.ny; const { nx, nz } = grid; while (high > 1 && !grid.cells.subarray((high - 1) * nx * nz, high * nx * nz).some(Boolean)) high -= 1; const out = new ArtGrid(nx, high, nz, grid.frontLight); out.cells.set(grid.cells.subarray(0, high * nx * nz)); return out; }

type Fill = (grid: ArtGrid, x: number, y: number, z: number) => void;
/** An open box of slats with vegetables that look over its rim. */
function crate(grid: ArtGrid, x: number, y: number, z: number, fill: Fill): void {
  const board = tone(HONEY.colour, 1.1);
  grid.box(x, y, z, 28, 11, 20, (_x, py) => ((py - y) % 5 === 4 ? DARK : board)).box(x + 2, y + 9, z + 2, 24, 2, 16, DARK);
  for (const px of [x, x + 25]) for (const pz of [z, z + 17]) grid.box(px, y, pz, 3, 12, 3, tone(HONEY.colour, 0.84));
  fill(grid, x + 3, y + 8, z + 3);
}
const fruits = (colour: Rgb): Fill => (grid, x, y, z) => { for (const [dx, dz] of [[0, 0], [7, 0], [14, 0], [3, 7], [10, 7], [16, 7]] as const) roundFruit(grid, x + dx, y, z + dz, 7, colour); };
const cabbageHeads: Fill = (grid, x, y, z) => { for (const [dx, dz] of [[5, 7], [16, 7]] as const) leafClump(grid, x + dx, y + 4, z + dz, 7, 4, 7, FRESH_GREEN, { tongues: 6, depth: 1.8 }); };
function harvestCrates(): ArtGrid {
  const grid = new ArtGrid(60, 34, 24);
  crate(grid, 0, 0, 2, fruits(APPLE)); crate(grid, 31, 0, 4, fruits(rgb("#ff8f1f"))); crate(grid, 14, 11, 0, cabbageHeads);
  return cropTop(grid);
}

/** Two sacks lie, the third one stands open. */
function soilSacks(): ArtGrid {
  const grid = new ArtGrid(48, 24, 32), jute = rgb("#c99b5d"), leaf: ArtPaint = (x, _y, z) => (Math.hypot((x - 15) / 6, (z - 12) / 4) < 1 ? GREEN[2] : jute);
  grid.softBox(0, 0, 0, 31, 9, 23, 5, tone(jute, 0.84)).softBox(1, 7, 1, 29, 10, 21, 5, (x, y, z) => (y > 15 ? (leaf as (x: number, y: number, z: number, u: number, v: number, w: number) => Rgb)(x, y, z, 0, 0, 0) : jute));
  grid.cylinder(37, 0, 20, 9.6, 14, jute).cylinder(37, 14, 20, 10.4, 3, tone(jute, 1.16)).cylinder(37, 15, 20, 7.6, 3, EARTH).box(33, 4, 29, 8, 6, 1, GREEN[2]).box(38, 17, 18, 2, 7, 2, HONEY.colour);
  return grid;
}
/** Rain water for the beds, with a tap and a bucket below it. */
function rainBarrel(): ArtGrid {
  const grid = new ArtGrid(30, 34, 38), c = 15, cz = 14, staves: ArtPaint = (x, y, z) => ([6, 7, 22, 23].includes(y - 4) ? METAL : Math.floor((Math.atan2(z - cz, x - c) + Math.PI) * 3.2) % 2 ? WALNUT.colour : tone(WALNUT.colour, 1.16));
  for (const x of [5, 20]) grid.box(x, 0, 5, 5, 4, 18, tone(WALNUT.colour, 0.7));
  for (let v = 0; v < 29; v += 1) grid.cylinder(c, 4 + v, cz, 11.4 + Math.sin((v / 28) * Math.PI) * 2.4, 1, staves);
  grid.cylinder(c, 30, cz, 9.6, 3, null).cylinder(c, 29, cz, 9.8, 1, (x, _y, z) => ((x + z * 2) % 9 < 2 ? tone(WATER, 1.3) : WATER)).box(14, 13, 27, 3, 3, 3, GOLD).box(14, 11, 29, 3, 3, 2, GOLD);
  grid.cylinder(c + 0.5, 0, 32, 5.4, 8, TEAL.colour, 0, 6).cylinder(c + 0.5, 6, 32, 4.6, 2, null).cylinder(c + 0.5, 5, 32, 4.8, 1, WATER);
  return cropTop(grid);
}
/** A ladder for picking fruit, with a full basket at its foot. */
function pickingLadder(): ArtGrid {
  const grid = new ArtGrid(46, 62, 40), rail = HONEY.colour, front = (y: number) => 30 - Math.round(y * 0.34);
  for (let y = 0; y < 60; y += 1) for (const side of [-1, 1]) grid.box(Math.round(16 + side * (13 - y * 0.13)) - 1, y, front(y), 3, 1, 3, rail);
  for (let y = 9; y < 58; y += 10) grid.box(Math.round(4 + y * 0.13), y, front(y), Math.round(25 - y * 0.26), 3, 4, tone(rail, 1.14));
  grid.bar(16, 58, 10, 16, 0, 1, 3, tone(rail, 0.8)).box(8, 58, 7, 17, 3, 7, tone(rail, 1.2));
  grid.cylinder(36, 0, 30, 7.6, 9, (_x, y) => (y % 3 ? rgb("#b77a3c") : rgb("#8f5a2a")), 0, 9);
  for (const [dx, dz] of [[-6, -5], [0, -6], [-3, 1], [2, 0]] as const) roundFruit(grid, 36 + dx, 7, 30 + dz, 6, APPLE);
  return cropTop(grid);
}

type Bloom = ArtFinish & { tones: LeafTones; heart: Rgb };
const bloom = (id: string, en: string, th: string, tones: readonly [string, string, string, string], heart: string): Bloom => ({ id, name: { en, th }, swatch: rgb(tones[2]), tones: tones.map(rgb) as unknown as LeafTones, heart: rgb(heart) });
/** Deep colours in the order of the rainbow, and white for its clouds. */
const BLOOMS: readonly Bloom[] = [
  bloom("red", "red", "แดง", ["#8f1620", "#bb1f27", "#dc2f30", "#f2564a"], "#ffd257"), bloom("orange", "orange", "ส้ม", ["#b04a10", "#d9661a", "#f58425", "#ffa84c"], "#fff0c0"), bloom("yellow", "yellow", "เหลือง", ["#b98212", "#dfa61e", "#fcc92e", "#ffe26a"], "#d9661a"),
  bloom("green", "green", "เขียว", ["#1f6a3a", "#2f8f45", "#45b04d", "#7fd05c"], "#fff6ea"), bloom("blue", "blue", "น้ำเงิน", ["#1f3f94", "#2b5cc0", "#3b7be0", "#74a8f5"], "#ffe26a"), bloom("violet", "violet", "ม่วง", ["#4a2189", "#6731b0", "#8445d0", "#ab78ea"], "#ffe26a"),
  bloom("white", "white", "ขาว", ["#a9a3c4", "#d3d0e4", "#f3f1fa", "#ffffff"], "#ffd257"),
];
/** A low cushion that is all blossom: many of them side by side make a band of one colour. */
function flowerCushion({ tones, heart }: Bloom): ArtGrid {
  const grid = new ArtGrid(38, 15, 30);
  grid.roundTop(2, 0, 3, 34, 3, 25, 10, GREEN[1]);
  leafClump(grid, 19, 7, 11, 13, 4, 9.4, tones, { tongues: 7, depth: 1.8 }); leafClump(grid, 11.5, 6, 18, 10.6, 4, 9.4, tones, { tongues: 6, depth: 1.8 }); leafClump(grid, 26.5, 6, 18, 10.6, 4, 9.4, tones, { tongues: 6, depth: 1.8 });
  for (const [x, z] of [[12, 8], [25, 8], [8, 19], [19, 16], [30, 19]] as const) paintFlower(grid, x, z, "small", { petal: tones[3], heart });
  return cropTop(grid);
}
const COINS = [[8, 14, 18], [22, 12, 18], [15, 8, 18], [10, 21, 18], [22, 20, 18], [16, 24, 18], [13, 15, 20], [19, 17, 20], [16, 13, 22], [3, 26, 0], [27, 27, 0], [8, 28, 0]] as const;
/** What everybody looks for where the rainbow ends. */
function potOfGold(): ArtGrid {
  const grid = new ArtGrid(32, 26, 32), c = 16;
  for (const [x, z] of [[8, 9], [23, 9], [16, 24]] as const) grid.box(x - 2, 0, z - 2, 4, 4, 4, INK);
  for (let v = 0; v < 15; v += 1) grid.cylinder(c, 3 + v, c, v > 12 ? 13 : 9 + Math.sin(((v + 2) / 15) * Math.PI) * 4.4, 1, (x, y) => (y > 15 ? tone(INK, 1.5) : x < 11 && y > 8 && y < 13 ? tone(INK, 1.7) : INK));
  grid.cylinder(c, 17, c, 11, 1, tone(GOLD, 0.7)).cylinder(c, 18, c, 9, 2, tone(GOLD, 0.7), 0, 6);
  // Coins lie one over the other, each with a dark rim below it.
  COINS.forEach(([x, z, y], i) => grid.cylinder(x + 0.5, y, z + 0.5, 3.6, 1, tone(GOLD, 0.62)).cylinder(x + 0.5, y + 1, z + 0.5, 3.6, 1, (px, _y, pz) => (Math.hypot(px - x, pz - z) < 1.6 ? tone(GOLD, 0.84) : tone(GOLD, i % 3 ? 1.12 : 1.3))));
  return cropTop(grid);
}

const HOUSE_LOOKS = [{ ...CORAL, id: "red", name: { en: "red", th: "แดง" }, swatch: rgb("#b8342c"), colour: rgb("#b8342c") }, TEAL, MUSTARD] as const, FARM_WORDS = ["farm", "garden", "ฟาร์ม", "สวน"];
export const VILLAGE_GROUNDS_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([CORAL, TEAL, MUSTARD, NAVY, PLUM], ({ colour }) => ({ model: "garden-parasol", name: { en: "Standing parasol", th: "ร่มสนามตั้งพื้น" }, category: "outdoor", search: ["umbrella", "shade", "ร่ม"], size: [58, 76, 58], solid: true, blocks: [16, 16], build: () => gardenParasol(colour) })),
  ...inFinishes(HOUSE_LOOKS, ({ colour }) => ({ model: "hen-house", name: { en: "Hen house", th: "เล้าไก่" }, category: "garden", search: [...FARM_WORDS, "chicken", "ไก่"], size: [66, 55, 42], solid: true, build: () => henHouse(colour) })),
  single({ model: "potting-table", name: { en: "Potting table", th: "โต๊ะลงกระถาง" }, category: "garden", search: FARM_WORDS, size: [72, 38, 28], solid: true, build: pottingTable }),
  single({ model: "harvest-crates", name: { en: "Crates full of harvest", th: "ลังผักผลไม้ที่เก็บเกี่ยว" }, category: "garden", search: [...FARM_WORDS, "crate", "apple", "ลัง"], size: [60, 27, 24], solid: true, build: harvestCrates }),
  single({ model: "soil-sacks", name: { en: "Sacks of garden soil", th: "กระสอบดินปลูก" }, category: "garden", search: [...FARM_WORDS, "sack", "กระสอบ"], size: [48, 24, 32], solid: true, build: soilSacks }),
  single({ model: "rain-barrel", name: { en: "Rain barrel", th: "ถังเก็บน้ำฝน" }, category: "garden", search: [...FARM_WORDS, "water", "น้ำ"], size: [30, 33, 38], solid: true, build: rainBarrel }),
  single({ model: "picking-ladder", name: { en: "Ladder and basket of apples", th: "บันไดเก็บผลไม้กับตะกร้าแอปเปิล" }, category: "garden", search: [...FARM_WORDS, "fruit", "บันได"], size: [46, 61, 40], solid: true, build: pickingLadder }),
  ...inFinishes(BLOOMS, (look) => ({ model: "flower-cushion", name: { en: "Flower cushion", th: "พุ่มดอกไม้เตี้ย" }, category: "garden", search: ["flowers", "rainbow", "ดอกไม้", "สายรุ้ง"], size: [38, 11, 30], build: () => flowerCushion(look) })),
  single({ model: "pot-of-gold", name: { en: "Pot of gold", th: "หม้อทองปลายสายรุ้ง" }, category: "garden", search: ["rainbow", "coins", "สายรุ้ง", "ทอง"], size: [32, 24, 32], solid: true, build: potOfGold }),
  ...VILLAGE_BED_MODELS, ...VILLAGE_COURT_MODELS,
];

