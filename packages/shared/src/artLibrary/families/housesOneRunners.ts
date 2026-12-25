import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtFinish, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, CREAM, PAPER, TEAL, rgb, tone } from "../materials.js";
import { ASTER, bloomAt, BRASS_DARK, BRASS_LIGHT, DEEP, lyingPicture, star, SUNFLOWER, type SunflowerLook } from "./housesOneParts.js";
import { colourFinish } from "./wallsCommon.js";
import { Painting } from "./wallsPainting.js";

// Long carpets for the middle of a team house. Several in a row make one picture, so each begins as the one before ends.

const W = 104, D = 34, MID = D / 2;
type Draw = (sheet: Painting) => void;
const runner = (draw: Draw): ArtGrid => { const sheet = new Painting(W, D); draw(sheet); return lyingPicture(new ArtGrid(W, 1, D), sheet); };
/** The long edges have a border; the short ones have none, so that the next carpet goes on. */
const border = (sheet: Painting, ground: Rgb, edge: Rgb) => { for (const y of [2, D - 4]) sheet.rect(0, y, W, 2, edge); for (const y of [0, D - 2]) sheet.rect(0, y, W, 2, tone(ground, 0.72)); };

/** Big flowers between leaves. */
const flowers = (ground: Rgb, leaf: Rgb, look: SunflowerLook): Draw => (sheet) => {
  const EVERY = 26, r = 10;
  sheet.fill(ground); border(sheet, ground, look.petal);
  for (let x = 0; x <= W; x += EVERY) for (const side of [-1, 1]) sheet.where((px, py) => Math.hypot((px + 0.5 - x) / 3.4, (py + 0.5 - MID - side * 6) / 5.6) < 1, leaf);
  for (let x = EVERY / 2; x < W; x += EVERY) sheet.where((px, py) => bloomAt(px + 0.5 - x, py + 0.5 - MID, r, look) !== null, (px, py) => bloomAt(px + 0.5 - x, py + 0.5 - MID, r, look));
};
/** Stars joined to figures, and three planets. No light edge: it would look like water. */
const starMap = (ground: Rgb): Draw => (sheet) => {
  const joint = tone(ground, 1.45), figures = [[[8, 8], [18, 20], [29, 14], [38, 25]], [[60, 9], [70, 9], [76, 19], [66, 24], [60, 9]]] as const;
  sheet.fill(ground); for (const y of [0, D - 2]) sheet.rect(0, y, W, 2, tone(ground, 0.7)); for (const y of [2, D - 3]) sheet.rect(0, y, W, 1, BRASS_DARK);
  for (const points of figures) sheet.path(points, joint, 1);
  for (const [x, y] of figures.flat()) sheet.polygon(star(x + 0.5, y + 0.5, 4, 1.8), BRASS_LIGHT);
  sheet.disc(49, 12, 5, CORAL.colour).disc(47.5, 13.5, 2, tone(CORAL.colour, 1.35)).disc(90, 17, 6, BRASS_LIGHT).where((x, y) => { const q = Math.hypot((x + 0.5 - 90) / 11, (y + 0.5 - 17) / 3.4); return q <= 1 && q > 0.68 && !(y > 17 && Math.abs(x - 90) < 6); }, PAPER).disc(28, 26, 2.4, TEAL.colour).disc(101, 27, 2, PAPER).disc(52, 26, 1.6, PAPER);
};
/** White and black keys, as wide as a foot. */
const keys = (edge: Rgb): Draw => (sheet) => {
  const KEY = 8, black = rgb("#2a2333"), ivory = rgb("#fff6e4");
  sheet.fill(edge).rect(0, 2, W, D - 4, (x) => (x % KEY === KEY - 1 ? tone(ivory, 0.6) : ivory)).rect(0, D - 5, W, 3, tone(edge, 0.7));
  for (let key = 0; key < W / KEY; key += 1) if (![2, 6, 9].includes(key % 13)) sheet.rect(key * KEY + 5, 14, 5, D - 19, black);
};
/** Plain straw with a border of cloth: quiet, so that one sees what stands on it. */
const straw = (ground: Rgb, cloth: Rgb): Draw => (sheet) => { sheet.fill((x, y) => (y % 4 === 0 ? tone(ground, 0.88) : x % 26 === 0 ? tone(ground, 0.8) : ground)); for (const y of [0, D - 4]) sheet.rect(0, y, W, 4, cloth); };
/** A way painted on the floor of a workshop: two bright lines and arrows to both sides. */
const lane = (ground: Rgb, line: Rgb): Draw => (sheet) => {
  sheet.fill(ground); for (const y of [0, D - 5]) sheet.rect(0, y, W, 5, (x) => (Math.floor((x + (y ? D : 0)) / 8) % 2 ? line : tone(ground, 0.55)));
  for (const [x, way] of [[26, -1], [78, 1]] as const) sheet.rect(x - 8, MID - 2, 16, 4, line).polygon([[x + way * 14, MID], [x + way * 5, MID + 8], [x + way * 5, MID - 8]], line);
};

type Kind = { id: string; name: LocalText; search: readonly string[]; looks: readonly (readonly [finish: ArtFinish, draw: Draw])[] };
const straws = [colourFinish("natural", "natural", "สีธรรมชาติ", "#d9b978"), colourFinish("moss", "moss", "เขียวมอส", "#a9b56a")] as const;
const KINDS: readonly Kind[] = [
  { id: "flowers", name: { en: "Long carpet with big flowers", th: "พรมทางเดินลายดอกไม้ใหญ่" }, search: ["sunflower", "ทานตะวัน"], looks: [[DEEP.gold, flowers(rgb("#2f6b46"), rgb("#6cb84a"), SUNFLOWER)], [DEEP.violet, flowers(rgb("#4a2f86"), rgb("#6fae7a"), ASTER)]] },
  { id: "stars", name: { en: "Long carpet with a map of stars", th: "พรมทางเดินแผนที่ดาว" }, search: ["planet", "ดาว"], looks: [[DEEP.navy, starMap(rgb("#3a4bab"))], [DEEP.petrol, starMap(rgb("#2a7480"))]] },
  { id: "keys", name: { en: "Long carpet with piano keys", th: "พรมทางเดินคีย์เปียโน" }, search: ["piano", "music", "เปียโน"], looks: [[DEEP.berry, keys(DEEP.berry.colour)], [DEEP.green, keys(DEEP.green.colour)]] },
  { id: "straw", name: { en: "Long plain straw mat", th: "เสื่อทางเดินเรียบ" }, search: ["mat", "bamboo", "เสื่อ"], looks: [[straws[0], straw(straws[0].colour, DEEP.red.colour)], [straws[1], straw(straws[1].colour, rgb("#2b5f5a"))]] },
  { id: "lane", name: { en: "Way painted on the floor", th: "ทางเดินทาสีบนพื้น" }, search: ["workshop", "arrow", "ลูกศร"], looks: [[DEEP.gold, lane(rgb("#5b606d"), rgb("#ffc93c"))], [DEEP.orange, lane(rgb("#8d857b"), CREAM.colour)]] },
];
export const HOUSES_ONE_RUNNERS: readonly ArtModelDef[] = KINDS.flatMap(({ id, name, search, looks }) => looks.flatMap(([finish, draw]) => inFinishes([finish], () => ({ model: `runner-${id}`, name, category: "rugs", search: ["carpet", "aisle", "พรม", "ทางเดิน", ...search], size: [W, 1, D], flat: true, build: () => runner(draw) }))));
