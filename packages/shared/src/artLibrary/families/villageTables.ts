import type { Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { BIRCH, CORAL, HONEY, INK, LEAVES, METAL, MUSTARD, NAVY, PAPER, TEAL, WALNUT, rgb, tone, wood } from "../materials.js";
import { Painting } from "./wallsPainting.js";

// What people in the shared rooms work on: a belt that carries parcels, a bar at the window, and large sheets and trays for meeting tables.

const KRAFT = rgb("#c98d4f"), TAPE = rgb("#f0d49a"), GREEN_LIGHT = rgb("#7dffb0");
/** A box of brown paper with a band of tape and a white label. */
function parcel(w: number, h: number, d: number, tape: Rgb = TAPE): ArtGrid {
  const band = (u: number) => Math.abs(u + 0.5 - w / 2) < 2;
  return new ArtGrid(w, h, d).box(0, 0, 0, w, h, d, (_x, y, z, u) => (band(u) && (y === h - 1 || z === d - 1 || z === 0) ? tape : y === 0 ? tone(KRAFT, 0.82) : KRAFT)).box(w - 7, 3, d - 1, 5, 4, 1, PAPER);
}

const BELT = { w: 104, h: 47, d: 32, top: 20 } as const;
/** Parcels ride from left to right on rollers, through a machine that reads their label. */
function parcelBelt(colour: Rgb): ArtGrid {
  const { w, h, d, top } = BELT, grid = new ArtGrid(w, h, d), light = tone(colour, 1.2), dark = tone(colour, 0.7);
  for (const x of [3, w / 2 - 3, w - 9]) for (const z of [5, d - 9]) grid.box(x, 0, z, 6, 13, 4, tone(INK, 1.15)).box(x - 1, 0, z - 1, 8, 2, 6, INK);
  grid.box(0, 12, 2, w, 8, d - 4, (_x, _y, _z, _u, v) => (v === 7 ? light : v < 2 ? dark : colour)).box(1, 13, 1, w - 2, 3, 1, dark);
  // Arrows on the side say which way things go.
  for (const x of [14, 34, 74, 94]) for (let i = 0; i < 4; i += 1) grid.box(x - 4 + i, 13 + i, d - 2, 3, 1, 1, MUSTARD.colour).box(x - 4 + i, 19 - i, d - 2, 3, 1, 1, MUSTARD.colour);
  grid.box(1, top, 5, w - 2, 1, d - 10, (x) => (x % 8 < 2 ? METAL : tone(INK, 1.1)));
  const gate = { x: 40, w: 26 };
  grid.softBox(gate.x, top, 1, gate.w, 23, d - 2, 2, colour).box(gate.x, top + 1, 6, gate.w, 15, d - 12, null).box(gate.x + 1, top + 1, 5, gate.w - 2, 15, 1, INK);
  grid.box(gate.x + 3, top + 4, d - 2, gate.w - 6, 14, 1, INK).box(gate.x + 4, top + 5, d - 1, gate.w - 8, 12, 1, (_x, _y, _z, u, v) => envelopeOnScreen(u, v), ART_EFFECT.glow);
  grid.box(gate.x + 9, top + 23, 12, 8, 4, 7, GREEN_LIGHT, ART_EFFECT.glow).box(gate.x + 8, top + 22, 11, 10, 1, 9, INK);
  grid.add(parcel(22, 17, 18), 9, top + 1, 6).add(parcel(13, 8, 11, CORAL.colour), 13, top + 18, 8);
  return grid.add(parcel(20, 13, 17, TEAL.colour), 69, top + 1, 7).add(parcel(11, 8, 12, NAVY.colour), 91, top + 1, 9);
}
/** A white envelope on a dark screen, 18 wide and 12 high. */
function envelopeOnScreen(u: number, v: number): Rgb {
  if (u < 2 || u > 15 || v < 1 || v > 10) return rgb("#1f5f58");
  return Math.abs(v - (10 - Math.min(u - 2, 15 - u))) < 1 ? CORAL.colour : PAPER;
}

const WINDOW_BAR = { w: 64, h: 31, d: 15 } as const;
/** A narrow wooden bar for people who sit and look out. It is open below, so it hides little of them. */
function windowBar(colour: Rgb): ArtGrid {
  const { w, h, d } = WINDOW_BAR, grid = new ArtGrid(w, h, d), dark = tone(colour, 0.72);
  for (const x of [2, w / 2 - 2, w - 6]) grid.box(x, 0, 3, 4, h - 4, 3, dark).box(x, 0, d - 5, 4, h - 4, 3, dark);
  return grid.box(2, 8, 4, w - 4, 2, 2, METAL).box(0, h - 4, 0, w, 4, d, wood(colour, 5)).box(0, h - 4, 0, w, 1, d, dark);
}

const SHEET = { w: 50, d: 32 } as const, HALF = { x: 25, y: 16 } as const;
type Sheet = (sheet: Painting) => void;
/** A torn old map: an island, a dotted way and a red cross. */
const treasureMap: Sheet = (sheet) => {
  const paper = rgb("#ecc98a"), sea = rgb("#3f9fcf"), red = rgb("#c2331f");
  sheet.fill(tone(paper, 0.72)).rect(1, 1, SHEET.w - 2, SHEET.d - 2, paper).rect(4, 4, SHEET.w - 8, SHEET.d - 8, sea);
  sheet.disc(20, 17, 14, rgb("#f3dfa6"), 10).disc(33, 14, 10, rgb("#f3dfa6"), 8).disc(18, 18, 10.5, LEAVES[1]!, 7).disc(32, 14, 7, LEAVES[1]!, 5).disc(14, 20, 4, tone(LEAVES[0]!, 0.8), 3);
  for (const [x, y] of [[10, 12], [15, 10], [20, 12], [24, 15], [28, 18]] as const) sheet.rect(x, y, 3, 2, INK);
  sheet.line(32, 10, 39, 17, red, 3).line(39, 10, 32, 17, red, 3);
};
/** A blue sheet with a white rocket. */
const rocketPlan: Sheet = (sheet) => {
  const line = rgb("#eaf4ff");
  sheet.fill(rgb("#1f4a94")).rect(2, 2, SHEET.w - 4, SHEET.d - 4, line).rect(3, 3, SHEET.w - 6, SHEET.d - 6, rgb("#2b62b8"));
  sheet.polygon([[12, 10], [33, 10], [43, 16], [33, 22], [12, 22]], line).polygon([[6, 5], [12, 10], [19, 10]], CORAL.colour).polygon([[6, 27], [12, 22], [19, 22]], CORAL.colour).polygon([[35, 11], [43, 16], [35, 21]], CORAL.colour);
  sheet.disc(27, HALF.y, 3.6, NAVY.colour).disc(27, HALF.y, 2.2, rgb("#8fdcff")).rect(7, 14, 5, 4, MUSTARD.colour);
};
/** A sheet with thick bars and a round chart. */
const chartSheet: Sheet = (sheet) => {
  sheet.fill(tone(PAPER, 0.8)).rect(1, 1, SHEET.w - 2, SHEET.d - 2, PAPER).rect(4, 4, 24, 2, INK).rect(4, 4, 2, 24, INK);
  [[8, 8, TEAL.colour], [13, 13, MUSTARD.colour], [18, 11, NAVY.colour], [23, 19, CORAL.colour]].forEach(([x, tall, colour]) => sheet.rect(x!, 6, 4, tall!, colour!));
  sheet.disc(38, 17, 8.5, TEAL.colour).where((x, y) => x >= 38 && y >= 17 && Math.hypot(x + 0.5 - 38, y + 0.5 - 17) <= 8.5, CORAL.colour).where((x, y) => x >= 38 && y < 17 && Math.hypot(x + 0.5 - 38, y + 0.5 - 17) <= 8.5, MUSTARD.colour);
};
function flatSheet(draw: Sheet): ArtGrid {
  const sheet = new Painting(SHEET.w, SHEET.d);
  draw(sheet);
  return new ArtGrid(SHEET.w, 1, SHEET.d).box(0, 0, 0, SHEET.w, 1, SHEET.d, (x, _y, z) => sheet.at(x, SHEET.d - 1 - z));
}

/** A tray of sand from a dig: a big bone, a coiled shell, a brush and a small spade. Under 1.5 m, or the 2D view takes it for a platform to stand on. */
function fossilTray(): ArtGrid {
  const w = 46, d = 30, bone = rgb("#fffaf0"), shell = rgb("#a5693d"), grid = new ArtGrid(w, 5, d);
  grid.box(0, 0, 0, w, 4, d, wood(WALNUT.colour, 7)).box(2, 2, 2, w - 4, 2, d - 4, rgb("#dcb673"));
  grid.box(8, 4, 8, 15, 1, 5, bone);
  for (const [x, z] of [[7.5, 8], [7.5, 13], [24, 8], [24, 13]] as const) grid.cylinder(x, 4, z, 3.2, 1, bone);
  grid.cylinder(35, 3, 12, 7.5, 2, (x, _y, z) => { const r = Math.hypot(x + 0.5 - 35, z + 0.5 - 12), turn = Math.atan2(z + 0.5 - 12, x + 0.5 - 35) / (2 * Math.PI); return (r / 3 + turn + 4) % 1 < 0.42 ? tone(shell, 0.6) : tone(shell, 1.25); });
  grid.box(5, 4, 21, 11, 1, 3, CORAL.colour).box(16, 4, 20, 3, 1, 5, METAL).box(19, 4, 20, 5, 1, 5, HONEY.colour);
  return grid.box(28, 4, 23, 8, 1, 2, TEAL.colour).box(36, 4, 21, 6, 1, 6, METAL);
}

const sheetModel = (id: string, name: LocalText, search: readonly string[], draw: Sheet): ArtModelDef => single({ model: `table-${id}`, name, category: "tabletop", search: ["paper", "table", "กระดาษ", ...search], size: [SHEET.w, 1, SHEET.d], small: true, build: () => flatSheet(draw) });

export const VILLAGE_TABLE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([TEAL, CORAL, NAVY], (finish) => ({ model: "parcel-belt", name: { en: "Parcel belt", th: "สายพานพัสดุ" }, category: "office", search: ["post", "parcel", "conveyor", "ไปรษณีย์", "พัสดุ"], size: [BELT.w, BELT.h, BELT.d], solid: true, build: () => parcelBelt(finish.colour) })),
  ...inFinishes([HONEY, WALNUT, BIRCH], (finish) => ({ model: "window-bar", name: { en: "Bar at a window", th: "เคาน์เตอร์ริมหน้าต่าง" }, category: "kitchen", search: ["bar", "cafe", "table", "คาเฟ่", "โต๊ะ"], size: [WINDOW_BAR.w, WINDOW_BAR.h, WINDOW_BAR.d], solid: true, top: WINDOW_BAR.h, build: () => windowBar(finish.colour) })),
  sheetModel("treasure-map", { en: "Treasure map", th: "แผนที่ขุมทรัพย์" }, ["map", "island", "แผนที่"], treasureMap),
  sheetModel("rocket-plan", { en: "Drawing of a rocket", th: "แบบแปลนจรวด" }, ["plan", "blueprint", "space", "จรวด"], rocketPlan),
  sheetModel("charts", { en: "Sheet with charts", th: "แผ่นกราฟ" }, ["chart", "report", "กราฟ"], chartSheet),
  single({ model: "table-fossils", name: { en: "Tray with fossils", th: "ถาดฟอสซิล" }, category: "tabletop", search: ["bone", "dinosaur", "กระดูก", "ไดโนเสาร์"], size: [46, 5, 30], small: true, build: fossilTray }),
];
