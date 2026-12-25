import type { Rgb } from "../../voxelArt/artColour.js";
import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, METAL, MUSTARD, NAVY, PAPER, TEAL, WALNUT, rgb, tone, wood } from "../materials.js";
import { writeText } from "./funParts.js";

// For the play corner: balls one knows at once, a hoop on its own foot, the lines of a court, a score board and chalk drawings.

const BALL_ORANGE = rgb("#ee6f1d"), SEAM = rgb("#54230f"), CHALK = rgb("#fff3dc"), PAINT = rgb("#1f7386"), RING = rgb("#ff6a24"), SPORT_WORDS = ["sport", "basketball", "กีฬา", "บาสเกตบอล"];

/** The slanted view adds a part of the height to the depth: with these shares of its width a ball looks round. */
const BALL_DEEP = 0.87, BALL_HIGH = 0.72, VIEW = 0.75;
/** `x` and `down` are the place in the picture of the ball, -1 to 1; `up` is the height. */
type BallLook = ArtFinish & { paint(x: number, down: number, up: number): Rgb };
const across = (dx: number, dz: number, parts: number, from = 0) => Math.floor(((Math.atan2(dz, dx) / (Math.PI * 2) + 1 + from) * parts) % parts);
/** Seams run over the ball as they do on a real one: a cross and two bows. */
const basketball: BallLook["paint"] = (x, down) => (Math.abs(x) < 0.09 || Math.abs(down) < 0.09 || Math.abs(Math.abs(x) - 0.46 - down * down * 0.34) < 0.09 ? SEAM : x < -0.12 && down < -0.12 ? tone(BALL_ORANGE, 1.22) : down > 0.55 ? tone(BALL_ORANGE, 0.86) : BALL_ORANGE);
const football: BallLook["paint"] = (x, down) => (Math.hypot(x, down) < 0.32 || (Math.hypot(x, down) > 0.76 && across(x, down, 10) % 2 === 0) ? INK : down > 0.5 ? tone(PAPER, 0.88) : PAPER);
const beachBall: BallLook["paint"] = (x, down) => (Math.hypot(x, down + 0.2) < 0.22 ? PAPER : [CORAL.colour, PAPER, MUSTARD.colour, PAPER, TEAL.colour, PAPER][across(x, down + 0.2, 6, 0.04)]!);
const BALLS: readonly BallLook[] = [
  { id: "basket", name: { en: "basketball", th: "ลูกบาสเกตบอล" }, swatch: BALL_ORANGE, paint: basketball }, { id: "foot", name: { en: "football", th: "ลูกฟุตบอล" }, swatch: PAPER, paint: football }, { id: "beach", name: { en: "beach ball", th: "ลูกบอลชายหาด" }, swatch: CORAL.colour, paint: beachBall },
];
function ball(grid: ArtGrid, x: number, y: number, z: number, radius: number, { paint }: BallLook): void {
  const high = radius * BALL_HIGH, deep = radius * BALL_DEEP;
  grid.ball(x + radius, y + high, z + deep, radius, high, deep, (px, py, pz) => { const up = (py + 0.5 - y - high) / radius; return paint((px + 0.5 - x - radius) / radius, (pz + 0.5 - z - deep) / radius - up * VIEW, up); });
}
const BALL_RADIUS = 7;
function oneBall(look: BallLook): ArtGrid { const grid = new ArtGrid(14, 10, 12); ball(grid, 0, 0, 0, BALL_RADIUS, look); return grid; }

const HOOP = { width: 52, board: 45, ring: 50 } as const;
/** The board stands on a post with a heavy foot. Its front faces the court. */
function hoopStand(colour: Rgb): ArtGrid {
  const { width: w, board, ring } = HOOP, grid = new ArtGrid(w, 81, 54), c = w / 2;
  grid.roundTop(c - 11, 0, 17, 22, 7, 20, 3, (_x, y) => (y > 5 ? tone(colour, 1.2) : colour)).box(c - 3, 7, 21, 6, 60, 6, (_x, y) => (y < 34 ? colour : INK)).bar(c, 60, 24, c, 60, 30, 4, INK);
  grid.box(0, board, 29, w, 36, 3, (x, _y, z, _u, v) => { const u = Math.min(x, w - 1 - x); return u < 3 || v < 3 || v > 32 ? colour : z > 30 && u > 15 && v > 6 && v < 23 && (u < 18 || v < 9 || v > 19) ? colour : PAPER; });
  grid.box(c - 4, ring - 2, 32, 8, 5, 2, RING).shape(c - 11, ring, 33, 22, 2, 21, (u, _v, t) => { const away = Math.hypot(u + 0.5 - 11, t + 0.5 - 10.5); return away < 10.6 && away > 8; }, RING);
  // The net draws in toward the bottom; its cords cross.
  for (let v = 0; v < 16; v += 2) for (let i = 0; i < 10; i += 1) { const angle = ((i + (v % 4 ? 0.5 : 0)) / 10) * Math.PI * 2, reach = 9 - v * 0.24; grid.box(Math.round(c + Math.cos(angle) * reach - 1), ring - 2 - v, Math.round(43.5 + Math.sin(angle) * reach - 1), 2, 2, 2, PAPER); }
  return grid;
}

const KEY = { width: 188, depth: 116, line: 4, cell: 2, half: 30, free: 72, circle: 26 } as const;
/** The painted end of a basketball court: the key, the free-throw circle and the wide bow. The hoop stands in the north. */
function courtEnd(): ArtGrid {
  const { width: w, depth: d, line, cell, half, free, circle } = KEY, grid = new ArtGrid(w, 1, d), c = w / 2;
  const middle = (n: number) => Math.floor(n / cell) * cell + cell / 2;
  return grid.box(0, 0, 0, w, 1, d, (x, _y, z) => {
    const dx = Math.abs(middle(x) - c), pz = middle(z), bow = Math.hypot(dx / (c - 2), (pz - 18) / (d - 20)), edge = 1 - line / (c - 2);
    if (pz < 18 ? dx > c - 2 - line && dx < c - 2 : bow <= 1 && bow > edge) return CHALK;
    const round = Math.hypot(dx, pz - free);
    if (round < circle && round > circle - line && pz > free) return CHALK;
    if (dx < half && pz < free) return dx > half - line || pz > free - line ? CHALK : PAINT;
    return pz > free && round <= circle - line ? PAINT : null;
  });
}

const MIDDLE = { width: 200, circle: 38, line: 4 } as const;
/** The line across the middle of the court, with the circle where the game begins. */
function courtMiddle(): ArtGrid {
  const { width: w, circle, line } = MIDDLE, d = circle * 2, grid = new ArtGrid(w, 1, d), at = (n: number, size: number) => Math.floor(n / 2) * 2 + 1 - size / 2;
  return grid.box(0, 0, 0, w, 1, d, (x, _y, z) => { const away = Math.hypot(at(x, w), at(z, d)); return Math.abs(at(z, d)) < line / 2 || (away < circle && away > circle - line) ? CHALK : null; });
}

const DIGITS: readonly (readonly string[])[] = [[".#.", "##.", ".#.", ".#.", "###"], ["###", "..#", "###", "#..", "###"], ["###", "..#", ".##", "..#", "###"], ["#.#", "#.#", "###", "..#", "..#"], ["###", "#..", "###", "..#", "###"], ["###", "#..", "###", "#.#", "###"], ["###", "..#", "..#", "..#", "..#"], ["###", "#.#", "###", "#.#", "###"]];
const CHALKS = [PAPER, rgb("#ffd84a"), rgb("#ff8fae"), rgb("#7fd0ff")] as const;
/** Squares to hop through, drawn with chalk in four colours. */
function hopscotch(): ArtGrid {
  const cell = 24, line = 3, grid = new ArtGrid(cell * 2 + line, 1, cell * 6 + line);
  const square = (x: number, row: number, number: number) => {
    const z = (5 - row) * cell, colour = CHALKS[number % CHALKS.length]!;
    grid.box(x, 0, z, cell + line, 1, cell + line, (_x, _y, _z, u, _v, t) => (u < line || t < line || u >= cell || t >= cell ? colour : null));
    DIGITS[number]!.forEach((marks, t) => [...marks].forEach((mark, u) => { if (mark === "#") grid.box(x + 9 + u * 3, 0, z + 6 + t * 3, 3, 1, 3, colour); }));
  };
  square(cell / 2, 0, 0); square(0, 1, 1); square(cell, 1, 2); square(cell / 2, 2, 3); square(0, 3, 4); square(cell, 3, 5); square(cell / 2, 4, 6); square(cell / 2, 5, 7);
  return grid;
}
/** A sun and a flower that somebody drew on the ground. */
function chalkSun(): ArtGrid {
  const n = 58, c = n / 2, grid = new ArtGrid(n, 1, n), at = (u: number) => Math.floor(u / 2) * 2 + 1 - c;
  return grid.box(0, 0, 0, n, 1, n, (x, _y, z) => {
    const dx = at(x), dz = at(z), away = Math.hypot(dx, dz), turn = Math.atan2(dz, dx), ray = Math.abs(((turn / (Math.PI * 2)) * 10 + 10.5) % 1 - 0.5) * away;
    if (away < 16) return away > 12 ? CHALKS[1] : (Math.abs(Math.abs(dx) - 5) < 1.5 && Math.abs(dz + 3) < 2.5) || (Math.abs(Math.hypot(dx, dz - 1) - 6) < 1.6 && dz > 2) ? CHALKS[1] : null;
    return away > 19 && away < 28.5 && ray < 1.8 ? CHALKS[1] : null;
  });
}

function ballRack(): ArtGrid {
  const w = 58, d = 20, grid = new ArtGrid(w, 34, d), frame = NAVY.colour, looks = [BALLS[0]!, BALLS[0]!, BALLS[1]!, BALLS[0]!, BALLS[1]!, BALLS[0]!];
  for (const x of [0, w - 4]) grid.box(x, 0, 2, 4, 30, 4, frame).box(x, 0, 2, 4, 3, 16, tone(frame, 0.8));
  [[3, 8], [19, 1]].forEach(([y, z], row) => { for (const dz of [2, 9]) grid.box(3, y!, z! + dz, w - 6, 2, 2, METAL); for (let i = 0; i < 3; i += 1) ball(grid, 5 + i * 17, y! + 2, z!, 6.4, looks[i + row * 3]!); });
  return trimTop(grid);
}
function trimTop(grid: ArtGrid): ArtGrid { let high = grid.ny; const { nx, nz } = grid; while (high > 1 && !grid.cells.subarray((high - 1) * nx * nz, high * nx * nz).some(Boolean)) high -= 1; const out = new ArtGrid(nx, high, nz, grid.frontLight); out.cells.set(grid.cells.subarray(0, high * nx * nz)); return out; }

function scoreBoard(): ArtGrid {
  const w = 76, grid = new ArtGrid(w, 66, 16), green = rgb("#1f4f3c");
  for (const x of [8, w - 13]) grid.box(x, 0, 6, 5, 28, 5, WALNUT.colour).box(x - 2, 0, 1, 9, 3, 15, tone(WALNUT.colour, 0.8));
  grid.box(0, 22, 5, w, 40, 6, wood(HONEY.colour, 8)).box(4, 26, 11, w - 8, 32, 1, green).box(4, 49, 11, w - 8, 9, 1, (x) => (x < w / 2 ? CORAL.colour : TEAL.colour)).box(w / 2 - 1, 49, 11, 2, 9, 1, green).box(0, 62, 3, w, 4, 10, tone(HONEY.colour, 0.82));
  writeText(grid, "12:08", 9, 27, 12, rgb("#ffd84a"), { wide: 3, high: 4 });
  return grid;
}
/** A bag, a rolled towel and two bottles of water beside the bench. */
function sportBag(): ArtGrid {
  const grid = new ArtGrid(48, 22, 20), bag: ArtPaint = (x) => (Math.abs(x - 14) < 3 ? PAPER : NAVY.colour);
  grid.softBox(0, 0, 2, 29, 13, 16, 3, bag).box(7, 12, 9, 2, 4, 2, INK).box(20, 12, 9, 2, 4, 2, INK).box(7, 15, 9, 15, 2, 2, INK);
  grid.softBox(3, 12, 4, 9, 6, 13, 2, (_x, _y, z) => (z % 5 < 2 ? CORAL.colour : PAPER));
  for (const [x, z, colour] of [[33, 9, TEAL.colour], [41, 7, CORAL.colour]] as const) grid.cylinder(x + 3, 0, z + 3, 3.2, 13, (_px, y) => (y > 4 && y < 9 ? PAPER : tone(colour, 1.1))).cylinder(x + 3, 13, z + 3, 2.2, 4, INK);
  return trimTop(grid);
}
/** Six steel balls around the small wooden one. */
function petanque(): ArtGrid {
  const grid = new ArtGrid(52, 7, 34), steel: BallLook = { ...BALLS[1]!, paint: (x, down) => (Math.abs(down + x * 0.3) < 0.14 ? tone(METAL, 0.6) : x < 0 && down < -0.3 ? PAPER : down > 0.4 ? tone(METAL, 0.72) : METAL) };
  for (const [x, z] of [[3, 3], [14, 12], [31, 1], [36, 15], [8, 23], [27, 24]] as const) ball(grid, x, 0, z, 4.4, steel);
  ball(grid, 24, 0, 12, 3, { ...BALLS[0]!, paint: () => rgb("#ff8a1f") });
  return trimTop(grid);
}

export const VILLAGE_COURT_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(BALLS, (look) => ({ model: "sport-ball", name: { en: "Ball", th: "ลูกบอล" }, category: "fun", search: [...SPORT_WORDS, "ball"], size: [14, 10, 12], small: true, build: () => oneBall(look) })),
  ...inFinishes([NAVY, CORAL, TEAL], ({ colour }) => ({ model: "hoop-stand", name: { en: "Basketball hoop on a post", th: "แป้นบาสเกตบอลตั้งพื้น" }, category: "fun", search: SPORT_WORDS, size: [52, 81, 54], solid: true, blocks: [22, 22], build: () => hoopStand(colour) })),
  single({ model: "court-end", name: { en: "Painted end of a basketball court", th: "เส้นสนามบาสเกตบอล" }, category: "outdoor", search: SPORT_WORDS, size: [KEY.width, 1, KEY.depth], flat: true, build: courtEnd }),
  single({ model: "court-middle", name: { en: "Middle circle of a basketball court", th: "วงกลมกลางสนามบาสเกตบอล" }, category: "outdoor", search: SPORT_WORDS, size: [MIDDLE.width, 1, MIDDLE.circle * 2], flat: true, build: courtMiddle }),
  single({ model: "hopscotch", name: { en: "Hopscotch in chalk", th: "ตั้งเตวาดด้วยชอล์ก" }, category: "outdoor", search: ["chalk", "game", "ตั้งเต"], size: [51, 1, 147], flat: true, build: hopscotch }),
  single({ model: "chalk-sun", name: { en: "Sun in chalk", th: "พระอาทิตย์วาดด้วยชอล์ก" }, category: "outdoor", search: ["chalk", "drawing", "ชอล์ก"], size: [58, 1, 58], flat: true, build: chalkSun }),
  single({ model: "ball-rack", name: { en: "Rack of balls", th: "ชั้นวางลูกบอล" }, category: "fun", search: SPORT_WORDS, size: [58, 30, 20], solid: true, build: ballRack }),
  single({ model: "score-board", name: { en: "Score board", th: "ป้ายคะแนน" }, category: "fun", search: SPORT_WORDS, size: [76, 66, 16], solid: true, build: scoreBoard }),
  single({ model: "sport-bag", name: { en: "Sports bag, towel and water", th: "กระเป๋ากีฬา ผ้าขนหนู และน้ำดื่ม" }, category: "fun", search: SPORT_WORDS, size: [48, 18, 20], small: true, build: sportBag }),
  single({ model: "petanque-balls", name: { en: "Pétanque balls", th: "ลูกเปตอง" }, category: "fun", search: ["boules", "petanque", "เปตอง"], size: [52, 6, 34], small: true, build: petanque }),
];
