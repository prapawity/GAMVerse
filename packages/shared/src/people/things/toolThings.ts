import { toneRgb as tone } from "../../voxelArt/artColour.js";
import { ART_EFFECT } from "../../voxelArt/artGrid.js";
import { block, PAINT as C, thing, type ThingModel } from "./thing.js";

const DROP = 0x6fd0ff;

const closedUmbrella = (): ThingModel => {
  const g = block(10, 21, 7);
  for (let y = 1; y < 13; y += 1) g.cylinder(3.5, y, 3.5, y > 10 ? 2.2 : 1.4 + y * 0.22, 1, (x) => (y === 9 ? C.gold : x === 3 ? C.cream : x > 4 ? C.wine : C.red));
  return { grid: g.box(3, 0, 3, 1, 1, 1, C.steel).box(3, 13, 3, 2, 7, 2, C.wood).box(3, 19, 3, 6, 2, 2, C.wood).box(7, 16, 3, 2, 3, 2, C.wood), grip: [4, 14, 3.5] };
};
const openUmbrella = (): ThingModel => {
  const r = 17, g = block(35, 42, 27), cx = 17.5, cz = 13.5, shaft = 26, low = 31;
  g.box(shaft, 0, 12, 2, low + 2, 2, (_x, y) => (y < 4 ? C.bark : C.steel));
  for (let y = 0; y < 10; y += 1) {
    const out = r * Math.sqrt(1 - (y / 10.5) ** 2);
    g.shape(0, low + y, 0, 35, 1, 27, (u, _v, t) => { const q = Math.hypot(u + 0.5 - cx, (t + 0.5 - cz) * 1.28); const rim = y === 0 && Math.cos(Math.atan2(t + 0.5 - cz, u + 0.5 - cx) * 8) < -0.6; return q <= out && !rim && (y > 3 || q > out - 3.4); },
      (x, _y, z) => (Math.floor(((Math.atan2(z + 0.5 - cz, x + 0.5 - cx) / Math.PI + 1) * 4 + 0.5)) % 2 ? C.cream : y === 0 ? C.wine : C.red));
  }
  return { grid: g.box(17, low + 9, 13, 1, 2, 1, C.gold), grip: [shaft + 1, 2, 13] };
};
const wateringCan = (pouring: boolean): ThingModel => {
  const g = block(8, 18, 24), body = C.teal;
  g.roundTop(0, 0, 4, 8, 8, 10, 3, (x, y) => (y === 1 || y === 6 ? tone(body, 0.75) : x < 2 ? tone(body, 1.15) : body)).roundTop(1, 7, 5, 6, 1, 8, 2, tone(body, 0.6));
  g.bar(4, 2, 13, 4, 8, 18, 2, body).box(1, 8, 17, 6, 3, 2, (_x, y) => (y === 9 ? C.gold : tone(C.gold, 0.8))).box(3, 8, 5, 2, 5, 8, (_x, y, z) => (y === 12 || z === 5 || z === 12 ? tone(body, 0.7) : null));
  if (pouring) for (const [x, y, z] of [[1, 5, 20], [4, 6, 19], [6, 4, 20], [2, 1, 22], [5, 1, 20], [3, 3, 21], [6, 0, 22], [1, 2, 20]] as const) g.box(x, y, z, 2, 2, 1, DROP, ART_EFFECT.glow);
  return { grid: g, grip: [4, 12, 9] };
};
/** Carried with the brush behind the shoulder; to sweep, the pose turns it upside down. */
const broom = (): ThingModel => {
  const g = block(13, 31, 5);
  g.box(5, 0, 1, 2, 21, 2, (x) => (x === 5 ? 0xc98242 : C.wood));
  for (let y = 0; y < 11; y += 1) { const w = 5 + Math.round(y * 0.65); g.box(6 - (w >> 1), 20 + y, 0, w, 1, 4, (x) => (y === 1 || y === 2 ? C.red : (x + (y >> 3)) % 3 === 0 ? C.amber : C.gold)); }
  return { grid: g, grip: [6, 12.5, 2] };
};
const hammer = (): ThingModel => {
  const g = block(15, 25, 7);
  g.box(6, 0, 2, 3, 18, 3, (x, y) => (y < 6 ? (y % 2 ? C.wine : C.red) : x === 6 ? 0xc98242 : C.wood)).softBox(0, 16, 0, 15, 8, 7, 1, (x) => (x === 3 || x === 11 ? C.gold : x < 3 || x > 11 ? 0xdfe8f2 : C.steel));
  return { grid: g, grip: [7.5, 6, 3.5] };
};
const torch = (): ThingModel => {
  const g = block(11, 34, 7), high = 16;
  g.box(4, 0, 2, 3, high, 3, (x, y) => (y % 5 === 4 ? C.gold : x === 4 ? 0xc98242 : C.wood)).roundTop(3, high - 1, 1, 5, 4, 5, 1, (_x, y) => (y === high + 2 ? C.gold : C.slate));
  for (const [colour, r, tall, deep] of [[C.red, 5, 14, 1.6], [C.orange, 3.9, 10.5, 2.6], [0xffdf55, 2.5, 6.5, 3.5]] as const) for (let y = 0; y < tall; y += 1) {
    const w = r * Math.sin(Math.PI * Math.min(1, 0.3 + (y / tall) * 0.75)) + 0.25;
    g.shape(0, high + 3 + y, 0, 11, 1, 7, (u, _v, t) => Math.abs(u + 0.5 - 5.5 - Math.sin((y / tall) * 5) * 0.5) <= w && Math.abs(t + 0.5 - 3.5) <= deep, colour, ART_EFFECT.glow);
  }
  return { grid: g, grip: [5.5, 4, 3] };
};
const fishingRod = (): ThingModel => {
  const g = block(8, 45, 6);
  g.box(2, 0, 1, 3, 9, 3, (_x, y) => (y === 8 || y === 0 ? C.gold : C.bark)).box(3, 9, 2, 2, 22, 2, (_x, y) => (y % 7 === 0 ? C.gold : C.amber)).box(3, 31, 2, 1, 12, 1, C.amber).box(5, 6, 1, 2, 4, 4, C.steel);
  return { grid: g.box(4, 37, 2, 1, 6, 1, C.white).box(3, 33, 1, 3, 4, 3, (_x, y) => (y > 34 ? C.red : C.white)), grip: [3.5, 7, 2.5] };
};

export const TOOL_THINGS = [
  thing("umbrella", "Umbrella", "ร่ม", "tools", "stick", closedUmbrella),
  thing("umbrella-open", "Open umbrella", "กางร่ม", "tools", "above", openUmbrella),
  thing("watering-can", "Watering can", "บัวรดน้ำ", "tools", "hang", () => wateringCan(false), { use: "water-plants", shows: "side", inUse: () => wateringCan(true) }),
  thing("broom", "Broom", "ไม้กวาด", "tools", "shoulder", broom, { use: "sweep" }),
  thing("hammer", "Hammer", "ค้อน", "tools", "shoulder", hammer),
  thing("torch", "Torch", "คบไฟ", "tools", "above", torch, { shows: "front-aside" }),
  thing("fishing-rod", "Fishing rod", "เบ็ดตกปลา", "tools", "shoulder", fishingRod),
] as const;
