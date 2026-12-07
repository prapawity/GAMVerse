/** Bedroom and living-room families. */
import { VOXEL_ANIM as A, voxelNoise as n } from "./voxelGrid.js";
import { DARK, FABRICS, WARM_LIGHT, WOODS, fabric, grain, legs, variants } from "./kit.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

const BLANKETS = ["checked", "striped", "plain", "dotted"] as const;
const blanket = (style: (typeof BLANKETS)[number], a: string, b: string) => (x: number, _y: number, z: number) =>
  style === "checked" ? (((x >> 1) + (z >> 1)) % 2 ? a : b) : style === "striped" ? ((z >> 1) % 2 ? a : b) : style === "dotted" ? (x % 4 === 1 && z % 4 === 1 ? b : a) : a;

const beds = variants("bed", "Bed", "Bedroom",
  [
    { id: "single", name: "single", w: 16, l: 32, head: 14, style: "checked" as const },
    { id: "double", name: "double", w: 26, l: 32, head: 15, style: "striped" as const },
    { id: "low", name: "low platform", w: 24, l: 32, head: 9, style: "plain" as const },
    { id: "kids", name: "kids", w: 14, l: 26, head: 12, style: "dotted" as const },
  ],
  FABRICS.slice(0, 6),
  (shape, p) => ({ size: [shape.w, shape.head, shape.l], collision: true, seat: 8, build: (g) => {
    const wood = { main: "#8a5a3b", dark: "#6a4028", light: "#a8744d", accent: "", id: "", name: "" };
    g.box(0, 0, 0, shape.w, 5, shape.l, grain(wood)).box(0, 0, 0, shape.w, shape.head, 2, grain(wood)).box(1, shape.head - 2, 0, shape.w - 1, shape.head - 1, 2, wood.light);
    g.box(1, 5, 2, shape.w - 1, 8, shape.l - 1, "#f3efe6");
    const pillows = shape.w > 20 ? [[2, shape.w / 2 - 1], [shape.w / 2 + 1, shape.w - 2]] : [[2, shape.w - 2]];
    for (const [a, b] of pillows) g.box(a!, 8, 3, b!, 10, 8, "#ffffff");
    g.box(0, 7, Math.round(shape.l * 0.38), shape.w, 9, shape.l, blanket(shape.style, p.main, p.light)).box(0, 8, Math.round(shape.l * 0.38), shape.w, 9, Math.round(shape.l * 0.38) + 2, "#f6f2ea");
  } }));

const bunk = variants("bunk-bed", "Bunk bed", "Bedroom", [{ id: "metal", name: "metal", c: "#6b737c" }, { id: "wood", name: "wood", c: "#9b6a40" }], FABRICS.slice(0, 4),
  (shape, p) => ({ size: [16, 30, 32], collision: true, seat: 8, build: (g) => {
    for (const [x, z] of [[0, 0], [14, 0], [0, 30], [14, 30]] as const) g.box(x, 0, z, x + 2, 30, z + 2, shape.c);
    for (const y of [3, 17]) { g.box(0, y, 0, 16, y + 2, 32, shape.c).box(1, y + 2, 1, 15, y + 4, 31, "#f3efe6").box(1, y + 4, 12, 15, y + 5, 31, fabric(p)).box(2, y + 4, 2, 14, y + 6, 7, "#ffffff"); }
    g.box(0, 22, 0, 16, 23, 2, shape.c).box(0, 22, 30, 16, 23, 32, shape.c);
    for (let y = 2; y < 28; y += 4) g.box(15, y, 20, 17, y + 1, 26, shape.c);
  } }));

const wardrobes = variants("wardrobe", "Wardrobe", "Bedroom",
  [{ id: "two-door", name: "two-door", w: 16, h: 31 }, { id: "wide", name: "three-door", w: 24, h: 31 }, { id: "short", name: "low", w: 16, h: 20 }],
  WOODS, (shape, p) => ({ size: [shape.w, shape.h, 10], collision: true, build: (g) => {
    g.box(0, 1, 0, shape.w, shape.h - 1, 9, grain(p)).box(0, 0, 1, shape.w, 1, 8, p.dark).box(0, shape.h - 1, 0, shape.w, shape.h, 10, p.dark);
    const doors = shape.w > 20 ? 3 : 2, dw = (shape.w - 2) / doors;
    for (let i = 0; i < doors; i += 1) {
      const x0 = Math.round(1 + i * dw), x1 = Math.round(1 + (i + 1) * dw) - 1;
      g.box(x0, 2, 9, x1, shape.h - 2, 10, (x, y) => ((x + y) % 7 === 0 ? p.light : p.main)).box(i % 2 ? x0 : x1 - 1, Math.round(shape.h / 2) - 2, 9, (i % 2 ? x0 : x1 - 1) + 1, Math.round(shape.h / 2) + 2, 10, p.accent);
    }
  } }));

const dressers = variants("dresser", "Chest of drawers", "Bedroom",
  [{ id: "three", name: "three drawers", w: 14, rows: 3 }, { id: "wide", name: "six drawers", w: 22, rows: 3 }, { id: "tall", name: "five drawers", w: 12, rows: 5 }],
  WOODS, (shape, p) => { const h = shape.rows * 4 + 3; return { size: [shape.w, h, 9], collision: true, surface: true, build: (g) => {
    g.box(0, 1, 0, shape.w, h, 8, grain(p)).box(0, 0, 1, shape.w, 1, 7, p.dark).box(0, h - 1, 0, shape.w, h, 9, p.dark);
    const cols = shape.w > 18 ? 2 : 1;
    for (let r = 0; r < shape.rows; r += 1) for (let c = 0; c < cols; c += 1) {
      const x0 = 1 + c * ((shape.w - 2) / cols), x1 = 1 + (c + 1) * ((shape.w - 2) / cols) - 1, y = 2 + r * 4;
      g.box(Math.round(x0), y, 8, Math.round(x1), y + 3, 9, p.light).box(Math.round((x0 + x1) / 2) - 1, y + 1, 8, Math.round((x0 + x1) / 2) + 1, y + 2, 9, p.accent);
    }
  } }; });

const nightstands = variants("nightstand", "Nightstand", "Bedroom", [{ id: "lamp", name: "with lamp", lamp: true }, { id: "plain", name: "plain", lamp: false }], WOODS,
  (shape, p) => ({ size: [8, shape.lamp ? 16 : 9, 8], collision: true, build: (g) => {
    g.box(0, 1, 0, 8, 9, 7, grain(p)).box(0, 0, 1, 8, 1, 6, p.dark).box(1, 5, 7, 7, 8, 8, p.light).set(4, 6, 7, p.accent).box(0, 8, 0, 8, 9, 8, p.dark);
    if (shape.lamp) g.box(3, 9, 3, 5, 12, 5, DARK).box(1, 12, 1, 7, 16, 7, WARM_LIGHT, A.glow).clear(2, 12, 2, 6, 13, 6);
  } }));

const sofas = variants("sofa", "Sofa", "Living room",
  [{ id: "two", name: "two-seat", w: 32, seats: 2 }, { id: "three", name: "three-seat", w: 46, seats: 3 }, { id: "loveseat", name: "loveseat", w: 26, seats: 2 }],
  FABRICS, (shape, p) => ({ size: [shape.w, 16, 15], collision: true, seat: 8, build: (g) => {
    g.box(0, 1, 0, shape.w, 6, 15, p.main);
    const sw = (shape.w - 4) / shape.seats;
    for (let i = 0; i < shape.seats; i += 1) {
      const x0 = Math.round(2 + i * sw), x1 = Math.round(2 + (i + 1) * sw);
      g.box(x0, 6, 4, x1 - (i < shape.seats - 1 ? 0 : 0), 8, 15, fabric(p)).box(x0 + 1, 8, 4, x1 - 1, 15, 5, p.light);
      g.box(x0, 6, 4, x0 + 1, 8, 15, p.dark);
    }
    g.box(0, 6, 0, shape.w, 16, 4, p.main).box(0, 6, 0, 2, 11, 15, p.dark).box(shape.w - 2, 6, 0, shape.w, 11, 15, p.dark);
    g.box(3, 8, 5, 7, 12, 7, p.accent).box(shape.w - 7, 8, 5, shape.w - 3, 12, 7, p.accent);
    legs(g, 1, 1, shape.w - 1, 14, 1, "#3b2a26");
  } }));

const armchairs = variants("armchair", "Armchair", "Living room", [{ id: "club", name: "club", back: 17 }, { id: "wingback", name: "wingback", back: 21 }], FABRICS,
  (shape, p) => ({ size: [16, shape.back, 15], collision: true, seat: 8, build: (g) => {
    g.box(0, 1, 0, 16, 6, 15, p.main).box(3, 6, 4, 13, 8, 15, fabric(p)).box(0, 6, 0, 16, shape.back, 4, p.main).box(3, 9, 4, 13, shape.back - 2, 5, p.light);
    if (shape.back > 18) g.box(0, 12, 4, 3, shape.back, 7, p.dark).box(13, 12, 4, 16, shape.back, 7, p.dark);
    for (const [x, y] of [[5, 13], [10, 13], [5, 10], [10, 10]] as const) g.set(x, y, 4, p.dark);
    g.box(0, 6, 0, 3, 11, 15, p.dark).box(13, 6, 0, 16, 11, 15, p.dark).box(0, 11, 1, 3, 12, 15, p.light).box(13, 11, 1, 16, 12, 15, p.light);
    legs(g, 1, 1, 15, 14, 1, "#7a4c30");
  } }));

const beanbags = variants("beanbag", "Beanbag", "Living room", [{ id: "round", name: "round", r: 7 }], FABRICS,
  (_shape, p) => ({ size: [15, 10, 15], collision: true, seat: 5, build: (g) => {
    g.blob(7.5, 4, 7.5, 7.5, 5, 7.5, fabric(p)).blob(7.5, 6, 9, 5, 2.5, 5, p.light).clear(0, 9, 0, 15, 10, 15);
  } }));

const ottomans = variants("ottoman", "Ottoman", "Living room", [{ id: "square", name: "square", w: 10 }, { id: "long", name: "bench", w: 20 }], FABRICS,
  (shape, p) => ({ size: [shape.w, 7, 10], collision: true, seat: 7, build: (g) => {
    g.box(0, 1, 0, shape.w, 6, 10, p.main).box(0, 6, 0, shape.w, 7, 10, fabric(p)).box(0, 3, 0, shape.w, 4, 10, p.dark);
    for (let x = 2; x < shape.w - 1; x += 4) g.set(x, 6, 5, p.dark);
    legs(g, 0, 0, shape.w, 10, 1, "#3b2a26");
  } }));

const RUG_STYLES = [{ id: "border", name: "bordered" }, { id: "stripes", name: "striped" }, { id: "round", name: "round" }, { id: "diamond", name: "diamond" }] as const;
const rugs = variants("rug", "Rug", "Living room", RUG_STYLES, FABRICS,
  (shape, p) => ({ size: [32, 1, 24], collision: false, build: (g) => {
    g.box(0, 0, 0, 32, 1, 24, (x, _y, z) => {
      if (shape.id === "round") return ((x - 15.5) / 16) ** 2 + ((z - 11.5) / 12) ** 2 > 1 ? null : ((x - 15.5) / 16) ** 2 + ((z - 11.5) / 12) ** 2 > 0.75 ? p.dark : p.main;
      if (shape.id === "stripes") return (x >> 2) % 2 ? p.main : p.light;
      if (shape.id === "diamond") return (Math.abs(x - 15.5) / 16 + Math.abs(z - 11.5) / 12) % 0.5 < 0.12 ? p.accent : p.main;
      return x < 2 || z < 2 || x > 29 || z > 21 ? p.dark : x === 3 || z === 3 || x === 28 || z === 20 ? p.accent : p.main;
    });
  } }));

const coffeeTables = variants("coffee-table", "Coffee table", "Living room", [{ id: "rect", name: "rectangular", w: 20, d: 12 }, { id: "square", name: "square", w: 14, d: 14 }], WOODS,
  (shape, p) => ({ size: [shape.w, 7, shape.d], collision: true, surface: true, build: (g) => {
    g.box(0, 6, 0, shape.w, 7, shape.d, grain(p)).box(1, 2, 1, shape.w - 1, 3, shape.d - 1, p.dark);
    legs(g, 0, 0, shape.w, shape.d, 6, p.dark);
    g.box(3, 3, 3, 7, 4, 6, "#d94f4f").box(4, 3, 7, 8, 4, 9, "#3f74c9");
  } }));

const tvStands = variants("tv-stand", "TV stand", "Living room", [{ id: "tv", name: "with TV" }], WOODS,
  (_s, p) => ({ size: [28, 22, 8], collision: true, build: (g) => {
    g.box(0, 0, 0, 28, 7, 8, grain(p)).box(1, 1, 8, 13, 6, 8, p.light).box(15, 1, 7, 27, 6, 8, p.dark);
    g.box(12, 7, 3, 16, 8, 6, DARK).box(13, 8, 4, 15, 9, 5, DARK).box(2, 9, 3, 26, 22, 5, DARK);
    g.box(3, 10, 5, 25, 21, 6, (x, y) => (n(x, y, 7) > 0.92 ? "#bdf4ff" : y > 16 ? "#4fc3e8" : "#3aa0d0"), A.glow);
  } }));

export const HOME_FAMILIES: VoxelPropDef[] = [...beds, ...bunk, ...wardrobes, ...dressers, ...nightstands, ...sofas, ...armchairs, ...beanbags, ...ottomans, ...rugs, ...coffeeTables, ...tvStands];
