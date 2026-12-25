import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, HONEY, INK, MUSTARD, NAVY, PAPER, TEAL, noise, rgb, tone } from "../materials.js";
import { Painting } from "./wallsPainting.js";

// Pictures that lie flat: long runners for the middle of the team houses, a compass for the harbour, and big sheets of paper for their meeting tables. Nobody stumbles over them.

const CREAM = rgb("#fff1d2"), WHEAT = rgb("#f2bd3f"), RED = rgb("#c8352b"), SEA = rgb("#3f9fcf");
/** A picture of w by d cubes, its first row at the back. Null leaves the floor free. */
type Picture = (x: number, z: number) => Rgb | null;
function flat(w: number, d: number, picture: Picture): ArtGrid {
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
const COMPASS = 66;
/** A compass of inlaid wood: eight points, a rope around it, and a red point to the north. */
const compass = (dark: Rgb) => flat(COMPASS, COMPASS, (x, z) => {
  const dx = x + 0.5 - COMPASS / 2, dz = z + 0.5 - COMPASS / 2, r = Math.hypot(dx, dz), R = COMPASS / 2;
  if (r > R) return null;
  if (r > R - 5) return (Math.floor((Math.atan2(dz, dx) / Math.PI) * 24) + 48) % 2 ? CREAM : tone(HONEY.colour, 0.8);
  if (r > R - 7) return tone(dark, 0.7);
  const point = (a: number, b: number, long: number, wide: number) => a > 0 && a < long && Math.abs(b) < wide * (1 - a / long);
  for (const [ax, az, long, wide] of [[0, -1, 26, 8], [0, 1, 26, 8], [1, 0, 26, 8], [-1, 0, 26, 8], [0.707, 0.707, 18, 6], [-0.707, 0.707, 18, 6], [0.707, -0.707, 18, 6], [-0.707, -0.707, 18, 6]] as const) {
    const a = dx * ax + dz * az, b = dx * az - dz * ax;
    if (point(a, b, long, wide)) return az === -1 ? (b < 0 ? RED : tone(RED, 1.3)) : long > 20 ? (b < 0 ? CREAM : WHEAT) : b < 0 ? tone(SEA, 1.2) : SEA;
  }
  return Math.abs(r - 15) < 1 ? tone(dark, 1.4) : dark;
});

const SHEET = { w: 54, d: 32 } as const;
type Drawing = (sheet: Painting) => void;
/** A sea chart: coast, depth lines, a course with three marks and a compass. */
const seaChart: Drawing = (sheet) => {
  sheet.fill(tone(CREAM, 0.7)).rect(1, 1, SHEET.w - 2, SHEET.d - 2, CREAM).rect(3, 3, SHEET.w - 6, SHEET.d - 6, rgb("#9ad4e8"));
  sheet.where((x, y) => x > 2 && y > 2 && y < SHEET.d - 3 && x < 15 + 4 * Math.sin(y / 4), rgb("#57b0d4")).where((x, y) => x > 2 && y > 2 && y < SHEET.d - 3 && x < 11 + 4 * Math.sin(y / 4), rgb("#7fb85a")).disc(41, 9, 7, rgb("#57b0d4"), 5).disc(41, 9, 5, rgb("#7fb85a"), 3.4);
  sheet.path([[15, 24], [27, 19], [33, 12], [36, 10]], RED, 2); for (const [x, y] of [[14, 23], [26, 18], [35, 9]] as const) sheet.rect(x, y, 4, 4, RED);
  sheet.disc(43, 22, 5.5, CREAM).rect(42, 17, 2, 11, NAVY.colour).rect(38, 21, 11, 2, NAVY.colour);
};
/** Six frames of a film, drawn before it is made. */
const storyboard: Drawing = (sheet) => {
  sheet.fill(tone(PAPER, 0.76)).rect(1, 1, SHEET.w - 2, SHEET.d - 2, PAPER);
  const skies = [SEA, CORAL.colour, MUSTARD.colour, TEAL.colour, rgb("#6d57c0"), rgb("#ee8a5b")];
  skies.forEach((sky, i) => { const x = 3 + (i % 3) * 17, y = i < 3 ? 17 : 3; sheet.rect(x, y, 14, 12, INK).rect(x + 1, y + 1, 12, 10, sky).rect(x + 1, y + 1, 12, 3, tone(sky, 0.62)).disc(x + 4 + (i * 3) % 7, y + 6, 2.6, i % 2 ? CREAM : INK); });
};
/** The plan of a garden: beds, a path and round trees. */
const gardenPlan: Drawing = (sheet) => {
  sheet.fill(tone(CREAM, 0.72)).rect(1, 1, SHEET.w - 2, SHEET.d - 2, CREAM).rect(4, 4, SHEET.w - 8, SHEET.d - 8, rgb("#8dc46a")).rect(4, 13, SHEET.w - 8, 5, rgb("#e6cc92")).rect(24, 4, 5, SHEET.d - 8, rgb("#e6cc92"));
  for (const [x, y, colour] of [[7, 20, CORAL.colour], [7, 6, MUSTARD.colour], [32, 6, rgb("#a77bd0")]] as const) sheet.rect(x, y, 14, 5, rgb("#8a5a3c")).rect(x + 1, y + 1, 12, 3, colour);
  for (const x of [35, 45]) sheet.disc(x, 23, 4.4, rgb("#2f7a44"), 4).disc(x - 1, 24, 2.4, rgb("#5fae52"), 2);
};
const drawn = (draw: Drawing) => { const sheet = new Painting(SHEET.w, SHEET.d); draw(sheet); return flat(SHEET.w, SHEET.d, (x, z) => sheet.at(x, SHEET.d - 1 - z)); };

const own = (id: string, en: string, th: string, hex: string): ArtFinish & { colour: Rgb } => ({ id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex) });
const DEEP_RED = own("red", "red", "แดง", "#a8322c"), DEEP_BLUE = own("blue", "blue", "น้ำเงิน", "#22548a"), GREEN = own("green", "green", "เขียว", "#2c6b52"), VIOLET = own("violet", "violet", "ม่วง", "#a06be8"), AQUA = own("aqua", "aqua", "ฟ้าน้ำทะเล", "#35b8b0");
const RUG_WORDS = ["carpet", "runner", "floor", "พรม", "ทางเดิน"];
const carpets = (id: string, name: LocalText, finishes: readonly (ArtFinish & { colour: Rgb })[], build: (colour: Rgb) => ArtGrid) => inFinishes(finishes, (finish) => ({ model: `runner-${id}`, name, category: "rugs", search: RUG_WORDS, size: [RUNNER.w, 1, RUNNER.d], flat: true, build: () => build(finish.colour) }));
const path = (id: string, name: LocalText, build: () => ArtGrid) => single({ model: `runner-${id}`, name, category: "rugs", search: RUG_WORDS, size: [RUNNER.w, 1, RUNNER.d], flat: true, build });
const sheet = (id: string, name: LocalText, search: readonly string[], draw: Drawing) => single({ model: `sheet-${id}`, name, category: "tabletop", search: ["paper", "plan", "table", "กระดาษ", ...search], size: [SHEET.w, 1, SHEET.d], small: true, build: () => drawn(draw) });
export const VILLAGE_CARPET_MODELS: readonly ArtModelDef[] = [
  ...carpets("wheat", { en: "Runner with ears of wheat", th: "พรมทางเดินลายรวงข้าว" }, [GREEN, DEEP_RED], wheatRunner), ...carpets("snow", { en: "Runner with snowflakes", th: "พรมทางเดินลายเกล็ดหิมะ" }, [DEEP_RED, DEEP_BLUE], snowRunner),
  ...carpets("light", { en: "Runner of light tiles", th: "ทางเดินไฟนำทาง" }, [AQUA, VIOLET], lightRunner), ...carpets("books", { en: "Runner with open books", th: "พรมทางเดินลายหนังสือ" }, [GREEN, DEEP_RED], bookRunner),
  path("boardwalk", { en: "Boardwalk with ropes", th: "ทางเดินไม้ริมเชือก" }, boardwalk), path("moss", { en: "Stones with moss", th: "แผ่นหินทางเดินกับมอส" }, mossPath),
  ...inFinishes([DEEP_BLUE, GREEN], (finish) => ({ model: "floor-compass", name: { en: "Compass on the floor", th: "เข็มทิศบนพื้น" }, category: "rugs", search: ["compass", "sea", "เข็มทิศ", "ทะเล"], size: [COMPASS, 1, COMPASS], flat: true, build: () => compass(finish.colour) })),
  sheet("sea-chart", { en: "Sea chart", th: "แผนที่เดินเรือ" }, ["map", "sea", "แผนที่", "ทะเล"], seaChart), sheet("storyboard", { en: "Storyboard", th: "สตอรีบอร์ด" }, ["film", "drawing", "ภาพยนตร์"], storyboard), sheet("garden-plan", { en: "Plan of a garden", th: "แปลนสวน" }, ["garden", "สวน"], gardenPlan),
];
