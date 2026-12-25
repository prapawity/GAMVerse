import type { Rgb } from "../../voxelArt/artColour.js";
import { single, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, INK, MUSTARD, NAVY, PAPER, TEAL, rgb, tone } from "../materials.js";
import { CREAM, RED, SEA, WHEAT, flat } from "./villageHouseCarpets.js";
import { Painting } from "./wallsPainting.js";

// Big sheets of paper for the meeting tables of the team houses: one sees at once what this team works on.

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

/** The label of a box in three colours, and the ear of wheat that goes on it. */
const label: Drawing = (sheet) => {
  sheet.fill(tone(CREAM, 0.72)).rect(1, 1, SHEET.w - 2, SHEET.d - 2, CREAM);
  [RED, TEAL.colour, MUSTARD.colour].forEach((colour, i) => { const y = 21 - i * 9; sheet.rect(4, y, 17, 7, colour).rect(6, y + 2, 13, 3, CREAM).rect(9, y + 3, 7, 1, tone(colour, 0.7)); });
  sheet.rect(24, 3, 26, 26, rgb("#5a2f20")).rect(36, 5, 2, 20, tone(WHEAT, 0.8));
  for (let i = 0; i < 4; i += 1) for (const side of [-1, 1]) sheet.disc(37 + side * 4, 13 + i * 4, 3.2, side < 0 ? tone(WHEAT, 1.2) : WHEAT, 1.8);
  sheet.disc(37, 27, 1.8, WHEAT, 2);
};
/** Mountains with snow, and the red way over the pass. */
const mountains: Drawing = (sheet) => {
  sheet.fill(tone(PAPER, 0.74)).rect(1, 1, SHEET.w - 2, SHEET.d - 2, PAPER).rect(3, 3, SHEET.w - 6, SHEET.d - 6, rgb("#a9d2ea"));
  for (const [x, top, colour] of [[15, 26, "#6f86a8"], [38, 28, "#5b7296"], [27, 21, "#48608a"]] as const) for (let y = 3; y < top; y += 1) { const half = (top - y) * 0.75; for (let u = Math.max(3, Math.round(x - half)); u < Math.min(SHEET.w - 3, x + half); u += 1) sheet.rect(u, y, 1, 1, y > top - 8 + (u % 3) ? PAPER : rgb(colour)); }
  sheet.path([[6, 6], [18, 10], [27, 8], [36, 15], [47, 9]], RED, 2); for (const [x, y] of [[5, 5], [35, 14], [46, 8]] as const) sheet.rect(x, y, 4, 4, RED);
};
/** Pages of a new book beside each other, with the red marks of a careful reader. */
const pages: Drawing = (sheet) => {
  sheet.fill(rgb("#2f5f4a"));
  for (let i = 0; i < 3; i += 1) { const x = 3 + i * 17; sheet.rect(x, 3, 14, 26, PAPER).rect(x + 2, 24, 10, 3, INK); for (let y = 5; y < 22; y += 3) sheet.rect(x + 2, y, y % 2 ? 10 : 8, 1, rgb("#8f8a94")); }
  sheet.rect(5, 13, 10, 6, SEA).rect(5, 13, 10, 2, rgb("#5fae52")).rect(22, 11, 10, 2, RED).rect(39, 17, 7, 2, RED).disc(48, 9, 3, RED, 3).disc(48, 9, 1.6, PAPER, 1.6);
};
const drawn = (draw: Drawing) => { const sheet = new Painting(SHEET.w, SHEET.d); draw(sheet); return flat(SHEET.w, SHEET.d, (x, z) => sheet.at(x, SHEET.d - 1 - z)); };
const sheet = (id: string, name: LocalText, search: readonly string[], draw: Drawing) => single({ model: `sheet-${id}`, name, category: "tabletop", search: ["paper", "plan", "table", "กระดาษ", ...search], size: [SHEET.w, 1, SHEET.d], small: true, build: () => drawn(draw) });
export const VILLAGE_SHEET_MODELS: readonly ArtModelDef[] = [
  sheet("sea-chart", { en: "Sea chart", th: "แผนที่เดินเรือ" }, ["map", "sea", "แผนที่", "ทะเล"], seaChart), sheet("storyboard", { en: "Storyboard", th: "สตอรีบอร์ด" }, ["film", "drawing", "ภาพยนตร์"], storyboard), sheet("garden-plan", { en: "Plan of a garden", th: "แปลนสวน" }, ["garden", "สวน"], gardenPlan),
  sheet("label", { en: "Designs for a label", th: "แบบฉลากสินค้า" }, ["design", "wheat", "ฉลาก"], label), sheet("mountains", { en: "Map of the mountains", th: "แผนที่ภูเขา" }, ["map", "snow", "แผนที่", "ภูเขา"], mountains), sheet("pages", { en: "Pages of a new book", th: "หน้าหนังสือเล่มใหม่" }, ["book", "text", "หนังสือ"], pages),
];
