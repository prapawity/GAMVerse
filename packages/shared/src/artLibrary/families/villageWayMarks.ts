import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { noise, rgb, tone } from "../materials.js";
import { FRESH_GREEN, GREEN, type LeafTones } from "./gardenParts.js";

// What lies on a lane of packed earth: pebbles, leaves, a puddle, and the grass that grows into it.
// All of it is calm, only a little lighter or darker than the earth, so that people and signs stay the clearest things.

const PEBBLE = rgb("#a8947c"), PEBBLE_LIGHT = rgb("#cdbda6"), SHORE = rgb("#a87f4b"), WATER_DEEP = rgb("#3f86bd"), WATER_LIGHT = rgb("#7db9de"), SHINE = rgb("#d6eefa");

/** A flat stone with a sunny top, half sunk into the earth. */
function pebble(grid: ArtGrid, x: number, z: number, rx: number, rz: number, light: boolean): void {
  const round = (more: number) => (u: number, _v: number, t: number) => ((u + 0.5 - rx - more) / (rx + more)) ** 2 + ((t + 0.5 - rz) / rz) ** 2 <= 1;
  grid.shape(x - rx, 0, z - rz, rx * 2, 1, rz * 2, round(0), (_x, _y, _z, _u, _v, t) => (t > rz ? tone(PEBBLE, 0.82) : light ? PEBBLE_LIGHT : PEBBLE));
  if (rx > 2) grid.shape(x - rx + 1, 1, z - rz, rx * 2 - 2, 1, rz * 2 - 1, null, (_x, _y, _z, u, _v, t) => (((u + 1.5 - rx) / (rx - 0.6)) ** 2 + ((t + 0.5 - rz) / (rz - 0.4)) ** 2 <= 1 ? (light ? tone(PEBBLE_LIGHT, 1.1) : PEBBLE_LIGHT) : null));
}
function pebbles(): ArtGrid {
  const grid = new ArtGrid(54, 2, 30);
  for (const [x, z, rx, rz, light] of [[8, 9, 4, 3, 1], [16, 14, 2, 2, 0], [5, 19, 2, 2, 0], [27, 6, 3, 2, 0], [33, 17, 4, 3, 0], [41, 12, 2, 2, 1], [24, 23, 3, 2, 1], [47, 22, 4, 3, 1], [49, 7, 2, 1, 0], [13, 26, 2, 1, 0]] as const) pebble(grid, x, z, rx, rz, Boolean(light));
  return grid;
}
const LEAF = ["..ll", ".lld", "lld.", "ld.."] as const;
function fallenLeaves(colours: readonly Rgb[]): ArtGrid {
  const grid = new ArtGrid(60, 1, 38);
  for (let i = 0; i < 17; i += 1) {
    const x = Math.floor(noise(i, 3) * 55), z = Math.floor(noise(i, 8) * 33), colour = colours[i % colours.length]!, swap = i % 2 === 1;
    LEAF.forEach((line, t) => [...line].forEach((sign, u) => { if (sign !== ".") grid.set(x + (swap ? 3 - u : u), 0, z + t, sign === "l" ? tone(colour, 1.12) : tone(colour, 0.82)); }));
  }
  return grid;
}
function puddle(): ArtGrid {
  const w = 56, d = 30, grid = new ArtGrid(w, 1, d), edge = (x: number, z: number) => { const dx = (x - w / 2) / (w / 2), dz = (z - d / 2) / (d / 2), angle = Math.atan2(dz, dx); return Math.hypot(dx, dz) / (0.86 + 0.1 * Math.sin(angle * 3 + 1) + 0.05 * Math.sin(angle * 5)); };
  grid.box(0, 0, 0, w, 1, d, (x, _y, z) => { const away = edge(x + 0.5, z + 0.5); return away > 1 ? null : away > 0.86 ? SHORE : z < d * 0.34 ? WATER_DEEP : (z === 14 && x > 14 && x < 27) || (z === 18 && x > 30 && x < 40) || (z === 15 && x > 17 && x < 24) ? SHINE : away < 0.6 ? tone(WATER_LIGHT, 0.94) : tone(WATER_DEEP, 1.18); });
  return grid;
}
/** Low blades in three bunches, for the edges of a lane. */
function grassTufts(leaves: LeafTones): ArtGrid {
  const grid = new ArtGrid(44, 8, 14);
  for (const [cx, cz, high] of [[8, 8, 7], [23, 5, 5], [35, 9, 8]] as const) for (let i = -3; i <= 3; i += 1) {
    const tall = Math.max(2, high - Math.abs(i) - (i % 2 ? 1 : 0)), lean = Math.sign(i);
    for (let y = 0; y < tall; y += 1) grid.box(cx + i * 1.4 + (y > tall * 0.6 ? lean : 0), y, cz + (i % 2 ? 1 : -1), 1.4, 1, 2, leaves[y > tall - 2 ? 3 : y > tall / 2 ? 2 : 1]);
  }
  return grid;
}

const WORDS = ["path", "lane", "ทางเดิน"], AUTUMN = [rgb("#d9702c"), rgb("#e6a532"), rgb("#b8432f")], SUMMER = [rgb("#5fa04a"), rgb("#8dbb4b"), rgb("#c9a53e")];
const SEASONS = [{ id: "green", name: { en: "green", th: "เขียว" }, swatch: SUMMER[0]!, colours: SUMMER }, { id: "autumn", name: { en: "autumn", th: "ใบไม้ร่วง" }, swatch: AUTUMN[0]!, colours: AUTUMN }] as const;
const TUFTS = [{ id: "green", name: { en: "green", th: "เขียว" }, swatch: GREEN[2], leaves: GREEN }, { id: "spring", name: { en: "spring green", th: "เขียวอ่อน" }, swatch: FRESH_GREEN[2], leaves: FRESH_GREEN }] as const;
export const VILLAGE_WAY_MARKS: readonly ArtModelDef[] = [
  single({ model: "lane-pebbles", name: { en: "Pebbles on a lane", th: "กรวดบนทางเดิน" }, category: "garden", search: [...WORDS, "stone", "กรวด"], size: [54, 2, 30], flat: true, build: pebbles }),
  single({ model: "lane-puddle", name: { en: "Puddle", th: "แอ่งน้ำ" }, category: "garden", search: [...WORDS, "rain", "น้ำ"], size: [56, 1, 30], flat: true, build: puddle }),
  ...inFinishes(SEASONS, ({ colours }) => ({ model: "lane-leaves", name: { en: "Fallen leaves", th: "ใบไม้ร่วง" }, category: "garden", search: [...WORDS, "leaf", "ใบไม้"], size: [60, 1, 38], flat: true, build: () => fallenLeaves(colours) })),
  ...inFinishes(TUFTS, ({ leaves }) => ({ model: "lane-grass", name: { en: "Grass at the edge of a lane", th: "หญ้าริมทาง" }, category: "garden", search: [...WORDS, "grass", "หญ้า"], size: [44, 8, 14], build: () => grassTufts(leaves) })),
];
