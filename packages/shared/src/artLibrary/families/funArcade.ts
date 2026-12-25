import { ART_EFFECT, ArtGrid, cellColour, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, INK, METAL, MUSTARD, NAVY, PAPER, PLUM, ROSE, RUBBER, TEAL, rgb, tone } from "../materials.js";
import {
  CHERRY, GOLD, NEON, NIGHT, PARTY, PLASTIC, SNOW, TOY_COLOURS, bulbs, disc, picture, plushHead, roundLight, shinyBall,
  textWidth, topPicture, writeText,
} from "./funParts.js";

// Coin machines: four video cabinets, claw machine, pinball, dance machine, basketball, capsule machine.
/** Depth of a cabinet's side at a height, measured from its back. */
type Profile = (y: number) => number;
const PANEL = 2;

/** The two side walls of a cabinet: their outline gives each machine its character. `art` paints the outside. */
function sideWalls(
  grid: ArtGrid,
  height: number,
  profile: Profile,
  colour: Rgb,
  trim: Rgb,
  art?: (y: number, z: number) => Rgb | null,
): void {
  const paint: ArtPaint = (_x, y, z) => (z >= profile(y) - 1 || y === height - 1 ? trim : (art?.(y, z) ?? colour));
  for (const x of [0, grid.nx - PANEL]) grid.shape(x, 0, 0, PANEL, height, grid.nz, (_u, v, t) => t < profile(v), paint);
}

/** Everything between the side walls, `inset` cubes behind their front edge. */
function core(grid: ArtGrid, from: number, to: number, profile: Profile, inset: number, paint: ArtPaint): void {
  grid.shape(PANEL, from, 0, grid.nx - PANEL * 2, to - from, grid.nz, (_u, v, t) => t < profile(from + v) - inset, paint);
}

/** Back of a machine: air slots, a service door and the plug. */
function serviceBack(grid: ArtGrid, height: number, colour: Rgb): void {
  const w = grid.nx,
    slots = tone(colour, 0.5),
    door = tone(colour, 0.86);
  grid.box(5, 6, 0, w - 10, 18, 1, (_x, y, _z, u, v) =>
    u === 0 || v === 0 || u === w - 11 || y === 23 ? tone(colour, 0.66) : u === w - 13 && v > 7 && v < 11 ? METAL : door,
  );
  for (let y = height - 8; y > height - 22; y -= 4) grid.box(6, y, 0, w - 12, 2, 1, slots);
}

/** Back of a big machine: a round fan, a sticker and the cable that ends in a plug. */
function bigBack(grid: ArtGrid, height: number, colour: Rgb, sticker: Rgb): void {
  const w = grid.nx,
    fan = w * 0.28,
    star = w * 0.72,
    y = height - 34;
  serviceBack(grid, height, colour);
  disc(grid, fan, y, 0, 1, 8, INK);
  disc(grid, fan, y, 0, 1, 6.4, METAL, { inner: 4.4 });
  disc(grid, fan, y, 0, 1, 2.4, METAL);
  disc(grid, star, y, 0, 1, 8, PAPER);
  disc(grid, star, y, 0, 1, 6.4, sticker);
  for (const x of [2, w - 5]) for (const at of [28, height - 5]) grid.box(x, at, 0, 3, 3, 1, METAL);
  grid
    .box(w - 14, 16, 0, 5, 6, 1, INK)
    .box(w - 12, 3, 0, 2, 14, 1, INK)
    .box(w - 24, 2, 0, 14, 3, 1, INK);
}

/** Coin door with two lit slots. */
function coinDoor(grid: ArtGrid, x: number, y: number, z: number): void {
  grid.box(x, y, z, 10, 10, 1, (_x, _y, _z, u, v) => (u === 0 || v === 0 || u === 9 || v === 9 ? METAL : INK));
  grid
    .box(x + 2, y + 5, z, 2, 3, 1, NEON.orange, ART_EFFECT.glow)
    .box(x + 6, y + 5, z, 2, 3, 1, NEON.orange, ART_EFFECT.glow)
    .box(x + 2, y + 2, z, 6, 2, 1, RUBBER);
}

function joystick(grid: ArtGrid, x: number, y: number, z: number, colour: Rgb): void {
  grid
    .box(x - 1, y, z - 1, 4, 1, 4, RUBBER)
    .box(x, y + 1, z, 2, 3, 2, METAL)
    .softBox(x - 1, y + 4, z - 1, 4, 4, 4, 1, colour);
}

function buttons(grid: ArtGrid, x: number, y: number, z: number, colours: readonly Rgb[]): void {
  colours.forEach((colour, i) => grid.box(x + (i % 3) * 3, y, z + Math.floor(i / 3) * 3, 2, 1, 2, colour));
}

const SPACE_GAME = [
  "..y....c..",
  ".p.p..p.p.",
  ".ppp..ppp.",
  "..p....p..",
  "....y.....",
  "c.g.....g.",
  "....y...c.",
  "...bwb....",
  "..bbbbb...",
];
const SPACE_COLOURS = { ".": NIGHT, y: NEON.yellow, c: rgb("#6a62b8"), p: NEON.pink, g: NEON.green, b: NEON.cyan, w: NEON.white };
const ARCADE_FRONT = 26;

/** Lit sign that leans back above a screen, so that it reads well from above. */
function leaningSign(grid: ArtGrid, x: number, y: number, z: number, w: number, h: number, colour: Rgb, rim: Rgb): void {
  const front = (v: number) => z - Math.floor(v / 2);
  grid.shape(x, y, 0, w, h, z + 1, (_u, v, t) => t <= front(v), tone(rim, 0.5));

  // Two cubes thick: at the corner of a step the 2D view looks past the first one.
  grid.shape(
    x,
    y,
    0,
    w,
    h,
    z + 1,
    (_u, v, t) => t <= front(v) && t >= front(v) - 1,
    (_x, _y, _z, u, v) => (v < 1 || v > h - 3 || u === 0 || u === w - 1 ? rim : colour),
    ART_EFFECT.glow,
  );
}

/** Letters on such a leaning sign: each row follows the slope. */
function leaningText(
  grid: ArtGrid,
  text: string,
  x: number,
  y: number,
  z: number,
  from: number,
  colour: Rgb | readonly Rgb[],
  wide = 1,
): void {
  const flat = writeText(new ArtGrid(textWidth(text, wide), 10, 1), text, 0, 0, 0, colour, { wide, effect: ART_EFFECT.glow });
  for (let v = 0; v < 10; v += 1)
    for (let u = 0; u < flat.nx; u += 1)
      if (flat.at(u, v, 0))
        grid.box(x + u, y + v, z - Math.floor((v + from) / 2) - 1, 1, 1, 2, cellColour(flat.at(u, v, 0)), ART_EFFECT.glow);
}

/** Classic upright cabinet with a star ship game. */
function spaceCabinet(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(28, 66, 32),
    trim = NEON.yellow;
  const profile: Profile = (y) =>
    y < 3 ? 24 : y < 22 ? ARCADE_FRONT : y < 28 ? 32 : y < 48 ? 23 : 25 - Math.floor((y - 48) / 2);
  sideWalls(grid, 62, profile, colour, trim, (y, z) => {
    const star = Math.abs(z - 11) + Math.abs(y - 41);
    return star < 5 || (star < 9 && (z === 11 || y === 41))
      ? NEON.yellow
      : y - z > 8 && y - z < 12 && y < 30
        ? NEON.pink
        : y - z > 13 && y - z < 17 && y < 32
          ? NEON.cyan
          : null;
  });
  core(grid, 0, 22, profile, 1, (x, y) =>
    y < 3 ? RUBBER : y > 17 ? NEON.pink : (x + y) % 9 === 0 ? tone(colour, 1.15) : tone(colour, 0.84),
  );
  core(grid, 22, 27, profile, 0, (_x, y) => (y === 24 ? NEON.pink : INK));
  core(grid, 27, 48, profile, 3, INK);
  grid.box(4, 28, 20, 20, 18, 1, picture(SPACE_GAME, SPACE_COLOURS, 2), ART_EFFECT.glow);
  leaningSign(grid, 2, 48, 22, 24, 14, NIGHT, NEON.pink);
  leaningText(grid, "STAR", 6, 50, 22, 2, NEON.yellow);

  // Roof: air slots and a little rocket as a topper.
  grid.box(PANEL, 61, 0, 24, 1, 16, (_x, _y, z, u) =>
    z > 3 && z < 13 && z % 3 === 0 && (u < 8 || u > 15) ? tone(colour, 0.5) : colour,
  );
  grid.box(11, 62, 5, 6, 1, 6, METAL).box(12, 62, 6, 4, 4, 4, NEON.pink, ART_EFFECT.blink);
  joystick(grid, 6, 27, 27, CORAL.colour);
  buttons(grid, 14, 27, 26, [NEON.yellow, NEON.cyan, NEON.pink, NEON.green, NEON.orange, NEON.white]);
  coinDoor(grid, 9, 6, ARCADE_FRONT - 1);
  serviceBack(grid, 60, colour);
  return grid;
}

const JUMP_GAME = [
  "ssswwsssss",
  "sswwwwssyy",
  "ssssssssyy",
  "ookksssGGG",
  "oookssssbb",
  "GGGssssss.",
  "bbsssGGsss",
  "sssssbbsss",
  "GGsssssrsG",
  "bbGGGGGGGb",
];
const JUMP_COLOURS = {
  s: rgb("#9fdcff"),
  w: NEON.white,
  y: NEON.yellow,
  o: NEON.orange,
  k: rgb("#fff1d8"),
  G: rgb("#6fd36b"),
  b: rgb("#c98a5a"),
  r: NEON.pink,
};

/** Soft-edged cabinet with cat ears: a jumping game for everyone. */
function catCabinet(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(30, 80, 32),
    light = tone(colour, 1.22),
    dark = tone(colour, 0.78);
  const profile: Profile = (y) => (y < 2 ? 22 : y < 21 ? 25 + Math.floor(y / 10) : y < 27 ? 32 : 23);
  sideWalls(grid, 48, profile, colour, light, (y, z) => {
    const toe = (dz: number, dy: number, r: number) => (z - dz) ** 2 + (y - dy) ** 2 < r;
    return toe(12, 34, 12) || toe(7, 39, 4) || toe(12, 41, 4) || toe(17, 39, 4) ? PAPER : null;
  });
  core(grid, 0, 21, profile, 1, (_x, y) => (y < 2 ? RUBBER : y < 5 ? dark : y > 17 ? light : colour));
  core(grid, 21, 26, profile, 0, (_x, y) => (y === 25 ? CREAM.colour : dark));
  core(grid, 26, 48, profile, 3, PLASTIC);
  grid.box(4, 27, 19, 22, 20, 1, INK).box(5, 27, 20, 20, 20, 1, picture(JUMP_GAME, JUMP_COLOURS, 2), ART_EFFECT.glow);

  // The top is the head of the cat, with its face toward the player and two pointed ears at the back.
  grid.softBox(0, 47, 2, 30, 20, 23, 6, roundLight(colour, 15, 55, 12, 1.15));
  for (const x of [0, 19])
    grid.shape(
      x,
      63,
      3,
      11,
      17,
      6,
      (u, v) => Math.abs(u - 5) < 5.8 - v * 0.32,
      (_x, y, z, u) => (z === 8 && Math.abs(u - 5) < 3 && y > 65 && y < 75 ? ROSE.colour : colour),
    );
  grid
    .softBox(8, 47, 22, 14, 8, 5, 2, SNOW)
    .box(13, 53, 26, 4, 3, 1, CHERRY)
    .box(14, 50, 26, 2, 3, 1, INK)
    .box(11, 49, 26, 3, 2, 1, INK)
    .box(16, 49, 26, 3, 2, 1, INK);
  for (const x of [4, 22]) grid.box(x, 54, 24, 4, 7, 2, INK).box(x, 58, 25, 2, 3, 1, PAPER);
  joystick(grid, 7, 26, 26, CHERRY);
  buttons(grid, 16, 26, 27, [NEON.yellow, NEON.cyan, NEON.pink]);
  coinDoor(grid, 10, 6, 25);
  serviceBack(grid, 48, colour);
  return grid;
}

const DUEL_GAME = [
  "rrrrrr.yyyy---",
  "..............",
  "...oo.....ww..",
  "...oo.....ww..",
  "..bbbb.c.vvvv.",
  ".obbbbcccvvvvw",
  "...bb..c..vv..",
  "..b..b...v..v.",
  "nnnnnnnnnnnnnn",
];
const DUEL_COLOURS = {
  ".": rgb("#5b3f9a"),
  "-": rgb("#3b2a70"),
  r: NEON.green,
  y: NEON.yellow,
  o: rgb("#ffcfa0"),
  w: rgb("#ffe6cf"),
  b: rgb("#4f8dff"),
  v: rgb("#ff5c6c"),
  c: NEON.white,
  n: rgb("#e08a4a"),
};

/** Broad cabinet for two players side by side. */
function duelCabinet(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(48, 66, 34),
    blue = rgb("#4f8dff"),
    red = rgb("#ff5c6c"),
    middle = 24;
  const profile: Profile = (y) => (y < 3 ? 23 : y < 20 ? 25 : y < 28 ? 34 : y < 48 ? 23 : 24 - Math.floor((y - 48) / 2));
  sideWalls(grid, 63, profile, INK, NEON.cyan, (y, z) => (Math.abs(((y * 2 + z) % 24) - 12) < 4 ? colour : null));
  core(grid, 0, 20, profile, 1, (x, y) => (y < 3 ? RUBBER : (x + y) % 12 < 6 ? colour : tone(colour, 0.86)));
  core(grid, 20, 27, profile, 0, (x, y) => (y === 26 ? tone(x < middle ? blue : red, 0.85) : INK));
  core(grid, 27, 48, profile, 3, RUBBER);
  grid.box(10, 28, 20, 28, 18, 1, picture(DUEL_GAME, DUEL_COLOURS, 2), ART_EFFECT.glow);
  for (const [x, c] of [[4, blue], [40, red]] as const)
    for (let i = 0; i < 4; i += 1)
      grid.box(x, 29 + i * 4, 20, 4, 3, 1, tone(c, 1 - i * 0.08), i === 3 ? ART_EFFECT.blink : ART_EFFECT.glow);

  // The sign is split between the two colours, with a flash of lightning down the middle.
  leaningSign(grid, 2, 48, 23, 44, 15, blue, NEON.white);
  grid.shape(
    3,
    49,
    0,
    42,
    12,
    24,
    (_u, v, t) => {
      const depth = 23 - Math.floor((v + 1) / 2) - t;
      return depth === 0 || depth === 1;
    },
    (x, y) => {
      const bolt = x - middle - (y - 55) * 0.4 - (y > 54 ? -2 : 2);
      return Math.abs(bolt) < 2 ? NEON.yellow : bolt > 0 ? red : null;
    },
    ART_EFFECT.glow,
  );
  leaningText(grid, "1P", 5, 50, 23, 2, NEON.white, 2);
  leaningText(grid, "2P", 29, 50, 23, 2, NEON.white, 2);
  grid.box(PANEL, 62, 0, 44, 1, 17, (x) => (Math.abs(x - middle + 0.5) < 3 ? NEON.yellow : tone(colour, 1.05)));
  for (const x of [6, 32])
    grid.roundTop(x, 63, 3, 10, 3, 10, 2, (_x, y, _z, u, _v, w) =>
      y === 65 && u > 1 && u < 8 && w > 1 && w < 8 && w % 2 ? INK : METAL,
    );
  for (const [x, colours] of [
    [6, [NEON.cyan, NEON.white, NEON.cyan, NEON.white, NEON.cyan, NEON.white]],
    [28, [NEON.pink, NEON.yellow, NEON.pink, NEON.yellow, NEON.pink, NEON.yellow]],
  ] as const) {
    joystick(grid, x, 27, 28, x < 20 ? NEON.cyan : CHERRY);
    buttons(grid, x + 6, 27, 27, colours);
  }
  coinDoor(grid, 9, 6, 24);
  coinDoor(grid, 29, 6, 24);
  serviceBack(grid, 61, INK);
  return grid;
}

const MAZE_GAME = ["mmmmmmmm", "m.y.y.ym", "m.mm.m.m", "my.mGm.m", "m.y...ym", "mmm.mm.m", "mgg.y..m", "mggwmmym", "mmmmmmmm"];
const MAZE_COLOURS = { m: rgb("#4668e8"), ".": NIGHT, y: NEON.yellow, G: NEON.green, g: rgb("#d5d9ec"), w: NEON.pink };

/** Egg-shaped cabinet on a trumpet foot: a mouse looks for cheese in a maze. */
function eggCabinet(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(30, 58, 30),
    shell: ArtPaint = (x, y, z) => {
      const light = (y - 30) * 0.04 - (x - 15) * 0.02 + (z - 14) * 0.01;
      return tone(colour, light > 0.6 ? 1.12 : light > -0.3 ? 1 : 0.86);
    };
  grid
    .cylinder(15, 0, 14, 11, 3, tone(colour, 0.8))
    .cylinder(15, 3, 14, 8, 9, PLASTIC, 0, 5)
    .cylinder(15, 12, 14, 6, 6, PLASTIC, 0, 12);
  grid.ball(15, 36, 14, 14.8, 21.5, 13.8, shell);
  grid.box(0, 0, 0, 30, 0, 30, null);

  // Flat face cut out of the egg, with the screen set into it.
  grid
    .box(4, 27, 23, 22, 25, 7, null)
    .softBox(5, 29, 20, 20, 22, 3, 2, INK)
    .box(7, 31, 22, 16, 18, 1, picture(MAZE_GAME, MAZE_COLOURS, 2), ART_EFFECT.glow);
  grid.roundTop(2, 24, 17, 26, 3, 13, 5, (x, y) => (y === 26 ? CREAM.colour : (x >> 1) % 2 ? GOLD : tone(GOLD, 0.9)));
  joystick(grid, 7, 27, 25, CHERRY);
  buttons(grid, 15, 27, 25, [NEON.pink, NEON.cyan]);
  shinyBall(grid, 15, 56, 14, 2.6, 2, 2.6, GOLD);
  grid
    .box(9, 24, 0, 12, 2, 2, tone(colour, 0.6))
    .box(9, 28, 0, 12, 2, 2, tone(colour, 0.6))
    .box(9, 32, 0, 12, 2, 2, tone(colour, 0.6));
  return grid;
}

const CLAW_FLOOR = 28,
  CLAW_ROOF = 68;

/** A glass box full of soft toys. The glass itself is left out, so that the toys can be seen from every side. */
function clawMachine(colour: Rgb): ArtGrid {
  const w = 40,
    d = 36,
    grid = new ArtGrid(w, 82, d),
    light = tone(colour, 1.18),
    dark = tone(colour, 0.78);
  grid
    .roundTop(1, 0, 1, w - 2, 3, 32, 2, RUBBER)
    .roundTop(0, 3, 0, w, CLAW_FLOOR - 3, 33, 3, (_x, y) => (y > 24 ? light : y < 6 ? dark : colour));
  for (const x of [0, w - 1])
    grid.shape(
      x,
      7,
      7,
      1,
      17,
      19,
      (_u, v, t) => Math.hypot(v - 8, t - 9) < 8,
      (_x, _y, _z, _u, v, t) =>
        Math.hypot(v - 8, t - 9) > 6.4 ? PAPER : Math.abs(v - 8) + Math.abs(t - 9) < 5 ? PAPER : NEON.yellow,
    );
  grid.box(3, CLAW_FLOOR, 3, w - 6, 2, 27, CLAW_NIGHT);
  for (const x of [1, w - 4]) for (const z of [1, 29]) grid.box(x, CLAW_FLOOR, z, 3, CLAW_ROOF - CLAW_FLOOR, 3, light);
  threeToys(grid);

  // Roof with its lit sign, and the claw close behind the front glass, where the roof does not hide it.
  grid
    .roundTop(0, CLAW_ROOF, 0, w, 4, 33, 3, light)
    .roundTop(2, CLAW_ROOF + 4, 2, w - 4, 2, 29, 3, (_x, _y, _z, u) => (u % 12 < 6 ? colour : PAPER));
  silverClaw(grid, w / 2, CLAW_ROOF, 25);
  grid.softBox(3, CLAW_ROOF + 3, 27, w - 6, 11, 5, 2, NEON.yellow, ART_EFFECT.glow);
  writeText(grid, "TOYS", 5, CLAW_ROOF + 3, 31, [CHERRY, TEAL.colour, PLUM.colour, CORAL.colour], {
    wide: 2,
    effect: ART_EFFECT.glow,
  });
  bulbs(grid, [2, CLAW_ROOF + 1, 33], [w - 4, CLAW_ROOF + 1, 33], 9, [NEON.white, NEON.pink, NEON.cyan]);

  // Controls and the flap where the prize falls out.
  grid.box(16, 22, 32, 22, 4, 4, INK).box(16, 25, 32, 22, 1, 4, tone(PLASTIC, 0.98));
  joystick(grid, 21, 26, 33, CHERRY);
  grid.box(29, 26, 33, 4, 1, 2, NEON.green, ART_EFFECT.glow);
  grid.box(3, 7, 32, 12, 13, 2, light).box(5, 9, 33, 8, 9, 1, RUBBER).box(5, 14, 33, 8, 4, 1, tone(WINDOW_BLUE, 0.9));
  grid
    .box(20, 8, 33, 14, 10, 1, (_x, _y, _z, u, v) => ((u - 6.5) ** 2 + (v - 4.5) ** 2 < 17 ? NEON.yellow : light))
    .box(24, 13, 34, 2, 2, 1, INK)
    .box(28, 13, 34, 2, 2, 1, INK)
    .box(25, 10, 34, 4, 1, 1, INK);
  grid.box(8, 7, 0, 24, 15, 1, (_x, _y, _z, u, v) =>
    u === 0 || v === 0 || u === 23 || v === 14 ? dark : v % 4 < 2 && u > 3 && u < 20 ? tone(colour, 0.5) : tone(colour, 0.86),
  );
  return grid;
}

const WINDOW_BLUE = rgb("#a9dcf2"),
  CLAW_NIGHT = rgb("#3a3f74"),
  SILVER = rgb("#e4e8f2");

/** Cable, hub and three bent fingers of silver. */
function silverClaw(grid: ArtGrid, x: number, roof: number, z: number): void {
  const hub = roof - 12;
  grid
    .box(4, roof - 2, z - 1, grid.nx - 8, 2, 2, METAL)
    .box(x - 1, hub, z - 1, 2, 12, 2, SILVER)
    .roundTop(x - 4, hub - 3, z - 3, 8, 5, 6, 1, tone(METAL, 0.9));
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1]] as const)
    grid
      .bar(x + dx * 3, hub - 3, z + dz * 2, x + dx * 7, hub - 7, z + dz * 5, 2, SILVER, ART_EFFECT.glow)
      .bar(x + dx * 7, hub - 7, z + dz * 5, x + dx * 4, hub - 11, z + dz * 3, 2, SILVER, ART_EFFECT.glow);
}

/** Three whole toys with room between them. */
function threeToys(grid: ArtGrid): void {
  for (const [x, colour, ears] of [[5, ROSE.colour, "bunny"], [16, rgb("#d99a5e"), "bear"], [27, rgb("#8ecae6"), "cat"]] as const)
    grid.add(litInside(plushHead(colour, ears)), x, CLAW_FLOOR + 2, 20);
}

/** The lamp under the roof lights the toys: they glow in their own colours, darker at the lower edge. */
function litInside(toy: ArtGrid): ArtGrid {
  return new ArtGrid(toy.nx, toy.ny, toy.nz).box(
    0,
    0,
    0,
    toy.nx,
    toy.ny,
    toy.nz,
    (x, y, z) => {
      const cell = toy.at(x, y, z);
      return cell ? tone(cellColour(cell), y < 1 ? 0.62 : y < 3 || x > toy.nx - 2 ? 0.84 : 1) : null;
    },
    ART_EFFECT.glow,
  );
}

/** Height of the pinball glass at a depth: it rises toward the back. */
const pinballTop = (z: number) => 34 - Math.floor((z - 14) / 7);
const PINBALL_FIELD = [
  "oooooooooooooooooooo",
  "ooccccccccccccccccoo",
  "occppppppppppppppcoo",
  "ocppppppppppppppppoo",
  "oppppppppppppppppgoo",
  "oppppppppppppppppgoo",
  "oppppppppppppppppgoo",
  "oppppppppppppppppgoo",
  "oppppppppppppppppgoo",
  "oppppppppppppppppgoo",
  "oppppppppppppppppgoo",
  "oppppppppppppppppgoo",
  "opyyppppppppppyyppoo",
  "opyyyppppppppyyyppoo",
  "oppyyyppppppyyyppgoo",
  "opppyyppppppyyppppoo",
  "oppppppppppppppppgoo",
  "orwwppppppppppwwrpoo",
  "orwwwwppppppwwwwrpoo",
  "opppwwwwppwwwwpppgoo",
  "opppppwwppwwppppppoo",
  "ooopppppkkpppppoooow",
  "oooopppkkkkppppoooow",
];
const PINBALL_COLOURS = {
  o: rgb("#3b2a70"),
  p: rgb("#5b48b8"),
  y: NEON.yellow,
  c: NEON.cyan,
  w: NEON.white,
  r: NEON.pink,
  g: NEON.green,
  k: RUBBER,
};

function pinball(colour: Rgb): ArtGrid {
  const w = 30,
    d = 64,
    grid = new ArtGrid(w, 66, d),
    dark = tone(colour, 0.76);
  for (const x of [1, w - 4])
    grid
      .box(x, 0, d - 7, 3, 20, 3, METAL)
      .box(x, 0, 12, 3, 24, 3, METAL)
      .box(x, 0, d - 8, 3, 1, 5, INK)
      .box(x, 0, 11, 3, 1, 5, INK);

  // Sloped box: side art below, metal rail and lit playfield on top.
  grid.shape(
    0,
    0,
    10,
    w,
    40,
    d - 12,
    (_u, v, t) => v >= 18 && v < pinballTop(t + 10),
    (x, y, z) => {
      const edge = pinballTop(z) - y;
      if (edge === 1) return x < 2 || x > w - 3 || z > d - 6 ? METAL : null;
      return x > 1 && x < w - 2 && z < d - 3
        ? INK
        : (z + y * 2) % 16 < 5
          ? NEON.yellow
          : (z + y * 2) % 16 < 7
            ? CORAL.colour
            : colour;
    },
  );
  const field = topPicture(PINBALL_FIELD, PINBALL_COLOURS, 1.3, 2);
  grid.shape(2, 0, 12, w - 4, 40, 46, (_u, v, t) => v === pinballTop(t + 12) - 1, field, ART_EFFECT.glow);
  for (const [x, z, c] of [[9, 24, NEON.pink], [19, 22, NEON.yellow], [14, 32, NEON.cyan]] as const)
    grid.cylinder(x, pinballTop(z), z, 2.6, 2, NEON.white).cylinder(x, pinballTop(z) + 2, z, 2, 1, c, ART_EFFECT.glow);
  grid
    .box(25, 26, d - 3, 2, 2, 3, METAL)
    .box(24, 25, d - 1, 4, 4, 1, CHERRY)
    .box(6, 21, d - 2, 8, 5, 1, INK)
    .box(8, 22, d - 1, 1, 3, 1, NEON.orange, ART_EFFECT.glow)
    .box(11, 22, d - 1, 1, 3, 1, NEON.orange, ART_EFFECT.glow);

  // Head with the lit picture: a rocket, a moon and the score.
  grid
    .box(0, 34, 2, w, 30, 8, dark)
    .box(-1, 63, 1, w + 2, 3, 10, colour)
    .box(3, 34, 10, w - 6, 3, 2, INK);
  grid.box(
    2,
    38,
    10,
    w - 4,
    24,
    1,
    (_x, _y, _z, u, v) => {
      if ((u - 19) ** 2 + (v - 11) ** 2 < 22) return NEON.yellow;
      const along = u - v * 0.7 - 2;
      return Math.abs(along) < 2.2 && v > 3 && v < 14
        ? v > 11
          ? NEON.pink
          : NEON.white
        : Math.abs(along) < 3.6 && v > 2 && v < 6
          ? NEON.orange
          : rgb("#4a3aa8");
    },
    ART_EFFECT.glow,
  );
  grid.box(3, 52, 10, w - 6, 10, 1, RUBBER);
  writeText(grid, "850", 10, 52, 10, NEON.orange, { effect: ART_EFFECT.glow });
  grid.box(4, 65, 4, w - 8, 1, 4, NEON.pink, ART_EFFECT.glow);
  for (let y = 40; y < 58; y += 4) grid.box(6, y, 2, w - 12, 2, 1, tone(colour, 0.45));
  grid.box(5, 21, 10, w - 10, 9, 1, tone(colour, 0.6)).box(w - 9, 24, 9, 2, 3, 1, METAL);
  return grid;
}

const ARROW = ["...##...", "..####..", ".######.", "########", "..####..", "..####..", "..####..", "........"];
const turnPicture = (rows: readonly string[]) => [...rows[0]!].map((_, i) => rows.map((row) => row[i]!).join(""));
const flip = (rows: readonly string[]) => [...rows].reverse();

/** Two dance floors with lit arrows in front of a loud screen. */
function danceMachine(colour: Rgb): ArtGrid {
  const w = 72,
    d = 66,
    grid = new ArtGrid(w, 82, d),
    dark = tone(colour, 0.7);
  grid.roundTop(0, 0, 22, w, 4, d - 22, 3, INK).box(1, 4, 24, w - 2, 1, d - 26, tone(METAL, 0.85));
  const up = ARROW,
    left = turnPicture(ARROW);
  const pads = [
    [0, -1, up, NEON.pink], [0, 1, flip(up), NEON.pink], [-1, 0, left, NEON.cyan],
    [1, 0, left.map((r) => [...r].reverse().join("")), NEON.cyan],
  ] as const;
  for (const centre of [18, 53]) {
    grid.box(centre - 16, 4, 28, 33, 1, 33, INK);
    for (const [dx, dz, arrow, light] of pads)
      grid
        .box(centre + dx * 11 - 5, 4, 44 + dz * 11 - 5, 10, 1, 10, tone(light, 0.6), ART_EFFECT.glow)
        .box(centre + dx * 11 - 4, 4, 44 + dz * 11 - 4, 8, 1, 8, topPicture(arrow, { "#": light }), ART_EFFECT.glow);
    grid.box(centre - 5, 4, 39, 10, 1, 10, PLASTIC);
    for (const x of [centre - 13, centre + 11]) grid.box(x, 5, 24, 3, 24, 3, CHERRY);
    grid.box(centre - 13, 28, 24, 27, 3, 3, CHERRY);
  }

  // Cabinet: speakers at the sides, screen in the middle, sign on top.
  grid
    .box(4, 0, 0, w - 8, 74, 20, (_x, y) => (y < 4 ? RUBBER : y > 71 ? tone(colour, 1.1) : dark))
    .box(0, 4, 2, 14, 62, 20, colour)
    .box(w - 14, 4, 2, 14, 62, 20, colour);
  for (const x of [7, w - 7])
    for (const [y, r] of [[16, 6], [31, 6], [44, 4]] as const) {
      disc(grid, x, y, 22, 1, r, INK);
      disc(grid, x, y, 22, 1, r, NEON.pink, { inner: r - 1.2, effect: ART_EFFECT.glow });
      disc(grid, x, y, 23, 1, r - 3, METAL);
    }
  for (const x of [2, w - 12])
    for (let i = 0; i < 4; i += 1)
      grid.box(
        x,
        51 + i * 3,
        22,
        10,
        2,
        1,
        [NEON.green, NEON.yellow, NEON.orange, NEON.pink][i]!,
        i === 3 ? ART_EFFECT.blink : ART_EFFECT.glow,
      );
  grid
    .box(15, 32, 20, w - 30, 28, 1, INK)
    .box(17, 34, 20, w - 34, 24, 1, danceScreen, ART_EFFECT.glow)
    .box(15, 26, 20, w - 30, 5, 4, (_x, _y, _z, u) => (u % 6 < 4 ? PLASTIC : INK));
  grid.softBox(8, 66, 12, w - 16, 16, 12, 3, NIGHT);
  writeText(grid, "DANCE", 16, 69, 24, [NEON.pink, NEON.yellow, NEON.cyan, NEON.green, NEON.orange], {
    wide: 2,
    effect: ART_EFFECT.glow,
  });
  bigBack(grid, 70, dark, NEON.pink);
  return grid;
}

/** Notes that rise in four lanes behind a dancer. */
const danceScreen: ArtPaint = (_x, _y, _z, u, v) => {
  const lane = Math.floor(u / 5),
    note = (v + lane * 7) % 12;
  if (lane < 3 && u % 5 > 0 && note < 3) return [NEON.pink, NEON.cyan, NEON.yellow][lane]!;
  const x = u - 25,
    body =
      x ** 2 + (v - 18) ** 2 < 10 ||
      (Math.abs(x) < 2.5 && v > 7 && v < 16) ||
      (v > 11 && v < 14 && x > -7 && x < 3) ||
      (v >= 13 && x > 1 && Math.abs(x - v + 10) < 1.5 && v < 20) ||
      (v < 8 && Math.abs(Math.abs(x) - (9 - v) * 0.6) < 1.5);
  return body ? NEON.white : (u - 25) ** 2 + (v - 12) ** 2 < 130 ? rgb("#ff5c9a") : rgb("#6a3fc0");
};

/** Shoot hoops against the clock. */
function basketballShooter(colour: Rgb): ArtGrid {
  const w = 46,
    d = 76,
    grid = new ArtGrid(w, 88, d),
    ball = rgb("#f08a3c"),
    ramp = (z: number) => 14 + Math.floor(Math.abs(z - 60) / 5);

  // Side walls fall toward the player; the lane between them is a ramp where the balls roll back.
  const wall = (z: number) => (z < 14 ? 40 : Math.max(21, 40 - Math.floor((z - 14) / 2.4)));
  for (const x of [0, w - 3])
    grid.shape(
      x,
      0,
      4,
      3,
      44,
      d - 5,
      (_u, v, t) => v < wall(t + 4),
      (_x, y, z) => (y >= wall(z) - 2 ? NEON.yellow : (z + y) % 20 < 6 ? tone(colour, 1.15) : colour),
    );
  grid.shape(
    3,
    0,
    4,
    w - 6,
    30,
    d - 6,
    (_u, v, t) => v < ramp(t + 4) && t + 4 < d - 3,
    (x, y, z) => (y === ramp(z) - 1 ? ((x - 3) % 13 === 12 ? tone(ORANGE_LANE, 0.8) : ORANGE_LANE) : tone(colour, 0.7)),
  );
  grid.box(0, 0, d - 4, w, 20, 3, colour).box(4, 5, d - 1, w - 8, 10, 1, INK);
  writeText(grid, "HOOP", 8, 5, d - 1, NEON.yellow, { wide: 2, effect: ART_EFFECT.glow });

  // Tower, backboard, hoop and net.
  grid
    .box(0, 0, 0, w, 84, 4, tone(colour, 0.74))
    .box(2, 82, 0, w - 4, 6, 8, INK)
    .box(4, 83, 8, w - 8, 4, 1, (_x, _y, _z, u) => (u % 8 < 4 ? NEON.orange : NEON.yellow), ART_EFFECT.glow);
  grid
    .box(4, 44, 4, w - 8, 34, 3, PAPER)
    .box(4, 44, 6, w - 8, 34, 1, (_x, _y, _z, u, v) => (u < 2 || v < 2 || u > w - 11 || v > 31 ? CHERRY : null))
    .box(15, 51, 7, 16, 13, 1, (_x, _y, _z, u, v) => (u < 2 || v < 2 || u > 13 || v > 10 ? CHERRY : PAPER));
  grid.box(12, 66, 7, 22, 12, 1, INK);
  writeText(grid, "24:07", 14, 67, 7, NEON.orange, { effect: ART_EFFECT.glow });
  grid.box(19, 48, 7, 8, 3, 3, ORANGE_LANE).cylinder(23, 48, 17, 8, 2, ORANGE_LANE).cylinder(23, 48, 17, 6, 2, null);
  grid.shape(
    15,
    39,
    9,
    17,
    9,
    17,
    (u, v, t) => {
      const r = Math.hypot(u - 8, t - 8),
        edge = 5.5 + v * 0.25;
      return r <= edge && r > edge - 1.3 && (u + t + v) % 4 < 2;
    },
    SNOW_NET,
  );
  for (const [x, z] of [[12, 62], [22, 60], [33, 63], [27, 54]] as const)
    basketball(grid, x, ramp(z) + 4.5, z, 5, ball);
  basketball(grid, 23, 54, 18, 5, ball);
  for (const x of [0, w - 3]) grid.box(x, 40, 0, 3, 44, 8, colour);
  bigBack(grid, 80, tone(colour, 0.92), ball);
  return grid;
}

const ORANGE_LANE = rgb("#e9803a"),
  SNOW_NET = rgb("#f4f6ff");

/** A ball with one upright and one level seam. */
export function basketball(grid: ArtGrid, x: number, y: number, z: number, r: number, colour: Rgb): void {
  shinyBall(grid, x, y, z, r, r, r, colour, 1.2);
  grid.ball(x, y, z, r, r, r, (px, py, pz) =>
    Math.abs(px + 0.5 - x) < 0.6 || Math.abs(pz + 0.5 - z - (py + 0.5 - y) * 0.75) < 0.7 ? tone(colour, 0.5) : null,
  );
}

/** Turn the handle and a capsule with a surprise drops out. */
function capsuleMachine(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(22, 58, 24),
    light = tone(colour, 1.18);
  grid.roundTop(1, 0, 2, 20, 3, 20, 3, RUBBER).roundTop(0, 3, 1, 22, 24, 21, 3, (_x, y) => (y > 24 || y < 5 ? light : colour));
  grid.box(3, 7, 21, 16, 17, 2, PLASTIC);
  disc(grid, 11, 18, 23, 1, 4.6, METAL);
  grid.box(8, 17, 23, 7, 2, 1, INK).box(5, 8, 22, 9, 5, 2, INK).box(16, 20, 23, 2, 3, 1, INK);
  shinyBall(grid, 9, 10, 23, 2.2, 2.2, 1.4, NEON.yellow);
  grid.box(2, 27, 3, 18, 22, 18, capsuleGlass, ART_EFFECT.glow);
  for (const [x, z] of [[1, 2], [19, 2], [1, 20], [19, 20]] as const)
    grid.box(x, 27, z, 2, 23, 2, light);
  grid.roundTop(0, 49, 1, 22, 3, 22, 4, light).roundTop(2, 52, 3, 18, 3, 18, 4, colour).softBox(8, 54, 9, 6, 4, 6, 2, GOLD);
  grid.box(4, 50, 23, 14, 2, 1, NEON.yellow, ART_EFFECT.glow).box(5, 8, 0, 12, 12, 1, tone(colour, 0.75));
  return grid;
}

/** Big capsules behind glass, two rows of two on every side: a coloured lid on a white cup. */
const capsuleGlass: ArtPaint = (x, y, z) => {
  const side = z === 3 || z === 20 ? x - 2 : z - 3,
    row = Math.floor((y - 27) / 11),
    column = Math.floor(side / 9);
  const dx = side - column * 9 - 4,
    dy = (y - 27 - row * 11 - 5) * 0.75;
  if (Math.hypot(dx, dy) > 4.1) return rgb("#5b6bb0");
  return dy < -0.4
    ? SNOW
    : dx < -0.5 && dx > -3 && dy > 1 && dy < 3
      ? NEON.white
      : PARTY[(column * 2 + row * 3 + (z === 20 ? 0 : 1)) % PARTY.length]!;
};

const GAME_WORDS = ["arcade", "game", "เกมตู้", "เกม"] as const;
export const ARCADE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes([PLUM, TEAL, CORAL, NAVY], (finish) => ({
    model: "arcade-space",
    category: "fun",
    name: { en: "Arcade: star ships", th: "ตู้เกมยานอวกาศ" },
    search: [...GAME_WORDS, "space", "อวกาศ"],
    size: [28, 66, 32],
    solid: true,
    light: { radiusM: 1.4, colour: NEON.violet },
    build: () => spaceCabinet(finish.colour),
  })),
  ...inFinishes([ROSE, MUSTARD, TEAL, CREAM, PLUM], (finish) => ({
    model: "arcade-cat",
    category: "fun",
    name: { en: "Arcade: jumping cat", th: "ตู้เกมแมวกระโดด" },
    search: [...GAME_WORDS, "cat", "แมว"],
    size: [30, 80, 32],
    solid: true,
    light: { radiusM: 1.4, colour: NEON.cyan },
    build: () => catCabinet(finish.colour),
  })),
  ...inFinishes([MUSTARD, CORAL, TEAL, PLUM], (finish) => ({
    model: "arcade-duel",
    category: "fun",
    name: { en: "Arcade for two", th: "ตู้เกมต่อสู้สองคน" },
    search: [...GAME_WORDS, "versus", "two players", "ต่อสู้"],
    size: [48, 66, 34],
    solid: true,
    light: { radiusM: 1.6, colour: NEON.pink },
    build: () => duelCabinet(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, MUSTARD, ROSE, NAVY], (finish) => ({
    model: "arcade-egg",
    category: "fun",
    name: { en: "Arcade egg: cheese maze", th: "ตู้เกมทรงไข่ เขาวงกตชีส" },
    search: [...GAME_WORDS, "retro", "maze", "เขาวงกต"],
    size: [30, 58, 30],
    solid: true,
    light: { radiusM: 1.4, colour: NEON.cyan },
    build: () => eggCabinet(finish.colour),
  })),
  ...inFinishes(TOY_COLOURS, (finish) => ({
    model: "claw-machine",
    category: "fun",
    name: { en: "Claw machine", th: "ตู้คีบตุ๊กตา" },
    search: [...GAME_WORDS, "plush", "prize", "ตุ๊กตา"],
    size: [40, 82, 36],
    solid: true,
    light: { radiusM: 1.8, colour: NEON.yellow },
    build: () => clawMachine(finish.colour),
  })),
  ...inFinishes([NAVY, CORAL, TEAL, PLUM], (finish) => ({
    model: "pinball",
    category: "fun",
    name: { en: "Pinball machine", th: "เครื่องพินบอล" },
    search: GAME_WORDS,
    size: [30, 66, 64],
    solid: true,
    light: { radiusM: 1.4, colour: NEON.violet },
    build: () => pinball(finish.colour),
  })),
  ...inFinishes([PLUM, TEAL, CORAL], (finish) => ({
    model: "dance-machine",
    category: "fun",
    name: { en: "Dance machine", th: "ตู้เกมเต้น" },
    search: [...GAME_WORDS, "dance", "music", "เต้น"],
    size: [72, 82, 66],
    solid: true,
    light: { radiusM: 2.6, colour: NEON.pink },
    build: () => danceMachine(finish.colour),
  })),
  ...inFinishes([NAVY, CORAL, TEAL, PLUM], (finish) => ({
    model: "basketball-shooter",
    category: "fun",
    name: { en: "Basketball shooter", th: "ตู้ชู้ตบาส" },
    search: [...GAME_WORDS, "hoop", "sport", "บาสเกตบอล"],
    size: [46, 88, 76],
    solid: true,
    light: { radiusM: 1.6, colour: NEON.orange },
    build: () => basketballShooter(finish.colour),
  })),
  ...inFinishes(TOY_COLOURS, (finish) => ({
    model: "capsule-machine",
    category: "fun",
    name: { en: "Capsule toy machine", th: "ตู้กาชาปอง" },
    search: [...GAME_WORDS, "toy", "gacha", "ของเล่น", "ไข่"],
    size: [22, 58, 24],
    solid: true,
    light: { radiusM: 0.8, colour: NEON.yellow },
    build: () => capsuleMachine(finish.colour),
  })),
];
