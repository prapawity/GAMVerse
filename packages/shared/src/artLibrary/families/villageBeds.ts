import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { HONEY, METAL, PAPER, WALNUT, rgb, tone } from "../materials.js";
import { BLUE_GREEN, FRESH_GREEN, GREEN, archingLeaf, leafClump, ribbed, roundFruit, type LeafTones } from "./gardenParts.js";
import { songbird } from "./gardenFurniture.js";

// Vegetable beds with a wooden edge. Each holds one plant in big, clear shapes, so that one knows it from far away.

const DEEP = 48, RIM = 8, SOIL_TOP = 6, POST = 5;
const EARTH = rgb("#5d3a29"), EARTH_LIGHT = rgb("#7a4f38"), EARTH_DARK = rgb("#472b1f");
const TOMATO_RED = rgb("#e23b2e"), CARROT = rgb("#ff8422"), CORN = rgb("#ffc93c"), PUMPKIN = rgb("#ee7f25"), BERRY = rgb("#d81e2c"), AUBERGINE = rgb("#6a3191"), STRAW = rgb("#dcb35c"), BLOSSOM = rgb("#fff6ea");
const RED_LETTUCE: LeafTones = [rgb("#7a2f4f"), rgb("#a3446a"), rgb("#c96a88"), rgb("#e79bab")];

/** Height of a bed with its plants. */
const HIGH = { corn: 52, tomatoes: 48, cabbages: 17, lettuces: 15, carrots: 18, pumpkins: 22, strawberries: 14, aubergines: 31, sprouts: 18, dug: 37 } as const;
type CropId = keyof typeof HIGH;

/** Boards around dark earth, with a post in every corner. */
function bed(width: number, plant: CropId, earth: ArtPaint = furrows(12)): ArtGrid {
  const grid = new ArtGrid(width, HIGH[plant], DEEP), board = HONEY.colour, lit = tone(board, 1.12), end = tone(board, 0.82);
  grid.box(3, 0, 3, width - 6, SOIL_TOP, DEEP - 6, earth);
  for (const z of [0, DEEP - 4]) grid.box(0, 0, z, width, RIM, 4, (x, y) => (y === RIM - 1 ? lit : x % 40 === 20 ? end : board));
  for (const x of [0, width - 4]) grid.box(x, 0, 4, 4, RIM, DEEP - 8, (_x, y) => (y === RIM - 1 ? lit : board));
  for (const x of [0, width - POST]) for (const z of [0, DEEP - POST]) grid.box(x, 0, z, POST, RIM + 3, POST, (_x, y) => (y > RIM ? lit : end));
  return grid;
}
/** Earth in long furrows, `every` cubes apart. */
const furrows = (every: number): ArtPaint => (_x, y, z) => (y < SOIL_TOP - 1 ? EARTH : z % every < 3 ? EARTH_DARK : z % every > every - 4 ? EARTH_LIGHT : EARTH);

/** Calls `plant` for places that fill the bed in `rows` rows, about `step` cubes apart; every other row stands between the plants of the row before. */
function inRows(width: number, rows: number, step: number, plant: (x: number, z: number, i: number) => void): void {
  const room = width - 12, count = Math.floor(room / step), apart = room / count;
  for (let row = 0; row < rows; row += 1) for (let i = 0, shifted = row % 2; i < count - shifted; i += 1) plant(6 + (i + 0.5 + shifted / 2) * apart, 5 + ((row + 0.5) * (DEEP - 10)) / rows, i + row * 2);
}
/** The name of the plant on a stick. */
function sign(grid: ArtGrid, x: number, colour: Rgb): void { grid.box(x, SOIL_TOP, DEEP - 9, 2, 6, 2, WALNUT.colour).box(x - 4, SOIL_TOP + 5, DEEP - 9, 10, 7, 2, (_x, _y, _z, u, v) => (u > 2 && u < 7 && v > 1 && v < 5 ? colour : PAPER)); }

type Crop = ArtFinish & { id: CropId; grow(width: number): ArtGrid };
const crop = (id: CropId, en: string, th: string, swatch: Rgb, grow: Crop["grow"]): Crop => ({ id, name: { en, th }, swatch, grow });

function cabbages(width: number): ArtGrid {
  const grid = bed(width, "cabbages");
  inRows(width, 2, 19, (x, z) => {
    leafClump(grid, x, SOIL_TOP + 3, z, 9.4, 3, 9, BLUE_GREEN, { tongues: 6, depth: 2 });
    grid.softBox(x - 5, SOIL_TOP + 5, z - 5, 10, 6, 10, 3, (px, py) => (py > SOIL_TOP + 9 && px < x + 1 ? FRESH_GREEN[3] : FRESH_GREEN[2])).box(x, SOIL_TOP + 10, z - 4, 1, 1, 9, FRESH_GREEN[1]);
  });
  return grid;
}
function lettuces(width: number): ArtGrid {
  const grid = bed(width, "lettuces");
  inRows(width, 2, 18, (x, z, i) => leafClump(grid, x, SOIL_TOP + 4, z, 8.4, 4.4, 8.2, i % 2 ? RED_LETTUCE : FRESH_GREEN, { tongues: 7, depth: 1.8 }));
  return grid;
}
/** The orange shoulders look out of the earth in front of the leaves, where one sees them. */
function carrots(width: number): ArtGrid {
  const grid = bed(width, "carrots", furrows(19));
  inRows(width, 2, 11, (x, z) => {
    const at = Math.round(x);
    grid.softBox(at - 3, SOIL_TOP - 1, Math.round(z) + 1, 6, 5, 6, 1, (_x, y) => (y > SOIL_TOP + 2 ? tone(CARROT, 1.12) : CARROT));
    for (const [dx, dz, high, light] of [[-4, -3, 9, 1], [-1, -4, 12, 2], [2, -3, 10, 1], [-2, 0, 8, 2], [1, 0, 8, 3]] as const) grid.box(at + dx, SOIL_TOP, Math.round(z) + dz, 2, high, 2, FRESH_GREEN[1]).box(at + dx - 1, SOIL_TOP + high - 3, Math.round(z) + dz, 4, 3, 2, FRESH_GREEN[light]);
  });
  return grid;
}
/** Tied to sticks, with red fruit on the side that faces the viewer and on the other one. */
function tomatoes(width: number): ArtGrid {
  const grid = bed(width, "tomatoes");
  inRows(width, 1, 20, (x, z, i) => {
    const at = Math.round(x), fruit = (dx: number, y: number, dz: number) => roundFruit(grid, at + dx, y, Math.round(z) + dz, 6, TOMATO_RED);
    grid.box(at - 1, SOIL_TOP, z - 1, 2, 42, 2, HONEY.colour);
    leafClump(grid, at, 17, z, 9, 8, 9, GREEN, { tongues: 5, depth: 1.6 }); leafClump(grid, at + (i % 2 ? 1 : -1), 34, z, 7.4, 7, 7.4, FRESH_GREEN, { tongues: 5, depth: 1.6 });
    fruit(-8, 9, 4); fruit(1, 12, 6); fruit(-5, 21, 5); fruit(2, 29, 3); fruit(-3, 14, -11);
  });
  return grid;
}
function corn(width: number): ArtGrid {
  const grid = bed(width, "corn");
  inRows(width, 2, 19, (x, z, i) => {
    const at = Math.round(x), deep = Math.round(z), high = 46 - (i % 3) * 3;
    grid.box(at - 1, SOIL_TOP, deep - 1, 3, high - SOIL_TOP, 3, FRESH_GREEN[0]);
    for (const [angle, y] of [[0.3, 14], [2.8, 20], [5.9, 28], [3.5, 34]] as const) archingLeaf(grid, { from: [at, y, deep], angle, reach: 10, rise: 8, droop: 7, half: 2.4, rung: 3, paint: ribbed(FRESH_GREEN) });
    for (const [dx, y] of [[-4, 22], [3, 29]] as const) grid.softBox(at + dx - 1, y, deep + 1, 5, 11, 5, 1, (_x, py) => (py < y + 4 ? FRESH_GREEN[2] : CORN)).box(at + dx, y + 10, deep + 2, 3, 2, 3, STRAW);
    grid.box(at, high, deep, 1, 6, 1, STRAW).box(at - 2, high + 1, deep, 5, 2, 1, STRAW);
  });
  return grid;
}
function pumpkins(width: number): ArtGrid {
  const grid = bed(width, "pumpkins");
  inRows(width, 1, 20, (x, z, i) => {
    const r = i % 2 ? 9 : 10, at = Math.round(x), deep = Math.round(z) + (i % 2 ? 7 : -5);
    for (const angle of [0.6, 2.4, 4.2]) archingLeaf(grid, { from: [at, SOIL_TOP, deep], angle, reach: 14, rise: 5, droop: 6, half: 5, rung: 2, paint: ribbed(GREEN) });
    grid.softBox(at - r, SOIL_TOP - 1, deep - r + 1, r * 2, Math.round(r * 1.35), r * 2 - 2, Math.round(r * 0.55), (px, _y, pz) => { const rib = (((Math.atan2(pz + 0.5 - deep, px + 0.5 - at) + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 1; return rib < 0.2 ? tone(PUMPKIN, 0.72) : rib > 0.45 && rib < 0.75 ? tone(PUMPKIN, 1.16) : PUMPKIN; });
    grid.box(at - 1, SOIL_TOP + Math.round(r * 1.35) - 2, deep - 2, 3, 4, 3, GREEN[0]);
  });
  return grid;
}
/** Low plants on straw, with red berries and white flowers. */
function strawberries(width: number): ArtGrid {
  const grid = bed(width, "strawberries", (_x, y, z) => (y < SOIL_TOP - 1 ? EARTH : z % 6 < 2 ? tone(STRAW, 0.86) : STRAW));
  inRows(width, 2, 19, (x, z, i) => {
    const at = Math.round(x), deep = Math.round(z);
    leafClump(grid, at, SOIL_TOP + 3, deep - 1, 8.6, 3.4, 7.6, GREEN, { tongues: 7, depth: 2 });
    for (const [dx, dz] of [[-8, 3], [-3, 6], [3, 3]] as const) grid.softBox(at + dx, SOIL_TOP - 1, deep + dz, 6, 5, 6, 1, (_x, y) => (y > SOIL_TOP + 2 ? tone(BERRY, 1.14) : BERRY)).box(at + dx + 2, SOIL_TOP + 4, deep + dz + 1, 2, 1, 2, FRESH_GREEN[3]);
    grid.box(at - 3 + (i % 2) * 3, SOIL_TOP + 7, deep - 4, 4, 1, 4, BLOSSOM).box(at - 2 + (i % 2) * 3, SOIL_TOP + 7, deep - 3, 2, 1, 2, CORN);
  });
  return grid;
}
function aubergines(width: number): ArtGrid {
  const grid = bed(width, "aubergines");
  inRows(width, 2, 20, (x, z) => {
    const at = Math.round(x), deep = Math.round(z);
    leafClump(grid, at, 17, deep - 2, 9.4, 7, 8, GREEN); leafClump(grid, at, 26, deep - 2, 6, 4.4, 5.6, GREEN);
    for (const [dx, y, dz] of [[-8, 9, 3], [2, 8, 4], [-3, 18, 3]] as const) grid.softBox(at + dx, y, deep + dz, 6, 9, 6, 1, (px, py) => (px < at + dx + 3 && py > y + 2 ? tone(AUBERGINE, 1.45) : AUBERGINE)).box(at + dx + 1, y + 9, deep + dz + 1, 4, 2, 4, FRESH_GREEN[2]);
  });
  return grid;
}
/** Young plants: two bright leaves each, in straight rows in dark earth. */
function sprouts(width: number): ArtGrid {
  const grid = bed(width, "sprouts", furrows(10));
  for (let row = 0; row < 4; row += 1) for (let x = 12; x < width - 12; x += 11) {
    const z = 9 + row * 10, at = x + (row % 2) * 4;
    if (at > width - 14) continue;
    grid.box(at, SOIL_TOP, z, 2, 3, 2, FRESH_GREEN[1]).box(at - 3, SOIL_TOP + 2, z, 3, 2, 3, FRESH_GREEN[2]).box(at + 2, SOIL_TOP + 2, z - 1, 3, 2, 3, FRESH_GREEN[3]).box(at, SOIL_TOP + 3, z, 2, 3, 2, FRESH_GREEN[3]);
  }
  sign(grid, 13, TOMATO_RED); sign(grid, width - 15, CARROT);
  return grid;
}
/** Freshly dug: high furrows, a spade that stands in the earth and a red bird that waits for worms. */
function dug(width: number): ArtGrid {
  const grid = bed(width, "dug", EARTH_DARK), spade = Math.round(width * 0.72), top = SOIL_TOP + 4;
  for (let i = 0; i < 3; i += 1) grid.softBox(6, SOIL_TOP - 2, 5 + i * 13, width - 12, 6, 11, 2, (_x, y) => (y === top - 1 ? EARTH_LIGHT : EARTH));
  grid.roundTop(spade - 6, top - 2, 24, 13, 11, 2, 1, (_x, y) => (y > top + 6 ? tone(METAL, 1.18) : METAL)).box(spade - 1, top + 9, 24, 3, 15, 2, HONEY.colour).box(spade - 5, top + 24, 24, 11, 3, 2, WALNUT.colour);
  songbird(grid, Math.round(width * 0.3), top, 22, rgb("#e2582a"), 1);
  return grid;
}
const CROPS: readonly Crop[] = [
  crop("corn", "sweet corn", "ข้าวโพด", CORN, corn), crop("tomatoes", "tomatoes", "มะเขือเทศ", TOMATO_RED, tomatoes), crop("cabbages", "cabbages", "กะหล่ำปลี", BLUE_GREEN[2], cabbages), crop("lettuces", "lettuces", "ผักสลัด", FRESH_GREEN[2], lettuces), crop("carrots", "carrots", "แครอท", CARROT, carrots),
  crop("pumpkins", "pumpkins", "ฟักทอง", PUMPKIN, pumpkins), crop("strawberries", "strawberries", "สตรอว์เบอร์รี", BERRY, strawberries), crop("aubergines", "aubergines", "มะเขือม่วง", AUBERGINE, aubergines), crop("sprouts", "young plants", "ต้นกล้า", FRESH_GREEN[3], sprouts), crop("dug", "freshly dug", "ดินที่เพิ่งพรวน", EARTH_LIGHT, dug),
];
const beds = (model: string, en: string, th: string, width: number) => inFinishes(CROPS, ({ id, grow }) => ({ model, name: { en, th }, category: "garden", search: ["vegetable", "farm", "bed", "ผัก", "แปลง"], size: [width, HIGH[id], DEEP], solid: true, build: () => grow(width) }));
export const VILLAGE_BED_MODELS: readonly ArtModelDef[] = [...beds("crop-bed", "Garden bed", "แปลงผักขอบไม้", 72), ...beds("crop-bed-long", "Long garden bed", "แปลงผักขอบไม้ยาว", 96)];
