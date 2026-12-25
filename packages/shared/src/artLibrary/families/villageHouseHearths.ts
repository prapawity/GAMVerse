import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, NAVY, PAPER, TEAL, WALNUT, noise, rgb, tone, wood } from "../materials.js";

// Two big hearths, landmarks of team houses. One knows them from far by their outline: a round oven, and a high chimney of field stones.

const EMBER = rgb("#ff7a3c"), FLAME = rgb("#ffb13d"), HEART = rgb("#fff0a0"), SOOT = rgb("#2e1c22"), PLASTER = rgb("#f3dfb8"), SLAB = rgb("#d9cdb8"), BREAD = rgb("#e39a45"), CRUST = rgb("#a85c24"), LOG_END = rgb("#f0c98c");
const FIRE_LIGHT = { radiusM: 2.8, colour: rgb("#ffb066") };

/** Bricks big enough to be seen: 10 wide and 6 high, every second row shifted by half a brick. */
const bricks = (colour: Rgb): ArtPaint => (x, y, z) => {
  const row = Math.floor(y / 6), along = x + z + (row % 2) * 5 + 60;
  return y % 6 === 5 || along % 10 === 9 ? tone(colour, 0.7) : tone(colour, 0.94 + noise(Math.floor(along / 10), row, 3) * 0.2);
};
/** Field stones of three greys, with dark joints that never line up. */
const fieldStones = (colour: Rgb): ArtPaint => (x, y, z) => {
  const row = Math.floor(y / 9), along = x + z + (row % 2) * 8 + Math.floor(noise(row, 5) * 9) + 60, stone = Math.floor(along / 15);
  return y % 9 === 8 || along % 15 === 14 ? tone(colour, 0.62) : tone(colour, [0.86, 1.02, 1.18][Math.floor(noise(stone, row, 7) * 3)]!);
};
/** An opening with a flat floor and a round top, `wide` cubes across. */
const arch = (wide: number, high: number) => (u: number, v: number) => { const r = wide / 2, spring = high - r * 0.8; return v < spring ? true : Math.hypot((u + 0.5 - r) / r, (v + 0.5 - spring) / (high - spring)) <= 1; };
/** Fire that fills an opening: a red bed, yellow tongues and a pale heart. */
function fire(grid: ArtGrid, cx: number, y: number, z: number, wide: number): void {
  const glow = ART_EFFECT.glow;
  grid.box(cx - wide / 2, y, z, wide, 3, 5, EMBER, glow);
  for (const [at, high, w] of [[-0.36, 9, 6], [-0.14, 15, 8], [0.12, 12, 7], [0.34, 8, 6]] as const) {
    const x = Math.round(cx + at * wide - w / 2);
    grid.box(x, y + 3, z + 1, w, high, 3, FLAME, glow).box(x + 1, y + 3 + high, z + 1, w - 3, 3, 3, FLAME, glow).box(x + 2, y + 2, z + 4, w - 4, high - 3, 1, HEART, glow);
  }
}
/** Split logs, seen from their ends, in a box of w by h. */
function logs(grid: ArtGrid, x: number, y: number, z: number, w: number, h: number, d: number): void {
  for (let row = 0; (row + 1) * 7 <= h; row += 1) for (let i = 0; (i + 1) * 8 + (row % 2) * 4 <= w; i += 1) grid.softBox(x + i * 8 + (row % 2) * 4, y + row * 7, z, 8, 7, d, 2, (_x, _y, _z, u, v, t) => (t < d - 1 ? WALNUT.colour : u > 1 && u < 6 && v > 1 && v < 5 ? LOG_END : tone(WALNUT.colour, 0.8)));
}

const OVEN = { w: 86, h: 94, d: 42, slab: 26 } as const;
/** A round oven of pale clay on a brick table: logs below, fire in the mouth, fresh loaves on the stone in front of it. */
function breadOven(brick: Rgb): ArtGrid {
  const { w, h, d, slab } = OVEN, grid = new ArtGrid(w, h, d), wall = bricks(brick), c = 38;
  grid.box(1, 0, 1, w - 2, slab, d - 9, wall);
  for (const x of [8, 47]) { grid.shape(x, 2, d - 20, 31, 20, 13, arch(31, 20), SOOT).shape(x, 2, d - 14, 31, 20, 7, arch(31, 20), null); logs(grid, x + 1, 2, d - 18, 30, 15, 9); }
  grid.roundTop(0, slab, 0, w, 4, d, 2, (_x, _y, _z, _u, v) => (v === 3 ? tone(SLAB, 1.08) : tone(SLAB, 0.8)));
  // The dome is round from the front; toward the viewer it gets smaller in two broad steps.
  const top = slab + 4;
  for (const [inset, z, deep] of [[4, 1, 28], [0, 3, 22]] as const) grid.shape(2 + inset, top, z, 72 - 2 * inset, 42 - inset, deep, (u, v) => { const r = 36 - inset, y = Math.max(0, Math.floor(v / 3) * 3 - 9); return Math.hypot((u + 0.5 - r) / r, y / (33 - inset)) <= 1; }, (x, y) => (noise(x >> 2, y >> 2, 4) > 0.88 ? tone(PLASTER, 0.94) : PLASTER));
  grid.box(60, top, 3, 20, h - top - 5, 20, wall).box(58, h - 5, 1, 24, 5, 24, (_x, _y, _z, _u, v) => (v < 2 ? tone(brick, 0.7) : tone(SLAB, 1.05))).box(64, h - 2, 7, 12, 2, 12, SOOT);
  // A ring of bricks around the mouth.
  grid.shape(c - 25, top, 28, 50, 34, 4, arch(50, 34), (_x, _y, _z, u, v) => { const part = v < 14 ? Math.floor(v / 6) : Math.floor(Math.atan2(v - 14, u - 24.5) * 3.6) + 20; return part % 2 ? tone(brick, 0.9) : tone(brick, 1.2); });
  grid.shape(c - 18, top, 16, 36, 27, 18, arch(36, 27), null).shape(c - 18, top, 15, 36, 27, 2, arch(36, 27), SOOT).box(c - 18, top - 1, 17, 36, 1, 15, SOOT);
  fire(grid, c, top, 24, 32);
  for (const [x, z, wide] of [[0, 33, 14], [15, 34, 13], [62, 34, 13]] as const) grid.softBox(x, top, z, wide, 7, 8, 3, (_x, _y, _z, u, v) => (v < 2 ? CRUST : u % 5 === 2 ? HEART : BREAD));
  // The long shovel for the loaves leans on the table.
  return grid.bar(80, 3, d - 3, 80, 36, d - 7, 2, HONEY.colour).roundTop(74, 38, d - 9, 12, 14, 2, 0, (_x, _y, _z, u, v) => (u === 0 || v === 0 ? HONEY.colour : tone(HONEY.colour, 1.3)));
}

const CHIMNEY = { w: 88, h: 102, d: 36, mantel: 46 } as const;
/** A fireplace of field stones whose chimney goes through the roof: wood on both sides, a shield with a star of snow above the mantel. */
function stoneHearth(shield: Rgb): ArtGrid {
  const { w, h, d, mantel } = CHIMNEY, grid = new ArtGrid(w, h, d), rock = rgb("#8e94a3"), wall = fieldStones(rock), c = w / 2, front = d - 8;
  grid.box(0, 0, 0, w, 2, d, tone(rock, 0.7)).box(1, 2, 0, w - 2, mantel - 7, front, wall);
  for (let y = 0; y < h - mantel - 5; y += 1) { const half = Math.max(22, 31 - Math.floor(y / 4)); grid.box(c - half, mantel + y, 1, half * 2, 1, front - 8, wall); }
  grid.box(c - 25, h - 5, 0, 50, 5, front - 5, (_x, _y, _z, _u, v) => (v < 2 ? tone(rock, 0.66) : tone(rock, 1.14))).box(c - 14, h - 2, 5, 28, 2, 12, SOOT);
  // Fire in the middle under a ring of light stones, wood on both sides.
  grid.shape(c - 23, 2, front - 1, 46, 35, 3, arch(46, 35), (_x, _y, _z, u, v) => { const part = v < 15 ? Math.floor(v / 6) : Math.floor(Math.atan2(v - 15, u - 22.5) * 3.6) + 20; return part % 2 ? tone(rock, 1.06) : tone(rock, 1.36); });
  grid.shape(c - 17, 2, front - 20, 34, 28, 24, arch(34, 28), null).shape(c - 17, 2, front - 21, 34, 28, 2, arch(34, 28), SOOT);
  grid.box(c - 17, 1, front - 19, 34, 1, 18, SOOT).bar(c - 13, 2, front - 3, c + 12, 3, front - 5, 5, WALNUT.colour); fire(grid, c, 5, front - 8, 30);
  for (const x of [3, w - 20]) { grid.box(x, 2, front - 14, 17, 30, 15, SOOT).box(x, 2, front - 3, 17, 30, 4, null); logs(grid, x, 2, front - 12, 17, 28, 11); }
  grid.box(0, mantel - 6, 0, w, 6, d - 3, wood(tone(WALNUT.colour, 0.92), 9)).box(0, mantel - 6, d - 4, w, 6, 1, (_x, _y, _z, _u, v) => (v === 5 ? tone(WALNUT.colour, 1.25) : tone(WALNUT.colour, 0.86)));
  // A round shield with a star of snow: the sign of the house, to be seen from far.
  const shieldZ = front - 8, cy = Math.round((mantel + h) / 2) - 1, disc = (r: number) => (u: number, v: number) => Math.hypot((u + 0.5 - r) / r, (v + 0.5 - r * 1.18) / (r * 1.18)) <= 1;
  for (const [r, z, colour] of [[19, shieldZ, PAPER], [16, shieldZ + 1, shield]] as const) grid.shape(c - r, Math.round(cy - r * 1.18), z, r * 2, Math.round(r * 2.36), 2, disc(r), colour);
  for (const [dx, dy] of [[1, 0], [0, 1], [0.7, 0.8], [0.7, -0.8]] as const) grid.bar(c - dx * 11, cy - dy * 13, shieldZ + 3, c + dx * 11, cy + dy * 13, shieldZ + 3, 3, PAPER);
  for (const [x, colour] of [[5, PAPER], [11, PAPER]] as const) grid.box(x, mantel, 14, 4, x === 5 ? 11 : 7, 4, colour).box(x + 1, mantel + (x === 5 ? 11 : 7), 15, 2, 3, 2, FLAME, ART_EFFECT.glow);
  return grid.box(w - 15, mantel, 12, 4, 10, 9, NAVY.colour).box(w - 11, mantel, 12, 3, 12, 9, CORAL.colour).box(w - 8, mantel, 12, 5, 9, 9, TEAL.colour);
}

export const VILLAGE_HEARTH_MODELS: readonly ArtModelDef[] = [
  single({ model: "bread-oven", name: { en: "Bread oven", th: "เตาอบขนมปังก่ออิฐ" }, category: "kitchen", search: ["oven", "bread", "fire", "เตาอบ", "ขนมปัง"], size: [OVEN.w, OVEN.h, OVEN.d], solid: true, light: FIRE_LIGHT, build: () => breadOven(rgb("#b3492f")) }),
  ...inFinishes([CORAL, NAVY], (finish) => ({ model: "stone-hearth", name: { en: "Stone fireplace with a star of snow", th: "เตาผิงหินลายเกล็ดหิมะ" }, category: "home", search: ["fireplace", "chimney", "snow", "winter", "เตาผิง", "หิมะ"], size: [CHIMNEY.w, CHIMNEY.h, CHIMNEY.d], solid: true, light: FIRE_LIGHT, build: () => stoneHearth(finish === CORAL ? rgb("#d23a2c") : finish.colour) })),
];
