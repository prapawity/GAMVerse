/** Plants, trees, flowers and outdoor/street families. */
import { VOXEL_ANIM as A, voxelNoise as n } from "./voxelGrid.js";
import { DARK, METALS, WARM_LIGHT, WOODS, grain, pick, variants, type Palette } from "./kit.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";
import type { VoxelGrid } from "./voxelGrid.js";

const FOLIAGE: readonly Palette[] = [
  { id: "green", name: "green", main: "#4aa84d", dark: "#357a38", light: "#5fc25a", accent: "#3e8e41" },
  { id: "lime", name: "lime", main: "#8cc84b", dark: "#6a9e35", light: "#a8dc66", accent: "#7ab83f" },
  { id: "autumn", name: "autumn", main: "#e0703a", dark: "#b8542a", light: "#f2a14e", accent: "#d94f4f" },
  { id: "pink", name: "blossom", main: "#f0a0b0", dark: "#d9798b", light: "#fcd0da", accent: "#ffffff" },
  { id: "deep", name: "deep green", main: "#2f6b3a", dark: "#1f4f2a", light: "#3e8a4a", accent: "#4aa84d" },
  { id: "teal", name: "alien teal", main: "#2fbfae", dark: "#1d8a7e", light: "#6fe3d4", accent: "#c27bdc" },
];
const POTS: readonly Palette[] = [
  { id: "terracotta", name: "terracotta", main: "#d9794d", dark: "#b55e38", light: "#e8946a", accent: "#5b3a26" },
  { id: "white", name: "white pot", main: "#eceae4", dark: "#c9c6bd", light: "#ffffff", accent: "#5b3a26" },
  { id: "black", name: "black pot", main: "#33363d", dark: "#22252a", light: "#4a4e57", accent: "#5b3a26" },
  { id: "blue", name: "blue pot", main: "#3f74c9", dark: "#2f5ea8", light: "#5a8ee0", accent: "#5b3a26" },
];
const leafy = (f: Palette) => (x: number, y: number, z: number) => [f.main, f.dark, f.light, f.accent][Math.floor(n(z, x, y) * 4)]!;

function pot(g: VoxelGrid, cx: number, r: number, h: number, p: Palette) {
  g.cylinder(cx, 0, cx, r, h, (_x, y) => (y === h - 1 ? p.light : p.main)).cylinder(cx, h - 1, cx, r - 1, 1, p.accent);
}

const trees = variants("tree", "Tree", "Plants",
  [{ id: "round", name: "round", h: 40 }, { id: "tall", name: "tall", h: 56 }, { id: "pine", name: "pine", h: 52 }, { id: "bush", name: "bush", h: 14 }, { id: "palm", name: "palm", h: 50 }],
  FOLIAGE, (shape, f) => ({ size: [24, shape.h, 24], collision: true, build: (g) => {
    const c = 11.5, trunk = "#7a4c30";
    if (shape.id === "bush") { g.box(0, 0, 0, 24, 14, 24, (x, y, z) => (((x - c) / 11) ** 2 + ((y - 4) / 10) ** 2 + ((z - c) / 11) ** 2 < 1 - n(x, y, z) * 0.15 ? leafy(f)(x, y, z) : null), A.sway); return; }
    if (shape.id === "pine") { g.box(10, 0, 10, 14, 10, 14, trunk); for (let y = 8; y < shape.h; y += 1) { const r = (shape.h - y) * 0.27 + (y % 6 < 2 ? 1 : 0); g.cylinder(12, y, 12, r, 1, leafy(f), A.sway); } return; }
    if (shape.id === "palm") { g.box(11, 0, 11, 13, shape.h - 6, 13, (_x, y) => (y % 3 ? "#9b6a40" : "#7a4c30"));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) for (let i = 0; i < 10; i += 1) g.box(12 + dx * i, shape.h - 6 - Math.floor(i * i / 16), 12 + dz * i, 13 + dx * i, shape.h - 4 - Math.floor(i * i / 16), 13 + dz * i, leafy(f), A.sway);
      return; }
    const crown = shape.id === "tall" ? 9 : 11, cy = shape.h - crown - 1;
    g.box(10, 0, 10, 14, cy, 14, (_x, y) => (y % 4 ? trunk : "#6a4028")).box(8, 0, 11, 10, 2, 13, trunk).box(14, 0, 11, 16, 2, 13, trunk);
    g.box(0, cy - crown, 0, 24, shape.h, 24, (x, y, z) => (((x - c) / 11.5) ** 2 + ((y - cy) / (crown + 1)) ** 2 + ((z - c) / 11.5) ** 2 < 1 - n(x, y, z) * 0.18 ? leafy(f)(x, y, z) : null), A.sway);
  } }));

const potted = variants("potted", "Potted plant", "Plants",
  [{ id: "fern", name: "fern" }, { id: "snake", name: "snake plant" }, { id: "monstera", name: "monstera" }, { id: "cactus", name: "cactus" }, { id: "flower", name: "flowers" }, { id: "ficus", name: "ficus" }],
  POTS, (shape, p) => ({ size: [10, shape.id === "ficus" ? 26 : 16, 10], collision: true, build: (g) => {
    pot(g, 5, 4, 6, p);
    if (shape.id === "fern") g.box(0, 6, 0, 10, 14, 10, (x, y, z) => ((Math.abs(x - 4.5) + Math.abs(z - 4.5)) < (14 - y) * 0.9 && n(x, y, z) > 0.25 ? leafy(FOLIAGE[0]!)(x, y, z) : null), A.sway);
    if (shape.id === "snake") for (const [x, z, h] of [[3, 4, 15], [5, 5, 16], [6, 3, 13], [4, 6, 12]] as const) g.box(x, 6, z, x + 1, h, z + 1, (_x, y) => (y % 3 ? "#3e8e41" : "#c9d86a"), A.sway);
    if (shape.id === "monstera") g.box(0, 7, 0, 10, 16, 10, (x, y, z) => (n(x, y, z) > 0.45 && ((x - 4.5) ** 2 + (z - 4.5) ** 2) < (y - 4) * 2.5 ? "#2f8a4a" : null), A.sway).box(4, 6, 4, 6, 11, 6, "#3e8e41");
    if (shape.id === "cactus") g.box(4, 6, 4, 6, 15, 6, "#4f9a4a").box(2, 9, 4, 4, 10, 6, "#4f9a4a").box(2, 10, 4, 3, 13, 6, "#4f9a4a").box(6, 11, 4, 8, 12, 6, "#4f9a4a").box(7, 12, 4, 8, 14, 6, "#4f9a4a").set(5, 15, 5, "#f0a0b0");
    if (shape.id === "flower") { g.box(1, 6, 1, 9, 9, 9, (x, y, z) => (n(x, y, z) > 0.3 ? "#4aa84d" : null)); for (const [x, z, c] of [[2, 2, "#f2c14e"], [6, 3, "#ef7b6b"], [3, 6, "#c27bdc"], [7, 7, "#ffffff"]] as const) g.box(x, 9, z, x + 2, 11, z + 2, c, A.sway); }
    if (shape.id === "ficus") g.box(4, 6, 4, 6, 16, 6, "#7a4c30").blob(5, 19, 5, 5, 6, 5, leafy(FOLIAGE[0]!), A.sway);
  } }));

const planters = variants("planter", "Planter box", "Plants", [{ id: "long", name: "long", w: 32 }, { id: "square", name: "square", w: 14 }], [...WOODS.slice(0, 3), ...METALS.slice(0, 2)],
  (shape, p) => ({ size: [shape.w, 14, 12], collision: true, build: (g) => {
    g.box(0, 0, 0, shape.w, 7, 12, grain(p)).box(1, 6, 1, shape.w - 1, 7, 11, "#5b3a26");
    g.box(1, 7, 1, shape.w - 1, 14, 11, (x, y, z) => (n(x, y, z) > 0.35 + (y - 7) * 0.08 ? leafy(FOLIAGE[(x >> 3) % 2]!)(x, y, z) : null), A.sway);
    for (let x = 3; x < shape.w - 2; x += 5) g.set(x, 11, 6, pick(["#f2c14e", "#ef7b6b", "#ffffff"], x, 0, 0));
  } }));

const flowers = variants("flower-bed", "Flower bed", "Plants", [{ id: "mixed", name: "mixed" }, { id: "tulips", name: "tulips" }], FOLIAGE.slice(0, 3),
  (shape, f) => ({ size: [16, 6, 16], collision: false, build: (g) => {
    g.box(0, 0, 0, 16, 1, 16, "#6b4a32").box(0, 1, 0, 16, 4, 16, (x, y, z) => (n(x, y, z) > 0.55 ? f.main : null), A.sway);
    for (let x = 1; x < 15; x += 3) for (let z = 1; z < 15; z += 3) g.box(x, 3, z, x + 1, 6, z + 1, shape.id === "tulips" ? ["#d94f4f", "#f2c14e", "#f0a0b0"][(x + z) % 3]! : pick(["#ffffff", "#c27bdc", "#f2c14e", "#ef7b6b"], x, 1, z), A.sway);
  } }));

const benches = variants("bench", "Park bench", "Outdoor", [{ id: "slat", name: "slatted", w: 28 }, { id: "backless", name: "backless", w: 24 }], [...WOODS.slice(0, 4), ...METALS.slice(0, 2)],
  (shape, p) => ({ size: [shape.w, shape.id === "slat" ? 15 : 8, 10], collision: true, seat: 7, build: (g) => {
    for (const x of [1, shape.w - 3]) g.box(x, 0, 1, x + 2, 7, 9, DARK);
    for (const z of [1, 4, 7]) g.box(0, 7, z, shape.w, 8, z + 2, grain(p));
    if (shape.id === "slat") { for (const x of [1, shape.w - 3]) g.box(x, 8, 0, x + 2, 15, 1, DARK); for (const y of [10, 13]) g.box(0, y, 0, shape.w, y + 2, 1, grain(p)); }
  } }));

const street = variants("street", "Street item", "Outdoor",
  [{ id: "lamp", name: "street lamp" }, { id: "bin", name: "bin" }, { id: "bollard", name: "bollard" }, { id: "hydrant", name: "hydrant" }, { id: "bike-rack", name: "bike rack" }, { id: "mailbox", name: "mailbox" }, { id: "sign", name: "signpost" }, { id: "vending", name: "vending machine" }],
  METALS, (shape, p) => {
    const size: Record<string, [number, number, number]> = { lamp: [8, 64, 8], bin: [10, 16, 10], bollard: [4, 14, 4], hydrant: [8, 14, 8], "bike-rack": [24, 12, 6], mailbox: [8, 20, 8], sign: [16, 40, 4], vending: [16, 30, 12] };
    return { size: size[shape.id]!, collision: shape.id !== "sign", build: (g) => {
      if (shape.id === "lamp") g.box(3, 0, 3, 5, 58, 5, p.dark).box(2, 0, 2, 6, 3, 6, p.dark).box(1, 58, 1, 7, 60, 7, p.main).box(2, 56, 2, 6, 58, 6, WARM_LIGHT, A.glow).box(3, 60, 3, 5, 64, 5, p.main);
      if (shape.id === "bin") g.cylinder(5, 0, 5, 5, 14, (_x, y) => (y % 4 === 0 ? p.dark : p.main)).cylinder(5, 14, 5, 5, 2, p.dark).clear(3, 15, 3, 7, 16, 7);
      if (shape.id === "bollard") g.box(0, 0, 0, 4, 14, 4, p.main).box(0, 10, 0, 4, 11, 4, "#f2c14e").box(1, 14, 1, 3, 14, 3, p.dark);
      if (shape.id === "hydrant") g.cylinder(4, 0, 4, 3, 11, "#d94f4f").cylinder(4, 11, 4, 2, 3, "#a83838").box(0, 6, 3, 8, 8, 5, "#a83838");
      if (shape.id === "bike-rack") for (let x = 1; x < 24; x += 6) g.box(x, 0, 2, x + 1, 12, 4, p.main).box(x, 11, 2, x + 4, 12, 4, p.main).box(x + 3, 0, 2, x + 4, 12, 4, p.main);
      if (shape.id === "mailbox") g.box(3, 0, 3, 5, 12, 5, p.dark).box(0, 12, 0, 8, 20, 8, "#3f74c9").box(2, 16, 8, 6, 17, 8, DARK).set(7, 18, 2, "#d94f4f");
      if (shape.id === "sign") g.box(7, 0, 1, 9, 40, 3, p.dark).box(0, 30, 1, 16, 38, 2, "#2f8a4a").box(2, 33, 2, 14, 34, 2, "#ffffff").box(0, 22, 1, 12, 28, 2, "#3f74c9").box(2, 24, 2, 10, 25, 2, "#ffffff");
      if (shape.id === "vending") { g.box(0, 0, 0, 16, 30, 12, p.main).box(1, 8, 12, 11, 28, 12, "#cfeaf5", A.glow); for (let y = 10; y < 27; y += 4) for (let x = 2; x < 10; x += 2) g.box(x, y, 11, x + 1, y + 2, 12, pick(["#d94f4f", "#3f74c9", "#f2c14e", "#4aa36c"], x, y, 0)); g.box(12, 18, 12, 15, 24, 12, DARK).box(12, 20, 12, 15, 21, 12, "#4aa36c", A.blink).box(1, 2, 12, 11, 6, 12, DARK); }
    } };
  });

const fountains = variants("fountain", "Fountain", "Outdoor", [{ id: "round", name: "round" }, { id: "tiered", name: "tiered" }], [METALS[0]!, WOODS[2]!, { id: "stone", name: "stone", main: "#b9b4a8", dark: "#8f8a7f", light: "#d6d2c8", accent: "#6fd0f0" }],
  (shape, p) => ({ size: [32, shape.id === "tiered" ? 26 : 12, 32], collision: true, build: (g) => {
    g.cylinder(16, 0, 16, 16, 5, p.main).cylinder(16, 1, 16, 14.5, 4, "#4fb8e0", A.glow).cylinder(16, 5, 16, 16, 1, p.light).clear(2, 5, 2, 30, 6, 30).cylinder(16, 5, 16, 16, 1, (x, _y, z) => (((x - 15.5) ** 2 + (z - 15.5) ** 2) > 14.5 ** 2 ? p.light : null));
    g.cylinder(16, 5, 16, 2, shape.id === "tiered" ? 18 : 6, p.dark);
    if (shape.id === "tiered") g.cylinder(16, 14, 16, 7, 2, p.main).cylinder(16, 15, 16, 6, 1, "#4fb8e0", A.glow);
    g.box(15, shape.id === "tiered" ? 23 : 11, 15, 17, shape.id === "tiered" ? 26 : 12, 17, "#bfe7f5", A.steam);
  } }));

const picnic = variants("picnic-table", "Picnic table", "Outdoor", [{ id: "classic", name: "classic" }], WOODS.slice(0, 4),
  (_s, p) => ({ size: [28, 12, 24], collision: true, surface: true, build: (g) => {
    g.box(0, 11, 6, 28, 12, 18, grain(p)).box(0, 6, 0, 28, 7, 4, grain(p)).box(0, 6, 20, 28, 7, 24, grain(p));
    for (const x of [3, 23]) g.box(x, 0, 2, x + 2, 11, 22, (_x, y, z) => (Math.abs(z - 11.5) < 2 + (11 - y) * 0.8 && Math.abs(z - 11.5) > (11 - y) * 0.8 - 2 ? p.dark : null));
  } }));

const umbrellas = variants("umbrella", "Patio umbrella", "Outdoor", [{ id: "striped", name: "striped" }, { id: "plain", name: "plain" }], [{ id: "red", name: "red", main: "#d94f4f", dark: "#a83838", light: "#ffffff", accent: "#fff" }, { id: "teal", name: "teal", main: "#2fa596", dark: "#1d7a6e", light: "#ffffff", accent: "#fff" }, { id: "yellow", name: "yellow", main: "#f2c14e", dark: "#c99a2e", light: "#ffffff", accent: "#fff" }],
  (shape, p) => ({ size: [32, 40, 32], collision: false, build: (g) => {
    g.box(15, 0, 15, 17, 38, 17, "#eceae4").cylinder(16, 0, 16, 4, 1, DARK);
    for (let y = 30; y < 38; y += 1) g.cylinder(16, y, 16, (38 - y) * 2, 1, (x, _y, z) => (shape.id === "striped" && Math.floor((Math.atan2(z - 16, x - 16) + Math.PI) / (Math.PI / 4)) % 2 ? p.light : p.main), A.sway);
  } }));

const foodCarts = variants("food-cart", "Food cart", "Outdoor", [{ id: "market", name: "market" }], [
  { id: "red", name: "red", main: "#d86650", dark: "#a54b40", light: "#fff2da", accent: "#e8bb67" },
  { id: "teal", name: "teal", main: "#56a99d", dark: "#337e78", light: "#fff2da", accent: "#e8bb67" },
], (_shape, p) => ({ size: [32, 32, 20], collision: true, build: (g) => {
  g.box(2, 3, 2, 30, 17, 18, p.main).box(2, 16, 1, 30, 18, 19, p.light);
  for (const x of [5, 25]) for (const z of [1, 17]) g.box(x, 0, z, x + 3, 5, z + 3, DARK);
  for (const x of [3, 27]) g.box(x, 18, 3, x + 2, 29, 5, p.dark);
  g.box(0, 28, 1, 32, 31, 19, p.light);
  for (let x = 0; x < 32; x += 8) g.box(x, 28, 1, x + 4, 31, 19, p.main);
  g.box(5, 18, 12, 27, 19, 19, p.accent).box(8, 19, 14, 11, 23, 17, "#f2c14e").box(15, 19, 14, 18, 23, 17, "#7fb77e");
} }));

export const NATURE_FAMILIES: VoxelPropDef[] = [...trees, ...potted, ...planters, ...flowers, ...benches, ...street, ...fountains, ...picnic, ...umbrellas, ...foodCarts];
