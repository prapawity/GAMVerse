import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, LAMP_LIGHT, MOSS, MUSTARD, NAVY, PAPER, PLUM, ROSE, TEAL, WALNUT, noise, rgb, tone, wood } from "../materials.js";
import { Painting } from "./wallsPainting.js";

// Landmarks of team houses, each with an outline of its own: a tower of books, a mill, a wall of light, a globe and a game controller.

const BRASS = rgb("#f0b945"), WHITE = rgb("#fff6e4"), STONE = rgb("#9aa0ad");

const TOWER = { w: 62, h: 108, d: 43, shelf: 15, floors: 5, foot: 6 } as const;
const COVERS: readonly Rgb[] = [CORAL, MUSTARD, TEAL, NAVY, PLUM, ROSE, MOSS].map((f) => f.colour);
/** A shelf that goes around on all four sides, five floors high, with a roof and a ladder. */
function bookTower(roof: Rgb): ArtGrid {
  const { w, h, d, shelf, floors, foot } = TOWER, grid = new ArtGrid(w, h, d), board = tone(HONEY.colour, 1.06), deep = d - 5;
  grid.roundTop(0, 0, 0, w, foot, deep, 7, (_x, _y, _z, _u, v) => (v === foot - 1 ? board : tone(HONEY.colour, 0.7)));
  // Books are 5 wide and of three heights; the dark gap above them keeps the floors apart.
  const books: ArtPaint = (x, _y, z, _u, v) => {
    const book = Math.floor((x + z) / 5), tall = 8 + Math.floor(noise(book, x + z > w ? 1 : 2) * 4);
    return v >= tall ? tone(WALNUT.colour, 0.5) : (x + z) % 5 === 4 ? tone(COVERS[(book * 3) % COVERS.length]!, 0.66) : v === tall - 3 ? WHITE : COVERS[(book * 3) % COVERS.length]!;
  };
  for (let i = 0; i < floors; i += 1) { const y = foot + i * shelf; grid.roundTop(3, y, 3, w - 6, shelf - 3, deep - 6, 6, (x, py, z, u, v, t) => (typeof books === "function" ? books(x, py + i, z + i * 7, u, v, t) : null)).roundTop(1, y + shelf - 3, 1, w - 2, 3, deep - 2, 7, (_x, _y, _z, _u, v) => (v === 2 ? tone(board, 1.12) : board)); }
  // Four posts and a niche with a lamp in the lowest floors.
  for (const x of [2, w - 6]) for (const z of [2, deep - 6]) grid.box(x, foot, z, 4, floors * shelf, 4, tone(HONEY.colour, 0.84));
  const top = foot + floors * shelf, cx = w / 2, cz = deep / 2;
  for (let v = 0; v < 18; v += 3) { const inset = Math.round(v * 0.95); grid.roundTop(inset, top + v, inset, w - 2 * inset, 3, Math.max(4, deep - 2 * inset), Math.max(1, 7 - v / 4), (_x, _y, _z, _u, row) => (row === 2 ? tone(roof, 1.1) : tone(roof, 0.78))); }
  grid.box(cx - 3, top + 18, cz - 3, 6, 5, 6, LAMP_LIGHT, ART_EFFECT.glow).box(cx - 1, top + 23, cz - 1, 2, h - top - 23, 2, BRASS);
  for (const x of [37, 48]) grid.bar(x, 0, d - 3, x, top - 6, deep - 1, 2, WALNUT.colour);
  for (let i = 1; i < 12; i += 1) grid.box(38, i * 6.2, Math.round(d - 3 - (i / 12) * 5), 10, 2, 2, tone(WALNUT.colour, 1.1));
  return grid;
}

const MILL = { w: 84, h: 110, d: 43, hub: 66 } as const;
/** A white windmill with a bench-high foot of stone; its four sails face the viewer. */
function windmill(cap: Rgb): ArtGrid {
  const { w, h, d, hub } = MILL, grid = new ArtGrid(w, h, d), c = w / 2, cz = 20;
  grid.cylinder(c, 0, cz, 19.8, 9, (x, y, z) => ((x + Math.floor(y / 5) * 4 + z) % 9 === 0 || y % 5 === 4 ? tone(STONE, 0.7) : STONE));
  for (let i = 0; i < 4; i += 1) grid.cylinder(c, 9 + i * 15, cz, 18.4 - i * 1.4, 15, i % 2 ? tone(WHITE, 0.95) : WHITE);
  for (let i = 0; i < 4; i += 1) grid.cylinder(c, 69 + i * 6, cz, 15.6 - i * i * 1.3, 6, i % 2 ? tone(cap, 1.08) : cap);
  grid.shape(c - 7, 9, cz + 12, 14, 24, 7, (u, v) => v < 17 || Math.hypot(u - 6.5, v - 16) < 7, wood(WALNUT.colour, 5, "y"));
  for (const x of [c - 4]) grid.box(x - 1, 43, cz + 10, 10, 12, 7, WALNUT.colour).box(x, 44, cz + 17, 8, 10, 1, LAMP_LIGHT, ART_EFFECT.glow);
  // Sails: a spar with a cloth on one side, crossed in the shape of an X.
  const front = cz + 19, spar = tone(WALNUT.colour, 0.9);
  for (let i = 0; i < 4; i += 1) {
    const angle = Math.PI / 4 + (i * Math.PI) / 2, dx = Math.cos(angle), dy = Math.sin(angle);
    grid.shape(0, hub - 44, front, w, 88, 2, (u, v) => { const x = Math.floor((u + 0.5 - c) / 3) * 3 + 1.5, y = Math.floor((v + 0.5 - 44) / 3) * 3 + 1.5, along = x * dx + y * dy, across = y * dx - x * dy; return along > 13 && along < 53 && across > 0 && across < 13; }, (_x, _y, _z, u, v) => { const x = u + 0.5 - c, y = v + 0.5 - 44, along = x * dx + y * dy, across = y * dx - x * dy; return across > 10 || along > 50 || along < 16 ? spar : Math.floor(along / 9) % 2 ? cap : WHITE; });
    for (let step = 0; step < 18; step += 1) grid.box(Math.round(c + dx * step * 3) - 2, Math.round(hub + dy * step * 3) - 2, front + 2, 5, 5, 2, spar);
  }
  return grid.softBox(c - 5, hub - 4, cz + 12, 10, 10, d - cz - 14, 2, BRASS);
}

const SCREEN = { w: 86, h: 84, d: 23 } as const;
/** What a film studio builds its places with: here a lake at sunset, or a green valley in the morning. */
const LANDSCAPES: Readonly<Record<string, (canvas: Painting) => void>> = {
  sunset: (canvas) => canvas.bands(canvas.h, [[rgb("#5a2f8f"), 16], [rgb("#b03f86"), 13], [rgb("#ee6a5b"), 12], [rgb("#ffab4f"), 30]]).disc(39, 27, 13, rgb("#fff0a8")).ridge((x) => 25 + 15 * Math.abs(Math.sin(x / 13 + 0.5)) - Math.abs(x - 39) * 0.02, (x, y) => (y > 24 ? rgb("#6d2f6e") : null)).rect(0, 0, canvas.w, 21, rgb("#2f4f9e")).where((x, y) => y < 20 && Math.abs(x - 39) < 12 - ((y * 5) % 7) && y % 5 < 3, rgb("#ffc46a")).ridge((x) => (x < 24 ? 13 - x * 0.5 : 0), rgb("#241d4f")),
  valley: (canvas) => canvas.bands(canvas.h, [[rgb("#3f8fd6"), 22], [rgb("#8accf2"), 20], [rgb("#e4f4e2"), 30]]).disc(60, 53, 8, rgb("#fff3b0")).ridge((x) => 26 + 16 * Math.abs(Math.sin(x / 15 + 1)), rgb("#4b7fa8")).ridge((x) => 20 + 7 * Math.sin(x / 11), rgb("#4fa152")).ridge((x) => 11 + 5 * Math.sin(x / 9 + 2), rgb("#2f7a44")).where((x, y) => y < 20 && Math.abs(x - 40 - Math.sin(y / 4) * 7) < 6 - y * 0.2, rgb("#5cc3e6")),
};
/** A wall of light on a dark frame, with two loudspeakers at its feet. */
function lightWall(id: string): ArtGrid {
  const { w, h, d } = SCREEN, grid = new ArtGrid(w, h, d), art = new Painting(78, 66), frame = tone(INK, 0.9);
  LANDSCAPES[id]!(art);
  grid.box(3, 0, 0, w - 6, 5, d, frame).box(3, 5, 0, w - 6, 1, d, tone(INK, 1.4)).box(0, 6, 4, w, h - 6, 7, frame).box(1, h - 1, 4, w - 2, 1, 7, tone(INK, 1.5));
  grid.box(4, 14, 11, 78, 66, 1, art.paint(), ART_EFFECT.glow);
  for (const x of [8, w - 24]) { grid.box(x, 6, 12, 16, 11, 10, tone(INK, 1.25)).cylinder(x + 8, 17, 17, 1, 1, INK); grid.shape(x + 3, 6, 22, 10, 10, 1, (u, v) => Math.hypot(u - 4.5, v - 4.5) < 4.6, (_x, _y, _z, u, v) => (Math.hypot(u - 4.5, v - 4.5) < 2.2 ? MUSTARD.colour : tone(INK, 0.7))); }
  // From behind one sees struts and cables.
  for (const x of [14, w / 2 - 2, w - 18]) grid.box(x, 6, 1, 4, h - 20, 3, tone(INK, 1.5));
  return grid.box(10, 40, 2, w - 20, 4, 2, tone(INK, 1.5));
}

const GLOBE = { w: 62, h: 70, d: 58, r: 25 } as const;
/** A globe as high as a person, in a wooden ring; the lands are cut from big pieces. */
function giantGlobe(sea: Rgb): ArtGrid {
  const { w, h, d, r } = GLOBE, grid = new ArtGrid(w, h, d), cx = w / 2, cz = d / 2, cy = 37, land = rgb("#5da84f"), sand = rgb("#e6c66f");
  for (const [x, z] of [[8, 10], [w - 13, 10], [8, d - 14], [w - 13, d - 14]] as const) grid.box(x, 0, z, 5, 36, 5, WALNUT.colour).box(x - 1, 0, z - 1, 7, 3, 7, tone(WALNUT.colour, 0.7));
  grid.box(10, 8, 12, w - 20, 3, 3, WALNUT.colour).box(10, 8, d - 14, w - 20, 3, 3, WALNUT.colour).cylinder(cx, 6, cz, 6, 4, BRASS).cylinder(cx, 9, cz, 3, 6, BRASS);
  const country = (x: number, y: number, z: number): Rgb => { const a = Math.atan2(x, z) * 9, value = Math.sin(a * 0.42 + 0.9) + Math.sin(y * 0.19 + a * 0.2) * 0.8 + Math.sin(a * 0.9 + y * 0.1) * 0.45; return y > 22 || y < -22 ? PAPER : value > 0.45 ? land : value > 0.25 ? sand : sea; };
  // Pieces of two cubes: the ball looks as round and has a quarter of the faces.
  grid.shape(Math.floor(cx - r), Math.round(cy - r * 0.86), Math.floor(cz - r), r * 2, Math.round(r * 1.72), r * 2, (u, v, t) => ((Math.floor(u / 2) * 2 + 1 - r) / r) ** 2 + ((Math.floor(v / 2) * 2 + 1 - r * 0.86) / (r * 0.86)) ** 2 + ((Math.floor(t / 2) * 2 + 1 - r) / r) ** 2 <= 1, (_x, _y, _z, u, v, t) => country(Math.floor(u / 2) * 2 + 1 - r, (Math.floor(v / 2) * 2 + 1 - r * 0.86) * 1.16, Math.floor(t / 2) * 2 + 1 - r));
  grid.shape(0, 34, 0, w, 4, d, (u, _v, t) => { const q = Math.hypot((u + 0.5 - cx) / (w / 2), (t + 0.5 - cz) / (d / 2)); return q <= 1 && q > 0.86; }, (_x, _y, _z, _u, v) => (v === 3 ? tone(HONEY.colour, 1.1) : WALNUT.colour));
  return grid.cylinder(cx, h - 13, cz, 3, 13, BRASS, 0, 1.4);
}

const PAD = { w: 84, h: 62, d: 24 } as const;
/** A game controller as big as a sofa, on a low plinth. */
function giantController(body: Rgb): ArtGrid {
  const { w, h, d } = PAD, grid = new ArtGrid(w, h, d), foot = 8, dark = tone(INK, 1.1);
  grid.box(12, 0, 0, w - 24, foot, d, (_x, _y, _z, _u, v) => (v === foot - 1 ? tone(WALNUT.colour, 1.25) : WALNUT.colour));
  const inside = (u: number, v: number) => { const x = Math.abs(u + 0.5 - w / 2), y = v + 0.5; return (y > 20 && y < 48 && x < 41 - Math.max(0, y - 40) ** 1.5 * 0.35) || Math.hypot((x - 29) / 13, (y - 20) / 20) < 1; };
  grid.shape(0, foot - 1, 7, w, h - foot - 4, 11, inside, body).shape(0, foot - 1, 18, w, h - foot - 4, 2, (u, v) => inside(u, v) && inside(u - 2, v) && inside(u + 2, v) && inside(u, v + 2) && inside(u, v - 2), tone(body, 1.08));
  for (const x of [12, w - 28]) grid.box(x, h - 8, 7, 16, 5, 9, dark);
  const z = 20;
  grid.box(14, foot + 32, z, 6, 18, 3, dark).box(8, foot + 38, z, 18, 6, 3, dark);
  for (const [x, y, colour] of [[63, 32, TEAL.colour], [55, 38, MUSTARD.colour], [71, 38, CORAL.colour], [63, 44, PLUM.colour]] as const) grid.shape(x - 4, foot + y - 3, z, 8, 9, 3, (u, v) => Math.hypot((u - 3.5) / 4, (v - 4) / 4.6) <= 1, colour);
  for (const x of [33, 51]) grid.shape(x - 6, foot + 20, z, 12, 13, 2, (u, v) => Math.hypot((u - 5.5) / 6, (v - 6) / 6.6) <= 1, tone(INK, 1.5)).shape(x - 4, foot + 22, z + 2, 8, 9, 2, (u, v) => Math.hypot((u - 3.5) / 4, (v - 4) / 4.6) <= 1, INK);
  return grid.box(39, foot + 42, z, 6, 5, 2, LAMP_LIGHT, ART_EFFECT.glow).box(w / 2 - 1, h - 6, 11, 2, 6, 3, INK);
}

const own = (id: string, en: string, th: string, hex: string): ArtFinish & { colour: Rgb } => ({ id, name: { en, th }, swatch: rgb(hex), colour: rgb(hex) });
const BOTTLE = own("green", "green", "เขียว", "#2f7a5a"), RED = own("red", "red", "แดง", "#c23b32"), SEA = own("blue", "blue", "น้ำเงิน", "#3f86c9"), CREAM_WHITE = own("white", "white", "ขาว", "#f2eee6");
export const VILLAGE_LANDMARK_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([BOTTLE, RED], (finish) => ({ model: "book-tower", name: { en: "Tower of books", th: "หอหนังสือ" }, category: "storage", search: ["library", "book", "shelf", "หนังสือ", "ชั้น"], size: [TOWER.w, TOWER.h, TOWER.d], solid: true, light: { radiusM: 2, colour: LAMP_LIGHT }, build: () => bookTower(finish.colour) })),
  ...inFinishes([BOTTLE, RED], (finish) => ({ model: "windmill", name: { en: "Windmill", th: "กังหันลม" }, category: "outdoor", search: ["mill", "wind", "flour", "กังหัน", "โม่แป้ง"], size: [MILL.w, MILL.h, MILL.d], solid: true, light: { radiusM: 1.6, colour: LAMP_LIGHT }, build: () => windmill(finish.colour) })),
  ...inFinishes([own("sunset", "sunset", "พระอาทิตย์ตก", "#ee6a5b"), own("valley", "valley", "หุบเขา", "#4fa152")], (finish) => ({ model: "light-wall", name: { en: "Wall of light", th: "จอผนังสตูดิโอ" }, category: "office", search: ["screen", "studio", "film", "จอ", "สตูดิโอ"], size: [SCREEN.w, SCREEN.h, SCREEN.d], solid: true, light: { radiusM: 3, colour: finish.colour }, build: () => lightWall(finish.id) })),
  single({ model: "giant-globe", name: { en: "Giant globe", th: "ลูกโลกยักษ์" }, category: "fun", search: ["globe", "world", "map", "ลูกโลก", "แผนที่"], size: [GLOBE.w, GLOBE.h, GLOBE.d], solid: true, build: () => giantGlobe(SEA.colour) }),
  ...inFinishes([CREAM_WHITE, TEAL], (finish) => ({ model: "giant-controller", name: { en: "Giant game controller", th: "จอยเกมยักษ์" }, category: "fun", search: ["game", "gamepad", "เกม", "จอย"], size: [PAD.w, PAD.h, PAD.d], solid: true, light: { radiusM: 1.4, colour: LAMP_LIGHT }, build: () => giantController(finish.colour) })),
];
