import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, LAMP_LIGHT, METAL, MUSTARD, NAVY, PAPER, TEAL, WALNUT, noise, rgb, tone, wood } from "../materials.js";
import { GREEN, leafClump } from "./gardenParts.js";
import { VILLAGE_WAY_MARKS } from "./villageWayMarks.js";

// What stands beside the ways and the river of the village: gate posts, a map of the village, a rowing boat, a place to
// fish, and mushrooms for the wood.

const STONE_LIGHT = rgb("#d5cddb"), STONE_MID = rgb("#b5abc0"), STONE_DARK = rgb("#8f85a0"), TILE = rgb("#b4503a"), WATER = rgb("#3a8fd0"), LAWN = rgb("#63aa48"), WAY = rgb("#ecd3a0"), BRASS = rgb("#c08a2e");
const WORDS = ["village", "หมู่บ้าน"];

/** A small flower on a bush whose top lies at height y. */
function bloom(grid: ArtGrid, x: number, y: number, z: number, petal: Rgb): void { grid.box(x - 1, y, z, 3, 1, 1, petal).box(x, y, z - 1, 1, 1, 3, petal).box(x, y, z, 1, 1, 1, MUSTARD.colour); }
/** Large stones in rows, a little shifted from row to row. */
const masonry = (row: number, long: number): ArtPaint => (x, y, z) => { const line = Math.floor(y / row), along = (x + z + line * (long >> 1)) % long; return y % row === 0 || along === 0 ? STONE_DARK : noise(line, Math.floor((x + z + line * (long >> 1)) / long)) > 0.6 ? STONE_LIGHT : STONE_MID; };

/** One of the two posts of the village gate: a stone foot, a thick post with a banner and a lantern, and a small roof. */
function gatePost(colour: Rgb): ArtGrid {
  const w = 40, d = 34, grid = new ArtGrid(w, 104, d), c = w / 2, cz = 15, post = WALNUT.colour;
  grid.roundTop(c - 14, 0, cz - 13, 28, 20, 26, 4, masonry(7, 13)).roundTop(c - 15, 20, cz - 14, 30, 3, 28, 4, STONE_LIGHT);
  grid.box(c - 6, 23, cz - 6, 12, 60, 12, wood(post, 4, "y")).box(c - 7, 34, cz - 7, 14, 3, 14, tone(post, 0.72)).box(c - 7, 74, cz - 7, 14, 3, 14, tone(post, 0.72));
  // The roof falls to the front and to the back.
  for (let i = 0; i < 9; i += 1) grid.box(c - 17 + (i > 6 ? 1 : 0), 82 + i, cz - 10 + i * 1.1, 34 - (i > 6 ? 2 : 0), 3, 21 - i * 2.2, (x, y) => (x % 6 === 0 ? tone(TILE, 0.78) : y % 3 === 0 ? tone(TILE, 1.14) : TILE));
  grid.box(c - 16, 91, cz - 1, 32, 3, 3, tone(TILE, 1.3));
  grid.shape(c - 8, 32, cz + 7, 16, 42, 1, (u, v) => v > 5 || Math.abs(u - 7.5) < v + 2, (_x, _y, _z, u, v) => (v > 38 ? tone(colour, 0.78) : Math.hypot(u - 7.5, v - 20) < 3.4 ? PAPER : Math.hypot(u - 7.5, v - 20) < 5.4 ? tone(colour, 1.35) : u < 2 || u > 13 ? tone(colour, 0.82) : colour));
  // A lantern on an arm beside it.
  grid.box(c + 5, 70, cz + 1, 12, 2, 2, INK).box(c + 14, 66, cz + 1, 2, 4, 2, INK).roundTop(c + 10, 64, cz - 3, 10, 2, 10, 3, INK).roundTop(c + 11, 54, cz - 2, 8, 10, 8, 2, LAMP_LIGHT, ART_EFFECT.glow).roundTop(c + 11, 52, cz - 2, 8, 2, 8, 2, INK);
  for (const [x, z] of [[7, 27], [18, 30], [31, 27]] as const) { leafClump(grid, x, 4, z, 6, 4, 4, GREEN); bloom(grid, x - 2, 8, z - 1, x === 18 ? PAPER : colour); bloom(grid, x + 2, 8, z + 1, PAPER); }
  return grid;
}

/** The village as a drawing: the river, the street, the avenue, houses with roofs in four colours and a red pin. */
const MAP = { width: 56, height: 36 } as const;
function mapPaint(u: number, v: number): Rgb {
  const x = u, z = MAP.height - 1 - v, river = 26 + Math.round(Math.sin(x / 7) * 2);
  if (x < 1 || z < 1 || x > MAP.width - 2 || z > MAP.height - 2) return tone(HONEY.colour, 0.8);
  if (Math.hypot(x - 28, z - 20) < 2.4) return WATER;
  if (Math.hypot(x - 28, z - 20) < 5) return WAY;
  if (Math.abs(x - 28) < 1.5 || Math.abs(z - 14.5) < 1.5) return WAY;
  if (Math.abs(z - river) < 2) return WATER;
  for (const [hx, hz, roof] of [[8, 5, TILE], [18, 5, NAVY.colour], [36, 5, MUSTARD.colour], [46, 5, TEAL.colour], [10, 19, MUSTARD.colour], [44, 19, TILE], [16, 31, TEAL.colour], [38, 31, NAVY.colour]] as const) if (Math.abs(x - hx) < 4 && z >= hz && z < hz + 5) return z < hz + 2 ? roof : z === hz + 2 ? tone(roof, 0.8) : PAPER;
  return noise(x >> 1, z >> 1) > 0.86 ? rgb("#3f8a3f") : LAWN;
}
function villageMap(): ArtGrid {
  const w = 70, grid = new ArtGrid(w, 66, 18), post = WALNUT.colour;
  for (const x of [2, w - 7]) grid.box(x, 0, 5, 5, 58, 5, wood(post, 5, "y")).roundTop(x - 2, 0, 3, 9, 4, 9, 2, masonry(4, 6));
  grid.box(5, 15, 6, w - 10, 40, 3, tone(HONEY.colour, 0.92)).shape(7, 17, 9, MAP.width, MAP.height, 1, null, (_x, _y, _z, u, v) => mapPaint(u, v));
  for (let i = 0; i < 5; i += 1) grid.box(0, 56 + i, 1 + i * 1.4, w, 3, 15 - i * 2.8, (x) => (x % 7 === 0 ? tone(TILE, 0.8) : TILE));
  // The pin shows where one stands.
  grid.box(34, 34, 10, 4, 4, 2, rgb("#e2352c")).box(35, 31, 10, 2, 3, 1, rgb("#a81f1c")).box(35, 36, 12, 1, 1, 1, PAPER);
  leafClump(grid, 12, 3, 13, 7, 3, 4, GREEN); leafClump(grid, 58, 3, 13, 7, 3, 4, GREEN);
  for (const [x, colour] of [[9, CORAL.colour], [15, PAPER], [55, PAPER], [61, CORAL.colour]] as const) bloom(grid, x, 6, 13, colour);
  return grid;
}

const BOAT = { long: 96, high: 13, wide: 40, bench: 7 } as const;
/** A rowing boat that floats at the jetty, with its oars on the benches and a lantern in the bow. */
function rowingBoat(colour: Rgb): ArtGrid {
  const { long, high, wide, bench } = BOAT, grid = new ArtGrid(long, 26, wide), cx = long / 2, cz = wide / 2;
  const half = (px: number, py: number) => { const x = px - (px % 3) + 1, y = Math.min(high - 1, py - (py % 4) + 3); return (wide / 2 - 1) * (1 - Math.abs((x + 0.5 - cx) / (cx - (high - y) * 0.5)) ** 2.6) * (0.72 + (0.28 * y) / high); }, inside = (x: number, y: number, z: number, less: number) => Math.abs(z + 0.5 - cz) <= half(x, y) - less;
  for (let y = 0; y < high; y += 1) grid.box(0, y, 0, long, 1, wide, (x, _y, z) => (!inside(x, y, z, 0) ? null : y > 1 && inside(x, y, z, 2.6) && Math.abs(x - cx) < cx - 5 ? null : y === high - 1 ? HONEY.colour : y > high - 4 ? PAPER : y === 0 ? tone(colour, 0.72) : colour));
  grid.box(4, 2, 4, long - 8, 1, wide - 8, (x, _y, z) => (inside(x, 2, z, 2.2) ? tone(WALNUT.colour, z % 7 === 0 ? 0.95 : 1.15) : null));
  for (const x of [24, 46, 68]) grid.box(x, bench, 1, 9, 2, wide - 2, (px, _y, z) => (inside(px, bench, z, 1.4) ? tone(HONEY.colour, z % 7 === 0 ? 0.84 : 1.08) : null));
  for (const [z, tilt] of [[12, 3], [27, -3]] as const) { grid.bar(20, 14, z, 82, 14, z + tilt, 2, tone(HONEY.colour, 1.2)); grid.box(80, 14, z + tilt - 3, 13, 2, 6, PAPER).box(84, 14, z + tilt - 3, 3, 2, 6, colour); }
  grid.softBox(47, bench + 2, 14, 8, 3, 12, 1, MUSTARD.colour).box(9, 12, cz - 1, 2, 3, 2, BRASS).roundTop(7, 15, cz - 3, 6, 7, 6, 2, LAMP_LIGHT, ART_EFFECT.glow).roundTop(8, 22, cz - 2, 4, 2, 4, 1, BRASS);
  return grid;
}

/** A rod on its rest reaches out over the water; beside it a bucket with a fish and a tin of bait. */
function fishingPlace(): ArtGrid {
  const grid = new ArtGrid(52, 34, 52), rod = HONEY.colour, fish = rgb("#f08a3c");
  grid.bar(12, 0, 16, 12, 11, 16, 2, tone(WALNUT.colour, 0.9)).box(10, 11, 15, 2, 4, 3, tone(WALNUT.colour, 0.9)).box(14, 11, 15, 2, 4, 3, tone(WALNUT.colour, 0.9));
  grid.bar(13, 4, 2, 13, 13, 18, 3, tone(rod, 0.8)).bar(13, 13, 18, 13, 30, 48, 2, rod).cylinder(16, 7, 9, 2.6, 4, METAL).box(13, 31, 47, 2, 2, 3, CORAL.colour);
  grid.box(13, 6, 50, 1, 25, 1, PAPER).box(12, 3, 49, 3, 3, 3, (_x, y) => (y > 3 ? CORAL.colour : PAPER)).box(12, 0, 49, 3, 3, 3, PAPER);
  grid.cylinder(35, 0, 14, 7, 13, (_x, y) => (y === 3 || y === 10 ? tone(TEAL.colour, 0.74) : TEAL.colour), 0, 9).cylinder(35, 11, 14, 7.6, 2, WATER);
  grid.box(33, 12, 11, 4, 6, 4, fish).box(31, 18, 12, 8, 2, 2, tone(fish, 1.2)).box(30, 20, 12, 3, 2, 2, tone(fish, 1.2)).box(37, 20, 12, 3, 2, 2, tone(fish, 1.2));
  grid.cylinder(26, 0, 29, 4.4, 5, METAL).cylinder(26, 5, 29, 3.4, 1, rgb("#6b4631")).box(24, 6, 28, 3, 1, 1, rgb("#e58b8b")).box(27, 6, 30, 2, 1, 1, rgb("#e58b8b"));
  return grid;
}

/** A family of brown mushrooms, small enough to be found by chance. */
function brownMushrooms(): ArtGrid {
  const grid = new ArtGrid(34, 17, 26), cap = rgb("#9a5f34"), stem = rgb("#f2e3c6");
  for (const [x, z, high, wide] of [[13, 9, 9, 6.4], [24, 13, 6, 5], [8, 18, 5, 4.2], [18, 20, 4, 3.6], [28, 6, 4, 3.4]] as const) {
    grid.cylinder(x, 0, z, 2.2, high, (_x, y) => (y < 2 ? tone(stem, 0.84) : stem)).cylinder(x, high, z, wide, 2, tone(cap, 0.78)).cylinder(x, high + 2, z, wide - 0.4, 2, cap).cylinder(x, high + 4, z, wide * 0.68, 2, (px, _y, pz) => (px < x && pz < z ? tone(cap, 1.45) : tone(cap, 1.18)));
  }
  leafClump(grid, 19, 2, 13, 5, 2, 4, GREEN);
  return grid;
}

/** Without the empty rows on top. */
function lower(grid: ArtGrid): ArtGrid { let high = grid.ny; const { nx, nz } = grid; while (high > 1 && !grid.cells.subarray((high - 1) * nx * nz, high * nx * nz).some(Boolean)) high -= 1; const out = new ArtGrid(nx, high, nz, grid.frontLight); out.cells.set(grid.cells.subarray(0, high * nx * nz)); return out; }

export const VILLAGE_WAY_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([CORAL, TEAL, NAVY], ({ colour }) => ({ model: "gate-post", name: { en: "Post of the village gate", th: "เสาประตูหมู่บ้าน" }, category: "outdoor", search: [...WORDS, "gate", "lantern", "ประตู"], size: [40, 94, 34], solid: true, blocks: [28, 26], light: { radiusM: 2.4, colour: LAMP_LIGHT }, build: () => lower(gatePost(colour)) })),
  single({ model: "village-map", name: { en: "Map of the village", th: "แผนที่หมู่บ้าน" }, category: "outdoor", search: [...WORDS, "map", "board", "แผนที่"], size: [70, 63, 18], solid: true, build: () => lower(villageMap()) }),
  ...inFinishes([CORAL, TEAL, MUSTARD], ({ colour }) => ({ model: "rowing-boat", name: { en: "Rowing boat", th: "เรือพาย" }, category: "outdoor", search: ["boat", "river", "เรือ", "แม่น้ำ"], size: [96, 24, 40], solid: true, light: { radiusM: 1.6, colour: LAMP_LIGHT }, build: () => lower(rowingBoat(colour)) })),
  single({ model: "fishing-place", name: { en: "Fishing rod and bucket", th: "คันเบ็ดกับถังปลา" }, category: "outdoor", search: ["fish", "river", "ตกปลา", "คันเบ็ด"], size: [52, 33, 52], solid: true, blocks: [40, 30], build: () => lower(fishingPlace()) }),
  single({ model: "mushrooms-brown", name: { en: "Brown mushrooms", th: "เห็ดสีน้ำตาล" }, category: "garden", search: ["forest", "เห็ด"], size: [34, 15, 26], build: () => lower(brownMushrooms()) }),
  ...VILLAGE_WAY_MARKS,
];
