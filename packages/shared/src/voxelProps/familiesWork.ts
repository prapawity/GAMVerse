/** Office, meeting, kitchen, café and bathroom families. */
import { VOXEL_ANIM as A, voxelNoise as n } from "./voxelGrid.js";
import { DARK, FABRICS, METALS, SCREEN, SCREEN_LIGHT, WARM_LIGHT, WOODS, fabric, grain, legs, variants } from "./kit.js";
import type { VoxelPropDef } from "./voxelPropTypes.js";
import type { VoxelGrid } from "./voxelGrid.js";

/** A monitor on a stand, screen glowing; (x, y, z) is the stand's front-left foot. */
function monitor(g: VoxelGrid, x: number, y: number, z: number, w = 12) {
  g.box(x + w / 2 - 2, y, z, x + w / 2 + 2, y + 1, z + 3, DARK).box(x + w / 2 - 1, y + 1, z + 1, x + w / 2 + 1, y + 3, z + 2, DARK);
  g.box(x, y + 3, z, x + w, y + 10, z + 1, DARK).box(x + 1, y + 4, z + 1, x + w - 1, y + 9, z + 2, (xx, yy) => (yy === y + 7 && xx < x + w - 4 ? SCREEN_LIGHT : SCREEN), A.glow);
}
const mug = (g: VoxelGrid, x: number, y: number, z: number, c: string) =>
  g.box(x, y, z, x + 2, y + 3, z + 2, c).box(x, y + 3, z, x + 2, y + 6, z + 2, (xx, yy, zz) => (n(xx, yy, zz) > 0.45 ? "#f4f1ea" : null), A.steam);

const desks = variants("desk", "Desk", "Office",
  [
    { id: "computer", name: "computer", w: 24, d: 12, kit: "monitor" },
    { id: "dual", name: "dual monitor", w: 30, d: 12, kit: "dual" },
    { id: "writing", name: "writing", w: 20, d: 10, kit: "books" },
    { id: "standing", name: "standing", w: 22, d: 11, kit: "laptop" },
  ],
  WOODS, (shape, p) => { const top = shape.kit === "laptop" ? 17 : 11; return { size: [shape.w, top + 14, shape.d], collision: true, surface: true, build: (g) => {
    g.box(0, top, 0, shape.w, top + 1, shape.d, grain(p));
    if (shape.kit === "laptop") { legs(g, 1, 1, shape.w - 1, shape.d - 1, top, "#454a52"); g.box(1, 2, 1, shape.w - 1, 3, shape.d - 1, "#454a52"); }
    else { g.box(0, 0, 1, 2, top, shape.d - 1, p.dark).box(shape.w - 8, 0, 1, shape.w, top, shape.d - 1, grain(p));
      for (const y of [1, 6]) g.box(shape.w - 7, y, shape.d - 1, shape.w - 1, y + 4, shape.d, p.light).box(shape.w - 5, y + 2, shape.d - 1, shape.w - 3, y + 3, shape.d, p.accent); }
    if (shape.kit === "monitor") { monitor(g, 5, top + 1, 2); g.box(6, top + 1, 7, 15, top + 2, 9, "#e9eef2"); mug(g, 1, top + 1, 2, "#e85d4a"); }
    if (shape.kit === "dual") { monitor(g, 2, top + 1, 2); monitor(g, 15, top + 1, 2); g.box(9, top + 1, 7, 20, top + 2, 9, "#e9eef2"); mug(g, shape.w - 3, top + 1, 8, "#3f74c9"); }
    if (shape.kit === "books") { g.box(2, top + 1, 2, 5, top + 6, 8, "#d94f4f").box(5, top + 1, 2, 7, top + 5, 8, "#3f74c9").box(9, top + 1, 4, 15, top + 2, 8, "#f4f1ea"); mug(g, 16, top + 1, 3, "#f2c14e"); }
    if (shape.kit === "laptop") { g.box(6, top + 1, 3, 16, top + 2, 9, "#9aa3ad").box(6, top + 2, 2, 16, top + 9, 3, "#9aa3ad").box(7, top + 3, 3, 15, top + 8, 3, SCREEN, A.glow); }
  } }; });

const officeChairs = variants("office-chair", "Office chair", "Office", [{ id: "task", name: "task", back: 20 }, { id: "high", name: "high-back", back: 24 }], FABRICS,
  (shape, p) => ({ size: [12, shape.back, 12], collision: true, seat: 9, build: (g) => {
    g.box(5, 0, 1, 7, 1, 11, DARK).box(1, 0, 5, 11, 1, 7, DARK).box(5, 1, 5, 7, 7, 7, "#6b717b");
    g.box(1, 7, 1, 11, 9, 11, fabric(p)).box(1, 9, 1, 11, shape.back, 3, (_x, y) => (y % 4 === 0 ? p.dark : p.main));
    g.box(0, 11, 4, 1, 12, 10, DARK).box(11, 11, 4, 12, 12, 10, DARK).box(0, 9, 6, 1, 11, 7, DARK).box(11, 9, 6, 12, 11, 7, DARK);
  } }));

const meetingTables = variants("meeting-table", "Meeting table", "Meeting", [{ id: "four", name: "four-seat", w: 26, d: 16 }, { id: "eight", name: "eight-seat", w: 48, d: 18 }, { id: "round", name: "round", w: 20, d: 20 }], WOODS,
  (shape, p) => ({ size: [shape.w, 12, shape.d], collision: true, surface: true, build: (g) => {
    if (shape.id === "round") { g.cylinder(10, 11, 10, 10, 1, grain(p)).cylinder(10, 0, 10, 2, 11, p.dark).cylinder(10, 0, 10, 5, 1, p.dark); return; }
    g.box(0, 11, 0, shape.w, 12, shape.d, grain(p)).box(4, 0, shape.d / 2 - 2, 7, 11, shape.d / 2 + 2, p.dark).box(shape.w - 7, 0, shape.d / 2 - 2, shape.w - 4, 11, shape.d / 2 + 2, p.dark);
    g.box(shape.w / 2 - 2, 12, shape.d / 2 - 2, shape.w / 2 + 2, 13, shape.d / 2 + 2, DARK);
  } }));

const whiteboards = variants("whiteboard", "Whiteboard", "Meeting", [{ id: "notes", name: "with notes" }, { id: "chart", name: "with chart" }], METALS.slice(0, 3),
  (shape, p) => ({ size: [24, 28, 6], collision: true, build: (g) => {
    g.box(1, 0, 1, 3, 12, 5, p.dark).box(21, 0, 1, 23, 12, 5, p.dark).box(0, 12, 2, 24, 28, 3, p.main).box(1, 13, 3, 23, 27, 3, "#fbfbf8");
    if (shape.id === "notes") for (const [x, y, c] of [[3, 24, "#f2c14e"], [7, 24, "#ef7b6b"], [3, 20, "#8fd3c1"], [11, 22, "#f2c14e"]] as const) g.box(x, y, 3, x + 3, y + 3, 4, c);
    else for (let i = 0; i < 5; i += 1) g.box(4 + i * 3, 15, 3, 6 + i * 3, 16 + ((i * 3 + 2) % 8), 4, i % 2 ? "#3f74c9" : "#4aa36c");
    g.box(14, 18, 3, 21, 19, 4, "#d94f4f").box(1, 13, 3, 23, 14, 4, p.dark);
  } }));

const filing = variants("filing-cabinet", "Filing cabinet", "Office", [{ id: "two", name: "two-drawer", rows: 2 }, { id: "four", name: "four-drawer", rows: 4 }], METALS,
  (shape, p) => { const h = shape.rows * 6 + 1; return { size: [8, h, 10], collision: true, build: (g) => {
    g.box(0, 0, 0, 8, h, 9, p.main);
    for (let r = 0; r < shape.rows; r += 1) g.box(1, 1 + r * 6, 9, 7, 6 + r * 6, 10, p.light).box(3, 4 + r * 6, 9, 5, 5 + r * 6, 10, p.dark);
  } }; });

const printers = variants("printer", "Printer", "Office", [{ id: "office", name: "office" }], METALS.slice(0, 3),
  (_s, p) => ({ size: [12, 12, 10], collision: true, build: (g) => {
    g.box(0, 0, 0, 12, 10, 10, p.main).box(1, 10, 1, 11, 11, 9, p.dark).box(2, 6, 10, 10, 7, 12, "#ffffff").box(8, 8, 9, 11, 9, 10, "#4aa36c", A.blink);
  } }));

const cupboards = variants("kitchen-counter", "Kitchen counter", "Kitchen",
  [{ id: "cabinet", name: "cabinets", kit: "plain" }, { id: "sink", name: "with sink", kit: "sink" }, { id: "stove", name: "with stove", kit: "stove" }, { id: "coffee", name: "with coffee machine", kit: "coffee" }],
  WOODS, (shape, p) => ({ size: [16, shape.kit === "coffee" ? 22 : 16, 10], collision: true, surface: true, build: (g) => {
    g.box(0, 1, 0, 16, 14, 9, grain(p)).box(0, 0, 1, 16, 1, 8, DARK).box(0, 14, 0, 16, 15, 10, "#d8d4cc");
    g.box(1, 2, 9, 7, 13, 10, p.light).box(9, 2, 9, 15, 13, 10, p.light).box(6, 9, 9, 7, 11, 10, p.accent).box(9, 9, 9, 10, 11, 10, p.accent);
    if (shape.kit === "sink") g.clear(4, 14, 2, 12, 15, 7).box(4, 13, 2, 12, 14, 7, "#9aa3ad").box(7, 15, 1, 9, 18, 2, "#9aa3ad").box(7, 17, 1, 9, 18, 4, "#9aa3ad");
    if (shape.kit === "stove") { for (const [x, z] of [[3, 2], [10, 2], [3, 6], [10, 6]] as const) g.box(x, 15, z, x + 3, 16, z + 2, (xx) => (xx % 2 ? "#ff6b3b" : DARK), A.glow); g.box(1, 3, 9, 15, 9, 10, DARK).box(2, 4, 10, 14, 8, 10, "#3a3f47"); }
    if (shape.kit === "coffee") { g.box(4, 15, 2, 12, 22, 8, "#33363d").box(5, 16, 8, 11, 17, 9, "#9aa3ad").box(6, 19, 8, 10, 21, 9, "#f2c14e", A.glow); mug(g, 7, 15, 7, "#ffffff"); }
  } }));

const fridges = variants("fridge", "Fridge", "Kitchen", [{ id: "tall", name: "tall", h: 30 }, { id: "mini", name: "mini", h: 14 }, { id: "glass", name: "glass-door drinks", h: 30 }], METALS,
  (shape, p) => ({ size: [12, shape.h, 12], collision: true, build: (g) => {
    g.box(0, 1, 0, 12, shape.h, 11, p.main).box(0, 0, 1, 12, 1, 10, "#555c66");
    if (shape.id === "glass") {
      g.box(1, 2, 11, 11, shape.h - 3, 12, "#bfe7f5").box(0, shape.h - 3, 11, 12, shape.h, 12, p.accent, A.glow);
      for (let y = 4; y < shape.h - 4; y += 6) for (let x = 2; x < 10; x += 2) g.box(x, y, 10, x + 1, y + 4, 11, ["#3f74c9", "#d94f4f", "#4aa36c", "#f2c14e"][(x + y) % 4]!);
      return;
    }
    const split = shape.h > 20 ? 19 : 0;
    if (split) g.box(0, split, 11, 12, split + 1, 12, p.dark).box(1, split + 1, 11, 11, shape.h - 1, 12, p.light);
    g.box(1, 2, 11, 11, split || shape.h - 1, 12, p.light).box(9, 4, 12, 10, 9, 13, p.dark).set(5, shape.h - 4, 11, p.accent, A.blink);
  } }));

const appliances = variants("appliance", "Appliance", "Kitchen",
  [{ id: "microwave", name: "microwave" }, { id: "kettle", name: "kettle" }, { id: "toaster", name: "toaster" }, { id: "blender", name: "blender" }],
  METALS, (shape, p) => ({ size: [10, 8, 7], collision: false, small: true, build: (g) => {
    if (shape.id === "microwave") g.box(0, 0, 0, 10, 7, 7, p.main).box(1, 1, 7, 7, 6, 7, "#2b2f36").box(2, 2, 6, 6, 5, 7, "#ffd36b", A.glow).box(8, 1, 6, 9, 6, 7, p.dark).set(8, 5, 7, "#4aa36c", A.blink);
    if (shape.id === "kettle") g.cylinder(5, 0, 3.5, 3, 6, p.main).box(2, 6, 2, 8, 7, 5, p.dark).box(7, 2, 3, 9, 5, 4, p.dark).box(4, 7, 3, 6, 8, 5, (x, y, z) => (n(x, y, z) > 0.4 ? "#f4f1ea" : null), A.steam);
    if (shape.id === "toaster") g.box(1, 0, 1, 9, 6, 6, p.main).box(3, 6, 2, 4, 6, 5, DARK).clear(3, 5, 2, 4, 6, 5).clear(6, 5, 2, 7, 6, 5).box(3, 5, 3, 4, 7, 4, "#d9a874").box(9, 2, 3, 10, 3, 4, DARK);
    if (shape.id === "blender") g.box(3, 0, 2, 7, 3, 6, p.main).box(3, 3, 2, 7, 8, 6, "#cfeaf5").box(4, 3, 3, 6, 6, 5, "#ef7b6b").box(3, 8, 2, 7, 8, 6, DARK);
  } }));

const cafeTables = variants("cafe-table", "Café table", "Café", [{ id: "bistro", name: "bistro" }, { id: "square", name: "square" }], WOODS,
  (shape, p) => ({ size: [12, 12, 12], collision: true, surface: true, build: (g) => {
    if (shape.id === "bistro") g.cylinder(6, 11, 6, 6, 1, grain(p)).cylinder(6, 0, 6, 1, 11, DARK).cylinder(6, 0, 6, 3, 1, DARK);
    else g.box(0, 11, 0, 12, 12, 12, grain(p)).box(5, 0, 5, 7, 11, 7, DARK).box(3, 0, 3, 9, 1, 9, DARK);
    mug(g, 3, 12, 4, "#ffffff");
  } }));

const stools = variants("stool", "Stool", "Café", [{ id: "bar", name: "bar", h: 12 }, { id: "low", name: "low", h: 7 }], [...FABRICS.slice(0, 4), ...WOODS.slice(0, 2)],
  (shape, p) => ({ size: [8, shape.h, 8], collision: true, seat: shape.h, build: (g) => {
    g.cylinder(4, shape.h - 2, 4, 4, 2, p.main).cylinder(4, shape.h - 1, 4, 3.4, 1, p.light);
    legs(g, 1, 1, 7, 7, shape.h - 2, DARK, 1); if (shape.h > 9) g.box(1, 4, 1, 7, 5, 7, (x, _y, z) => (x === 1 || x === 6 || z === 1 || z === 6 ? DARK : null));
  } }));

const diningChairs = variants("dining-chair", "Dining chair", "Café", [{ id: "slat", name: "slatted" }, { id: "padded", name: "padded" }], WOODS,
  (shape, p) => ({ size: [10, 18, 10], collision: true, seat: 8, build: (g) => {
    legs(g, 0, 0, 10, 10, 7, p.dark); g.box(0, 7, 0, 10, 8, 10, shape.id === "padded" ? "#c8643b" : grain(p));
    g.box(0, 8, 0, 2, 18, 2, p.dark).box(8, 8, 0, 10, 18, 2, p.dark);
    if (shape.id === "slat") for (const y of [11, 14, 17]) g.box(2, y, 0, 8, y + 1, 1, p.main); else g.box(2, 10, 0, 8, 17, 1, "#c8643b");
  } }));

const bathroom = variants("bathroom", "Bathroom", "Bathroom",
  [{ id: "toilet", name: "toilet" }, { id: "basin", name: "wash basin" }, { id: "bathtub", name: "bathtub" }, { id: "shower", name: "shower" }, { id: "mirror", name: "mirror cabinet" }],
  METALS.slice(2, 4), (shape, p) => {
    const size: Record<string, [number, number, number]> = { toilet: [8, 13, 11], basin: [10, 16, 8], bathtub: [28, 9, 13], shower: [14, 34, 14], mirror: [12, 14, 3] };
    return { size: size[shape.id]!, collision: shape.id !== "mirror", ...(shape.id === "mirror" ? { wallMounted: true } : {}), build: (g) => {
      if (shape.id === "toilet") g.box(2, 0, 3, 6, 5, 9, p.main).box(1, 5, 3, 7, 7, 11, p.main).box(2, 6, 4, 6, 7, 10, "#9fd6ea").box(1, 7, 3, 7, 8, 11, p.light).box(0, 5, 0, 8, 13, 3, p.main).box(3, 12, 1, 5, 13, 2, "#9aa3ad");
      if (shape.id === "basin") g.box(3, 0, 2, 7, 11, 6, p.main).box(0, 11, 0, 10, 14, 8, p.main).box(1, 13, 1, 9, 14, 7, "#9fd6ea").box(4, 14, 0, 6, 16, 1, "#9aa3ad").box(4, 15, 0, 6, 16, 3, "#9aa3ad");
      if (shape.id === "bathtub") g.box(0, 0, 0, 28, 9, 13, p.main).clear(2, 3, 2, 26, 9, 11).box(2, 3, 2, 26, 7, 11, "#9fd6ea").box(4, 7, 4, 8, 8, 7, (x, y, z) => (n(x, y, z) > 0.3 ? "#ffffff" : null)).box(1, 9, 5, 3, 12, 7, "#9aa3ad");
      if (shape.id === "shower") g.box(0, 0, 0, 14, 1, 14, p.light).box(0, 1, 0, 14, 34, 1, p.main).box(0, 1, 0, 1, 34, 14, "#bfe7f5").box(13, 1, 0, 14, 34, 14, "#bfe7f5").box(6, 28, 1, 8, 29, 6, "#9aa3ad").box(5, 26, 4, 9, 28, 7, "#9aa3ad");
      if (shape.id === "mirror") g.box(0, 0, 0, 12, 14, 3, p.main).box(1, 1, 3, 11, 13, 3, "#cfeaf5").box(2, 9, 3, 4, 12, 3, "#ffffff");
    } };
  });

const lockers = variants("locker", "Locker bank", "Storage", [{ id: "three", name: "three doors", doors: 3 }, { id: "five", name: "five doors", doors: 5 }], METALS,
  (shape, p) => { const w = shape.doors * 6; return { size: [w, 30, 8], collision: true, build: (g) => {
    g.box(0, 0, 0, w, 30, 7, p.main);
    for (let i = 0; i < shape.doors; i += 1) { g.box(i * 6 + 1, 1, 7, i * 6 + 5, 29, 8, p.light); for (const y of [25, 26, 27]) g.box(i * 6 + 2, y, 7, i * 6 + 4, y + 1, 8, p.dark); g.set(i * 6 + 4, 15, 7, p.dark); }
  } }; });

export const WORK_FAMILIES: VoxelPropDef[] = [...desks, ...officeChairs, ...meetingTables, ...whiteboards, ...filing, ...printers, ...cupboards, ...fridges, ...appliances, ...cafeTables, ...stools, ...diningChairs, ...bathroom, ...lockers];
void WARM_LIGHT;
