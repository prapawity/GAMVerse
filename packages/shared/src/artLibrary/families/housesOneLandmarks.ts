import type { Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, LAMP_LIGHT, MUSTARD, NAVY, OAK, PAPER, PLUM, TEAL, WALNUT, WHITEWOOD, rgb, tone, wood } from "../materials.js";
import { bark, DEEP_GREEN, FRESH_GREEN, GREEN, leafClump, limb } from "./gardenParts.js";
import { BRASS_DARK, BRASS_LIGHT, DEEP, IRON, STONE_LIGHT, SUNFLOWER, standingBloom, uprightPicture } from "./housesOneParts.js";
import { Painting } from "./wallsPainting.js";

// The one big thing at the north wall of a team house: about 2.7 m wide, so that one knows the house from far away.

const glow = ART_EFFECT.glow, EARTH = rgb("#5d3a29"), SKY = rgb("#8fd3f5"), FRONT_LIGHT = 0.9;

/** A bay window with a view over fields, and sunflowers as high as people before it. */
function sunflowerBay(): ArtGrid {
  const w = 88, grid = new ArtGrid(w, 80, 30, FRONT_LIGHT), white = WHITEWOOD.colour, view = new Painting(w - 8, 44);
  view.fill(SKY).rect(0, 30, w - 8, 14, rgb("#b8e4fa")).disc(60, 32, 6, rgb("#fff3c4")).ridge((x) => 16 + Math.sin(x / 11) * 4, rgb("#5fa84f")).ridge((x) => 9 + Math.sin(x / 8 + 2) * 2, rgb("#e8b52c"));
  grid.box(0, 12, 0, w, 66, 4, white).box(4, 17, 2, w - 8, 57, 2, (_x, _y, _z, u, v) => view.at(u, Math.floor(v * 0.77)));
  for (const x of [29, 56]) grid.box(x, 17, 3, 3, 57, 2, white);
  grid.box(4, 52, 3, w - 8, 3, 2, white).box(0, 76, 0, w, 4, 8, tone(white, 1.05));
  grid.box(1, 0, 3, w - 2, 16, 26, (x, y, z) => (y > 13 || y < 2 ? tone(TEAL.colour, 0.62) : z === 28 && x % 14 === 0 ? tone(TEAL.colour, 0.6) : tone(TEAL.colour, 0.82))).box(3, 15, 5, w - 6, 1, 22, EARTH);
  for (let i = 0; i < 6; i += 1) leafClump(grid, 9 + i * 14, 20, 15 + (i % 2) * 5, 9, 5, 8, i % 2 ? GREEN : FRESH_GREEN);
  for (const [x, y, z, r] of [[13, 47, 12, 11], [44, 57, 10, 13], [75, 48, 12, 11], [29, 33, 20, 10], [60, 34, 20, 10]] as const) {
    grid.box(x - 1, 16, z - 1, 3, y - 18, 3, GREEN[1]);
    leafClump(grid, x - 6, y - 15, z, 6, 2, 4, GREEN); leafClump(grid, x + 6, y - 18, z, 6, 2, 4, GREEN);
    standingBloom(grid, x, y, z, r, SUNFLOWER);
  }
  return grid;
}

/** A shelf like the comb of bees: jars of honey, books and plants in cells with six sides. */
function honeycombShelf(): ArtGrid {
  // The comb is drawn as one sees it on the map, so that its cells look regular: three of four rows of cubes show.
  const w = 91, h = 70, d = 11, BACK = 6, grid = new ArtGrid(w, h, d, FRONT_LIGHT), CELL = 18, ROW = 15.6, SEEN = 0.75, wax = rgb("#f2b01e");
  const cells = [0, 1, 2].flatMap((row) => Array.from({ length: row % 2 ? 4 : 5 }, (_, i) => ({ x: 9.5 + i * CELL + (row % 2 ? CELL / 2 : 0), y: 10.6 + row * ROW })));
  const nearest = (u: number, v: number) => Math.min(...cells.map((cell) => { const x = Math.abs(u + 0.5 - cell.x), y = Math.abs((v + 0.5) * SEEN - cell.y); return Math.max(x, x / 2 + y * 0.866); }));
  const comb = Array.from({ length: w * h }, (_, i) => nearest(i % w, Math.floor(i / w)));
  grid.shape(0, 0, 0, w, h, d, (u, v, t) => comb[v * w + u]! <= 9.4 && (comb[v * w + u]! > 7.2 || t < BACK), (_x, _y, _z, u, v) => (comb[v * w + u]! <= 7.2 ? rgb("#6b3a10") : wax));
  cells.forEach(({ x, y }, i) => {
    const foot = Math.round(y / SEEN) - 7, left = Math.round(x) - 5;
    if (i % 3 === 0) grid.box(left, foot, BACK, 10, 10, 3, rgb("#ff9a1f")).box(left, foot + 10, BACK, 10, 3, 3, PAPER).box(left + 2, foot + 3, BACK + 3, 6, 4, 1, PAPER);
    else if (i % 3 === 1) [CORAL.colour, PAPER, TEAL.colour].forEach((colour, n) => grid.box(left + n * 3, foot, BACK, 3, 12 - (n % 2) * 3, 3, colour));
    else grid.box(left + 1, foot, BACK, 8, 5, 3, PAPER).box(left, foot + 5, BACK, 10, 6, 3, (px, py) => ((px + py) % 5 < 2 ? GREEN[3] : GREEN[2]));
  });
  return grid;
}

/** The desk of an architect: a blueprint as big as a wall, and the house on it as a model. */
function modelBench(): ArtGrid {
  const w = 92, d = 34, top = 24, grid = new ArtGrid(w, 78, d, FRONT_LIGHT), oak = OAK.colour, line = rgb("#eaf4ff"), blue = rgb("#1d4a9c"), plan = new Painting(84, 36);
  for (const x of [2, 32, w - 7]) grid.box(x, 0, 4, 5, top - 3, 5, IRON).box(x, 0, d - 8, 5, top - 3, 5, IRON);
  grid.box(2, 5, 4, w - 4, 2, d - 8, tone(oak, 0.8)).box(38, 7, 6, 22, 14, d - 10, tone(IRON, 1.2)).box(40, 9, d - 4, 18, 5, 1, MUSTARD.colour).box(40, 15, d - 4, 18, 5, 1, MUSTARD.colour);
  for (const [x, colour] of [[10, CORAL.colour], [17, PAPER], [24, NAVY.colour], [70, PAPER], [77, TEAL.colour]] as const) grid.shape(x - 3, 7, 10, 6, 6, 20, (u, v) => Math.hypot(u - 2.5, v - 2.5) < 3.1, (_x, _y, z) => (z > 28 ? tone(colour, 0.6) : colour));
  grid.box(0, top - 3, 1, w, 3, d - 1, wood(oak, 8));
  // The plan: the front of a house with its measures, on blue.
  plan.fill(blue).rect(3, 3, 78, 1, tone(blue, 1.25)).rect(3, 32, 78, 1, tone(blue, 1.25));
  plan.rect(14, 6, 36, 15, line).rect(16, 8, 32, 12, blue).polygon([[10, 20], [32, 32], [54, 20]], line).polygon([[17, 21], [32, 29], [47, 21]], blue).rect(20, 11, 7, 6, line).rect(37, 11, 7, 6, line).rect(29, 7, 6, 10, line).rect(22, 13, 3, 2, blue).rect(39, 13, 3, 2, blue);
  plan.rect(58, 25, 18, 3, line).rect(58, 20, 12, 2, line).rect(58, 16, 15, 2, line).rect(61, 6, 2, 7, line).rect(65, 6, 2, 5, line).rect(69, 6, 2, 8, line).rect(73, 6, 2, 4, line);
  grid.box(2, top + 6, 0, 88, 48, 3, tone(IRON, 1.1)).box(4, top + 6, 2, 84, 48, 2, uprightPicture(plan)).box(2, top + 54, 0, 88, 3, 5, IRON).box(2, top + 3, 0, 88, 3, 5, IRON);
  // The model: white card with a red roof, trees and a path on a green board.
  const base = { x: 24, z: 12 };
  grid.box(base.x, top, base.z, 44, 2, 19, rgb("#5fa648")).box(base.x + 18, top + 2, base.z + 13, 8, 1, 6, CREAM.colour);
  grid.box(base.x + 9, top + 2, base.z + 2, 26, 11, 11, (x, y, z) => (z === base.z + 12 && y > top + 4 && y < top + 10 && [13, 14, 15, 28, 29, 30].includes(x - base.x) ? rgb("#3b6fb5") : z === base.z + 12 && y < top + 10 && x > base.x + 19 && x < base.x + 25 ? tone(WALNUT.colour, 0.8) : PAPER));
  for (let i = 0; i < 9; i += 1) grid.box(base.x + 7, top + 13 + i, base.z + i * 0.8, 30, 1, Math.max(2, 15 - i * 1.6), i === 8 ? tone(CORAL.colour, 1.2) : tone(CORAL.colour, 0.9));
  for (const [x, z] of [[4, 5], [4, 14], [40, 6], [40, 15]] as const) { grid.box(base.x + x - 1, top + 2, base.z + z - 1, 2, 3, 2, WALNUT.colour); leafClump(grid, base.x + x, top + 7, base.z + z, 4.4, 3, 4.4, DEEP_GREEN); }
  grid.box(4, top, 10, 14, 1, 18, MUSTARD.colour).box(6, top + 1, 14, 10, 1, 11, blue).box(8, top + 2, 17, 6, 1, 5, line).box(74, top, 14, 3, 1, 15, CORAL.colour).cylinder(83, top, 16, 4, 8, TEAL.colour).box(81, top + 8, 15, 1, 5, 1, MUSTARD.colour).box(84, top + 8, 17, 1, 6, 1, CORAL.colour);
  return grid;
}

/** An oak grew here before the house. Two people sit beside its trunk, 0.6 m from the middle, and a lantern hangs from its branch. */
function indoorOak(): ArtGrid {
  const w = 78, d = 58, c = w / 2, cz = 28, grid = new ArtGrid(w, 104, d), seat = 14, board = HONEY.colour, CELL = 3;
  grid.cylinder(c, 0, cz, 14, 7, (x, y, z) => ((x + z) % 9 < 1 || y === 6 ? tone(STONE_LIGHT, 0.8) : STONE_LIGHT)).cylinder(c, 6, cz, 12, 2, rgb("#4f8a3f"));
  for (let z = -27; z < 27; z += CELL) for (let x = -39; x < 39; x += CELL) {
    const away = Math.hypot((x + 1.5) / 38, (z + 1.5) / 27);
    if (away <= 1 && Math.hypot(x + 1.5, z + 1.5) > 14) grid.box(c + x, seat - 3, cz + z, CELL, 3, CELL, (px, y) => (y < seat - 1 ? tone(board, 0.76) : away > 0.9 ? tone(board, 1.14) : Math.floor((px - 3) / 6) % 2 ? tone(board, 0.93) : board));
  }
  for (const [x, z] of [[-28, 13], [-12, 21], [10, 21], [26, 13], [-30, -12], [28, -12]] as const) grid.box(c + x, 0, cz + z, 4, seat - 3, 4, tone(WALNUT.colour, 0.8));
  for (const [x, colour] of [[8, CORAL.colour], [57, MUSTARD.colour]] as const) grid.softBox(x, seat, 32, 13, 4, 12, 2, (px, _y, z) => ((px + z) % 8 < 2 ? tone(colour, 1.3) : colour));
  const rough = bark(WALNUT.colour);
  grid.cylinder(c, 7, cz, 9, 6, rough, 0, 6.4).cylinder(c, 12, cz, 6.4, 52, rough, 0, 5);
  limb(grid, [c, 48, cz], [c - 20, 66, cz + 2], 5, rough); limb(grid, [c, 52, cz], [c + 21, 68, cz + 3], 5, rough);
  for (const [x, y, z, r] of [[-23, 76, -5, 15.6], [23, 78, -6, 15.6], [0, 90, -7, 20], [-14, 83, 5, 15], [14, 84, 5, 15], [0, 78, 6, 13]] as const) leafClump(grid, c + x, y, cz + z, r, r * 0.6, r * 0.88, GREEN);
  grid.box(66, 60, 24, 2, 12, 2, INK).box(63, 57, 21, 8, 3, 8, INK).box(64, 48, 22, 6, 9, 6, LAMP_LIGHT, glow).box(63, 46, 21, 8, 2, 8, INK);
  return cropped(grid);
}

/** A telescope for the whole team: a tube with rings of brass on a round pier. */
function bigTelescope(tube: Rgb, base: Rgb): ArtGrid {
  const w = 84, d = 56, c = 40, cz = 28, grid = new ArtGrid(w, 96, d, FRONT_LIGHT), white = rgb("#efece6");
  grid.cylinder(c, 0, cz, 27, 3, (x, y, z) => (y === 2 && Math.hypot(x - c, z - cz) > 23 ? BRASS_LIGHT : y < 2 ? tone(white, 0.7) : base)).cylinder(c, 3, cz, 13, 19, (x, y) => (y > 18 || y < 6 ? BRASS_DARK : (x - 1) % 7 === 0 ? tone(white, 0.84) : white), 0, 10);
  grid.box(c - 11, 20, cz - 5, 5, 28, 10, tone(IRON, 1.2)).box(c + 6, 20, cz - 5, 5, 28, 10, tone(IRON, 1.2)).box(c - 11, 20, cz - 5, 22, 4, 10, tone(IRON, 1.2));
  // The tube points up to the right; at its lower end one looks into it. It is cut in blocks of two cubes, which keeps a slanted tube cheap.
  const from = { x: 9, y: 25 }, long = 74, slope = { x: 0.76, y: 0.65 }, CELL = 2, middle = cz + 4;
  const parts: readonly (readonly [until: number, radius: number, colour: Rgb])[] = [[4, 3.6, INK], [12, 5.6, BRASS_LIGHT], [25, 7.2, tone(tube, 0.86)], [30, 9.6, BRASS_LIGHT], [48, 9.6, tube], [51, 10.8, BRASS_LIGHT], [64, 9.6, tube], [long, 12, BRASS_LIGHT]];
  grid.shape(0, 14, 0, w, 82, d, (u, v, t) => tubePart(u, v, t) !== null, (_x, _y, _z, u, v, t) => tubePart(u, v, t));
  function tubePart(u: number, v: number, t: number): Rgb | null {
    const at = (n: number) => Math.floor(n / CELL) * CELL + CELL / 2, x = at(u) - from.x, y = at(v) + 14 - from.y, along = x * slope.x + y * slope.y, across = Math.hypot(x * slope.y - y * slope.x, at(t) - middle);
    const part = along < 0 ? undefined : parts.find(([until]) => along <= until);
    if (!part || across > part[1]) return null;
    return along > long - 3 && across < 9 ? rgb("#a9e2fb") : part[2];
  }
  grid.cylinder(c, 40, cz + 12, 5, 5, BRASS_LIGHT).box(c - 18, 45, cz + 6, 12, 3, 3, INK);
  // Steps for the smaller ones of us, and a book of stars.
  grid.box(2, 0, 40, 15, 6, 15, wood(HONEY.colour, 5)).box(2, 6, 40, 15, 6, 7, wood(HONEY.colour, 5)).box(64, 0, 40, 14, 2, 11, tone(NAVY.colour, 0.9)).box(65, 2, 41, 12, 1, 9, PAPER).box(68, 3, 43, 3, 1, 3, BRASS_LIGHT);
  return cropped(grid);
}

/** The sun of brass, and planets that go round it on rings. */
function orrery(colour: Rgb): ArtGrid {
  const n = 84, d = 68, c = n / 2, cz = d / 2, level = 40, grid = new ArtGrid(n, 64, d, FRONT_LIGHT);
  grid.cylinder(c, 0, cz, 17, 4, colour).cylinder(c, 4, cz, 13, 3, BRASS_LIGHT).cylinder(c, 7, cz, 5, level - 12, (_x, y) => (y % 11 < 2 ? BRASS_LIGHT : tone(colour, 1.1)), 0, 3.4);
  for (const r of [19, 30, 40]) grid.box(0, level - (r === 40 ? 4 : r === 30 ? 2 : 0), 0, n, 2, d, (x, _y, z) => { const away = Math.hypot(Math.floor(x / 2) * 2 + 1 - c, (Math.floor(z / 2) * 2 + 1 - cz) * 1.26); return away <= r && away > r - 2.4 ? (r === 30 ? BRASS_DARK : BRASS_LIGHT) : null; });
  grid.box(c - 39, level - 4, cz - 1, 78, 2, 3, BRASS_DARK).box(c - 1, level - 4, 3, 3, 2, d - 6, BRASS_DARK).ball(c, level + 6, cz, 11, 7, 10, rgb("#ffc93c"), glow).box(c - 7, level + 11, cz - 6, 6, 1, 5, rgb("#fff3b8"), glow);
  const planet = (turn: number, r: number, size: number, paint: ArtPaint) => { const a = turn * 2 * Math.PI, x = c + Math.cos(a) * r, z = cz + (Math.sin(a) * r) / 1.26; grid.box(x - 1, level - 2, z - 1, 2, 5, 2, BRASS_DARK).ball(x, level + 1 + size, z, size, size * 0.9, size, paint); return [x, z] as const; };
  planet(0.4, 18, 4, rgb("#e8735f")); planet(0.86, 29, 6, (x, y) => (Math.floor(x / 4) % 2 && y % 7 > 2 ? rgb("#4fae62") : rgb("#3b7be0"))); planet(0.18, 29, 4.4, rgb("#c9532f"));
  const [sx, sz] = planet(0.55, 38.6, 6, (_x, y) => (y % 4 < 2 ? rgb("#e9b44c") : rgb("#f6d795")));
  grid.shape(sx - 11, level + 7, sz - 8, 22, 1, 16, (u, _v, t) => { const r = Math.hypot((u - 10.5) / 11, (t - 7.5) / 8); return r <= 1 && r > 0.64; }, PAPER);
  planet(0.1, 38.6, 5, PLUM.colour);
  return cropped(grid);
}

/** A seat with a back and cushions under a roof as on a Thai pavilion: a corner to talk in. */
function salaSeat(tiles: Rgb, cushion: Rgb): ArtGrid {
  const w = 92, d = 42, grid = new ArtGrid(w, 92, d, FRONT_LIGHT), teak = rgb("#7c3a22"), gold = BRASS_LIGHT, seat = 14;
  grid.box(2, 0, 6, w - 4, 10, d - 8, (x, y, z) => (y > 7 ? gold : z === d - 3 && x % 11 < 2 ? tone(teak, 0.7) : teak)).box(6, 10, 10, w - 12, 4, d - 14, (x) => (x % 27 === 0 ? tone(cushion, 0.7) : cushion));
  grid.box(4, 10, 6, w - 8, 26, 4, (x, y) => (y > 32 || y < 13 ? gold : x % 9 < 3 ? tone(teak, 1.35) : tone(teak, 0.7)));
  for (const x of [2, w - 8]) { grid.box(x, 10, 6, 6, 50, 6, (_x, y) => (y > 54 || y === 24 ? gold : teak)).box(x, 10, d - 10, 6, 50, 6, (_x, y) => (y > 54 || y === 24 ? gold : teak)).box(x + 1, 21, 12, 4, 3, d - 22, gold); }
  // Triangular cushions with bright ends, as people have used them here for ages.
  for (const x of [12, 38, 64]) for (let v = 0; v < 13; v += 1) grid.box(x, seat + v, 11, 16, 1, 12 - Math.round(v * 0.75), (px) => (px - x < 2 || px - x > 13 || v === 12 ? gold : Math.abs(px - x - 7.5) + Math.abs(v - 5.5) < 4 ? CREAM.colour : tone(MUSTARD.colour, 0.72)));
  // The roof in two steps, its ridge from side to side.
  const eave = 58;
  for (const [from, high, inset, deep] of [[eave, 14, 0, 36], [eave + 13, 17, 13, 26]] as const) for (let v = 0; v < high; v += 1) {
    const back = 2 + (36 - deep) / 2, reach = Math.round(deep * (1 - (v / high) ** 0.8)), side = inset + Math.round(v * 0.35);
    grid.box(side, from + v, back + Math.round((deep - reach) * 0.42), w - side * 2, 1, Math.max(3, reach), (x, _y, z) => (x < side + 3 || x >= w - side - 3 || v < 2 ? gold : (x + (Math.floor(v / 3) % 2) * 3) % 6 === 0 || z % 5 === 0 ? tone(tiles, 0.76) : tiles));
  }
  grid.box(16, eave + 29, 15, w - 32, 3, 4, gold);
  for (const x of [1, w - 4]) grid.box(x, eave + 2, 30, 3, 8, 3, gold);
  for (const x of [15, w - 18]) grid.box(x, eave + 28, 15, 3, 6, 4, gold);
  // Lanterns hang between the three people who sit here.
  for (const x of [30, 62]) grid.box(x - 1, 54, 30, 2, 5, 2, INK).box(x - 4, 45, 27, 8, 8, 8, rgb("#ffdf9a"), glow).box(x - 3, 53, 28, 6, 2, 6, rgb("#a8261c")).box(x - 3, 43, 28, 6, 2, 6, rgb("#a8261c"));
  return grid;
}

/** A star kite with its long tail, as wide as a person can reach. */
function wallKite(): ArtGrid {
  const w = 92, h = 64, picture = new Painting(w, 48), red = rgb("#c9382a"), gold = BRASS_LIGHT, dark = rgb("#6d1f1a"), grid = new ArtGrid(w, h, 4, FRONT_LIGHT);
  const wing = (k: number): [number, number][] => [[46, 47 - 6 * k], [51 - 2 * k, 34], [90 - 14 * k, 31 - k], [58 - 3 * k, 20 + 2 * k], [66 - 8 * k, 2 + 4 * k], [46, 12 + 3 * k], [26 + 8 * k, 2 + 4 * k], [34 + 3 * k, 20 + 2 * k], [2 + 14 * k, 31 - k], [41 + 2 * k, 34]];
  picture.polygon(wing(0), dark).polygon(wing(0.16), red).polygon(wing(0.62), gold).polygon(wing(1), red).disc(46, 25, 4.4, PAPER).disc(46, 25, 2.2, NAVY.colour).rect(45, 3, 2, 42, dark);
  for (const [x, y] of [[18, 28], [74, 28]] as const) picture.disc(x, y, 3, gold).disc(x, y, 1.4, TEAL.colour);
  grid.box(0, 0, 0, w, h, 3, uprightPicture(picture));
  return cropped(grid);
}

/** Without the empty rows on top. */
function cropped(grid: ArtGrid): ArtGrid { let high = grid.ny; const layer = grid.nx * grid.nz; while (high > 1 && !grid.cells.subarray((high - 1) * layer, high * layer).some(Boolean)) high -= 1; const out = new ArtGrid(grid.nx, high, grid.nz, grid.frontLight); out.cells.set(grid.cells.subarray(0, high * layer)); return out; }

const WARM = rgb("#ffd98a"), TALK = ["corner", "talk", "ที่นั่ง", "มุมคุย"] as const;
export const HOUSES_ONE_LANDMARKS: readonly ArtModelDef[] = [
  single({ model: "sunflower-bay", name: { en: "Bay window with sunflowers", th: "หน้าต่างมุมทานตะวัน" }, category: "plants", search: ["sunflower", "window", "ทานตะวัน", "หน้าต่าง"], size: [88, 80, 30], solid: true, build: sunflowerBay }),
  single({ model: "honeycomb-shelf", name: { en: "Honeycomb shelf", th: "ชั้นวางรังผึ้ง" }, category: "storage", search: ["bee", "honey", "น้ำผึ้ง", "ผึ้ง"], size: [91, 70, 11], solid: true, build: honeycombShelf }),
  single({ model: "model-bench", name: { en: "Model of a house and its plan", th: "โต๊ะโมเดลบ้านและแบบแปลน" }, category: "office", search: ["architect", "blueprint", "design", "สถาปนิก", "แบบแปลน"], size: [92, 78, 34], solid: true, build: modelBench }),
  single({ model: "indoor-oak", name: { en: "Oak with a round seat", th: "ต้นโอ๊กกลางบ้านพร้อมที่นั่ง" }, category: "seating", search: ["tree", "bench", "ต้นไม้", ...TALK], size: [78, 102, 58], solid: true, seat: 14, light: { radiusM: 1.8, colour: WARM }, build: indoorOak }),
  ...inFinishes([WHITEWOOD, DEEP.navy], ({ colour }) => ({ model: "telescope-big", name: { en: "Telescope of an observatory", th: "กล้องดูดาวขนาดใหญ่" }, category: "office", search: ["star", "astronomy", "ดูดาว"], size: [84, 82, 56], solid: true, build: () => bigTelescope(colour, DEEP.navy.colour) })),
  ...inFinishes([DEEP.navy, DEEP.petrol], ({ colour }) => ({ model: "orrery", name: { en: "Model of the planets", th: "แบบจำลองระบบสุริยะ" }, category: "office", search: ["planet", "sun", "solar system", "ดาวเคราะห์"], size: [84, 53, 68], solid: true, light: { radiusM: 2.6, colour: WARM }, build: () => orrery(colour) })),
  ...inFinishes([DEEP.red, DEEP.green], ({ id, colour }) => ({ model: "sala-seat", name: { en: "Thai pavilion seat", th: "ที่นั่งศาลาไทย" }, category: "seating", search: ["thai", "sofa", "ศาลา", ...TALK], size: [92, 92, 42], solid: true, seat: 14, light: { radiusM: 2, colour: WARM }, build: () => salaSeat(colour, id === "red" ? rgb("#2f7a66") : rgb("#c2452f")) })),
  single({ model: "wall-kite", name: { en: "Star kite for the wall", th: "ว่าวจุฬาติดผนัง" }, category: "walls", search: ["kite", "thai", "ว่าว"], size: [92, 62, 4], wall: 16, build: wallKite }),
];
