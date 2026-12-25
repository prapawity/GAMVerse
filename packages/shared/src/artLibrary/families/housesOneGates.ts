import type { Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, HONEY, INK, LAMP_LIGHT, METAL, MOSS, PAPER, WALNUT, WHITEWOOD, rgb, tone, wood } from "../materials.js";
import { bark, GREEN, leafClump } from "./gardenParts.js";
import { ASTER, BRASS_DARK, BRASS_LIGHT, DEEP, facingDisc, IRON, star, STONE_LIGHT, SUNFLOWER, standingBloom, type Coloured, type SunflowerLook } from "./housesOneParts.js";
import { Painting } from "./wallsPainting.js";

// The gates of six team houses. Each has an outline of its own, and lamps, so that people see from far where the door is.

/** All gates leave the way of 2 m free between their posts. */
const W = 88, MID = W / 2, POST_X = [2, W - 11] as const;
/** Gates face the viewer like pictures do, so they get as much light. */
const FRONT_LIGHT = 0.93;
const gateGrid = (high: number, deep: number) => new ArtGrid(W, high, deep, FRONT_LIGHT);
const glow = ART_EFFECT.glow;
/** A lamp with a dark cap that hangs from (x, y). */
function hangingLamp(grid: ArtGrid, x: number, y: number, z: number, cap: Rgb): void {
  grid.box(x - 1, y - 2, z - 1, 2, 3, 2, INK).box(x - 3, y - 5, z - 3, 6, 3, 6, cap).box(x - 3, y - 12, z - 3, 6, 7, 6, LAMP_LIGHT, glow).box(x - 4, y - 13, z - 4, 8, 1, 8, cap);
}

/** Leaves over a frame of wood, and one flower as big as a wheel. */
function flowerGate(look: SunflowerLook): ArtGrid {
  const grid = gateGrid(97, 20), board = WHITEWOOD.colour;
  for (const x of POST_X) grid.box(x - 1, 0, 4, 11, 5, 12, tone(STONE_LIGHT, 0.82)).box(x + 1, 5, 6, 7, 58, 8, (_x, y, _z, u) => (u === 0 || y % 14 === 0 ? tone(board, 0.8) : board));
  grid.box(0, 58, 5, W, 5, 3, wood(HONEY.colour, 6)).box(0, 58, 12, W, 5, 3, wood(HONEY.colour, 6));
  for (const x of POST_X) for (const [y, side] of [[14, -1], [30, 1], [45, -1]] as const) leafClump(grid, x + 4.5 + side * 2, y, 10, 8, 6, 8, GREEN);
  for (const [x, y] of [[8, 60], [22, 64], [66, 64], [80, 60], [33, 68], [55, 68]] as const) leafClump(grid, x, y, 10, 11, 7, 9, GREEN);
  for (const [x, y, r] of [[17, 64, 9], [71, 64, 9], [6, 36, 6], [82, 26, 6]] as const) standingBloom(grid, x, y, 14, r, look, 2);
  standingBloom(grid, MID, 72, 14, 19, look);
  for (const x of [29, 59]) hangingLamp(grid, x, 60, 10, BRASS_DARK);
  return grid;
}

/** Steel beams on feet of brick, with the board of a workshop. */
function steelGate(colour: Rgb): ArtGrid {
  const grid = gateGrid(84, 18), steel = tone(IRON, 1.12), brick: ArtPaint = (x, y, z) => (y % 5 === 4 || (x + z + (Math.floor(y / 5) % 2) * 5) % 10 === 0 ? rgb("#e0b8a0") : rgb("#a8442f"));
  for (const x of POST_X) {
    grid.box(x - 2, 0, 2, 13, 14, 14, brick).box(x - 2, 14, 1, 13, 2, 16, STONE_LIGHT);
    grid.box(x, 16, 5, 9, 66, 8, (_x, y, z, u) => (u === 4 && z === 12 && y % 8 < 2 ? METAL : u < 2 || u > 6 ? tone(steel, 1.25) : tone(steel, 0.8)));
  }
  for (const y of [57, 80]) grid.box(0, y, 5, W, 4, 8, (_x, _y, _z, _u, v) => (v === 3 ? tone(steel, 1.3) : steel));
  for (let i = 0; i < 6; i += 1) grid.bar(8 + i * 12, i % 2 ? 79 : 60, 9, 20 + i * 12, i % 2 ? 60 : 79, 9, 3, steel);
  // The board: a cog wheel between two bars.
  const board = new Painting(48, 30);
  board.fill(tone(INK, 0.8)).rect(2, 2, 44, 26, colour);
  board.where((x, y) => { const dx = x + 0.5 - 24, dy = (y + 0.5 - 15) * 0.75, r = Math.hypot(dx, dy), tooth = Math.cos(Math.atan2(dy, dx) * 8) > 0; return r < (tooth ? 10.4 : 8) && r > 3.4; }, INK).rect(5, 13, 6, 4, INK).rect(37, 13, 6, 4, INK);
  grid.box(20, 54, 13, 48, 30, 3, board.paint()).box(20, 54, 4, 48, 30, 1, colour);
  for (const x of [14, 74]) hangingLamp(grid, x, 57, 9, colour);
  return grid;
}

/** Two trunks carry a roof of shingles; lanterns hang from the beam. */
function logGate({ roof }: { roof: Rgb }): ArtGrid {
  const grid = gateGrid(93, 30), trunk = bark(WALNUT.colour), cut = rgb("#e6bd83"), c = 15;
  for (const x of POST_X) {
    grid.cylinder(x + 4.5, 0, c, 6.6, 66, trunk).cylinder(x + 4.5, 0, c, 8.4, 4, trunk, 0, 7);
    leafClump(grid, x + (x < MID ? 1 : 8), 5, c + 6, 7, 4, 6, GREEN);
  }
  const log = (y: number, from: number, to: number, r: number) => grid.shape(from, y - r, c - r, to - from, r * 2, r * 2, (_u, v, t) => Math.hypot(v + 0.5 - r, t + 0.5 - r) <= r, (x, py, z) => (x < from + 1 || x >= to - 1 ? (Math.hypot(py + 0.5 - y, z + 0.5 - c) < r * 0.5 ? tone(cut, 0.86) : cut) : (py + z) % 5 === 0 ? tone(WALNUT.colour, 0.8) : tone(WALNUT.colour, 1.08)));
  log(60, 0, W, 6);
  // Two slopes that meet over the middle of the way, boards from side to side.
  for (let t = 0; t < 30; t += 1) { const rise = Math.round(24 * (1 - Math.abs(t - 14.5) / 15)); grid.box(0, 66 + rise, t, W, 4, 1, (x, y) => (y === 66 + rise && t > 26 ? tone(roof, 0.6) : (x + (Math.floor(t / 5) % 2) * 5) % 10 === 0 || t % 5 === 0 ? tone(roof, 0.72) : (Math.floor(x / 10) + Math.floor(t / 5)) % 3 ? roof : tone(roof, 1.12))); }
  for (const x of [1, W - 5]) for (let t = 2; t < 28; t += 1) grid.box(x, 64, t, 4, Math.max(1, Math.round(24 * (1 - Math.abs(t - 14.5) / 15)) + 2), 1, tone(WALNUT.colour, 0.8));
  // A slice of wood with a pine.
  facingDisc(grid, MID, 53, 22, 12, 3, (dx, dy) => (Math.hypot(dx, dy) > 10.4 ? tone(WALNUT.colour, 0.75) : (dy > -5 && dy < 8 && Math.abs(dx) < 1.2 + ((8 - dy) % 4.4) * 1.1 + (8 - dy) * 0.14) || (dy <= -5 && dy > -8 && Math.abs(dx) < 1.6) ? rgb("#1f5a38") : cut));
  for (const x of [19, 69]) hangingLamp(grid, x, 56, 22, INK);
  return grid;
}

/** A round arch of white stone with a band of night, and a planet with its ring on top. */
function starGate(colour: Rgb): ArtGrid {
  const grid = gateGrid(95, 18), foot = 26, night = new Painting(W, 96), stoneLight = rgb("#f2efe9");
  const away = (x: number, y: number) => (y < foot ? Math.abs(x + 0.5 - MID) : Math.hypot(x + 0.5 - MID, (y + 0.5 - foot) * 0.86)), inside = (x: number, y: number, inner: number, outer: number) => { const r = away(x, y); return r <= outer && r >= inner; };
  night.where((x, y) => inside(x, y, 31.5, 43.5), stoneLight).where((x, y) => inside(x, y, 33.8, 41.2), colour);
  for (const degrees of [18, 45, 72, 108, 135, 162]) { const a = (degrees * Math.PI) / 180; night.polygon(star(MID + Math.cos(a) * 37.6, foot + (Math.sin(a) * 37.6) / 0.86, 4.6, 2), BRASS_LIGHT); }
  for (const x of [6.5, 81.5]) for (const y of [16]) night.polygon(star(x, y, 4.6, 2), BRASS_LIGHT);
  grid.box(0, 0, 3, W, 80, 12, (x, y, z) => (z === 3 || z === 14 ? night.at(x, y) : inside(x, y, 31.5, 43.5) ? stoneLight : null));
  for (const x of [0, W - 13]) grid.box(x, 0, 1, 13, 8, 16, (_x, y) => (y === 7 ? stoneLight : tone(stoneLight, 0.8)));
  grid.box(MID - 3, 76, 6, 6, 5, 6, BRASS_DARK).ball(MID, 87, 9, 8, 8, 7, (_x, y) => (y % 6 < 2 ? BRASS_DARK : BRASS_LIGHT), glow);
  grid.shape(MID - 17, 86, 0, 34, 2, 18, (u, _v, t) => { const r = Math.hypot((u - 16.5) / 16.5, (t - 8.5) / 8.5); return r <= 1 && r > 0.68; }, stoneLight);
  for (const x of [6, W - 6]) grid.softBox(x - 4, 8, 14, 8, 8, 4, 2, LAMP_LIGHT, glow);
  return grid;
}

const LOTUS = [".....g.....", "....ggg....", "..g.ggg.g..", ".gg.ggg.gg.", "ggg.ggg.ggg", "gggg.g.gggg", ".ggggggggg.", "..ggggggg.."] as const;
/** Pillars of teak and a roof as on old Thai houses: steep, with golden edges that turn up at their ends. */
function teakGate(tiles: Rgb): ArtGrid {
  const D = 24, grid = gateGrid(112, D), teak = rgb("#7c3a22"), gold = BRASS_LIGHT, eave = 58, high = 42, half = (t: number) => 43 * (1 - t) ** 1.25 + 1;
  for (const x of POST_X) grid.box(x - 2, 0, 5, 13, 6, 14, STONE_LIGHT).box(x, 6, 7, 9, 52, 10, (_x, y, _z, u) => (y < 9 || (y > 38 && y < 42) || y > 54 ? gold : u === 4 ? tone(teak, 0.76) : teak));
  grid.box(0, 50, 8, W, 8, 8, (_x, _y, _z, u, v) => (v < 2 || v > 5 ? gold : (u + v) % 8 < 3 ? tone(teak, 1.3) : teak));
  for (let v = 0; v < high; v += 1) {
    const h = Math.round(half(v / high)), inner = h - 6;
    grid.box(MID - h, eave + v, 0, h * 2, 2, D, (x, _y, z) => (z >= D - 3 || z < 3 ? gold : (z + (Math.floor(v / 4) % 2) * 3) % 6 === 0 || v % 4 === 0 ? tone(tiles, 0.74) : x < MID ? tone(tiles, 1.08) : tiles));
    if (inner > 0) grid.box(MID - inner, eave + v, D - 5, inner * 2, 1, 5, (_x, _y, z) => (z < D - 3 ? teak : null)).box(MID - inner, eave + v, D - 3, inner * 2, 1, 3, null);
  }
  const lotus = new Painting(33, 24, eave + 5); lotus.stamp(0, 0, LOTUS.flatMap((row) => { const wide = [...row].map((c) => c.repeat(3)).join(""); return [wide, wide]; }), { g: gold });
  grid.box(MID - 16, eave + 5, D - 5, 33, 24, 3, lotus.paint());
  // The finials: a slim horn on the ridge, and two at the ends of the eaves.
  grid.box(MID - 2, eave + high, D - 4, 4, 5, 3, gold).box(MID - 1, eave + high + 5, D - 3, 3, 7, 2, gold);
  for (const side of [-1, 1]) grid.box(MID + side * 41 - 2, eave + 2, D - 3, 4, 5, 3, gold).box(MID + side * 43 - (side > 0 ? 2 : 0), eave + 6, D - 3, 2, 6, 3, gold);
  for (const x of [19, 69]) hangingLamp(grid, x, 50, 12, rgb("#a8261c"));
  return grid;
}

/** The keys of a piano over the way, and two notes of brass. */
function pianoGate(colour: Rgb): ArtGrid {
  const grid = gateGrid(100, 18), KEY = 7, keys = { x: 9, count: 10, y: 50, high: 20 }, black = rgb("#2a2333"), ivory = rgb("#fffaf0");
  for (const x of POST_X) grid.box(x - 2, 0, 2, 13, 6, 14, black).box(x, 6, 5, 9, 44, 8, (_x, y, _z, u) => (y % 19 < 2 ? BRASS_LIGHT : u === 0 || u === 8 ? tone(colour, 0.78) : colour));
  grid.box(0, 48, 2, W, 26, 12, (_x, _y, _z, _u, v) => (v < 2 || v > 22 ? tone(colour, 1.12) : colour)).box(0, 72, 1, W, 3, 14, black);
  grid.box(keys.x, keys.y, 14, keys.count * KEY, keys.high, 2, (_x, _y, _z, u) => (u % KEY === KEY - 1 ? tone(ivory, 0.62) : ivory));
  for (const key of [0, 1, 3, 4, 5, 7, 8]) grid.box(keys.x + key * KEY + 4, keys.y + 8, 14, 5, keys.high - 8, 3, black);
  // Two eighth notes on the ridge.
  for (const x of [MID - 13, MID + 9]) grid.box(x + 5, 80, 7, 3, 17, 4, BRASS_LIGHT).softBox(x - 3, 75, 5, 11, 8, 8, 3, BRASS_LIGHT);
  grid.box(MID - 8, 93, 7, 25, 7, 4, (_x, y) => (y > 97 ? tone(BRASS_LIGHT, 1.3) : BRASS_LIGHT));
  for (const x of [6, W - 7]) grid.box(x - 3, 75, 5, 7, 2, 7, black).softBox(x - 4, 77, 4, 9, 9, 9, 3, LAMP_LIGHT, glow);
  return grid;
}

type Gate = { id: string; name: LocalText; search: readonly string[]; size: readonly [number, number, number]; finishes: readonly Coloured[]; build(finish: Coloured): ArtGrid };
const GATES: readonly Gate[] = [
  { id: "flower", name: { en: "Gate with a giant flower", th: "ซุ้มประตูดอกไม้ยักษ์" }, search: ["sunflower", "ทานตะวัน"], size: [W, 97, 20], finishes: [DEEP.gold, DEEP.violet], build: ({ id }) => flowerGate(id === "gold" ? SUNFLOWER : ASTER) },
  { id: "steel", name: { en: "Steel workshop gate", th: "ซุ้มประตูเหล็กโรงงาน" }, search: ["loft", "workshop", "โรงงาน"], size: [W, 84, 18], finishes: [DEEP.gold, DEEP.orange], build: ({ colour }) => steelGate(colour) },
  { id: "log", name: { en: "Log gate with a roof", th: "ซุ้มประตูไม้ซุง" }, search: ["cabin", "forest", "กระท่อม"], size: [W, 93, 30], finishes: [DEEP.green, DEEP.orange], build: ({ id }) => logGate({ roof: id === "green" ? tone(MOSS.colour, 0.82) : tone(CORAL.colour, 0.8) }) },
  { id: "star", name: { en: "Star gate of an observatory", th: "ซุ้มประตูดวงดาว" }, search: ["planet", "observatory", "ดาว"], size: [W, 95, 18], finishes: [DEEP.navy, DEEP.petrol], build: ({ colour }) => starGate(colour) },
  { id: "teak", name: { en: "Teak gate with a Thai roof", th: "ซุ้มประตูเรือนไทย" }, search: ["thai", "temple", "ไทย"], size: [W, 112, 24], finishes: [DEEP.red, DEEP.green], build: ({ colour }) => teakGate(colour) },
  { id: "piano", name: { en: "Piano gate", th: "ซุ้มประตูเปียโน" }, search: ["music", "keys", "ดนตรี"], size: [W, 100, 18], finishes: [DEEP.berry, DEEP.green], build: ({ colour }) => pianoGate(colour) },
];
const LAMP = { radiusM: 2.4, colour: rgb("#ffd98a") } as const;
export const HOUSES_ONE_GATES: readonly ArtModelDef[] = GATES.flatMap(({ id, name, search, size, finishes, build }) => inFinishes(finishes, (finish) => ({ model: `gate-${id}`, name, category: "outdoor", search: ["gate", "arch", "entrance", "ซุ้ม", "ทางเข้า", ...search], size, light: LAMP, build: () => build(finish) })));
