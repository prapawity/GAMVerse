import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, HONEY, INK, MUSTARD, NAVY, PAPER, TEAL, noise, rgb, tone } from "../materials.js";

// Pictures that lie flat: long runners for the middle of the team houses. Nobody stumbles over them.

export const CREAM = rgb("#fff1d2"), WHEAT = rgb("#f2bd3f"), RED = rgb("#c8352b"), SEA = rgb("#3f9fcf");
export type Finish = ArtFinish & { colour: Rgb };
/** A picture of w by d cubes, its first row at the back. Null leaves the floor free. */
export type Picture = (x: number, z: number) => Rgb | null;
export function flat(w: number, d: number, picture: Picture): ArtGrid {
  const grid = new ArtGrid(w, 1, d);
  for (let z = 0; z < d; z += 1) for (let x = 0; x < w; x += 1) { const colour = picture(x, z); if (colour !== null) grid.set(x, 0, z, colour); }
  return grid;
}
const RUNNER = { w: 96, d: 34 } as const;
/** A runner of 3 m with two borders; the pattern in its middle repeats every `step` cubes and is counted from the middle of each field. */
const runner = (ground: Rgb, edge: Rgb, line: Rgb, step: number, motif: (dx: number, dz: number, i: number) => Rgb | null) => flat(RUNNER.w, RUNNER.d, (x, z) => {
  const near = Math.min(x, z, RUNNER.w - 1 - x, RUNNER.d - 1 - z), i = Math.floor(x / step);
  return near < 3 ? edge : near < 5 ? line : motif(x + 0.5 - (i + 0.5) * step, z + 0.5 - RUNNER.d / 2, i) ?? ((x + z * 2) % 9 === 0 ? tone(ground, 1.06) : ground);
});

/** Ears of wheat that lie one behind the other. */
const wheatRunner = (ground: Rgb) => runner(ground, tone(ground, 0.7), WHEAT, 24, (dx, dz) => {
  const along = dx + 11, side = Math.abs(dz);
  if (side < 1 && along < 21) return tone(WHEAT, 0.8);
  const grain = (along + side * 0.7) % 5;
  return along > 4 && along < 20 && side < 7 - Math.max(0, along - 14) * 0.7 && grain < 3.4 ? (dz < 0 ? tone(WHEAT, 1.25) : WHEAT) : null;
});
/** White stars of snow on deep red or blue wool. */
const snowRunner = (ground: Rgb) => runner(ground, PAPER, tone(ground, 0.7), 32, (dx, dz) => {
  const x = Math.abs(dx), z = Math.abs(dz), far = Math.max(x, z);
  if (far > 11) return x > 14 && z < 2 ? PAPER : null;
  const arm = x < 1.5 || z < 1.5 || Math.abs(x - z) < 1.6, tip = (far > 7 && far < 9.5 && Math.min(x, z) < 4);
  return arm || tip || far < 3 ? PAPER : null;
});
/** A track of light tiles that leads from place to place, with arrows. */
const lightRunner = (glow: Rgb) => runner(rgb("#2a2850"), tone(glow, 0.8), rgb("#2a2850"), 16, (dx, dz, i) => (Math.max(Math.abs(dx), Math.abs(dz)) > 6.5 ? null : i % 3 === 1 ? (dx < 3.5 - Math.abs(dz) && dx > -2.5 - Math.abs(dz) * 0.4 ? PAPER : tone(glow, 0.9)) : i % 3 === 0 ? glow : tone(glow, 1.3)));
/** A row of open books on a reading carpet. */
const bookRunner = (ground: Rgb) => runner(ground, tone(ground, 0.68), WHEAT, 32, (dx, dz) => {
  const x = Math.abs(dx), top = -7 + (x < 3 ? 2 : 0), foot = 7 + (x < 3 ? 2 : 0);
  if (x > 12 || dz < top - 1 || dz > foot + 1) return x > 14 && Math.abs(dz) < 2 ? WHEAT : null;
  if (x > 11 || dz < top || dz > foot) return tone(ground, 0.5);
  return x < 1 ? tone(CREAM, 0.7) : x > 3 && x < 10 && Math.abs(dz) < 5 && Math.floor(dz + 8) % 3 === 0 ? tone(CREAM, 0.66) : CREAM;
});
/** Boards with a rope along both sides and brass nails. */
const boardwalk = () => flat(RUNNER.w, RUNNER.d, (x, z) => {
  const near = Math.min(z, RUNNER.d - 1 - z);
  if (near < 4) return (x + (near < 2 ? 0 : 3)) % 8 < 2 ? tone(HONEY.colour, 0.62) : near === 0 || near === 3 ? tone(CREAM, 0.78) : CREAM;
  return x % 12 === 11 ? tone(HONEY.colour, 0.6) : near < 8 && near > 5 && x % 12 > 4 && x % 12 < 7 ? MUSTARD.colour : tone(HONEY.colour, 0.94 + noise(Math.floor(x / 12), 3) * 0.22);
});
/** Broad pale stones with moss between them. */
const mossPath = () => {
  const stones = [[13, 17, 12, 11], [37, 14, 11, 10], [60, 19, 12, 11], [84, 15, 11, 11]] as const, moss = [rgb("#8fc552"), rgb("#74ad42")];
  return flat(RUNNER.w, RUNNER.d, (x, z) => {
    let nearest = 9;
    for (const [cx, cz, rx, rz] of stones) nearest = Math.min(nearest, Math.hypot((x + 0.5 - cx) / rx, (z + 0.5 - cz) / rz));
    if (nearest < 0.84) return nearest < 0.5 ? rgb("#efe4c8") : rgb("#dccdab");
    if (nearest < 1) return rgb("#a8946c");
    return nearest < 1.34 + noise(x >> 2, z >> 2, 5) * 0.2 ? moss[(x + z) % 5 < 2 ? 1 : 0]! : null;
  });
};
export const own = (id: string, en: string, th: string, hex: string): ArtFinish & { colour: Rgb } => ({ id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex) });
const DEEP_RED = own("red", "red", "แดง", "#a8322c"), DEEP_BLUE = own("blue", "blue", "น้ำเงิน", "#22548a"), GREEN = own("green", "green", "เขียว", "#2c6b52"), VIOLET = own("violet", "violet", "ม่วง", "#a06be8"), AQUA = own("aqua", "aqua", "ฟ้าน้ำทะเล", "#35b8b0");
const RUG_WORDS = ["carpet", "runner", "floor", "พรม", "ทางเดิน"];
const carpets = (id: string, name: LocalText, finishes: readonly (ArtFinish & { colour: Rgb })[], build: (colour: Rgb) => ArtGrid) => inFinishes(finishes, (finish) => ({ model: `runner-${id}`, name, category: "rugs", search: RUG_WORDS, size: [RUNNER.w, 1, RUNNER.d], flat: true, build: () => build(finish.colour) }));
const path = (id: string, name: LocalText, build: () => ArtGrid) => single({ model: `runner-${id}`, name, category: "rugs", search: RUG_WORDS, size: [RUNNER.w, 1, RUNNER.d], flat: true, build });
export const VILLAGE_CARPET_MODELS: readonly ArtModelDef[] = [
  ...carpets("wheat", { en: "Runner with ears of wheat", th: "พรมทางเดินลายรวงข้าว" }, [GREEN, DEEP_RED], wheatRunner), ...carpets("snow", { en: "Runner with snowflakes", th: "พรมทางเดินลายเกล็ดหิมะ" }, [DEEP_RED, DEEP_BLUE], snowRunner),
  ...carpets("light", { en: "Runner of light tiles", th: "ทางเดินไฟนำทาง" }, [AQUA, VIOLET], lightRunner), ...carpets("books", { en: "Runner with open books", th: "พรมทางเดินลายหนังสือ" }, [GREEN, DEEP_RED], bookRunner),
  path("boardwalk", { en: "Boardwalk with ropes", th: "ทางเดินไม้ริมเชือก" }, boardwalk), path("moss", { en: "Stones with moss", th: "แผ่นหินทางเดินกับมอส" }, mossPath),
];
