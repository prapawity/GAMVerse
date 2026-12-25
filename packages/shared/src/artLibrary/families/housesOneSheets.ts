import { ArtGrid } from "../../voxelArt/artGrid.js";
import { single, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, INK, MUSTARD, PAPER, TEAL, rgb, tone } from "../materials.js";
import { bloomAt, BRASS_LIGHT, lyingPicture, star, SUNFLOWER } from "./housesOneParts.js";
import { Painting } from "./wallsPainting.js";

// Large sheets for the tables of the team houses: what the people of each house plan together.

const W = 52, D = 32;
type Draw = (sheet: Painting) => void;
const paper = (sheet: Painting) => sheet.fill(tone(PAPER, 0.74)).rect(1, 1, W - 2, D - 2, PAPER);

/** A garden bed drawn from above, with the flowers in it and what they need. */
const flowerPlan: Draw = (sheet) => {
  paper(sheet).rect(4, 4, 30, 24, rgb("#5fa648")).rect(6, 6, 26, 20, rgb("#7a4a30"));
  for (const x of [12, 25]) for (const y of [11, 21]) sheet.where((px, py) => bloomAt(px + 0.5 - x, py + 0.5 - y, 5, SUNFLOWER) !== null, (px, py) => bloomAt(px + 0.5 - x, py + 0.5 - y, 5, SUNFLOWER));
  for (const [y, wide, colour] of [[24, 12, INK], [19, 9, TEAL.colour], [14, 11, CORAL.colour], [9, 7, MUSTARD.colour]] as const) sheet.rect(37, y, wide, 3, colour);
};
/** The front of a house on blue, as on the wall of the loft. */
const housePlan: Draw = (sheet) => {
  const line = rgb("#eaf4ff"), blue = rgb("#1d4a9c");
  sheet.fill(tone(blue, 0.8)).rect(1, 1, W - 2, D - 2, blue).rect(8, 5, 24, 12, line).rect(10, 7, 20, 8, blue).polygon([[4, 17], [20, 28], [36, 17]], line).polygon([[10, 18], [20, 25], [30, 18]], blue).rect(17, 5, 6, 9, line);
  for (const [y, wide] of [[23, 11], [18, 8], [13, 10], [8, 6]] as const) sheet.rect(38, y, wide, 2, line);
};
/** Stars, a moon and the way of a planet. */
const starChart: Draw = (sheet) => {
  const night = rgb("#1c2458");
  sheet.fill(BRASS_LIGHT).rect(1, 1, W - 2, D - 2, night).ring(26, 16, 13, 1.6, tone(night, 2)).disc(26, 16, 5, BRASS_LIGHT).disc(38, 20, 3, CORAL.colour).disc(15, 10, 2.4, TEAL.colour);
  for (const [x, y] of [[7, 24], [45, 7], [7, 7], [45, 26]] as const) sheet.polygon(star(x + 0.5, y + 0.5, 4, 1.8), PAPER);
};
/** Two staves with big notes. */
const score: Draw = (sheet) => {
  paper(sheet); for (const from of [5, 19]) for (let i = 0; i < 4; i += 1) sheet.rect(3, from + i * 3, W - 6, 1, tone(INK, 1.7));
  for (const [x, y] of [[8, 5], [19, 8], [30, 6], [41, 9], [8, 21], [19, 19], [30, 22], [41, 20]] as const) sheet.disc(x + 2.5, y + 2, 2.7, INK, 2.2).rect(x + 4, y + 2, 1, 7, INK);
};
/** A map of ways through the wood. */
const trailMap: Draw = (sheet) => {
  paper(sheet).rect(3, 3, W - 6, D - 6, rgb("#8fbf5a")).where((x, y) => x > 2 && x < W - 3 && y > 2 && y < D - 3 && Math.abs(y - 9 - Math.sin(x / 7) * 3) < 2, rgb("#3b8fd0"));
  sheet.path([[8, 22], [18, 25], [28, 19], [40, 23]], PAPER, 2);
  for (const [x, y] of [[13, 15], [22, 13], [35, 14], [43, 15]] as const) sheet.polygon([[x, y], [x + 7, y], [x + 3.5, y + 9]], rgb("#1f5a38"));
  sheet.line(40, 21, 44, 25, CORAL.colour, 2).line(44, 21, 40, 25, CORAL.colour, 2);
};

const sheet = (id: string, name: LocalText, search: readonly string[], draw: Draw): ArtModelDef => single({ model: `sheet-${id}`, name, category: "tabletop", search: ["paper", "plan", "table", "กระดาษ", ...search], size: [W, 1, D], small: true, build: () => { const picture = new Painting(W, D); draw(picture); return lyingPicture(new ArtGrid(W, 1, D), picture); } });
export const HOUSES_ONE_SHEETS: readonly ArtModelDef[] = [
  sheet("flower-plan", { en: "Plan of a flower bed", th: "แปลนแปลงดอกไม้" }, ["garden", "ดอกไม้"], flowerPlan), sheet("house-plan", { en: "Plan of a house", th: "แบบแปลนบ้าน" }, ["blueprint", "บ้าน"], housePlan), sheet("star-chart", { en: "Star chart", th: "แผนภูมิดาว" }, ["sky", "ดาว"], starChart),
  sheet("score", { en: "Sheet of music", th: "แผ่นโน้ตเพลง" }, ["music", "ดนตรี"], score), sheet("trail-map", { en: "Map of a wood", th: "แผนที่เดินป่า" }, ["map", "forest", "แผนที่"], trailMap),
];
