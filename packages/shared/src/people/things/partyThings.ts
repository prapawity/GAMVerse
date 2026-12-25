import { mixRgb, toneRgb as tone } from "../../voxelArt/artColour.js";
import { ART_EFFECT } from "../../voxelArt/artGrid.js";
import { block, PAINT as C, picture, thing, type ThingModel } from "./thing.js";

const STAR = ["....g....", "....g....", "...ggg...", "ggggggggg", ".ggggggg.", "..ggggg..", "..ggggg..", ".ggg.ggg.", ".g.....g."] as const;

const microphone = (): ThingModel => {
  const g = block(7, 16, 7);
  g.box(2, 0, 2, 3, 9, 3, (x) => (x === 2 ? C.red : C.wine)).box(1, 8, 1, 5, 2, 5, C.gold).ball(3.5, 12.5, 3.5, 3.5, 3.3, 3.5, (x, y, z) => ((x + y + z) % 2 ? 0xdfe8f2 : C.steel));
  return { grid: g, grip: [3.5, 5, 1] };
};
const megaphone = (): ThingModel => {
  const g = block(13, 15, 16);
  for (let z = 0; z < 13; z += 1) { const r = z < 4 ? 2 : 2 + (z - 3) * 0.46; g.shape(0, 2, 2 + z, 13, 13, 1, (u, v) => Math.hypot(u - 6, v - 6) <= r && (z < 12 || Math.hypot(u - 6, v - 6) > r - 1.4), z > 10 ? C.white : z < 4 ? C.slate : C.orange); }
  g.shape(0, 2, 13, 13, 13, 1, (u, v) => Math.hypot(u - 6, v - 6) <= 4.8, (x, y) => (Math.hypot(x - 6, y - 8) < 1.6 ? C.gold : C.wine)).box(5, 0, 4, 2, 5, 3, C.ink);
  return { grid: g, grip: [6, 1.5, 5] };
};
/** The neck goes up to the left hand. `size` 1 is a guitar, less is a ukulele. */
function strings(size: number, wood: number, edge: number, neckLong: number): ThingModel {
  const g = block(40, 24, 6), cx = 29, cy = 9;
  const lobe = (x: number, y: number, r: number) => (u: number, v: number) => Math.hypot(u + 0.5 - x, v + 0.5 - y) <= r;
  const low = lobe(cx + 1, cy - 0.6, 6.6 * size), high = lobe(cx - 7.4 * size, cy + 1.6, 5 * size), inner = [lobe(cx + 1, cy - 0.6, 6.6 * size - 1.2), lobe(cx - 7.4 * size, cy + 1.6, 5 * size - 1.2)];
  g.shape(0, 0, 0, 40, 24, 4, (u, v) => low(u, v) || high(u, v), (x, y) => (inner.some((one) => one(x, y)) ? (y > cy + 2 ? tone(wood, 1.1) : wood) : edge));
  const slope = -0.24, from = cx - 5 * size;
  for (let i = 0; i < neckLong; i += 1) { const x = from - i, y = cy + 1.2 + -slope * i, head = i > neckLong - 5; g.box(Math.round(x), Math.round(y) - (head ? 1 : 0), 3, 1, head ? 5 : 3, 2, head ? edge : i % 3 === 0 ? C.gold : C.bark); }
  g.shape(0, 0, 4, 40, 24, 1, lobe(cx - 4 * size, cy + 0.8, 2.3 * size), C.ink).box(Math.round(cx + 2 * size), cy - 3, 4, 2, 5, 1, C.bark);
  return { grid: g, grip: [cx - 1, cy + 1, 2] };
}
const camera = (flash: boolean): ThingModel => {
  const g = block(19, 20, 8);
  g.softBox(3, 1, 0, 13, 8, 4, 1, (_x, y) => (y > 6 ? C.steel : C.ink)).box(7, 9, 1, 5, 2, 3, C.steel).box(4, 9, 1, 2, 1, 2, C.red).shape(5, 1, 4, 8, 8, 2, (u, v) => Math.hypot(u - 3.5, v - 3.5) <= 3.8, C.slate).shape(6, 2, 6, 6, 6, 1, (u, v) => Math.hypot(u - 2.5, v - 2.5) <= 2.8, (x, y) => (x < 9 && y > 4 ? 0xbdf0ff : C.blue));
  if (flash) g.shape(3, 8, 4, 13, 11, 1, (u, v) => { const x = Math.abs(u - 6), y = Math.abs(v - 4); return x + y < 3 || (x === 0 && y < 7) || (y === 0 && x < 7); }, 0xfff6b0, ART_EFFECT.glow);
  return { grid: g, grip: [14.5, 3, 1] };
};
const wand = (): ThingModel => {
  const g = block(11, 21, 4);
  picture(g.box(4, 0, 1, 2, 12, 2, (_x, y) => (y < 3 ? C.gold : C.violet)), 1, 20, 0, STAR, { g: 0xffd23f }, 3);
  return { grid: g.box(4, 15, 3, 3, 2, 1, C.white), grip: [4.5, 8, 0] };
};
const fan = (): ThingModel => {
  const g = block(17, 15, 3);
  g.shape(0, 3, 0, 17, 12, 2, (u, v) => { const r = Math.hypot(u - 8, v), a = Math.atan2(v, u - 8); return r > 4 && r <= 9.4 && a > 0.35 && a < Math.PI - 0.35; }, (x, y) => { const r = Math.hypot(x - 8, y - 3), rib = Math.floor(Math.atan2(y - 3, x - 8) * 4.2) % 2 === 0; return r > 8.2 ? C.gold : rib ? C.red : C.rose; });
  for (const x of [5, 8, 11]) g.bar(8.5, 1, 1, x + 0.5, 7, 1, 1, C.bark);
  return { grid: g.box(7, 0, 0, 3, 3, 2, C.bark), grip: [8, 2, 0] };
};
const flag = (): ThingModel => {
  const g = block(24, 43, 6);
  g.box(1, 0, 2, 2, 41, 2, (x) => (x === 1 ? C.wood : C.bark)).box(0, 41, 1, 4, 2, 4, C.gold);
  g.box(3, 25, 0, 20, 15, 6, (x, y, z, u) => { const wave = 2 + Math.round(Math.sin(u * 0.45) * 1.4); return z === wave || z === wave + 1 ? (y === 25 || y === 39 ? C.gold : tone(C.teal, 1 + Math.cos(u * 0.45) * 0.12)) : null; });
  STAR.forEach((row, v) => [...row].forEach((letter, u) => { if (letter === "g") for (let z = 0; z < 6; z += 1) if (g.at(8 + u, 36 - v, z)) g.set(8 + u, 36 - v, z, C.white); }));
  return { grid: g, grip: [2, 5, 2] };
};
const trophy = (): ThingModel => {
  const g = block(17, 13, 7), shine = 0xfff0a8;
  g.roundTop(4, 0, 0, 9, 2, 6, 1, C.wine).box(6, 1, 6, 5, 1, 1, C.cream).box(7, 2, 2, 3, 3, 3, C.amber);
  for (let y = 0; y < 8; y += 1) { const r = Math.min(4.8, 2.8 + y * 0.9), rz = r * 0.72; g.shape(3, 5 + y, 0, 11, 1, 7, (u, _v, t) => ((u + 0.5 - 5.5) / r) ** 2 + ((t + 0.5 - 3.5) / rz) ** 2 <= 1, (x, _y, z, u) => (y === 7 && Math.hypot((u - 5) / r, (z - 3) / rz) < 0.66 ? C.amber : y === 7 || x === 6 ? shine : x > 10 ? C.amber : C.gold)); }
  for (const x of [0, 15]) g.box(x, 7, 3, 2, 5, 2, C.gold).box(x === 0 ? 2 : 13, 6, 3, 2, 2, 2, C.gold).box(x === 0 ? 2 : 13, 11, 3, 2, 1, 2, C.gold);
  return { grid: g, grip: [12, 4.5, 1.5] };
};
/** Bits of paper in the air: x, y, z. */
const CONFETTI = [[7, 15, 5], [12, 16, 4], [9, 19, 5], [4, 19, 5], [15, 20, 3], [1, 23, 4], [11, 23, 6], [18, 24, 5], [6, 25, 3], [14, 27, 5], [2, 28, 5], [9, 29, 4], [19, 29, 4], [5, 32, 6], [15, 32, 5]] as const;
const popper = (fired: boolean): ThingModel => {
  const g = block(21, 35, 9), yellow = 0xffd84a, papers = [C.red, C.leaf, yellow, C.sky, C.pink, C.orange];
  for (let y = 0; y < 13; y += 1) { const r = 1.2 + y * 0.24; g.cylinder(10.5, y, 4.5, r, 1, (x, _y, z) => (y === 12 && Math.hypot(x - 10, z - 4) < r - 1 ? (fired ? C.wine : papers[(x * 2 + z) % papers.length]!) : y > 10 ? yellow : (x + y) % 6 < 3 ? C.violet : C.pink)); }
  if (fired) CONFETTI.forEach(([x, y, z], i) => g.box(x, y, z, 2, 2, 2, papers[i % papers.length]!));
  return { grid: g, grip: [10.5, 5, 3] };
};
const heartRows = ["..rrr.....rrr..", ".rrrrr...rrrrr.", "rrwwrrr.rrrrrrd", "rwwrrrrrrrrrrrd", "rwrrrrrrrrrrrrd", "rrrrrrrrrrrrrrd", ".rrrrrrrrrrrrd.", "..rrrrrrrrrrd..", "...rrrrrrrrd...", "....rrrrrrd....", ".....rrrrd.....", "......rrd......", ".......d......."] as const;
const heart = (): ThingModel => {
  const g = block(15, 13, 5);
  return { grid: picture(picture(g, 0, 12, 1, heartRows, { r: C.rose, w: C.rose, d: C.wine }, 3), 0, 12, 4, heartRows.map((row, v) => (v === 0 || v > 10 ? row.replace(/./g, ".") : `.${row.slice(1, -1)}.`)), { r: 0xe8344f, w: 0xffc2cb, d: 0xc3243f }), grip: [12.5, 4, 1] };
};
const balloon = (): ThingModel => {
  const g = block(18, 42, 16);
  g.box(8, 0, 8, 1, 24, 1, C.cream).box(7, 22, 7, 3, 2, 3, C.wine).ball(8.5, 32, 8, 8, 9, 7.5, (x, y) => (x > 12 ? mixRgb(C.red, C.wine, 0.5) : x < 6 && y > 32 ? 0xf06a55 : C.red)).box(4, 35, 13, 3, 3, 1, (x, y, z) => (g.at(x, y, z - 1) ? 0xffd9c9 : null)).box(4, 34, 12, 2, 4, 1, 0xffd9c9);
  return { grid: g, grip: [8.5, 1, 8.5] };
};
const gift = (): ThingModel => {
  const g = block(15, 15, 11), ribbon = C.gold;
  g.box(1, 0, 1, 13, 8, 9, (x, _y, z) => ((x > 5 && x < 9) || (z > 4 && z < 7) ? ribbon : x === 1 ? tone(C.violet, 1.15) : C.violet)).box(0, 7, 0, 15, 3, 11, (x, _y, z) => ((x > 5 && x < 9) || (z > 4 && z < 7) ? tone(ribbon, 1.15) : tone(C.violet, 0.86)));
  for (const x of [2, 8]) g.softBox(x, 10, 4, 5, 4, 3, 1, (px, y) => (y === 11 && (px === x + 2) ? C.amber : ribbon));
  return { grid: g.box(6, 10, 4, 3, 3, 3, C.amber), grip: [12.5, 4.5, 1.5] };
};
const flowers = (): ThingModel => {
  const g = block(15, 19, 9);
  for (let y = 0; y < 9; y += 1) { const w = 3 + Math.round(y * 0.9); g.roundTop(7 - (w >> 1), y, 4 - Math.min(3, w >> 2), w, 1, Math.min(8, 3 + (w >> 1)), 1, (x) => (y === 3 || y === 4 ? C.red : (x + y) % 4 === 0 ? tone(C.cream, 0.85) : C.cream)); }
  for (const [x, y, z] of [[1, 9, 3], [12, 9, 3], [6, 9, 7]] as const) g.box(x, y, z, 2, 3, 2, C.leaf);
  for (const [x, y, z, colour] of [[3, 12, 5, C.pink], [11, 12, 5, 0xffd84a], [7, 15, 3, C.red], [7, 11, 6, C.violet]] as const) g.ball(x + 0.5, y, z, 3.2, 3, 2.6, colour).box(x, y - 1, z + 1, 2, 2, 2, C.gold);
  return { grid: g, grip: [6.5, 7, 2.5] };
};

export const PARTY_THINGS = [
  thing("microphone", "Microphone", "ไมโครโฟน", "music", "hand", microphone, { use: "sing" }),
  thing("megaphone", "Megaphone", "โทรโข่ง", "music", "hand", megaphone, { use: "sing", shows: "side" }),
  thing("guitar", "Guitar", "กีตาร์", "music", "strum", () => strings(1, C.orange, C.wood, 22), { use: "play-guitar", shows: "front-aside" }),
  thing("ukulele", "Ukulele", "อูคูเลเล่", "music", "strum", () => strings(0.78, 0x62c0f0, C.blue, 19), { use: "play-guitar", shows: "front-aside" }),
  thing("camera", "Camera", "กล้องถ่ายรูป", "party", "both", () => camera(false), { use: "photograph", inUse: () => camera(true) }),
  thing("magic-wand", "Magic wand", "ไม้กายสิทธิ์", "party", "hand", wand, { shows: "front" }),
  thing("fan", "Hand fan", "พัด", "party", "hand", fan, { shows: "front" }),
  thing("flag", "Flag", "ธง", "party", "above", flag, { shows: "front" }),
  thing("trophy", "Trophy", "ถ้วยรางวัล", "party", "both", trophy),
  thing("party-popper", "Party popper", "พลุกระดาษ", "party", "hand", () => popper(false), { use: "cheer", shows: "front", inUse: () => popper(true) }),
  thing("heart", "Heart", "หัวใจ", "party", "both", heart, { shows: "front-aside" }),
  thing("balloon", "Balloon", "ลูกโป่ง", "party", "above", balloon),
  thing("gift", "Gift", "ของขวัญ", "party", "both", gift),
  thing("flowers", "Flowers", "ช่อดอกไม้", "party", "hand", flowers),
] as const;
