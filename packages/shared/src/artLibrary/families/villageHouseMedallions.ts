import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { HONEY, INK, MOSS, PAPER, PLUM, TEAL, rgb, tone } from "../materials.js";
import { CREAM, RED, SEA, WHEAT, flat, own, type Finish, type Picture } from "./villageHouseCarpets.js";

// Round pictures of 2 m on the floor of a team house. Each shows the sign that one also sees on the gate, so that people know where they are.

const SIZE = 66, R = SIZE / 2;
/** A round floor picture; the drawing gets the distances from its middle. */
const round = (picture: (dx: number, dz: number, r: number) => Rgb | null) => flat(SIZE, SIZE, (x, z) => { const dx = x + 0.5 - R, dz = z + 0.5 - R, r = Math.hypot(dx, dz); return r > R ? null : picture(dx, dz, r); });
/** Two rings and a plain ground around a sign. */
const medal = (ground: Rgb, ring: Rgb, line: Rgb, sign: Picture) => round((dx, dz, r) => (r > R - 4 ? ring : r > R - 6 ? line : sign(dx, dz) ?? (r > R - 8 ? tone(ground, 0.8) : ground)));

/** An ear of wheat that stands upright, grains in pairs, with three hairs at its tip. */
const wheat = (ground: Rgb) => medal(ground, WHEAT, tone(ground, 0.65), (dx, dz) => {
  const side = Math.abs(dx) * 0.76, up = 21 - (dz + 2) * 0.8;
  if (side < 1.2 && up > 0 && up < 40) return tone(WHEAT, 0.74);
  if (up > 13 && up < 38) return side < 10.5 - Math.max(0, up - 27) * 0.6 && (up - side * 0.9 + 20) % 7 < 4.6 ? (dx < 0 ? tone(WHEAT, 1.25) : WHEAT) : null;
  return up >= 38 && up < 44 && Math.abs(side - (up - 34) * 0.7) < 1 ? WHEAT : null;
});
/** A flower with six petals between leaves. */
const flower = (ground: Rgb) => medal(ground, tone(ground, 1.5), tone(ground, 0.65), (dx, dz) => {
  const r = Math.hypot(dx, dz), turn = Math.atan2(dz, dx), petal = Math.abs(Math.cos(turn * 3)), leaf = Math.abs(Math.sin(turn * 3));
  if (r < 5) return WHEAT;
  if (r < 6.2) return tone(WHEAT, 0.7);
  if (r < 9 + petal * 9) return petal < 0.3 ? rgb("#c25a7c") : r < 11 ? rgb("#f7b4c4") : rgb("#ee8aa4");
  return r < 13 + leaf * 10 && leaf > 0.8 ? rgb("#a9d86a") : null;
});
/** A star of snow with six arms. */
const snow = (ground: Rgb) => medal(ground, PAPER, tone(ground, 0.65), (dx, dz) => {
  const r = Math.hypot(dx, dz), part = Math.PI / 3, turn = ((Math.atan2(dx, -dz) % part) + part * 1.5) % part - part / 2, along = r * Math.cos(turn), off = Math.abs(r * Math.sin(turn));
  return along < 24 && (off < 1.5 || r < 5 || (off < 7 && (Math.abs(along - off * 0.9 - 13) < 1.5 || Math.abs(along - off * 0.9 - 19) < 1.4 && off < 5))) ? PAPER : null;
});
/** Play: the arrow of the gate, inside a ring of light. */
const play = (ground: Rgb) => medal(rgb("#2a2850"), tone(ground, 1.2), rgb("#2a2850"), (dx, dz) => { const r = Math.hypot(dx, dz); return r > 24 ? null : dx > -8 && dx < 13 - Math.abs(dz) * 1.62 ? PAPER : r > 21 ? tone(ground, 1.4) : ground; });
/** An open book with rays of light above it. */
const book = (ground: Rgb) => medal(ground, WHEAT, tone(ground, 0.65), (dx, dz) => {
  const x = Math.abs(dx), sag = x < 9 ? (9 - x) * 0.35 : 0;
  if (dz > -7 + sag && dz < 13 + sag && x < 21) return x > 19.5 || dz > 11 + sag ? tone(ground, 0.45) : x < 0.8 ? tone(CREAM, 0.66) : x > 4 && x < 17 && Math.floor(dz - sag + 9) % 4 === 0 && dz < 9 + sag ? tone(CREAM, 0.62) : CREAM;
  const turn = Math.atan2(-dz + 2, dx), r = Math.hypot(dx, dz - 2);
  return dz < -9 && r > 15 && r < 24 && Math.abs(((turn / Math.PI) * 6 + 0.5) % 1 - 0.5) < 0.13 ? WHEAT : null;
});
/** A compass of inlaid wood: eight points, a rope around it, and a red point to the north. */
const compass = (dark: Rgb) => round((dx, dz, r) => {
  if (r > R - 5) return (Math.floor((Math.atan2(dz, dx) / Math.PI) * 24) + 48) % 2 ? CREAM : tone(HONEY.colour, 0.8);
  if (r > R - 7) return tone(dark, 0.7);
  const point = (a: number, b: number, long: number, wide: number) => a > 0 && a < long && Math.abs(b) < wide * (1 - a / long);
  for (const [ax, az, long, wide] of [[0, -1, 26, 8], [0, 1, 26, 8], [1, 0, 26, 8], [-1, 0, 26, 8], [0.707, 0.707, 18, 6], [-0.707, 0.707, 18, 6], [0.707, -0.707, 18, 6], [-0.707, -0.707, 18, 6]] as const) {
    const a = dx * ax + dz * az, b = dx * az - dz * ax;
    if (point(a, b, long, wide)) return az === -1 ? (b < 0 ? RED : tone(RED, 1.3)) : long > 20 ? (b < 0 ? CREAM : WHEAT) : b < 0 ? tone(SEA, 1.2) : SEA;
  }
  return Math.abs(r - 15) < 1 ? tone(dark, 1.4) : dark;
});

const DEEP_BLUE = own("blue", "blue", "น้ำเงิน", "#22548a"), GREEN = own("green", "green", "เขียว", "#2c6b52"), DEEP_RED = own("red", "red", "แดง", "#a8322c");
const medals = (id: string, en: string, th: string, search: readonly string[], finishes: readonly Finish[], build: (colour: Rgb) => ReturnType<typeof flat>) => inFinishes(finishes, (finish) => ({ model: `floor-${id}`, name: { en: `${en} on the floor`, th: `${th}บนพื้น` }, category: "rugs", search: ["round", "rug", "พรม", "วงกลม", ...search], size: [SIZE, 1, SIZE], flat: true, build: () => build(finish.colour) }));
export const VILLAGE_MEDALLION_MODELS: readonly ArtModelDef[] = [
  ...medals("compass", "Compass", "เข็มทิศ", ["compass", "sea", "ทะเล"], [DEEP_BLUE, GREEN], compass), ...medals("wheat", "Ear of wheat", "รวงข้าว", ["wheat"], [GREEN, DEEP_RED], wheat), ...medals("flower", "Flower", "ดอกไม้", ["flower"], [MOSS], flower),
  ...medals("snow", "Star of snow", "เกล็ดหิมะ", ["snow", "winter"], [DEEP_RED, DEEP_BLUE], snow), ...medals("play", "Play sign", "ปุ่มเล่น", ["film", "game"], [TEAL, PLUM], play), ...medals("book", "Open book", "หนังสือเปิด", ["book", "library"], [GREEN, DEEP_RED], book),
];
