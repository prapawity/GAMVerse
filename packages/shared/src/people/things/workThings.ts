import { toneRgb as tone } from "../../voxelArt/artColour.js";
import { ART_EFFECT } from "../../voxelArt/artGrid.js";
import { block, PAINT as C, picture, thing, type ThingModel } from "./thing.js";

const SCREEN = 0x9fe6ff;

const laptop = (): ThingModel => {
  const g = block(16, 12, 8);
  g.roundTop(0, 0, 0, 16, 1, 7, 1, C.steel).box(2, 1, 1, 12, 1, 4, (x, _y, z) => ((x + z) % 2 ? C.slate : C.ink));
  g.softBox(0, 1, 6, 16, 11, 2, 1, C.steel).box(1, 2, 6, 14, 9, 1, SCREEN, ART_EFFECT.glow);
  picture(g, 5, 9, 7, [".rr.rr", "rrrrrrr", "rrrrrrr", ".rrrrr.", "..rrr..", "...r..."].map((row) => row.slice(0, 7)), { r: C.orange });
  return { grid: g, grip: [13, 2, 1] };
};
const tablet = (): ThingModel => {
  const g = block(14, 2, 9);
  g.roundTop(0, 0, 0, 14, 2, 9, 1, C.ink).box(1, 1, 1, 12, 1, 7, SCREEN, ART_EFFECT.glow);
  for (const [x, z, colour] of [[2, 2, C.orange], [6, 2, C.leaf], [10, 2, C.rose], [2, 5, C.violet], [6, 5, C.gold], [10, 5, C.blue]] as const) g.box(x, 1, z, 2, 1, 2, colour, ART_EFFECT.glow);
  return { grid: g, grip: [12, 0, 2.5] };
};
/** Lies along the forearm with its screen up; at the ear the pose turns it. */
const phone = (): ThingModel => {
  const g = block(6, 2, 11);
  g.roundTop(0, 0, 0, 6, 2, 11, 1, C.rose).box(1, 1, 1, 4, 1, 9, SCREEN, ART_EFFECT.glow).box(1, 1, 3, 3, 1, 2, C.blue, ART_EFFECT.glow).box(2, 1, 6, 3, 1, 2, C.leaf, ART_EFFECT.glow);
  return { grid: g, grip: [3, 0, 2] };
};
/** Open, its cover toward the others. */
const book = (): ThingModel => {
  const g = block(17, 11, 6);
  for (let x = 0; x < 17; x += 1) { const back = Math.round((8 - Math.abs(x - 8)) * 0.35), z = 1 + back; g.box(x, 0, z + 1, 1, 11, 1, x === 8 ? C.moss : C.leaf); if (x > 0 && x < 16) g.box(x, 1, z - 1, 1, 9, 2, x === 8 ? tone(C.cream, 0.8) : C.cream); }
  for (const x of [2, 11]) g.box(x, 6, 2, 4, 2, 4, (px, y, z) => (g.at(px, y, z) && !g.at(px, y, z + 1) ? C.gold : null));
  return { grid: g, grip: [13.5, 3.5, 1] };
};
const notebook = (): ThingModel => {
  const g = block(15, 10, 9);
  g.roundTop(0, 0, 0, 15, 1, 9, 1, C.violet).box(1, 1, 1, 13, 1, 7, (x, _y, z) => (x === 7 ? C.steel : x === 2 || x === 9 ? C.red : z % 2 ? C.white : 0x9cc7ee));
  return { grid: g.bar(10, 2, 5, 13, 8, 2, 2, C.gold).box(10, 2, 5, 1, 1, 1, C.ink), grip: [12.5, 0.5, 1] };
};
const pen = (): ThingModel => {
  const g = block(4, 16, 5);
  g.box(1, 0, 1, 2, 2, 2, C.ink).box(0, 2, 0, 4, 2, 4, C.white).box(0, 4, 0, 4, 10, 4, (x, y) => (y === 9 ? C.white : x === 0 ? tone(C.blue, 1.2) : C.blue)).box(1, 14, 1, 2, 2, 2, C.gold).box(1, 9, 4, 2, 5, 1, C.gold);
  return { grid: g, grip: [2, 6, 0] };
};
const clipboard = (): ThingModel => {
  const g = block(12, 15, 3);
  g.roundTop(0, 0, 0, 12, 14, 1, 0, C.wood).box(1, 1, 1, 10, 11, 1, C.white).box(4, 12, 1, 4, 2, 2, C.steel).box(5, 14, 1, 2, 1, 1, C.slate);
  picture(g, 2, 10, 1, ["..n.....", "n.n.aaaa", ".n......", "..n.....", "n.n.aaaa", ".n......", "..r.....", "r.r.aaaa", ".r......"], { n: C.leaf, a: C.slate, r: C.orange });
  return { grid: g, grip: [8.5, 4, 0] };
};
const briefcase = (): ThingModel => {
  const g = block(6, 13, 14);
  g.softBox(0, 0, 0, 6, 10, 14, 1, (_x, y, z) => (y === 6 ? C.bark : z === 2 || z === 11 ? C.amber : C.wood)).box(5, 5, 6, 1, 3, 2, C.gold).box(0, 5, 6, 1, 3, 2, C.gold);
  return { grid: g.box(2, 10, 4, 2, 3, 6, (_x, y, z) => (y === 12 || z === 4 || z === 9 ? C.bark : null)), grip: [3, 12, 5] };
};
const box = (): ThingModel => {
  const g = block(17, 11, 9), brown = 0xd39a55, tape = 0xf6dea6;
  g.box(0, 0, 0, 17, 11, 9, (x, y) => (x > 6 && x < 10 && y > 6 ? tape : x === 0 || y === 0 || x === 16 ? tone(brown, 0.8) : y === 9 && (x < 6 || x > 10) ? tone(brown, 0.88) : brown));
  picture(g, 11, 6, 8, ["..k..", ".kkk.", "k.k.k", "..k..", "..k.."], { k: C.wine });
  return { grid: g, grip: [13.5, 3, 1] };
};
/** Clear glass is only told by its shine. */
const magnifier = (): ThingModel => {
  const g = block(11, 20, 3);
  g.shape(0, 9, 0, 11, 11, 3, (u, v) => { const r = Math.hypot(u - 5, v - 5); return r > 3.6 && r < 5.6; }, (x) => (x < 4 ? 0xffd76a : C.gold)).shape(0, 9, 1, 11, 11, 1, (u, v) => Math.hypot(u - 5, v - 5) <= 3.6, (x, y) => (x + 19 - y > 5 && x + 19 - y < 8 ? C.white : 0x8fd8f5));
  return { grid: g.box(4, 0, 0, 3, 9, 3, (x, y) => (y > 6 ? C.gold : x === 4 ? C.wood : C.bark)), grip: [4.5, 7.5, 0] };
};

export const WORK_THINGS = [
  thing("laptop", "Laptop", "แล็ปท็อป", "work", "both", laptop),
  thing("tablet", "Tablet", "แท็บเล็ต", "work", "both", tablet, { use: "read" }),
  thing("phone", "Phone", "โทรศัพท์", "work", "hand", phone, { use: "phone-call" }),
  thing("book", "Book", "หนังสือ", "work", "both", book, { use: "read" }),
  thing("notebook", "Notebook", "สมุดจด", "work", "both", notebook, { use: "read" }),
  thing("pen", "Marker pen", "ปากกา", "work", "hand", pen, { use: "write-board" }),
  thing("clipboard", "Checklist", "รายการตรวจ", "work", "hand", clipboard, { written: true, shows: "front" }),
  thing("briefcase", "Briefcase", "กระเป๋าเอกสาร", "work", "hang", briefcase, { shows: "side" }),
  thing("box", "Box", "กล่อง", "work", "both", box),
  thing("magnifying-glass", "Magnifying glass", "แว่นขยาย", "work", "hand", magnifier, { shows: "front" }),
] as const;
