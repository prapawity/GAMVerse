/** Storage, reception, partitions, music, toys, aquariums and bar families. */
import { VOXEL_ANIM as A, voxelNoise as n } from "./voxelGrid.js";
import { DARK, FABRICS, METALS, SCREEN, WARM_LIGHT, WOODS, fabric, grain, legs, pick, variants } from "./kit.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";

const BOOK_COLOURS = ["#d94f4f", "#3f74c9", "#f2c14e", "#4aa36c", "#9a76d1", "#ef7b6b", "#2fa596", "#f6f2ea"];

const crates = variants("crate", "Crate", "Storage", [{ id: "wood", name: "wooden", s: 10 }, { id: "big", name: "large", s: 14 }, { id: "stack", name: "stacked", s: 10 }], [...WOODS.slice(0, 4), ...METALS.slice(0, 2)],
  (shape, p) => ({ size: [shape.s, shape.id === "stack" ? 20 : shape.s, shape.s], collision: true, build: (g) => {
    const one = (y0: number, x0 = 0) => { const s = shape.s; g.box(x0, y0, 0, x0 + s, y0 + s, s, (x, y, z) => (x === x0 || x === x0 + s - 1 || y === y0 || y === y0 + s - 1 || z === 0 || z === s - 1) && ((x === x0 || x === x0 + s - 1) && (y === y0 || y === y0 + s - 1) || (z === 0 || z === s - 1) && (y === y0 || y === y0 + s - 1) || (x === x0 || x === x0 + s - 1) && (z === 0 || z === s - 1)) ? p.dark : grain(p)(x, y, z)); g.box(x0 + 1, y0 + 1, s - 1, x0 + s - 1, y0 + 2, s, p.dark).box(x0 + 1, y0 + s - 2, s - 1, x0 + s - 1, y0 + s - 1, s, p.dark); };
    one(0); if (shape.id === "stack") one(10);
  } }));

const shelving = variants("shelving", "Shelving unit", "Storage", [{ id: "books", name: "bookshelf", w: 16 }, { id: "wide-books", name: "wide bookshelf", w: 28 }, { id: "boxes", name: "storage cubes", w: 24 }, { id: "plants", name: "plant shelf", w: 16 }], WOODS,
  (shape, p) => ({ size: [shape.w, 28, 8], collision: true, shelf: true, build: (g) => {
    g.box(0, 0, 0, shape.w, 28, 8, p.main).clear(1, 1, 1, shape.w - 1, 27, 8);
    const rows = [1, 8, 15, 22];
    for (const y of [7, 14, 21]) g.box(1, y, 1, shape.w - 1, y + 1, 8, p.dark);
    if (shape.id === "boxes") for (let x = 8; x < shape.w - 1; x += 8) g.box(x, 1, 1, x + 1, 27, 8, p.dark);
    rows.forEach((y, row) => {
      if (shape.id === "boxes") { for (let x = 1; x < shape.w - 1; x += 8) if (n(x, y, 4) > 0.3) g.box(x + 1, y, 2, x + 7, y + 5, 7, pick(["#f6f2ea", "#d8c49a", "#8fd3c1", "#ef7b6b"], x, y, 1)); return; }
      if (shape.id === "plants") { for (let x = 2; x < shape.w - 3; x += 5) g.box(x, y, 3, x + 3, y + 2, 6, "#d9794d").box(x, y + 2, 3, x + 3, y + 5, 6, (xx, yy, zz) => (n(xx, yy, zz) > 0.3 ? "#4aa84d" : null), A.sway); return; }
      let x = 1;
      while (x < shape.w - 1) { const w = 1 + Math.floor(n(x, y, row) * 2), h = 4 + Math.floor(n(y, x, 3) * 3); if (n(x, row, 9) > 0.15) g.box(x, y, 1 + (row % 2), Math.min(shape.w - 1, x + w), y + Math.min(h, 6), 7, pick(BOOK_COLOURS, x, y, 5)); x += w; }
    });
  } }));

const reception = variants("reception", "Reception desk", "Office", [{ id: "curved", name: "curved" }, { id: "straight", name: "straight" }], [...WOODS, ...METALS.slice(0, 2)],
  (shape, p) => ({ size: [36, 20, 14], collision: true, surface: true, build: (g) => {
    if (shape.id === "curved") g.box(0, 0, 0, 36, 18, 14, (x, _y, z) => { const dz = 13 - z, dx = Math.abs(x - 17.5); return dz < 4 + (dx * dx) / 60 && dz > (dx * dx) / 60 ? grain(p)(x, 0, z) : null; });
    else g.box(0, 0, 9, 36, 18, 14, grain(p)).box(0, 12, 0, 36, 13, 9, p.light);
    g.box(0, 18, 9, 36, 20, 14, (x, _y, z) => (shape.id === "curved" && 13 - z > 4 + (Math.abs(x - 17.5) ** 2) / 60 ? null : p.light));
    g.box(4, 4, 13, 32, 6, 14, p.accent, A.glow).box(24, 13, 3, 32, 20, 4, DARK).box(25, 14, 4, 31, 19, 4, SCREEN, A.glow);
  } }));

const partitions = variants("partition", "Partition", "Office", [{ id: "fabric", name: "fabric screen", w: 24 }, { id: "glass", name: "glass screen", w: 24 }, { id: "slat", name: "slatted screen", w: 24 }], FABRICS,
  (shape, p) => ({ size: [shape.w, 24, 4], collision: true, build: (g) => {
    g.box(0, 0, 0, 2, 24, 4, DARK).box(shape.w - 2, 0, 0, shape.w, 24, 4, DARK).box(0, 0, 0, shape.w, 1, 4, DARK);
    if (shape.id === "fabric") g.box(2, 2, 1, shape.w - 2, 23, 3, fabric(p));
    if (shape.id === "glass") g.box(2, 2, 2, shape.w - 2, 23, 2, "#cfeaf5").box(2, 11, 2, shape.w - 2, 12, 2, p.main);
    if (shape.id === "slat") for (let x = 3; x < shape.w - 2; x += 3) g.box(x, 2, 1, x + 2, 23, 3, x % 6 ? p.main : p.light);
  } }));

const music = variants("music", "Music", "Games and sport", [{ id: "piano", name: "upright piano" }, { id: "drums", name: "drum kit" }, { id: "guitar", name: "guitar on stand" }, { id: "amp", name: "amplifier" }, { id: "turntable", name: "turntable" }],
  [WOODS[1]!, WOODS[4]!, WOODS[5]!, FABRICS[2]!], (shape, p) => {
    const size: Record<string, [number, number, number]> = { piano: [24, 20, 10], drums: [24, 16, 18], guitar: [8, 18, 6], amp: [10, 12, 6], turntable: [16, 13, 10] };
    return { size: size[shape.id]!, collision: shape.id !== "guitar", build: (g) => {
      if (shape.id === "piano") { g.box(0, 0, 0, 24, 20, 6, grain(p)).box(0, 8, 6, 24, 10, 10, p.dark).box(1, 10, 6, 23, 11, 10, (x) => (x % 3 === 0 ? DARK : "#f8f7f3")).box(1, 0, 8, 3, 8, 10, p.dark).box(21, 0, 8, 23, 8, 10, p.dark); }
      if (shape.id === "drums") { g.cylinder(12, 0, 10, 6, 10, (_x, y) => (y === 9 || y === 0 ? "#9aa3ad" : p.main)).cylinder(12, 10, 10, 5, 1, "#f8f7f3"); for (const [x, z] of [[4, 4], [20, 4]] as const) g.cylinder(x, 6, z, 3, 4, p.main).cylinder(x, 10, z, 3, 1, "#f8f7f3"); g.box(21, 0, 14, 22, 15, 15, "#9aa3ad").cylinder(21.5, 15, 14.5, 3, 1, "#f2c14e"); }
      if (shape.id === "guitar") { g.box(3, 0, 1, 5, 6, 5, DARK).blob(4, 7, 3, 3.5, 3.5, 1.5, p.main).set(4, 7, 4, DARK).box(3, 10, 2, 5, 17, 3, "#5b3a26").box(3, 17, 2, 5, 18, 3, DARK); }
      if (shape.id === "amp") g.box(0, 0, 0, 10, 12, 6, DARK).box(1, 1, 6, 9, 9, 6, (x, y) => ((x + y) % 2 ? "#454a52" : "#3a3f47")).box(1, 10, 6, 9, 11, 6, "#9aa3ad").set(8, 10, 6, "#d94f4f", A.blink);
      if (shape.id === "turntable") { legs(g, 0, 0, 16, 10, 8, p.dark); g.box(0, 8, 0, 16, 11, 10, grain(p)).cylinder(6, 11, 5, 4, 1, DARK, A.spin).set(6, 12, 5, "#d94f4f", A.spin).box(12, 11, 2, 13, 13, 8, "#9aa3ad"); }
    } };
  });

const toys = variants("toy", "Toy", "Decor", [{ id: "blocks", name: "building blocks" }, { id: "ball", name: "beach ball" }, { id: "teddy", name: "teddy bear" }, { id: "rocket", name: "toy rocket" }, { id: "duck", name: "rubber duck" }, { id: "dino", name: "toy dinosaur" }],
  FABRICS.slice(0, 6), (shape, p) => ({ size: [8, 10, 8], collision: false, small: true, build: (g) => {
    if (shape.id === "blocks") g.box(0, 0, 0, 4, 4, 4, p.main).box(4, 0, 1, 8, 4, 5, p.accent).box(2, 4, 1, 6, 8, 5, p.light);
    if (shape.id === "ball") g.blob(4, 4, 4, 4, 4, 4, (x, y, z) => pick([p.main, "#ffffff", p.accent, "#3f74c9"], Math.floor(Math.atan2(z - 4, x - 4) * 1.3 + 4), 0, 0) ?? p.main, A.spin);
    if (shape.id === "teddy") g.blob(4, 3, 4, 3, 3, 2.5, p.main).blob(4, 7, 4, 2.5, 2.5, 2.5, p.main).set(2, 9, 4, p.dark).set(6, 9, 4, p.dark).set(3, 7, 6, DARK).set(5, 7, 6, DARK).set(4, 6, 6, p.dark);
    if (shape.id === "rocket") g.cylinder(4, 1, 4, 2, 7, "#f6f2ea").box(3, 8, 3, 5, 10, 5, p.main).box(1, 0, 3, 7, 3, 5, p.main).set(4, 5, 6, SCREEN).box(3, 0, 3, 5, 1, 5, "#ffbf4f", A.blink);
    if (shape.id === "duck") g.blob(4, 2, 4, 3.5, 2, 3, "#f2c14e").blob(4, 5, 3, 2, 2, 2, "#f2c14e").box(3, 4, 5, 5, 5, 7, "#ef7b3b").set(3, 6, 4, DARK).set(5, 6, 4, DARK);
    if (shape.id === "dino") g.box(1, 0, 3, 7, 4, 6, p.main).box(5, 3, 3, 8, 7, 6, p.main).box(0, 2, 4, 2, 3, 5, p.main).box(6, 5, 6, 7, 6, 6, DARK).box(2, 0, 3, 3, 1, 6, p.dark).box(5, 0, 3, 6, 1, 6, p.dark).box(2, 4, 4, 5, 5, 5, p.light);
  } }));

const aquariums = variants("aquarium", "Aquarium", "Decor", [{ id: "tank", name: "tank on stand" }, { id: "bowl", name: "fish bowl" }], [WOODS[1]!, WOODS[5]!, METALS[0]!],
  (shape, p) => ({ size: shape.id === "tank" ? [24, 24, 10] : [8, 8, 8], collision: shape.id === "tank", small: shape.id === "bowl", build: (g) => {
    if (shape.id === "bowl") { g.blob(4, 4, 4, 4, 4, 4, (x, y, z) => (y > 6 ? null : "#9fd6ea"), A.glow).set(3, 3, 7, "#ef7b3b", A.sway).set(5, 4, 7, "#f2c14e", A.sway); return; }
    g.box(0, 0, 0, 24, 10, 10, grain(p)).box(0, 10, 0, 24, 23, 10, "#5fb8d8", A.glow).box(0, 23, 0, 24, 24, 10, DARK);
    g.box(1, 10, 1, 23, 11, 9, "#e8d8a0").box(3, 11, 2, 5, 18, 4, "#3e8e41", A.sway).box(18, 11, 3, 19, 20, 4, "#4aa84d", A.sway);
    for (const [x, y, c] of [[8, 16, "#ef7b3b"], [14, 19, "#f2c14e"], [11, 13, "#d94f4f"]] as const) g.box(x, y, 9, x + 2, y + 1, 10, c, A.sway);
  } }));

const racks = variants("rack", "Stand", "Decor", [{ id: "coat", name: "coat rack" }, { id: "umbrella", name: "umbrella stand" }, { id: "easel", name: "easel" }], WOODS,
  (shape, p) => ({ size: shape.id === "coat" ? [10, 30, 10] : shape.id === "easel" ? [14, 28, 10] : [6, 12, 6], collision: true, build: (g) => {
    if (shape.id === "coat") { g.box(2, 0, 2, 8, 1, 8, p.dark).box(4, 1, 4, 6, 30, 6, p.main); for (const [x, z] of [[2, 5], [7, 5], [5, 2], [5, 7]] as const) g.box(x, 26, z, x + 1, 27, z + 1, p.dark); g.box(1, 18, 5, 4, 26, 7, "#c8643b").box(6, 20, 3, 9, 26, 5, "#34508f"); }
    if (shape.id === "umbrella") { g.cylinder(3, 0, 3, 3, 8, p.main); for (const [x, c] of [[2, "#d94f4f"], [4, "#3f74c9"]] as const) g.box(x, 8, 2, x + 1, 12, 3, c); }
    if (shape.id === "easel") { g.box(1, 0, 6, 3, 28, 8, p.main).box(11, 0, 6, 13, 28, 8, p.main).box(6, 0, 1, 8, 24, 3, p.main).box(0, 10, 7, 14, 11, 9, p.dark).box(1, 11, 8, 13, 26, 9, (x, y) => (y > 20 ? "#8fd3f0" : y > 16 ? (x > 8 ? "#f2c14e" : "#8fd3f0") : "#4aa36c")); }
  } }));

const bars = variants("bar", "Bar", "Café", [{ id: "counter", name: "bar counter" }, { id: "shelf", name: "bottle shelf" }], WOODS,
  (shape, p) => ({ size: shape.id === "counter" ? [32, 22, 10] : [24, 28, 6], collision: true, surface: shape.id === "counter", build: (g) => {
    if (shape.id === "counter") { g.box(0, 0, 0, 32, 16, 9, grain(p)).box(0, 16, 0, 32, 18, 10, p.light).box(0, 2, 9, 32, 3, 10, "#ffbf4f", A.glow); for (let x = 3; x < 30; x += 8) g.box(x, 18, 3, x + 2, 22, 5, pick(["#4aa36c", "#d94f4f", "#f2c14e"], x, 0, 0)); return; }
    g.box(0, 0, 0, 24, 28, 2, p.dark); for (const y of [8, 16, 24]) g.box(0, y, 0, 24, y + 1, 6, p.main);
    for (const y of [9, 17]) for (let x = 1; x < 23; x += 3) g.box(x, y, 2, x + 2, y + 6, 4, pick(["#4aa36c", "#8a2f2f", "#f2c14e", "#cfeaf5"], x, y, 0)).box(x, y + 4, 2, x + 2, y + 6, 4, null);
    g.box(1, 1, 2, 23, 7, 3, "#ffbf4f", A.glow);
  } }));

const kitchenTables = variants("dining-table", "Dining table", "Kitchen", [{ id: "four", name: "four-seat", w: 22, d: 14 }, { id: "six", name: "six-seat", w: 32, d: 14 }, { id: "round", name: "round", w: 16, d: 16 }], WOODS,
  (shape, p) => ({ size: [shape.w, 13, shape.d], collision: true, surface: true, build: (g) => {
    if (shape.id === "round") g.cylinder(8, 12, 8, 8, 1, grain(p)).box(7, 0, 7, 9, 12, 9, p.dark).box(4, 0, 7, 12, 1, 9, p.dark).box(7, 0, 4, 9, 1, 12, p.dark);
    else { g.box(0, 12, 0, shape.w, 13, shape.d, grain(p)); legs(g, 1, 1, shape.w - 1, shape.d - 1, 12, p.dark); }
    g.cylinder(shape.w / 2, 13, shape.d / 2, 2, 2, "#eceae4").set(Math.floor(shape.w / 2), 15, Math.floor(shape.d / 2), "#ef7b6b", A.sway);
  } }));

const pets = variants("pet-bed", "Pet bed", "Decor", [{ id: "round", name: "round" }], FABRICS,
  (_s, p) => ({ size: [14, 5, 14], collision: false, build: (g) => {
    g.cylinder(7, 0, 7, 7, 4, p.main).cylinder(7, 1, 7, 5, 4, null).cylinder(7, 1, 7, 5, 1, fabric(p)).cylinder(7, 1, 7, 5, 3, (x, y, z) => (y === 1 ? fabric(p)(x, y, z) : null));
  } }));

export const EXTRA_FAMILIES: VoxelPropDef[] = [...crates, ...shelving, ...reception, ...partitions, ...music, ...toys, ...aquariums, ...racks, ...bars, ...kitchenTables, ...pets];
void WARM_LIGHT;
