import { toneRgb as tone } from "../../voxelArt/artColour.js";
import { ART_EFFECT } from "../../voxelArt/artGrid.js";
import { block, PAINT as C, thing, type ThingModel } from "./thing.js";

// Every thing is drawn a good deal larger than life: on the map it is only as many pixels high as it has cubes.

const CUP_GRIP = 3;
/** A cup with something in it, and room for a straw or a handle on the right. */
function cup(high: number, side: (y: number, x: number) => number, inside: number, more?: (g: ThingModel["grid"]) => void): ThingModel {
  const g = block(11, high + 7, 6);
  g.roundTop(0, 0, 0, 8, high, 6, 2, (x, y) => side(y, x)).roundTop(1, high - 1, 1, 6, 1, 4, 1, inside);
  more?.(g);
  return { grid: g, grip: [4, CUP_GRIP, 1] };
}
const straw = (g: ThingModel["grid"], from: number, colour: number) => g.box(4, from, 3, 1, 6, 1, colour).box(4, from + 5, 3, 3, 1, 1, tone(colour, 1.15));

const fullPlate = (): ThingModel => {
  const g = block(17, 9, 9), greens = [C.leaf, 0xd9e27a, 0xe9ecab, 0xc4d65e];
  g.roundTop(0, 0, 0, 17, 2, 9, 4, (_x, y) => (y ? C.white : C.blue)).roundTop(2, 2, 1, 13, 1, 7, 3, 0xe4ddc4);
  g.ball(8.5, 3, 4.5, 5.6, 4.6, 3.4, (x, y, z) => (y < 2 ? null : greens[(x * 5 + y * 3 + z * 7) % 4]!));
  for (const [x, y, z] of [[5, 4, 6], [10, 5, 5], [8, 6, 3]] as const) g.box(x, y, z, 2, 2, 2, C.red);
  for (const [x, y, z] of [[7, 4, 7], [12, 3, 6], [4, 3, 6]] as const) g.box(x, y, z, 2, 1, 1, C.orange);
  return { grid: g.box(14, 2, 2, 2, 2, 4, C.moss), grip: [13.5, 0, 2.5] };
};
const noodleBowl = (): ThingModel => {
  const g = block(17, 12, 11);
  for (let y = 0; y < 7; y += 1) { const r = 3.6 + Math.sqrt(y) * 1.5, rz = r * 0.72; g.shape(0, y, 0, 15, 1, 11, (u, _v, t) => ((u + 0.5 - 7.5) / r) ** 2 + ((t + 0.5 - 5.5) / rz) ** 2 <= 1, (x) => (y === 6 ? C.white : y === 4 && x % 4 < 2 ? C.gold : C.red)); }
  g.shape(1, 6, 1, 13, 1, 9, (u, _v, t) => ((u + 0.5 - 6.5) / 6.1) ** 2 + ((t + 0.5 - 4.5) / 4) ** 2 <= 1, (x, _y, z) => ((x + (z >> 1)) % 3 ? 0xf7cf62 : C.amber));
  g.box(3, 7, 5, 4, 1, 3, C.white).box(4, 7, 6, 2, 1, 1, C.gold).box(9, 7, 6, 3, 1, 2, C.leaf).box(8, 7, 3, 2, 1, 2, C.wine);
  return { grid: g.bar(10, 7, 3, 16, 10, 3, 1, C.bark).bar(9, 7, 5, 16, 9, 6, 1, C.wood), grip: [12.5, 1.5, 1.5] };
};
const banana = (): ThingModel => {
  const g = block(11, 15, 4), left = [5, 4, 2, 1, 1, 0, 0, 0, 0, 1, 1, 2, 4, 5, 6], wide = [2, 3, 5, 5, 5, 5, 5, 5, 5, 4, 4, 4, 2, 2, 2], last = left.length - 1;
  left.forEach((x, y) => g.box(x, y, y === 0 || y > last - 3 ? 1 : 0, wide[y]!, 1, y === 0 || y > last - 3 ? 2 : 3, (px) => (y === 0 ? C.bark : y > last - 2 ? C.bark : y === last - 2 ? C.leaf : px === x ? C.amber : px < x + 3 ? 0xffd23f : 0xfff0a0)));
  return { grid: g, grip: [2.5, 3, 0] };
};
const apple = (): ThingModel => {
  const g = block(8, 11, 7);
  g.ball(4, 4, 3.5, 4, 4, 3.5, (x, y) => (x < 3 && y > 3 ? 0xef6350 : x > 5 ? C.wine : C.red)).box(1, 5, 6, 2, 2, 1, 0xffc9b0).box(3, 7, 3, 2, 3, 1, C.bark).box(5, 8, 3, 3, 2, 1, C.leaf);
  return { grid: g, grip: [4, 2, 0] };
};
const iceCream = (): ThingModel => {
  const g = block(9, 17, 7);
  for (let y = 0; y < 7; y += 1) { const r = 1 + y * 0.42; g.shape(0, y, 0, 9, 1, 7, (u, _v, t) => (u + 0.5 - 4.5) ** 2 + (t + 0.5 - 3.5) ** 2 <= r * r, (x) => ((x + y) % 3 ? 0xe2963f : C.bark)); }
  g.ball(4.5, 8.5, 3.5, 4.5, 3, 3.5, (x) => (x < 3 ? 0xffa9bd : C.pink)).ball(4.5, 12, 3.5, 3.6, 3, 3, (x) => (x < 3 ? C.white : C.cream)).box(3, 14, 3, 3, 2, 2, C.red);
  return { grid: g, grip: [4.5, 5, 1] };
};
const cake = (): ThingModel => {
  const g = block(15, 13, 9);
  g.roundTop(0, 0, 0, 15, 1, 9, 3, C.steel).roundTop(1, 1, 0, 13, 6, 8, 3, (x, y) => (y > 5 || (y === 5 && x % 3 !== 0) || (y === 4 && x % 3 === 1) ? C.white : y === 2 ? C.cream : C.pink));
  for (const [x, z] of [[5, 4], [8, 4], [5, 1], [8, 1]] as const) g.box(x, 7, z, 2, 1, 2, C.red);
  // Two candles, one below each cheek, so that the mouth between them stays free.
  for (const x of [2, 11]) g.box(x, 7, 4, 2, 3, 2, (_x, y) => (y % 2 ? C.sky : C.white)).box(x, 10, 4, 2, 3, 2, 0xffd84a, ART_EFFECT.glow).box(x, 10, 4, 2, 1, 2, C.orange, ART_EFFECT.glow);
  return { grid: g, grip: [12.5, 1, 1.5] };
};

export const FOOD_THINGS = [
  thing("coffee", "Coffee", "กาแฟ", "drinks", "hand", () => cup(8, (y) => (y === 2 || y === 3 ? C.orange : C.white), C.coffee, (g) => g.box(8, 2, 2, 3, 5, 2, (x, y) => (x > 9 || y === 2 || y === 6 ? C.cream : null))), { use: "drink" }),
  thing("thai-tea", "Thai tea", "ชาไทย", "drinks", "hand", () => cup(9, (y, x) => (y > 6 ? C.cream : x === 1 ? 0xffb35c : C.orange), 0xffc27a, (g) => straw(g, 9, C.leaf)), { use: "drink" }),
  thing("cola", "Cola", "น้ำอัดลม", "drinks", "hand", () => cup(11, (y, x) => (y === 0 || y === 10 ? C.steel : (x + y) % 9 < 2 ? C.cream : x === 1 ? 0xef6350 : C.red), 0xdfe8f2, (g) => g.box(3, 10, 2, 2, 1, 1, C.slate)), { use: "drink" }),
  thing("bubble-tea", "Bubble tea", "ชานมไข่มุก", "drinks", "hand", () => cup(9, (y, x) => (y > 7 ? C.pink : y < 4 ? ((x >> 1) + (y >> 1)) % 2 ? C.coffee : 0xd9a06b : x === 1 ? 0xf6d3a4 : 0xe6b27c), 0xffb0c6, (g) => straw(g, 9, C.violet)), { use: "drink" }),
  thing("water-bottle", "Water", "น้ำเปล่า", "drinks", "hand", () => { const g = block(6, 15, 6); g.roundTop(0, 0, 0, 6, 11, 6, 2, (x, y) => (y > 3 && y < 8 ? C.blue : x === 1 ? 0xb9ecff : 0x6cc4f2)).roundTop(1, 11, 1, 4, 1, 4, 1, 0x6cc4f2).box(2, 12, 2, 2, 2, 2, C.white); return { grid: g, grip: [3, 4, 0] }; }, { use: "drink" }),
  thing("som-tam", "Papaya salad", "ส้มตำ", "food", "both", fullPlate, { use: "eat" }),
  thing("noodles", "Noodle bowl", "ก๋วยเตี๋ยว", "food", "both", noodleBowl, { use: "eat" }),
  thing("banana", "Banana", "กล้วย", "food", "hand", banana, { use: "eat", shows: "front" }),
  thing("apple", "Apple", "แอปเปิล", "food", "hand", apple, { use: "eat" }),
  thing("ice-cream", "Ice cream", "ไอศกรีม", "food", "hand", iceCream, { use: "eat" }),
  thing("cake", "Birthday cake", "เค้กวันเกิด", "food", "both", cake),
] as const;
