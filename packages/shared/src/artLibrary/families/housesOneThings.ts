import type { Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, LAMP_LIGHT, METAL, MUSTARD, NAVY, ROSE, TEAL, rgb, tone } from "../materials.js";
import { bark, FRESH_GREEN, GREEN, leafClump } from "./gardenParts.js";
import { BRASS_DARK, BRASS_LIGHT, STONE_LIGHT } from "./housesOneParts.js";

// Seats of a Thai office, and the signs of brass and steel that stand in front of three of the houses.

const RATTAN = rgb("#f0cd8c"), SEAT = 14;
/** Woven cane, light and dark in turn. */
const cane: ArtPaint = (x, y) => ((x >> 1) + (y >> 1)) % 2 ? RATTAN : tone(RATTAN, 0.82);
/** An armchair of bamboo for the desk: a high woven back, arms to push oneself up, and a thick cushion. */
function rattanChair(cushion: Rgb): ArtGrid {
  const w = 26, d = 25, grid = new ArtGrid(w, 38, d, 0.94), pole = tone(HONEY.colour, 1.12), knot: ArtPaint = (_x, y) => (y % 9 === 0 ? tone(pole, 0.72) : pole);
  for (const x of [1, w - 4]) grid.box(x, 0, 2, 3, 33, 3, knot).box(x, 0, d - 4, 3, 22, 3, knot).box(x, 21, 3, 3, 3, d - 4, tone(pole, 1.12));
  grid.box(2, 8, 3, w - 4, 3, d - 5, tone(pole, 0.86)).softBox(3, 10, 5, w - 6, 5, d - 7, 2, (_x, _y, z, u) => (u < 1 || u > w - 8 || z > d - 4 ? tone(cushion, 0.82) : cushion));
  grid.roundTop(2, 13, 1, w - 4, 21, 3, 1, cane).softBox(1, 33, 1, w - 2, 5, 4, 2, tone(pole, 1.1)).softBox(6, 17, 4, w - 12, 12, 3, 2, cushion);
  return grid;
}

/** A triangular cushion to lean on, with a thin mattress in front: a seat on the floor that holds the back. */
function floorSeat(cloth: Rgb): ArtGrid {
  const w = 36, d = 46, grid = new ArtGrid(w, 22, d, 0.94), gold = BRASS_LIGHT, SOFT = 7, back = 17;
  for (let i = 0; i < 3; i += 1) grid.softBox(1, 0, 13 + i * 11, w - 2, SOFT, 11, 2, (x) => (x < 4 || x > w - 5 ? gold : i % 2 ? tone(cloth, 1.12) : cloth));
  for (let v = 0; v < 22; v += 1) grid.box(3, v, 0, w - 6, 1, Math.max(3, Math.round(back * (1 - (v / 22) ** 1.2))), (x, y) => (x < 6 || x > w - 7 || y > 19 ? gold : Math.abs(x - 17.5) + Math.abs(y - 12) < 5 ? CREAM.colour : tone(cloth, 0.84)));
  return grid;
}

const glow = ART_EFFECT.glow, PLINTH = 12, S = 58;
/** The base of a sculpture: stone, a plate of brass and a low lamp on each side. */
function plinth(high: number, deep = 24): ArtGrid {
  const grid = new ArtGrid(S, high, deep, 0.92), c = S / 2;
  return grid.box(c - 22, 0, 2, 44, 4, deep - 4, tone(STONE_LIGHT, 0.8)).box(c - 18, 4, 4, 36, PLINTH - 4, deep - 8, (x, y) => (y === PLINTH - 1 ? tone(STONE_LIGHT, 1.1) : x % 12 === 0 ? tone(STONE_LIGHT, 0.86) : STONE_LIGHT)).box(c - 8, 5, deep - 4, 16, 4, 1, BRASS_LIGHT)
    .box(c - 22, 4, deep - 6, 4, 4, 4, LAMP_LIGHT, glow).box(c + 18, 4, deep - 6, 4, 4, 4, LAMP_LIGHT, glow);
}
/** Two cog wheels that turn each other. */
function gears(colour: Rgb): ArtGrid {
  const grid = plinth(80);
  const wheel = (cx: number, cy: number, r: number, teeth: number, z: number, paint: Rgb, turn: number) => grid.shape(0, PLINTH, z, S, 80 - PLINTH, 8, (u, v) => { const dx = u + 0.5 - cx, dy = (v + PLINTH + 0.5 - cy) * 0.76, away = Math.hypot(dx, dy), tooth = Math.cos(Math.atan2(dy, dx) * teeth + turn) > 0; return away < (tooth ? r : r * 0.8) && away > r * 0.27; }, (x, y) => { const away = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 0.76); return away < r * 0.42 ? tone(paint, 0.62) : away > r * 0.62 ? paint : tone(paint, 1.2); });
  wheel(22, 40, 20, 9, 6, colour, 0); wheel(44, 63, 13, 7, 9, tone(METAL, 1.1), 0.6);
  return grid;
}
/** Two eighth notes as high as a person. */
function notes(colour: Rgb): ArtGrid {
  const grid = plinth(80), light = tone(colour, 1.25);
  for (const x of [8, 34]) grid.softBox(x, PLINTH, 5, 17, 14, 13, 5, colour).box(x + 12, PLINTH + 8, 9, 5, 52, 5, colour).box(x + 3, PLINTH + 10, 17, 5, 2, 1, light);
  return grid.box(20, 66, 8, 31, 12, 7, (_x, y) => (y > 74 ? light : colour)).box(20, 78, 8, 31, 2, 7, light);
}
/** Rings of brass around a small world: people used it to find the hours and the stars. */
function rings(colour: Rgb): ArtGrid {
  const grid = plinth(82, 40), cy = 50, cz = 20, c = S / 2, R = 27, even = (n: number) => Math.floor(n / 2) * 2 + 1;
  grid.cylinder(c, PLINTH, cz, 7, 6, BRASS_DARK, 0, 4).box(c - 2, PLINTH, cz - 2, 4, 12, 4, BRASS_DARK);
  const band = (inside: (dx: number, dy: number, dz: number) => number, wide: (dx: number, dy: number, dz: number) => number, paint: Rgb) => grid.shape(0, PLINTH + 2, 0, S, 82 - PLINTH - 2, 40, (u, v, t) => { const dx = even(u) - c, dy = (even(v) + PLINTH + 2 - cy) * 0.87, dz = (even(t) - cz) * 1.5, away = inside(dx, dy, dz); return away <= R && away > R - 4 && Math.abs(wide(dx, dy, dz)) < 3; }, paint);
  band((dx, dy) => Math.hypot(dx, dy), (_dx, _dy, dz) => dz * 0.7, BRASS_LIGHT);
  band((dx, _dy, dz) => Math.hypot(dx, dz), (_dx, dy) => dy, BRASS_DARK);
  band((dx, dy, dz) => Math.hypot(dx, dy, dz), (dx, dy) => (dy - dx * 0.75) * 0.8, tone(BRASS_LIGHT, 0.9));
  return grid.ball(c, cy, cz, 9, 9, 8, (x, y) => (Math.floor(x / 5) % 2 && y % 8 > 2 ? rgb("#4fae62") : colour));
}
/** An owl that somebody cut from the trunk of an old tree. */
function carvedOwl(): ArtGrid {
  const w = 46, d = 34, grid = new ArtGrid(w, 68, d, 0.92), c = w / 2, cz = 16, body = rgb("#8a5530"), light = rgb("#e6bd83");
  grid.cylinder(c, 0, cz, 14, 12, bark(tone(body, 0.8)), 0, 12.4).cylinder(c, 12, cz, 13, 44, (_x, y) => (y % 9 < 2 ? tone(body, 0.84) : body), 0, 11.4);
  // Belly with feathers, wings, eyes, beak and ears.
  grid.shape(c - 9, 15, cz + 8, 18, 24, 6, (u, v) => Math.hypot((u - 8.5) / 9, (v - 11.5) / 12) < 1, (_x, y, _z, u) => ((u + (Math.floor(y / 5) % 2) * 3) % 6 < 2 && y % 5 < 3 ? tone(light, 0.66) : light));
  for (const side of [-1, 1]) {
    grid.softBox(c + side * 13 - 4, 16, cz - 7, 8, 30, 16, 3, tone(body, 0.72)).shape(c + side * 6 - 6.5, 42, cz + 9, 13, 16, 5, (u, v) => Math.hypot((u - 6) / 6.5, (v - 7.5) / 8) < 1, light).shape(c + side * 6 - 3.5, 46, cz + 13, 7, 9, 2, (u, v) => Math.hypot((u - 3) / 3.6, (v - 4) / 4.6) < 1, rgb("#2a1c14"));
    grid.box(c + side * 6 - (side > 0 ? 0 : 2), 51, cz + 14, 2, 3, 1, rgb("#ffffff"));
    for (let v = 0; v < 12; v += 1) grid.box(c + side * 9 - 5 + v * 0.35 * (side > 0 ? 1 : 0), 56 + v, cz - 4, Math.max(2, 10 - v * 0.7), 1, 8, tone(body, 0.8));
  }
  grid.box(c - 2, 40, cz + 13, 4, 6, 4, rgb("#f0a01c")).box(c - 11, 56, cz - 9, 22, 3, 18, tone(body, 0.9));
  leafClump(grid, 9, 4, 27, 8, 4, 6, GREEN); leafClump(grid, 38, 3, 28, 7, 3, 5, FRESH_GREEN);
  return grid;
}

type Sign = { id: string; name: LocalText; search: readonly string[]; size: readonly [number, number, number]; finishes: readonly { id: string; name: LocalText; swatch: Rgb; colour: Rgb }[]; build(colour: Rgb): ArtGrid };
const metal = (id: string, en: string, th: string, hex: string) => ({ id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex) });
const BRASS = metal("brass", "brass", "ทองเหลือง", "#f2b632"), COPPER = metal("copper", "copper", "ทองแดง", "#d9662b"), OCEAN = metal("blue", "blue", "น้ำเงิน", "#3b7be0");
const SIGNS: readonly Sign[] = [
  { id: "gears", name: { en: "Sculpture, cog wheels", th: "ประติมากรรมเฟือง" }, search: ["gear", "workshop", "เฟือง"], size: [S, 80, 24], finishes: [COPPER, BRASS], build: gears },
  { id: "notes", name: { en: "Sculpture, music notes", th: "ประติมากรรมโน้ตดนตรี" }, search: ["music", "ดนตรี"], size: [S, 80, 24], finishes: [BRASS], build: notes },
  { id: "rings", name: { en: "Sculpture, rings of the sky", th: "ประติมากรรมวงแหวนฟ้า" }, search: ["armillary", "globe", "ลูกโลก"], size: [S, 82, 40], finishes: [OCEAN], build: rings },
];
const THAI_SEAT = ["thai", "ไทย", "ที่นั่ง"] as const, COLOURS = [TEAL, CORAL, MUSTARD, ROSE, NAVY] as const;
export const HOUSES_ONE_THINGS: readonly ArtModelDef[] = [
  ...inFinishes(COLOURS, ({ colour }) => ({ model: "chair-rattan", name: { en: "Rattan armchair", th: "เก้าอี้หวายมีพนัก" }, category: "seating", search: ["bamboo", "chair", "หวาย", ...THAI_SEAT], size: [26, 38, 25], solid: true, seat: SEAT, build: () => rattanChair(colour) })),
  ...inFinishes(COLOURS, ({ colour }) => ({ model: "seat-khwan", name: { en: "Triangular Thai cushion", th: "หมอนขวานพร้อมเบาะ" }, category: "seating", search: ["cushion", "floor", "หมอนขวาน", ...THAI_SEAT], size: [36, 22, 46], solid: true, seat: 7, build: () => floorSeat(colour) })),
  ...SIGNS.flatMap(({ id, name, search, size, finishes, build }) => inFinishes(finishes, ({ colour }) => ({ model: `sculpture-${id}`, name, category: "outdoor", search: ["statue", "art", "ประติมากรรม", ...search], size, solid: true, light: { radiusM: 1.6, colour: rgb("#ffd98a") }, build: () => build(colour) }))),
  ...inFinishes([metal("walnut", "walnut", "ไม้วอลนัต", "#8a5530")], () => ({ model: "sculpture-owl", name: { en: "Owl carved from a trunk", th: "นกฮูกแกะสลัก" }, category: "outdoor", search: ["statue", "forest", "นกฮูก"], size: [46, 68, 34], solid: true, build: carvedOwl })),
];
