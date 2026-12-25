import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  BIRCH, CORAL, CREAM, HONEY, INK, METAL, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, RUBBER, SLATE, TEAL, WALNUT, WOODS, noise, rgb,
  tone, wood,
} from "../materials.js";
import { mug } from "../smallThings.js";
import {
  CHERRY, GOLD, NEON, NIGHT, PLASTIC, SNOW, disc, paintAt, picture, shinyBall, sideDisc, swatch, topPicture, writeText,
} from "./funParts.js";
import { Painting } from "./wallsPainting.js";

// Games played at or around a table, and the play corners with a screen.
const CHALK = rgb("#f4f1e8");

const PING_TOP = 24;

function pingPong(colour: Rgb): ArtGrid {
  const w = 88,
    d = 48,
    grid = new ArtGrid(w, 32, d);
  for (const x of [8, w - 12]) {
    for (const z of [5, d - 9]) {
      grid.box(x, 2, z, 4, PING_TOP - 4, 4, INK).box(x + 1, 6, z + 3, 1, 14, 1, METAL);
      sideDisc(grid, x, 2, z + 2, 4, 2.4, RUBBER);
    }
    grid.box(x + 1, 8, 8, 2, 3, d - 16, METAL);
  }
  grid.box(12, 15, 22, w - 24, 2, 3, METAL);
  grid.box(1, PING_TOP - 4, 1, w - 2, 2, d - 2, tone(colour, 0.6));
  grid.box(0, PING_TOP - 2, 0, w, 2, d, (x, _y, z) =>
    x < 2 || z < 2 || x > w - 3 || z > d - 3 || Math.abs(z - d / 2 + 0.5) < 1
      ? CHALK
      : noise(x >> 3, z >> 2) > 0.85
        ? tone(colour, 1.05)
        : colour,
  );

  // Net with a white band, held by two clamps.
  grid.box(w / 2 - 1, PING_TOP, 0, 2, 7, d, (_x, y, z) => (y > PING_TOP + 4 ? CHALK : (z + y) % 2 ? rgb("#5a6078") : null));
  for (const z of [0, d - 2]) grid.box(w / 2 - 2, PING_TOP - 2, z, 4, 10, 2, INK);
  paddle(grid, 15, PING_TOP, 31, CHERRY, 1);
  paddle(grid, 69, PING_TOP, 14, GOLD, -1);
  shinyBall(grid, 31, PING_TOP + 1.5, 19, 1.6, 1.6, 1.6, NEON.orange);

  // A towel over the edge: somebody has been playing hard.
  const stripes: ArtPaint = (x) => (x % 4 < 2 ? SNOW : ROSE.colour);
  return grid.box(w - 22, PING_TOP, d - 9, 12, 1, 9, stripes).box(w - 22, PING_TOP - 9, d - 1, 12, 10, 1, stripes);
}

/** A bat lying on its side of the table; the handle points along x. */
function paddle(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb, handle: 1 | -1): void {
  grid
    .box(handle > 0 ? x + 3 : x - 9, y, z - 1, 7, 2, 3, wood(HONEY.colour, 9))
    .cylinder(x, y, z + 0.5, 5.3, 2, (_x, py) => (py === y ? HONEY.colour : colour))
    .box(x + handle * 4 - 1, y + 1, z - 3, 2, 1, 7, tone(HONEY.colour, 1.1));
}

const POOL_FELT = 25,
  POOL_RAIL = 29;
const POOL_BALLS = [
  "#f2c14e",
  "#3f78d8",
  "#e0483f",
  "#8d62b8",
  "#f08a3c",
  "#3f9150",
  "#8a3d3d",
  "#2d2140",
  "#f2c14e",
  "#3f78d8",
].map(rgb);

function poolTable(felt: Rgb): ArtGrid {
  const w = 100,
    d = 58,
    grid = new ArtGrid(w, 32, d),
    frame = WALNUT.colour,
    midX = w / 2;
  for (const x of [5, w - 15])
    for (const z of [5, d - 15])
      grid
        .roundTop(x, 0, z, 10, 3, 10, 2, tone(frame, 0.8))
        .roundTop(x + 1, 3, z + 1, 8, 9, 8, 2, frame)
        .roundTop(x, 11, z, 10, 5, 10, 2, tone(frame, 0.9));

  // Case with inlaid panels, felt, rails with sight marks.
  grid.box(3, 14, 3, w - 6, 9, d - 6, (x, y) =>
    y === 22 || y === 14 ? GOLD : x % 24 < 2 ? tone(frame, 0.7) : tone(frame, 0.86),
  );
  grid.roundTop(0, 22, 0, w, POOL_RAIL - 22, d, 5, (x, y, z) =>
    y === 22 ? tone(frame, 0.75) : paintAt(wood(frame, 8, z < 7 || z > d - 8 ? "x" : "z"), x, y, z),
  );
  grid
    .box(6, POOL_FELT, 6, w - 12, 5, d - 12, null)
    .box(6, POOL_FELT - 1, 6, w - 12, 1, d - 12, (x, _y, z) =>
      Math.abs(x - 26) < 1 && z % 2 ? tone(felt, 1.25) : noise(x >> 2, z >> 2) > 0.8 ? tone(felt, 1.04) : felt,
    );
  const cushion = tone(felt, 1.14);
  grid
    .box(6, POOL_FELT, 6, w - 12, 3, 2, cushion)
    .box(6, POOL_FELT, d - 8, w - 12, 3, 2, cushion)
    .box(6, POOL_FELT, 6, 2, 3, d - 12, cushion)
    .box(w - 8, POOL_FELT, 6, 2, 3, d - 12, cushion);
  for (const at of [18, 32, 66, 80]) for (const z of [2, d - 4]) grid.box(at, POOL_RAIL - 1, z, 2, 1, 2, CREAM.colour);
  for (const at of [18, 29, 40]) for (const x of [2, w - 4]) grid.box(x, POOL_RAIL - 1, at, 2, 1, 2, CREAM.colour);
  for (const [x, z] of [[6, 6], [midX, 5], [w - 6, 6], [6, d - 6], [midX, d - 5], [w - 6, d - 6]] as const) {
    grid
      .cylinder(x, POOL_FELT - 1, z, 5.6, POOL_RAIL - POOL_FELT + 1, GOLD)
      .cylinder(x, POOL_FELT, z, 4.3, 6, null)
      .cylinder(x, POOL_FELT - 1, z, 4.3, 1, RUBBER);
  }

  // Ten racked balls, the white one and two cues.
  let n = 0;
  for (let line = 0; line < 4; line += 1)
    for (let i = 0; i <= line; i += 1) poolBall(grid, 64 + line * 4, d / 2 - 2 - line * 2.5 + i * 5, POOL_BALLS[n++]!, n > 8);
  poolBall(grid, 25, 26, SNOW, false);
  cue(grid, 30, POOL_FELT + 1, 42, 57, POOL_RAIL + 1, 57);
  cue(grid, 90, POOL_RAIL, 3, 40, POOL_RAIL, 2);
  return grid.box(80, POOL_RAIL, d - 5, 3, 3, 3, (_x, y) => (y === POOL_RAIL + 2 ? rgb("#8ecae6") : rgb("#3f78d8")));
}

const poolBall = (grid: ArtGrid, x: number, z: number, colour: Rgb, striped: boolean) =>
  grid.softBox(x, POOL_FELT, z, 4, 3, 4, 1.2, (_x, _y, _z, u, v, w) =>
    striped && (u === 0 || u === 3)
      ? SNOW
      : u === 1 && v === 2 && w === 1
        ? tone(colour, 1.5)
        : v === 0
          ? tone(colour, 0.7)
          : colour,
  );

function cue(grid: ArtGrid, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
  const at = (q: number) => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, z0 + (z1 - z0) * q] as const;
  grid
    .bar(...at(0), ...at(0.06), 2, rgb("#5aa9e6"))
    .bar(...at(0.06), ...at(0.65), 2, BIRCH.colour)
    .bar(...at(0.65), ...at(1), 2, rgb("#7a3b3b"));
}

function foosball(colour: Rgb): ArtGrid {
  const w = 72,
    d = 58,
    grid = new ArtGrid(w, 37, d),
    back = 10,
    front = d - 11,
    field = 25,
    rim = 34;
  for (const x of [4, w - 10])
    for (const z of [back + 2, front - 7])
      grid.box(x, 0, z, 6, field - 6, 6, wood(tone(colour, 0.8), 7, "y")).box(x - 1, 0, z - 1, 8, 2, 8, INK);
  grid.box(8, 8, 28, w - 16, 3, 3, tone(colour, 0.8));
  grid.box(0, field - 7, back, w, rim - field + 7, front - back + 1, (x, y) =>
    y === rim - 1 ? tone(colour, 1.12) : y > field + 5 || y < field - 5 ? tone(colour, 0.84) : paintAt(wood(colour, 5), x, y, 0),
  );
  grid.box(3, field, back + 3, w - 6, 12, front - back - 5, null);
  const middle = w / 2 - 0.5,
    centre = (back + front) / 2;
  grid.box(3, field - 1, back + 3, w - 6, 1, front - back - 5, (x, _y, z) => {
    const r = Math.hypot(x - middle, z - centre),
      goal = Math.min(x - 3, w - 4 - x);
    return Math.abs(x - middle) < 1 ||
      Math.abs(r - 8) < 0.7 ||
      (goal === 9 && Math.abs(z - centre) < 10) ||
      (goal < 9 && Math.abs(Math.abs(z - centre) - 9.5) < 0.6)
      ? PAPER
      : Math.floor((x - 3) / 11) % 2
        ? rgb("#6cbf5e")
        : rgb("#59ad52");
  });
  for (const x of [0, w - 3])
    grid
      .box(x, field, centre - 6, 3, 6, 13, x ? NAVY.colour : CORAL.colour)
      .box(x ? x : x + 2, field, centre - 5, 1, 5, 11, RUBBER);

  // Six rods: the handles of one team stick out in front, those of the other at the back.
  const team = [CORAL.colour, NAVY.colour, CORAL.colour, NAVY.colour, CORAL.colour, NAVY.colour],
    men = [1, 2, 3, 3, 2, 1],
    toFront = [1, 0, 1, 0, 1, 0];
  team.forEach((shirt, i) => {
    const x = 7 + i * 11 + (i > 2 ? 1 : 0),
      z0 = toFront[i] ? back - 5 : 5,
      z1 = toFront[i] ? d - 5 : front + 6;
    grid
      .box(x, rim - 3, z0, 2, 2, z1 - z0, METAL)
      .box(x - 1, rim - 4, toFront[i] ? d - 6 : 0, 4, 4, 6, shirt)
      .box(x - 1, rim - 4, toFront[i] ? z0 - 1 : z1, 4, 4, 2, RUBBER);
    for (let k = 0; k < men[i]!; k += 1) player(grid, x, field + 1, Math.round(centre + (k - (men[i]! - 1) / 2) * 10) - 2, shirt);
  });
  shinyBall(grid, middle + 3, field + 1.6, centre + 4, 1.7, 1.7, 1.7, SNOW);
  for (const [z, c] of [[back, CORAL.colour], [front, NAVY.colour]] as const)
    for (let i = 0; i < 5; i += 1) grid.box(22 + i * 6 + (i > 2 ? 3 : 0), rim, z, 4, 3, 1, c);
  return grid;
}

/** A table football man on his rod: boots, a broad shirt, head and hair. */
function player(grid: ArtGrid, x: number, y: number, z: number, shirt: Rgb): void {
  grid
    .box(x, y, z + 1, 2, 2, 3, INK)
    .box(x - 1, y + 2, z, 4, 5, 5, shirt)
    .box(x, y + 7, z + 1, 3, 3, 3, rgb("#ffd3a8"))
    .box(x, y + 9, z + 1, 3, 1, 3, rgb("#7a4a30"));
}

function airHockey(colour: Rgb): ArtGrid {
  const w = 92,
    d = 50,
    grid = new ArtGrid(w, 46, d),
    top = 25,
    ice = rgb("#eef7ff"),
    midZ = d / 2 - 0.5,
    midX = w / 2 - 0.5;
  for (const x of [10, w - 28])
    grid.roundTop(x, 0, 10, 18, 3, 30, 3, INK).roundTop(x + 2, 3, 12, 14, 12, 26, 3, tone(colour, 0.7));
  grid.roundTop(2, 13, 2, w - 4, 8, d - 4, 6, (x, y) =>
    y > 14 && y < 18 ? (Math.floor(x / 6) % 2 ? tone(colour, 1.2) : tone(colour, 0.78)) : tone(colour, 0.82),
  );
  grid
    .roundTop(1, 19, 1, w - 2, 1, d - 2, 7, NEON.cyan, ART_EFFECT.glow)
    .roundTop(0, 20, 0, w, 8, d, 8, (_x, y) => (y > 25 ? tone(colour, 1.12) : colour));
  grid.roundTop(4, top, 4, w - 8, 4, d - 8, 5, null).roundTop(4, top - 1, 4, w - 8, 1, d - 8, 5, (x, _y, z) => {
    const r = Math.hypot(x - midX, z - midZ),
      side = Math.min(x, w - 1 - x),
      gate = Math.hypot(side - 3, z - midZ);
    if (Math.abs(x - midX) < 1) return CHERRY;
    if (Math.abs(r - 9) < 0.8 || Math.abs(gate - 13) < 0.8 || Math.abs(side - 26) < 0.6) return rgb("#4f8dff");
    return x % 8 === 4 && z % 8 === 4 ? rgb("#c9dcec") : ice;
  });
  for (const x of [0, w - 5]) grid.box(x, top, midZ - 7, 5, 3, 15, RUBBER).box(x, top + 3, midZ - 8, 5, 1, 17, GOLD);
  mallet(grid, 22, top, 30, CHERRY);
  mallet(grid, 71, top, 20, rgb("#4f8dff"));
  grid.cylinder(48, top, 33, 3.2, 1, CHERRY).cylinder(48, top, 33, 1.4, 1, tone(CHERRY, 1.3));

  // Score lamp on two arms behind the table.
  for (const x of [30, w - 33]) grid.box(x, 20, 0, 3, 14, 3, METAL);
  grid
    .softBox(26, 32, 0, w - 52, 14, 6, 2, INK)
    .box(28, 33, 5, 18, 12, 1, tone(CHERRY, 0.55))
    .box(46, 33, 5, 18, 12, 1, tone(NAVY.colour, 0.6));
  writeText(grid, "3", 32, 34, 5, NEON.pink, { wide: 2, effect: ART_EFFECT.glow });
  writeText(grid, "2", 52, 34, 5, NEON.cyan, { wide: 2, effect: ART_EFFECT.glow });
  return grid.box(28, 36, 0, w - 56, 6, 1, (_x, _y, _z, u) => (u % 6 < 3 ? colour : tone(colour, 1.2)));
}

/** A flat round pusher with a knob. */
const mallet = (grid: ArtGrid, x: number, y: number, z: number, colour: Rgb) =>
  grid
    .cylinder(x, y, z, 5.4, 2, colour)
    .cylinder(x, y + 1, z, 3.8, 1, tone(colour, 0.7))
    .cylinder(x, y + 1, z, 2.4, 3, tone(colour, 1.25));

const CHESS_TOP = 23;
type Piece = "pawn" | "rook" | "knight" | "queen" | "king";
const PIECE_HEIGHT = { pawn: 4, rook: 5, knight: 6, queen: 8, king: 9 } as const;
/** A chess piece fills most of its square. Its height and its hat tell what it is. */
function piece(grid: ArtGrid, kind: Piece, x: number, y: number, z: number, colour: Rgb): void {
  const tall = PIECE_HEIGHT[kind],
    light = tone(colour, 1.25);
  grid.box(x, y, z, 4, 1, 4, tone(colour, 0.8)).box(x + 1, y + 1, z + 1, 2, tall - 3, 2, colour);
  if (kind === "pawn") grid.softBox(x, y + 1, z, 4, 3, 4, 1, colour);
  if (kind === "rook") grid.box(x, y + 1, z, 4, 4, 4, colour).box(x + 1, y + 4, z, 2, 1, 4, tone(colour, 0.6));
  if (kind === "knight") grid.box(x + 1, y + 3, z, 2, 3, 4, colour).box(x + 1, y + 3, z + 4, 2, 2, 1, light);
  if (kind === "queen") grid.softBox(x, y + 5, z, 4, 3, 4, 1, colour).box(x + 1, y + 7, z + 1, 2, 1, 2, CHERRY);
  if (kind === "king") grid.box(x, y + 5, z, 4, 2, 4, colour).box(x + 1, y + 7, z + 1, 2, 2, 2, GOLD);
}

function chessTable(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(44, 32, 40),
    light = CREAM.colour,
    dark = tone(colour, 0.7),
    white = rgb("#fff4dc"),
    black = rgb("#4d3a55"),
    left = 6,
    back = 4;
  grid
    .cylinder(22, 0, 20, 12, 2, dark)
    .cylinder(22, 2, 20, 9, 2, tone(colour, 0.85))
    .cylinder(22, 4, 20, 4, 14, colour, 0, 3)
    .cylinder(22, 9, 20, 5, 3, tone(colour, 1.1))
    .cylinder(22, 17, 20, 5, 3, dark, 0, 11);
  grid.roundTop(0, CHESS_TOP - 3, 0, 44, 3, 40, 4, wood(colour, 8)).box(left - 1, CHESS_TOP - 1, back - 1, 34, 1, 34, GOLD);
  grid.box(left, CHESS_TOP - 1, back, 32, 1, 32, (_x, _y, _z, u, _v, w) => (((u >> 2) + (w >> 2)) % 2 ? dark : light));
  const at = (column: number, line: number, kind: Piece, side: Rgb) =>
    piece(grid, kind, left + column * 4, CHESS_TOP, back + line * 4, side);

  // The end of a game: few pieces are left, each with room around it.
  for (const [column, line, kind] of [[1, 0, "rook"], [4, 0, "king"], [6, 1, "pawn"], [3, 2, "queen"], [0, 2, "pawn"]] as const)
    at(column, line, kind, black);
  for (const [column, line, kind] of [[3, 7, "king"], [6, 6, "rook"], [1, 6, "pawn"], [4, 5, "knight"], [7, 4, "pawn"]] as const)
    at(column, line, kind, white);
  return grid;
}

const GAME_BOARD = [
  "rrryyygggbbbpp",
  "rrryyygggbbbpp",
  "ppwwwwwwwwwwrr",
  "ppwwwwwwwwwwrr",
  "bbwwwttttwwwyy",
  "bbwwwttttwwwyy",
  "ggwwwwwwwwwwgg",
  "ggwwwwwwwwwwgg",
  "yyrrrpppbbbggg",
  "yyrrrpppbbbggg",
];
const GAME_BOARD_COLOURS = {
  r: rgb("#ee6f5d"),
  y: rgb("#f4c44f"),
  g: rgb("#74c763"),
  b: rgb("#5cb7e0"),
  p: rgb("#a981d6"),
  w: rgb("#fdf1d3"),
  t: rgb("#4f9d58"),
};

/** A board with a coloured path around it, four big pawns, a die, a pile of cards, a snack and a drink. */
function boardGameTable(colour: Rgb): ArtGrid {
  const top = 22,
    grid = new ArtGrid(62, 29, 46);
  for (const x of [4, 53])
    for (const z of [4, 37]) grid.box(x, 0, z, 5, top - 3, 5, tone(colour, 0.8)).box(x, 0, z, 5, 2, 5, tone(colour, 0.6));
  grid.box(5, top - 6, 6, 52, 3, 34, tone(colour, 0.75)).roundTop(0, top - 3, 0, 62, 3, 46, 4, wood(colour, 9));
  grid.box(16, top, 12, 30, 1, 22, INK).box(17, top, 13, 28, 1, 20, topPicture(GAME_BOARD, GAME_BOARD_COLOURS, 2));
  for (const [x, z, c] of [[19, 13, CHERRY], [40, 15, MUSTARD.colour], [34, 26, rgb("#3f78d8")], [21, 28, PLUM.colour]] as const)
    meeple(grid, x, top + 1, z, c);
  cardPile(grid, 5, top, 14, CORAL.colour, 3);
  die(grid, 51, top, 28, SNOW);
  return grid.add(mug(TEAL.colour), 51, top, 10).add(snackBowl(), 4, top, 30);
}

/** A wooden pawn of a board game: a broad foot and a round head. */
const meeple = (grid: ArtGrid, x: number, y: number, z: number, colour: Rgb) =>
  grid
    .cylinder(x + 2.5, y, z + 2.5, 2.8, 2, tone(colour, 0.8))
    .cylinder(x + 2.5, y + 2, z + 2.5, 1.6, 2, colour)
    .softBox(x + 0.5, y + 4, z + 0.5, 4, 3, 4, 1, colour);
const CARD_W = 6,
  CARD_D = 9;
/** Cards face down in a pile. */
const cardPile = (grid: ArtGrid, x: number, y: number, z: number, back: Rgb, high: number) =>
  grid.box(x, y, z, CARD_W, high, CARD_D, (_x, py, _z, u, _v, w) =>
    py < y + high - 1 || Math.min(u, w, CARD_W - 1 - u, CARD_D - 1 - w) === 0 ? PAPER : back,
  );

export const die = (grid: ArtGrid, x: number, y: number, z: number, colour: Rgb) =>
  grid.box(x, y, z, 4, 4, 4, (_x, _y, _z, u, v, w) => {
    const pip = colour === SNOW ? CHERRY : SNOW;
    if (v === 3) return (u === 1 && w === 1) || (u === 2 && w === 2) ? pip : colour;
    return w === 3 ? ((u === 0 || u === 3) && (v === 0 || v === 2) ? pip : colour) : (u + v) % 3 === 0 && w === 2 ? pip : colour;
  });

export function snackBowl(colour: Rgb = MUSTARD.colour): ArtGrid {
  const bowl = new ArtGrid(9, 6, 9).cylinder(4.5, 0, 4.5, 3, 4, colour, 0, 4.4).cylinder(4.5, 3, 4.5, 3.4, 1, rgb("#ffe9b0"));
  for (const [x, z] of [[2, 3], [4, 2], [5, 5], [3, 5], [6, 3]] as const)
    bowl.box(x, 4, z, 2, 1, 2, (x + z) % 2 ? rgb("#fff3cf") : rgb("#ffdf8f"));
  return bowl.box(4, 5, 3, 2, 1, 2, rgb("#fff3cf"));
}

function cardTable(felt: Rgb): ArtGrid {
  const top = 23,
    c = 28,
    grid = new ArtGrid(56, 28, 56),
    rail = WALNUT.colour;
  grid
    .cylinder(c, 0, c, 15, 2, tone(rail, 0.7))
    .cylinder(c, 2, c, 11, 2, tone(rail, 0.85))
    .cylinder(c, 4, c, 6, 13, rail)
    .cylinder(c, 16, c, 9, 4, tone(rail, 0.75), 0, 20);
  grid
    .cylinder(c, 19, c, 26, 2, tone(rail, 0.8))
    .cylinder(c, 20, c, 27.6, 5, (_x, y) => (y === 24 ? tone(rail, 1.15) : rail))
    .cylinder(c, top, c, 22.5, 3, null);
  grid.cylinder(c, top - 1, c, 22.5, 1, (x, _y, z) => {
    const r = Math.hypot(x + 0.5 - c, z + 0.5 - c);
    return Math.abs(r - 15) < 0.7 ? GOLD : r > 21 ? tone(felt, 0.8) : felt;
  });

  // Three open cards in the middle, a pile beside them, a hand for each player and three towers of chips.
  [0, 1, 2].forEach((i) => openCard(grid, 16 + i * 7, top, 23, i));
  cardPile(grid, 38, top, 23, CORAL.colour, 3);
  for (const [x, z] of [[21, 40], [28, 40], [21, 8], [28, 8]] as const)
    cardPile(grid, x, top, z, NAVY.colour, 1);
  for (const [x, z, n, colour] of [[40, 38, 5, CHERRY], [14, 38, 4, GOLD], [13, 15, 5, TEAL.colour]] as const)
    chips(grid, x, top, z, n, colour);
  return grid.add(mug(CORAL.colour), 41, top, 12);
}

/** An open card with one big sign in the middle. */
const openCard = (grid: ArtGrid, x: number, y: number, z: number, i: number) =>
  grid.box(x, y, z, CARD_W, 1, CARD_D, (_x, _y, _z, u, _v, w) =>
    u > 0 && u < CARD_W - 1 && w > 2 && w < 7 && !((u === 1 || u === 4) && w === 6) ? (i % 2 ? INK : CHERRY) : PAPER,
  );
/** A tower of round chips. */
const chips = (grid: ArtGrid, x: number, y: number, z: number, n: number, colour: Rgb) =>
  grid.cylinder(x, y, z, 3.4, n, (_x, py) => (py % 2 ? colour : tone(colour, 0.76))).cylinder(x, y + n - 1, z, 1.6, 1, PAPER);

/** Sizes in cubes. Layers of 4 or 8 cubes: the 2D view drops every fourth layer, and so it never drops a joint. */
type Tower = { block: number; high: number; layers: number };
const TOWER_WOOD = rgb("#ecc083"),
  TOWER_JOINT = rgb("#6d4027"),
  TOWER_GAP = rgb("#2b1a1c");
/** Blocks that are missing, as `layer-place`: a hole in the middle of the front, and a notch in the outline on the left. */
const TAKEN_OUT: ReadonlySet<string> = new Set(["2-1", "4-0"]);
/** The block that somebody has begun to pull out to the right, as `layer-place`. */
const PULLED = "3-2";

/** One wooden block with a dark joint below it, and beside it when another one follows. `along`: where it points. */
function woodBlock(
  grid: ArtGrid,
  [x, y, z]: readonly [number, number, number],
  { block, high }: Tower,
  along: "x" | "z",
  joint = false,
): void {
  const long = block * 3,
    [w, d] = along === "x" ? [long, block] : [block, long];
  grid.box(x, y, z, w, high, d, (_x, _y, _z, u, v, t) => {
    if (v === 0 || (joint && (along === "x" ? t : u) === block - 1)) return TOWER_JOINT;
    return along === "x" ? tone(TOWER_WOOD, 0.82) : tone(TOWER_WOOD, 1.06);
  });
}
/**
 * Three blocks to a layer, crosswise in turn: pale ends, then a darker long side. One hole, one missing corner, one block
 * half pulled out, and the block that was taken lies in front. The top is flat and full, or it looks like a castle.
 */
function blockTower(size: readonly [number, number, number], tower: Tower): ArtGrid {
  const grid = new ArtGrid(...size, 0.94),
    { block, high, layers } = tower,
    long = block * 3;
  for (let layer = 0; layer < layers; layer += 1) {
    const y = layer * high,
      along = layer % 2 ? "x" : "z",
      isThere = (place: number) => place < 3 && !TAKEN_OUT.has(`${layer}-${place}`);
    if (!isThere(1)) grid.box(1, y, 1, long - 2, high, long - 2, TOWER_GAP);
    for (let place = 0; place < 3; place += 1) {
      if (!isThere(place)) continue;
      const out = PULLED === `${layer}-${place}` ? block : 0,
        at = [along === "x" ? out : place * block, y, along === "x" ? place * block : 0] as const;
      woodBlock(grid, at, tower, along, isThere(place + 1));
    }
  }
  woodBlock(grid, [0, 0, size[2] - block], tower, "x");
  return grid;
}
const SMALL_TOWER = [24, 28, 28] as const,
  GIANT_TOWER = [40, 72, 48] as const;
const smallTower = () => blockTower(SMALL_TOWER, { block: 6, high: 4, layers: 7 });
/** The same game, taller than a person. */
const giantTower = () => blockTower(GIANT_TOWER, { block: 10, high: 8, layers: 9 });

const PLATFORM_GAME = [
  "sssssssssssssssssssssss",
  "sswwwsssssssssssyyyssss",
  "swwwwwsssssssssyyyyysss",
  "ssssssssssccsssyyyyysss",
  "sssssssssssssssssyyssss",
  "ssssssssGGGGsssssssccss",
  "sskkssssbbbbssssssGGGGG",
  "sskkoossssssssssssbbbbb",
  "srrrrsssssssGGGsssbbbbb",
  "srrrrsspppsssssssssssss",
  "GGGGGGGGGGGGGGssGGGGGGG",
  "bbbbbbbbbbbbbbssbbbbbbb",
  "bbbbbbbbbbbbbbssbbbbbbb",
];
const PLATFORM_COLOURS = {
  s: rgb("#8fd3ff"),
  w: NEON.white,
  y: NEON.yellow,
  c: NEON.orange,
  G: rgb("#63c95f"),
  b: rgb("#b97a4c"),
  k: rgb("#ffd3a8"),
  o: rgb("#ffd3a8"),
  r: CHERRY,
  p: rgb("#a981d6"),
};

function tvCorner(colour: Rgb): ArtGrid {
  const top = 18,
    w = 72,
    grid = new ArtGrid(w, 58, 34),
    side = tone(colour, 0.82);

  // Low bench: open shelf for the console, two doors.
  for (const x of [4, w - 8]) grid.box(x, 0, 3, 4, 3, 16, INK);
  grid
    .box(0, 3, 1, w, top - 3, 20, wood(side, 8))
    .box(0, top - 2, 0, w, 2, 22, wood(colour, 8))
    .box(20, 5, 8, 32, 10, 14, null)
    .box(20, 5, 8, 32, 10, 1, tone(colour, 0.5));
  for (const x of [2, 54]) grid.box(x, 5, 21, 16, 10, 1, tone(colour, 1.06)).box(x === 2 ? 14 : 56, 9, 22, 2, 3, 1, GOLD);
  grid.softBox(24, 5, 12, 15, 5, 8, 1, PLASTIC).box(25, 7, 20, 9, 1, 1, INK).box(35, 7, 20, 2, 1, 1, NEON.cyan, ART_EFFECT.glow);
  for (let i = 0; i < 5; i += 1) grid.box(42 + i * 2, 5, 12, 2, 7 + (i % 2), 8, [CORAL, TEAL, MUSTARD, PLUM, NAVY][i]!.colour);

  // The big screen with a jumping game.
  grid
    .box(22, top, 6, 28, 2, 9, INK)
    .box(33, top + 2, 9, 6, 5, 3, INK)
    .softBox(9, top + 5, 9, 54, 35, 3, 1, INK)
    .box(18, top + 14, 8, 36, 16, 1, RUBBER);
  grid.box(13, top + 9, 11, 46, 26, 1, picture(PLATFORM_GAME, PLATFORM_COLOURS, 2), ART_EFFECT.glow);
  grid.add(speakerBox(colour), 0, top, 7).add(speakerBox(colour), w - 8, top, 7);

  // Two pads wait on the floor, their cables run back to the console.
  grid.bar(28, 0, 21, 22, 0, 28, 1, INK).bar(34, 0, 21, 46, 0, 27, 1, INK);
  return grid.add(gamePad(CHERRY), 14, 0, 25).add(gamePad(TEAL.colour), 42, 0, 24);
}

const speakerBox = (colour: Rgb) => {
  const box = new ArtGrid(8, 16, 9).softBox(0, 0, 0, 8, 16, 8, 1, tone(colour, 0.7));
  disc(box, 4, 5, 8, 1, 3, INK);
  disc(box, 4, 5, 8, 1, 1.2, METAL);
  return disc(box, 4, 11.5, 8, 1, 2, INK);
};
export const gamePad = (colour: Rgb) =>
  new ArtGrid(14, 5, 9)
    .softBox(0, 0, 2, 5, 4, 7, 1.5, colour)
    .softBox(9, 0, 2, 5, 4, 7, 1.5, colour)
    .softBox(1, 0, 0, 12, 4, 6, 1.5, colour)
    .box(2, 3, 2, 3, 1, 1, INK)
    .box(3, 3, 1, 1, 1, 3, INK)
    .box(9, 3, 1, 1, 1, 1, NEON.yellow)
    .box(11, 3, 1, 1, 1, 1, NEON.green)
    .box(10, 3, 3, 1, 1, 1, NEON.cyan)
    .box(5, 4, 4, 2, 1, 2, RUBBER)
    .box(8, 4, 4, 2, 1, 2, RUBBER);

function vrCorner(colour: Rgb): ArtGrid {
  const c = 32,
    grid = new ArtGrid(64, 62, 64);
  grid.cylinder(c, 0, c, 31.6, 1, (x, _y, z) => {
    const r = Math.hypot(x + 0.5 - c, z + 0.5 - c),
      beside = Math.abs(x + 0.5 - c) - 5,
      along = z + 0.5 - 40,
      sole = Math.hypot(beside / 3.4, along / 4.6) < 1,
      heel = Math.hypot(beside / 2.6, (along - 8) / 2.6) < 1;
    return r > 30 ? INK : sole || heel ? PAPER : r > 20 && r < 22 ? tone(colour, 1.35) : colour;
  });
  grid.shape(
    0,
    0,
    0,
    64,
    2,
    64,
    (u, _v, t) => {
      const r = Math.hypot(u + 0.5 - c, t + 0.5 - c);
      return r > 26.4 && r < 28.6;
    },
    NEON.cyan,
    ART_EFFECT.glow,
  );

  // Stand with the headset and both hand pieces.
  grid.roundTop(22, 1, 8, 20, 3, 14, 4, INK).box(30, 4, 13, 4, 32, 3, METAL).softBox(25, 34, 10, 14, 6, 8, 2, INK);
  grid
    .softBox(22, 34, 13, 20, 12, 11, 3, PLASTIC)
    .box(24, 36, 23, 16, 8, 1, NIGHT)
    .box(26, 41, 23, 5, 1, 1, NEON.cyan, ART_EFFECT.glow)
    .box(28, 38, 24, 2, 2, 1, NEON.pink, ART_EFFECT.blink)
    .box(34, 38, 24, 2, 2, 1, NEON.pink, ART_EFFECT.blink);
  grid.shape(
    23,
    40,
    8,
    18,
    9,
    9,
    (u, v) => {
      const r = Math.hypot(u - 8.5, v);
      return r < 9 && r > 6.4;
    },
    RUBBER,
  );
  for (const x of [19, 40]) {
    grid.box(x, 18, 14, 5, 3, 3, METAL).softBox(x, 12, 14, 5, 12, 5, 1.5, SNOW);
    disc(grid, x + 2.5, 25, 17, 2, 4, INK, { inner: 2.4 });
    grid.box(x + 1, 19, 19, 3, 2, 1, NEON.cyan, ART_EFFECT.glow);
  }

  // Two sensors watch the player from the back corners.
  for (const x of [6, 54])
    grid
      .cylinder(x + 2, 0, 12, 4, 2, INK)
      .box(x + 1, 2, 11, 2, 52, 2, METAL)
      .softBox(x - 1, 53, 9, 6, 7, 6, 1, INK)
      .box(x + 1, 55, 15, 2, 2, 1, CHERRY, ART_EFFECT.blink);
  return grid.box(0, 61, 0, 64, 1, 64, null).box(7, 60, 10, 2, 2, 2, METAL).box(55, 60, 10, 2, 2, 2, METAL);
}

const SEAT_HEIGHT = 14;

/** The 7 on its front, in rows of the 2D view. */
const START_NUMBER = [
  "########", "########", "     ###", "    ### ", "    ### ", "   ###  ", "   ###  ", "  ###   ", "  ###   ",
];
/** A driving simulator shaped like a little race car. The driver looks toward the front, where the screen stands. */
function racingSeat(colour: Rgb): ArtGrid {
  const w = 44,
    d = 74,
    grid = new ArtGrid(w, 46, d),
    light = tone(colour, 1.2);
  const stripe = (x: number) => Math.abs(x - w / 2 + 0.5) < 3;
  grid
    .roundTop(5, 2, 4, w - 10, 3, 60, 4, INK)
    .softBox(8, 4, 34, w - 16, 9, 34, 3, (x) => (stripe(x) ? PAPER : colour))
    .softBox(6, 4, 4, 5, 12, 40, 2, colour)
    .softBox(w - 11, 4, 4, 5, 12, 40, 2, colour);
  for (const z of [15, 56])
    for (const x of [0, w - 8]) {
      sideDisc(grid, x, 7.5, z, 8, 7.5, RUBBER);
      sideDisc(grid, x ? x + 7 : 0, 7.5, z, 1, 4, GOLD);
      sideDisc(grid, x ? x + 7 : 0, 7.5, z, 1, 1.6, INK);
    }

  // Bucket seat with wings and headrest.
  grid
    .softBox(12, 5, 12, 20, SEAT_HEIGHT - 5, 20, 2, (x) => (stripe(x) ? light : INK))
    .softBox(11, 10, 6, 22, 26, 8, 3, (x) => (stripe(x) ? light : INK))
    .softBox(9, 14, 8, 4, 16, 10, 2, colour)
    .softBox(w - 13, 14, 8, 4, 16, 10, 2, colour)
    .softBox(15, 34, 7, 14, 10, 6, 3, colour);

  // Spoiler with the start number.
  grid
    .box(11, 16, 1, 3, 10, 3, INK)
    .box(w - 14, 16, 1, 3, 10, 3, INK)
    .box(5, 26, 0, w - 10, 3, 7, light)
    .box(3, 23, 0, 2, 9, 8, colour)
    .box(w - 5, 23, 0, 2, 9, 8, colour);

  // Column, wheel, and the screen whose back shows the number 7.
  grid.bar(22, 12, 44, 22, 24, 38, 4, METAL);
  disc(grid, 22, 26, 36, 2, 7, INK, { inner: 4.6 });
  grid.box(16, 25, 36, 12, 2, 2, METAL).softBox(20, 24, 36, 4, 4, 3, 1, CHERRY);
  grid
    .box(20, 10, 52, 5, 14, 4, METAL)
    .softBox(3, 22, 53, w - 6, 24, 4, 2, INK)
    .box(5, 24, 52, w - 10, 20, 1, raceView, ART_EFFECT.glow);
  disc(grid, 22, 34, 57, 1, 9, PAPER);
  const number = new Painting(8, 14, 28).stamp(0, 0, START_NUMBER, { "#": CHERRY });
  grid.box(18, 28, 57, 8, 14, 1, number.paint());
  for (const x of [5, w - 11]) grid.box(x, 26, 57, 6, 16, 1, (_x, _y, _z, u, v) => (((u >> 1) + (v >> 1)) % 2 ? PAPER : INK));
  return grid
    .box(12, 8, 67, 6, 3, 2, NEON.yellow, ART_EFFECT.glow)
    .box(w - 18, 8, 67, 6, 3, 2, NEON.yellow, ART_EFFECT.glow)
    .box(9, 3, 68, w - 18, 3, 6, light);
}

/** The road as the driver sees it. */
const raceView: ArtPaint = (_x, _y, _z, u, v) => {
  if (v > 12) return (u - 8) ** 2 + (v - 16) ** 2 < 6 ? NEON.yellow : rgb("#8fd3ff");
  const middle = 17 + (12 - v) * 0.1,
    half = 2 + (12 - v) * 1.1,
    off = Math.abs(u - middle);
  return off < 0.8 && v % 4 < 2
    ? PAPER
    : off < half
      ? rgb("#5a5f7a")
      : off < half + 2
        ? v % 4 < 2
          ? CHERRY
          : PAPER
        : rgb("#63c95f");
};

function dartsStand(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(46, 66, 20),
    c = 23,
    dark = tone(colour, 0.76);
  for (const x of [6, 36]) grid.box(x, 0, 2, 4, 30, 4, wood(dark, 9, "y")).box(x, 0, 0, 4, 3, 20, dark);
  grid
    .box(10, 10, 3, 26, 3, 2, dark)
    .box(8, 26, 4, 30, 4, 8, wood(colour, 5))
    .box(10, 13, 3, 26, 13, 1, rgb("#4a6b5a"))
    .box(9, 12, 4, 28, 1, 1, OAK.colour)
    .box(9, 26, 4, 28, 1, 1, OAK.colour);
  for (let i = 0; i < 9; i += 1) grid.box(12 + (i % 3) * 8, 15 + Math.floor(i / 3) * 4, 4, 4 + (i % 2), 2, 1, PAPER);

  // Shallow cabinet with open doors behind the board.
  grid.box(4, 29, 2, 38, 37, 3, wood(colour, 7, "y")).box(5, 30, 4, 36, 35, 1, rgb("#c4576b"));
  for (const x of [0, 42]) grid.box(x, 30, 3, 4, 35, 3, wood(tone(colour, 1.05), 9, "y")).box(x ? 42 : 3, 44, 6, 1, 4, 1, GOLD);
  dartboard(grid, c, 47.5, 5, 16.6);
  for (const [x, y, flight] of [[24, 49, NEON.yellow], [15, 55, rgb("#5aa9e6")], [31, 41, NEON.yellow]] as const)
    grid
      .box(x, y, 7, 1, 1, 5, METAL)
      .box(x - 1, y, 11, 3, 1, 3, flight)
      .box(x, y - 1, 11, 1, 3, 3, flight);
  for (const x of [12, 16, 33]) grid.box(x, 30, 9, 1, 4, 1, METAL).box(x - 1, 33, 8, 3, 3, 3, CHERRY);
  return grid;
}

/** Round target with sixteen slices, two thin rings and the bull's eye. */
export function dartboard(grid: ArtGrid, cx: number, cy: number, z: number, radius: number): ArtGrid {
  const red = CHERRY,
    green = rgb("#3f9150"),
    pale = rgb("#f6e6c0");
  return disc(grid, cx, cy, z, 2, radius, (x, y) => {
    const dx = x + 0.5 - cx,
      dy = y + 0.5 - cy,
      r = Math.hypot(dx, dy) / radius,
      odd = Math.floor((Math.atan2(dy, dx) / Math.PI) * 8 + 16.5) % 2 === 0;
    if (r > 0.9) return INK;
    if (r < 0.13) return red;
    if (r < 0.24) return green;
    return r > 0.77 || (r > 0.47 && r < 0.59) ? (odd ? red : green) : odd ? rgb("#4b4160") : pale;
  });
}

const GOLF_GREEN = rgb("#5fbf63");

/** One hole of mini golf: past the windmill, over the bump, into the hole with the flag. */
function miniGolf(sails: Rgb): ArtGrid {
  const w = 104,
    d = 43,
    grid = new ArtGrid(w, 51, d),
    board = 5,
    back = 5;
  grid.roundTop(0, 0, back, w, board, d - back, 4, wood(HONEY.colour, 20));
  grid
    .roundTop(3, 2, back + 3, w - 6, 4, d - back - 6, 3, null)
    .roundTop(3, 0, back + 3, w - 6, 2, d - back - 6, 3, (x, _y, z) =>
      x > 8 && x < 11 && z > 17 && z < 33 ? PAPER : x % 20 < 10 ? GOLF_GREEN : tone(GOLF_GREEN, 1.08),
    );

  // A low hill in the lane, with a lighter top.
  grid
    .roundTop(54, 2, back + 4, 18, 2, d - back - 8, 5, tone(GOLF_GREEN, 0.86))
    .roundTop(58, 4, back + 7, 10, 2, d - back - 14, 4, tone(GOLF_GREEN, 1.2));

  // Windmill over the lane: a gate for the ball, a red roof and four sails.
  const mx = 34,
    stoneWhite = rgb("#fff1dc");
  grid.shape(
    mx - 12,
    2,
    13,
    24,
    30,
    20,
    (u, v, t) => u >= v * 0.14 && u < 24 - v * 0.14 && t >= v * 0.12 && t < 20 - v * 0.12,
    (_x, y, _z, u) => (y < 5 ? tone(CORAL.colour, 0.9) : y % 8 === 0 && (u + y) % 7 < 3 ? tone(stoneWhite, 0.86) : stoneWhite),
  );
  grid
    .box(mx - 12, 2, 18, 24, 9, 10, null)
    .box(mx - 5, 2, 12, 10, 10, 22, null)
    .box(mx - 6, 2, 31, 1, 11, 2, WALNUT.colour)
    .box(mx + 5, 2, 31, 1, 11, 2, WALNUT.colour)
    .box(mx - 6, 12, 31, 12, 2, 2, WALNUT.colour);
  for (let i = 0; i < 9; i += 1)
    grid.softBox(mx - 9 + i, 32 + i, 15 + i * 0.6, 18 - i * 2, 1, 16 - i * 1.4, 1, i % 3 === 2 ? tone(CHERRY, 0.86) : CHERRY);
  grid.box(mx - 3, 18, 31, 6, 7, 1, (_x, _y, _z, u, v) =>
    u === 0 || v === 0 || u === 5 || v === 6 ? WALNUT.colour : NEON.yellow,
  );
  const hub = [mx, 33, 34] as const;
  for (const [dx, dy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
    for (let q = 4; q < 16; q += 1)
      grid.box(Math.round(hub[0] + dx * q) - 3, Math.round(hub[1] + dy * q) - 2, hub[2], 6, 5, 1, SNOW);
    for (let q = 5; q < 15; q += 1)
      grid.box(Math.round(hub[0] + dx * q) - 1, Math.round(hub[1] + dy * q) - 1, hub[2] + 1, 3, 3, 1, sails);
  }
  disc(grid, mx, 33.5, 35, 2, 2.6, GOLD);

  // Hole, flag, ball, club and two bushes.
  grid
    .cylinder(90, 1, 25, 3.4, 1, RUBBER)
    .box(89, 1, 24, 2, 32, 2, SNOW)
    .shape(91, 23, 24, 11, 9, 2, (u, v) => Math.abs(v - 4) <= 4.5 - u * 0.42, CHERRY);
  shinyBall(grid, 79, 4, 29, 2, 2, 2, SNOW)
    .bar(8, 6, 40, 30, 7, 42, 2, METAL)
    .box(28, 5, 40, 6, 3, 4, INK)
    .box(6, 5, 38, 8, 3, 4, sails);
  for (const [x, r] of [[60, 6], [72, 5], [10, 5]] as const)
    grid.ball(x, 5, 7, r, r, r, (_x, y) => (y > 7 ? rgb("#7ccb6c") : rgb("#4aa35a")));
  return grid;
}

const FELTS = [
  swatch("green", "green felt", "สักหลาดเขียว", "#3f9d6a"),
  swatch("blue", "blue felt", "สักหลาดน้ำเงิน", "#4a78c9"),
  swatch("red", "red felt", "สักหลาดแดง", "#b8455a"),
  swatch("plum", "plum felt", "สักหลาดม่วง", "#7d57b0"),
] as const;
const TABLE_WORDS = ["game", "table", "เกม", "โต๊ะเกม"] as const;

export const TABLE_GAME_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([TEAL, NAVY, CORAL, PLUM], (finish) => ({
    model: "ping-pong",
    category: "fun",
    name: { en: "Ping-pong table", th: "โต๊ะปิงปอง" },
    search: [...TABLE_WORDS, "table tennis", "sport", "กีฬา"],
    size: [88, 32, 48],
    solid: true,
    top: PING_TOP,
    build: () => pingPong(finish.colour),
  })),
  ...inFinishes(FELTS, (finish) => ({
    model: "pool-table",
    category: "fun",
    name: { en: "Pool table", th: "โต๊ะพูล" },
    search: [...TABLE_WORDS, "billiards", "snooker", "สนุกเกอร์", "บิลเลียด"],
    size: [100, 32, 58],
    solid: true,
    top: POOL_FELT,
    build: () => poolTable(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "foosball",
    category: "fun",
    name: { en: "Table football", th: "โต๊ะโกล" },
    search: [...TABLE_WORDS, "foosball", "soccer", "ฟุตบอล"],
    size: [72, 37, 58],
    solid: true,
    build: () => foosball(finish.colour),
  })),
  ...inFinishes([NAVY, CORAL, TEAL, PLUM, ROSE], (finish) => ({
    model: "air-hockey",
    category: "fun",
    name: { en: "Air hockey", th: "โต๊ะแอร์ฮอกกี้" },
    search: TABLE_WORDS,
    size: [92, 46, 50],
    solid: true,
    top: 25,
    light: { radiusM: 1.4, colour: NEON.cyan },
    build: () => airHockey(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "chess-table",
    category: "fun",
    name: { en: "Chess table", th: "โต๊ะหมากรุก" },
    search: [...TABLE_WORDS, "chess", "หมากรุก"],
    size: [44, 32, 40],
    solid: true,
    top: CHESS_TOP,
    build: () => chessTable(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "board-game-table",
    category: "fun",
    name: { en: "Board game in play", th: "โต๊ะบอร์ดเกมกำลังเล่น" },
    search: [...TABLE_WORDS, "board game", "dice", "บอร์ดเกม", "ลูกเต๋า"],
    size: [62, 29, 46],
    solid: true,
    top: 22,
    build: () => boardGameTable(finish.colour),
  })),
  ...inFinishes(FELTS, (finish) => ({
    model: "card-table",
    category: "fun",
    name: { en: "Card table", th: "โต๊ะไพ่" },
    search: [...TABLE_WORDS, "cards", "chips", "ไพ่"],
    size: [56, 28, 56],
    solid: true,
    top: 23,
    build: () => cardTable(finish.colour),
  })),
  single({
    model: "block-tower",
    category: "fun",
    name: { en: "Wobbly block tower", th: "เกมตึกไม้ถล่ม" },
    search: ["jenga", "wood", "blocks", "จังก้า", "ไม้"],
    size: SMALL_TOWER,
    small: true,
    build: smallTower,
  }),
  single({
    model: "block-tower-giant",
    category: "fun",
    name: { en: "Giant block tower", th: "เกมตึกไม้ถล่มยักษ์" },
    search: ["jenga", "wood", "blocks", "จังก้า", "ไม้"],
    size: GIANT_TOWER,
    solid: true,
    build: giantTower,
  }),
  ...inFinishes(WOODS, (finish) => ({
    model: "game-tv",
    category: "fun",
    name: { en: "Game console corner", th: "มุมเล่นเกมคอนโซล" },
    search: ["console", "tv", "video game", "โทรทัศน์", "ทีวี", "เกม"],
    size: [72, 58, 34],
    solid: true,
    light: { radiusM: 2, colour: NEON.cyan },
    build: () => tvCorner(finish.colour),
  })),
  ...inFinishes([NAVY, PLUM, TEAL, SLATE], (finish) => ({
    model: "vr-corner",
    category: "fun",
    name: { en: "Virtual reality corner", th: "มุมเล่นวีอาร์" },
    search: ["vr", "headset", "แว่นวีอาร์", "เกม"],
    size: [64, 62, 64],
    solid: true,
    blocks: [24, 24],
    light: { radiusM: 1.6, colour: NEON.cyan },
    build: () => vrCorner(finish.colour),
  })),
  ...inFinishes([CORAL, NAVY, TEAL, MUSTARD], (finish) => ({
    model: "racing-seat",
    category: "fun",
    name: { en: "Race car game", th: "เกมรถแข่งจำลอง" },
    search: ["race", "racing seat", "car", "simulator", "เกม", "รถแข่ง"],
    size: [44, 46, 74],
    solid: true,
    seat: SEAT_HEIGHT,
    light: { radiusM: 1, colour: NEON.cyan },
    build: () => racingSeat(finish.colour),
  })),
  ...inFinishes([WALNUT, OAK, HONEY], (finish) => ({
    model: "darts-stand",
    category: "fun",
    name: { en: "Darts stand", th: "ขาตั้งปาเป้า" },
    search: ["darts", "target", "ลูกดอก", "ปาเป้า"],
    size: [46, 66, 20],
    solid: true,
    build: () => dartsStand(finish.colour),
  })),
  ...inFinishes([CORAL, NAVY, MUSTARD, PLUM], (finish) => ({
    model: "mini-golf",
    category: "fun",
    name: { en: "Mini golf windmill", th: "มินิกอล์ฟกังหันลม" },
    search: ["golf", "sport", "windmill", "กอล์ฟ", "กังหัน"],
    size: [104, 51, 43],
    solid: true,
    build: () => miniGolf(finish.colour),
  })),
];
