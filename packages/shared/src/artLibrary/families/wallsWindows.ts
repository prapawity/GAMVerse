import type { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, CREAM, FABRICS, INK, MUSTARD, NAVY, PLUM, ROSE, TEAL, foliage, noise, rgb, tone, wood } from "../materials.js";
import { BRASS, LEAF_DARK, LEAF_LIGHT, LEAF_MID, LEAF_PALE, SOIL, WHITE, WINDOW_FRAMES, leafy, wallGrid } from "./wallsCommon.js";
import { curtainRod, drapePair } from "./wallsCurtains.js";
import { birds, cloud, glints, mountains, pine, type Motif } from "./wallsMotifs.js";
import { Painting, scattered } from "./wallsPainting.js";

// Windows. They are not cut into the wall: the view is painted on the glass, behind a real frame and sill.

// ---- what one sees outside

const meadowTree = (canvas: Painting, x: number, y: number, size: number, tones: readonly Rgb[]): void => {
  canvas.rect(x - 1, y, 2, size, rgb("#8a5a3c"));
  const leaves = foliage(tones);
  const ink = (px: number, py: number) => (typeof leaves === "function" ? leaves(px, py, 0, 0, 0, 0) : null);
  canvas
    .disc(x, y + size * 1.5, size, ink)
    .disc(x - size * 0.6, y + size * 1.2, size * 0.7, ink)
    .disc(x + size * 0.7, y + size * 1.2, size * 0.7, ink);
  canvas.disc(x - size * 0.3, y + size * 1.9, size * 0.4, tones[2]!);
};
const GREENS = [LEAF_MID, LEAF_LIGHT, LEAF_PALE] as const;
const BLOSSOMS = ["#f796b8", "#ffb3cd", "#ffd6e4"].map(rgb);

const daySky = (canvas: Painting): void => {
  canvas.bands(canvas.h, [
    [rgb("#7ccaf2"), Math.round(canvas.h * 0.25)], [rgb("#a2dcf6"), Math.round(canvas.h * 0.25)], [rgb("#cdeef8"), canvas.h],
  ]);
};

const gardenView: Motif = (canvas) => {
  const { w, h } = canvas;
  daySky(canvas);
  cloud(canvas, w * 0.08, h * 0.62, 6, WHITE);
  cloud(canvas, w * 0.68, h * 0.72, 5, WHITE);
  canvas
    .ridge((x) => h * 0.36 + Math.sin(x / 9 + 1) * 3, rgb("#a6dcb4"))
    .ridge((x) => h * 0.27 + Math.sin(x / 7 + 4) * 2.4, rgb("#86cc8c"));
  meadowTree(canvas, Math.round(w * 0.2), Math.round(h * 0.18), 7, BLOSSOMS);
  meadowTree(canvas, Math.round(w * 0.86), Math.round(h * 0.16), 6, GREENS);
  canvas.ridge((x) => h * 0.18 + Math.sin(x / 11) * 2, rgb("#6cbb66"));
  canvas.where(
    (x, y) => y < h * 0.16 && noise(x, y, 4) > 0.93,
    (x) => [rgb("#fff3b0"), rgb("#ffb3cd"), WHITE][x % 3]!,
  );
  canvas.rect(0, 0, w, 3, (x, y) => (noise(x >> 1, y, 2) > 0.4 ? LEAF_MID : LEAF_DARK));
  birds(
    canvas,
    [[w * 0.45, h * 0.85], [w * 0.52, h * 0.78]],
    rgb("#5b7fb8"),
  );
};

const lakeView: Motif = (canvas) => {
  const { w, h } = canvas;
  daySky(canvas);
  canvas.disc(w * 0.78, h * 0.82, 4.5, rgb("#fff3b0"));
  cloud(canvas, w * 0.06, h * 0.72, 6, WHITE);
  cloud(canvas, w * 0.5, h * 0.8, 5, WHITE);
  mountains(
    canvas,
    [[w * 0.16, h * 0.66, 0.75], [w * 0.4, h * 0.8, 0.9], [w * 0.62, h * 0.6, 0.7], [w * 0.9, h * 0.7, 0.8]],
    { lit: rgb("#9fb8e2"), shade: rgb("#7f97cd"), snow: WHITE, snowDepth: 8 },
  );
  canvas.ridge((x) => h * 0.36 + Math.sin(x / 6) * 1.5, rgb("#5ea583"));
  for (let x = 1; x < w; x += 5)
    pine(
      canvas,
      x + Math.round(noise(x, 1) * 2),
      Math.round(h * 0.28),
      8 + Math.round(noise(x, 2) * 6),
      x % 2 ? rgb("#3c8468") : rgb("#4c9a72"),
    );
  canvas.rect(0, 0, w, Math.round(h * 0.3), rgb("#5fb6d8")).rect(0, Math.round(h * 0.3) - 1, w, 1, rgb("#c4ecf2"));
  glints(canvas, 0, 1, w, h * 0.26, rgb("#a9e2ef"), 6);
  canvas
    .ridge((x) => 5 - Math.abs(x - w * 0.9) * 0.16, rgb("#6cbb66"))
    .rect(w * 0.3, 5, 9, 2, rgb("#b5613f"))
    .rect(w * 0.3 + 1, 4, 7, 1, rgb("#8e4a35"));
};

const seaView: Motif = (canvas) => {
  const { w, h } = canvas;
  daySky(canvas);
  cloud(canvas, 3, h * 0.66, 6, WHITE);
  canvas
    .rect(0, 0, w, h * 0.45, rgb("#3fa9cc"))
    .rect(0, 0, w, h * 0.2, rgb("#2f8fb8"))
    .rect(0, Math.round(h * 0.45) - 1, w, 1, rgb("#a3e4ec"));
  glints(canvas, 0, 1, w, h * 0.4, rgb("#b8f0f0"), 3);
  canvas
    .polygon(
      [[w * 0.6, h * 0.42], [w * 0.6, h * 0.8], [w * 0.86, h * 0.42]],
      WHITE,
    )
    .polygon(
      [[w * 0.57, h * 0.42], [w * 0.57, h * 0.7], [w * 0.4, h * 0.42]],
      CORAL.colour,
    );
  canvas.polygon(
    [[w * 0.36, h * 0.4], [w * 0.9, h * 0.4], [w * 0.8, h * 0.29], [w * 0.44, h * 0.29]],
    rgb("#a2543c"),
  );
};

const townView: Motif = (canvas) => {
  const { w, h } = canvas;
  daySky(canvas);
  cloud(canvas, w * 0.55, h * 0.7, 5, WHITE);
  const roofs = [CORAL, TEAL, MUSTARD, ROSE, PLUM].map((f) => f.colour),
    walls = ["#fff1d8", "#ffe0c4", "#f6e4f0", "#e2f0ec"].map(rgb);
  for (let i = 0; i * 12 < w + 12; i += 1) {
    const x = i * 12 - 4,
      wall = h * 0.28 + (i % 3) * 4;
    canvas.rect(x, 0, 12, wall, walls[i % 4]!).polygon(
      [[x - 1, wall], [x + 6, wall + 8], [x + 13, wall]],
      (px, py) => ((px + py) % 4 === 0 ? tone(roofs[i % 5]!, 0.88) : roofs[i % 5]!),
    );
    canvas
      .rect(x + 2, wall - 7, 3, 4, rgb("#6fa8d6"))
      .rect(x + 7, wall - 7, 3, 4, rgb("#6fa8d6"))
      .rect(x + 8, wall + 4, 2, 5, rgb("#b5613f"));
  }
  canvas.rect(0, 0, w, 3, LEAF_MID);
};

const nightView: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.bands(h, [[rgb("#24265e"), (h * 0.3) | 0], [rgb("#35398a"), (h * 0.25) | 0], [rgb("#5a4fa8"), h]]);
  canvas.fill(scattered(0.045, 5, [rgb("#fff6cf"), rgb("#c9d6ff")]));
  canvas
    .disc(w * 0.74, h * 0.74, 7, rgb("#4b4fa6"))
    .disc(w * 0.74, h * 0.74, 5, rgb("#fff0b8"))
    .disc(w * 0.74 + 1.6, h * 0.74 - 1, 1.2, rgb("#f3d68a"))
    .disc(w * 0.74 - 1.8, h * 0.74 + 1.4, 1, rgb("#f3d68a"));
  canvas
    .path(
      [[w * 0.2, h - 5], [w * 0.29, h - 10]],
      WHITE,
    )
    .path(
      [[w * 0.14, h - 2], [w * 0.2, h - 5]],
      rgb("#8f9be6"),
    );
  mountains(
    canvas,
    [[w * 0.2, h * 0.42, 0.5], [w * 0.55, h * 0.36, 0.4], [w * 0.95, h * 0.46, 0.5]],
    { lit: rgb("#41408c"), shade: rgb("#363477") },
  );
  canvas.ridge((x) => h * 0.2 + Math.sin(x / 8) * 2, rgb("#26295f"));
  for (let x = 4; x < w - 6; x += 11) {
    const y = Math.round(h * 0.06) + (x % 4);
    canvas
      .rect(x, y, 8, 7, rgb("#1d1f4c"))
      .polygon(
        [[x - 1, y + 7], [x + 4, y + 12], [x + 9, y + 7]],
        rgb("#1d1f4c"),
      )
      .rect(x + 1, y + 2, 2, 3, rgb("#ffcf5f"))
      .rect(x + 5, y + 2, 2, 3, x % 2 ? rgb("#ffcf5f") : rgb("#ff9f5a"));
  }
};

/** Dark clouds and eight long, bright drops over wet hills. */
const rainView: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.bands(h, [[rgb("#7f9ec9"), (h * 0.5) | 0], [rgb("#93b0d6"), h]]);
  canvas
    .ridge((x) => h * 0.3 + Math.sin(x / 7) * 2, rgb("#5fa38c"))
    .ridge((x) => h * 0.16 + Math.sin(x / 6 + 2) * 2, rgb("#3f7d69"));
  for (let i = 0; i < 8; i += 1) canvas.rect(2 + i * 6, (i % 2) * 8 + 3 + ((i * 3) % 4), 2, 6, rgb("#e4f3ff"));
  cloud(canvas, w * 0.02, h * 0.6, 9, rgb("#525c88"));
  cloud(canvas, w * 0.52, h * 0.58, 9, rgb("#525c88"));
};

/** A house and two big firs under a thick blanket of snow. */
const snowView: Motif = (canvas) => {
  const { w, h } = canvas,
    snow = rgb("#f6f9ff"),
    green = rgb("#3f8a78"),
    ground = Math.round(h * 0.22);
  canvas.bands(h, [[rgb("#a9c6f0"), (h * 0.5) | 0], [rgb("#8fb3e6"), h]]);
  for (const [x, height] of [[Math.round(w * 0.16), 17], [Math.round(w * 0.87), 14]] as const) {
    pine(canvas, x, ground - 2, height, green);
    // Snow on every tier of the branches, and on the tip.
    canvas.where(
      (px, py) => canvas.at(px, py) === green && ((ground - 2 + height - py) % 5 === 1 || py > ground + height - 6),
      snow,
    );
  }
  canvas.ridge((x) => ground + Math.sin(x / 8 + 1) * 1.4, snow);
  const left = Math.round(w * 0.38);
  canvas
    .rect(left, ground - 1, 12, 8, rgb("#c9593f"))
    .rect(left + 4, ground - 1, 4, 5, rgb("#ffd76b"))
    .polygon(
      [[left - 2, ground + 7], [left + 6, ground + 15], [left + 14, ground + 7]],
      snow,
    );
  canvas.fill(scattered(0.03, 12, [WHITE]));
};

/** One house and one tree: a small window has no room for more. */
const cottageView: Motif = (canvas) => {
  const { w, h } = canvas,
    ground = Math.round(h * 0.2);
  daySky(canvas);
  canvas
    .rect(0, 0, w, ground, rgb("#74c763"))
    .rect(1, ground, 8, 7, rgb("#fff1d8"))
    .rect(4, ground, 3, 5, rgb("#8a4f38"))
    .polygon(
      [[-1, ground + 7], [5, ground + 13], [11, ground + 7]],
      CORAL.colour,
    );
  canvas
    .rect(w - 7, ground - 1, 2, 6, rgb("#8a5a3c"))
    .disc(w - 6, ground + 8, 5, LEAF_MID)
    .disc(w - 7, ground + 9.5, 2.6, LEAF_LIGHT);
};

/** Two slanting streaks of light, so that the view reads as something behind glass. */
function addSheen(canvas: Painting): void {
  const start = canvas.w * 0.3;
  const streak = (x: number, y: number) => {
    const s = x - (y - canvas.h) * 0.55 - start;
    return (s > 0 && s < 5) || (s > 7 && s < 9);
  };
  canvas.where(streak, (x, y) => tone(canvas.at(x, y) ?? WHITE, 1.16));
}

// ---- frames

const CASING = 3,
  SILL_HEIGHT = 3,
  SILL_DEPTH = 4,
  OVERHANG = 2,
  GLASS_DEPTH = 1,
  BAR = 2;

type Bars = { across?: readonly number[]; upright?: readonly number[] };

/** Glass with its view; bars are given as fractions of the pane. */
function glazing(
  grid: ArtGrid,
  x: number,
  y: number,
  w: number,
  h: number,
  view: Motif,
  colour: Rgb,
  { across = [], upright = [] }: Bars,
): void {
  const canvas = new Painting(w, h, y);
  view(canvas);
  addSheen(canvas);
  grid.box(x, y, 0, w, h, GLASS_DEPTH, canvas.paint());
  const bar = (_x: number, _y: number, _z: number, u: number, v: number) =>
    u === 0 || v === 1 ? tone(colour, 1.08) : tone(colour, 0.92);
  for (const at of upright) grid.box(x + Math.round(w * at) - 1, y, 0, BAR, h, 2, bar);
  for (const at of across)
    grid.box(x, y + Math.round(h * at) - 1, 0, w, BAR, 2, (_x, _y, _z, _u, v) => tone(colour, v === 1 ? 1.08 : 0.92));
}

function casingPaint(colour: Rgb, w: number, h: number) {
  return (_x: number, _y: number, _z: number, u: number, v: number) => {
    const inner = u === CASING - 1 || u === w - CASING || v === h - CASING;
    return inner ? tone(colour, 0.8) : u === 0 || v === h - 1 ? tone(colour, 1.1) : colour;
  };
}

function sill(grid: ArtGrid, w: number, colour: Rgb): void {
  grid.box(0, 0, 0, w, SILL_HEIGHT, SILL_DEPTH, (_x, _y, _z, u, v) =>
    v === 0 ? tone(colour, 0.78) : v === 2 ? tone(colour, 1.1) : u < 1 ? tone(colour, 1.05) : colour,
  );
}

/** The common window: casing, sill and a painted view. `w` and `h` are the size of the whole thing. */
function windowGrid(w: number, h: number, colour: Rgb, view: Motif, bars: Bars, depth = SILL_DEPTH): ArtGrid {
  const grid = wallGrid(w, h, depth),
    casing = w - OVERHANG * 2,
    rise = h - SILL_HEIGHT;
  grid.shape(
    OVERHANG,
    SILL_HEIGHT,
    0,
    casing,
    rise,
    3,
    (u, v) => u < CASING || u >= casing - CASING || v >= rise - CASING,
    casingPaint(colour, casing, rise),
  );
  glazing(grid, OVERHANG + CASING, SILL_HEIGHT, casing - CASING * 2, rise - CASING, view, colour, bars);
  sill(grid, w, colour);
  return grid;
}

const ARCH_W = 36,
  ARCH_H = 60;
/** Tall window with a round head and a fan of bars in it. */
function archedWindow(colour: Rgb): ArtGrid {
  const grid = wallGrid(ARCH_W, ARCH_H, SILL_DEPTH),
    casing = ARCH_W - OVERHANG * 2,
    r = casing / 2,
    spring = ARCH_H - r;
  const inside = (margin: number) => (u: number, v: number) =>
    u >= margin &&
    u < casing - margin &&
    (v + SILL_HEIGHT < spring || Math.hypot(u + 0.5 - r, v + SILL_HEIGHT + 0.5 - spring) < r - margin);
  const canvas = new Painting(casing, ARCH_H - SILL_HEIGHT, SILL_HEIGHT);
  gardenView(canvas);
  addSheen(canvas);
  const fan = (u: number, v: number) => {
    const dy = v + SILL_HEIGHT - spring,
      dx = u + 0.5 - r;
    return dy > 0 && (Math.abs(dx) < 1 || (Math.abs(Math.abs(dx) - dy) < 1 && dy > 3));
  };
  const bars = (u: number, v: number) =>
    fan(u, v) ||
    (v + SILL_HEIGHT <= spring && (Math.abs(u + 0.5 - r) < 1 || Math.abs(v + SILL_HEIGHT - spring) < 2 || Math.abs(v - 22) < 1));
  grid.shape(OVERHANG, SILL_HEIGHT, 0, casing, ARCH_H - SILL_HEIGHT, 3, inside(0), (_x, _y, _z, u, v) =>
    inside(1)(u, v) ? (inside(2)(u, v) ? tone(colour, 0.8) : colour) : tone(colour, u < r ? 1.1 : 0.94),
  );
  grid.shape(OVERHANG, SILL_HEIGHT, 1, casing, ARCH_H - SILL_HEIGHT, 2, inside(CASING), null);
  grid.shape(OVERHANG, SILL_HEIGHT, 0, casing, ARCH_H - SILL_HEIGHT, 1, inside(CASING), canvas.paint());
  grid.shape(
    OVERHANG,
    SILL_HEIGHT,
    1,
    casing,
    ARCH_H - SILL_HEIGHT,
    1,
    (u, v) => inside(CASING)(u, v) && bars(u, v),
    tone(colour, 1.04),
  );
  sill(grid, ARCH_W, colour);
  return grid.box(ARCH_W / 2 - 2, ARCH_H - 5, 0, 4, 5, SILL_DEPTH, tone(colour, 1.06));
}

const ROUND = 42;
function roundWindow(colour: Rgb): ArtGrid {
  const grid = wallGrid(ROUND, ROUND, 4),
    c = ROUND / 2,
    from = (u: number, v: number) => Math.hypot(u + 0.5 - c, v + 0.5 - c);
  const canvas = new Painting(ROUND, ROUND);
  seaView(canvas);
  addSheen(canvas);
  grid.shape(
    0,
    0,
    0,
    ROUND,
    ROUND,
    3,
    (u, v) => from(u, v) < c,
    (_x, _y, _z, u, v) => {
      const d = c - from(u, v),
        lit = v - u > -4;
      return d < 1.2 ? tone(colour, lit ? 1.12 : 0.86) : d > 4 ? tone(colour, 0.76) : colour;
    },
  );
  grid
    .shape(0, 0, 1, ROUND, ROUND, 2, (u, v) => from(u, v) < c - 5.2, null)
    .shape(0, 0, 0, ROUND, ROUND, 1, (u, v) => from(u, v) < c - 5.2, canvas.paint());
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) * Math.PI) / 4;
    grid.box(Math.round(c + Math.cos(a) * (c - 3) - 1), Math.round(c + Math.sin(a) * (c - 3) - 1), 3, 2, 2, 1, BRASS);
  }
  return grid;
}

// ---- windows with something of their own

const GLASS = ["#ff8a78", "#ffc65c", "#5fc4b4", "#7f9cf0", "#c48be6", "#ffd9e6", "#8fd87c"].map(rgb);
const LEAD = rgb("#40385a");
const STAINED_W = 38,
  STAINED_H = 58;
/** Coloured glass: a lotus under the sun, in a pointed arch. */
function stainedWindow(colour: Rgb): ArtGrid {
  const grid = wallGrid(STAINED_W, STAINED_H, SILL_DEPTH),
    w = STAINED_W - OVERHANG * 2,
    h = STAINED_H - SILL_HEIGHT,
    c = w / 2;
  const half = (v: number) => {
    const above = v - h * 0.58;
    return above < 0 ? c : c * Math.max(0, 1 - (above / (h * 0.42)) ** 1.7);
  };
  const inside = (margin: number) => (u: number, v: number) => Math.abs(u + 0.5 - c) <= half(v + margin * 0.8) - margin;
  grid.shape(OVERHANG, SILL_HEIGHT, 0, w, h, 3, inside(0), (_x, _y, _z, u, v) =>
    inside(2)(u, v) ? tone(colour, 0.8) : u < c ? tone(colour, 1.06) : colour,
  );
  grid
    .shape(OVERHANG, SILL_HEIGHT, 1, w, h, 2, inside(CASING), null)
    .shape(OVERHANG, SILL_HEIGHT, 0, w, h, 1, inside(CASING), stainedGlass(w, h).paint());
  sill(grid, STAINED_W, colour);
  return grid;
}

/** Big pieces of glass between dark lead: blue rays, the sun, and a lotus of five petals on the water. */
function stainedGlass(w: number, h: number): Painting {
  const canvas = new Painting(w, h, SILL_HEIGHT),
    c = w / 2,
    sunY = h * 0.7,
    water = 9;
  canvas.fill((x, y) => {
    const turn = ((Math.atan2(y - sunY, x + 0.5 - c) + Math.PI) / (Math.PI * 2)) * 10,
      far = Math.max(4, Math.hypot(x - c, y - sunY));
    return turn % 1 < 2 / far ? LEAD : Math.floor(turn) % 2 ? GLASS[3]! : rgb("#a9c4ff");
  });
  canvas.disc(c, sunY, 8, LEAD).disc(c, sunY, 6.8, GLASS[1]!);
  canvas.rect(0, 0, w, water, rgb("#4fb0d8")).rect(0, water, w, 1, LEAD);
  const petal = (lean: number, length: number, colour: Rgb) => {
    const shape = (grow: number) => (x: number, y: number) => {
      const t = (y - 6 + grow) / (length + grow * 2);
      return (
        t >= 0 && t <= 1 && Math.abs(x + 0.5 - c - lean * t * 11) < 4.4 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) + grow
      );
    };
    canvas.where(shape(1.2), LEAD).where(shape(0), colour);
  };
  for (const side of [-1, 1]) petal(side * 1.15, 10, GLASS[0]!);
  for (const side of [-1, 1]) petal(side * 0.6, 16, rgb("#ff9fb8"));
  petal(0, 20, GLASS[5]!);
  return canvas.rect(c - 11, 3, 22, 5, LEAD).rect(c - 10, 4, 20, 3, GLASS[6]!);
}

const BOX_W = 52,
  BOX_H = 50,
  BOX_DEPTH = 9,
  FLOWER_BOX = 9;
const PETALS = [CORAL.colour, rgb("#ff9fc4"), rgb("#fff0f4"), MUSTARD.colour];
/** Window with a box of flowers that hang over its edge. */
function flowerBoxWindow(colour: Rgb): ArtGrid {
  const grid = wallGrid(BOX_W, BOX_H, BOX_DEPTH);
  grid.add(windowGrid(BOX_W, BOX_H - FLOWER_BOX, colour, townView, { upright: [0.5], across: [0.62] }), 0, FLOWER_BOX, 0);
  grid
    .box(3, 2, 0, BOX_W - 6, FLOWER_BOX, BOX_DEPTH - 1, wood(rgb("#c9744f"), 5, "x"))
    .box(2, FLOWER_BOX, 0, BOX_W - 4, 2, BOX_DEPTH, rgb("#dd8a60"))
    .box(8, 0, 0, 3, 2, 5, INK)
    .box(BOX_W - 11, 0, 0, 3, 2, 5, INK);
  grid.box(4, FLOWER_BOX + 1, 1, BOX_W - 8, 1, BOX_DEPTH - 2, SOIL);
  for (let i = 0; i < 5; i += 1) grid.ball(7 + i * 9.5, FLOWER_BOX + 4, 4.6, 6, 4.6, 3.6, leafy(FLOWER_BOX + 1, FLOWER_BOX + 8));
  // Five big flowers with a bright heart.
  for (let i = 0; i < 5; i += 1) {
    const x = 5 + i * 9.5,
      y = FLOWER_BOX + 2 + (i % 2) * 2;
    grid
      .shape(x, y, 8, 5, 5, 1, (u, v) => u % 4 !== 0 || v % 4 !== 0, PETALS[i % PETALS.length]!)
      .box(Math.round(x) + 2, y + 2, 8, 1, 1, 1, rgb("#ffe27a"));
  }
  return grid;
}

const CAT_SILL_W = 56,
  CAT_SILL_H = 46,
  CAT_DEPTH = 9;
/** Someone always sits here in the sun. */
function catWindow(colour: Rgb): ArtGrid {
  const grid = wallGrid(CAT_SILL_W, CAT_SILL_H, CAT_DEPTH),
    fur = rgb("#f0a25a"),
    stripe = rgb("#cf7a3c"),
    cream = rgb("#fff1dc");
  grid.add(windowGrid(CAT_SILL_W, CAT_SILL_H, colour, gardenView, { upright: [0.5], across: [0.7] }), 0, 0, 0);
  grid.box(0, 0, 0, CAT_SILL_W, SILL_HEIGHT, CAT_DEPTH, (_x, _y, _z, _u, v) =>
    v === 2 ? tone(colour, 1.08) : v === 0 ? tone(colour, 0.78) : colour,
  );
  const striped = (_x: number, y: number) => (y % 5 === 1 ? stripe : fur);
  // Body, paws and a tail that lies along the sill; the big head with pointed ears comes forward.
  grid
    .softBox(31, 3, 1, 14, 10, 6, 3, striped)
    .box(33, 3, 6, 4, 3, 2, cream)
    .box(39, 3, 6, 4, 3, 2, cream)
    .softBox(45, 3, 4, 8, 4, 4, 1, fur)
    .softBox(50, 3, 4, 4, 8, 4, 1, (_x, y) => (y > 7 ? stripe : fur));
  grid.softBox(29, 11, 2, 18, 13, 6, 3, fur);
  for (const x of [29, 41])
    for (let step = 0; step < 3; step += 1) grid.box(x + step, 23 + step * 2, 4, 6 - step * 2, 2, 3, step === 0 ? fur : stripe);
  grid
    .box(36, 20, 8, 1, 3, 1, stripe)
    .box(39, 20, 8, 1, 3, 1, stripe)
    .box(32, 16, 8, 3, 4, 1, INK)
    .box(41, 16, 8, 3, 4, 1, INK)
    .box(32, 18, 8, 1, 2, 1, WHITE)
    .box(41, 18, 8, 1, 2, 1, WHITE)
    .box(35, 12, 8, 6, 4, 1, cream)
    .box(37, 14, 8, 2, 2, 1, ROSE.colour);
  grid.cylinder(12, 3, 5, 3, 5, CORAL.colour, 0, 3.8).ball(12, 12, 5, 5.6, 5, 3.6, leafy(8, 17));
  return grid;
}

const SHOP_W = 104,
  SHOP_H = 72,
  AWNING_DEPTH = 10,
  AWNING_H = 11;
/** How far the awning falls per cube that it stands out. */
const AWNING_SLOPE = 0.6;
/** A shop front: striped awning, cakes on stands and a hand-written sign. */
function shopWindow(cloth: Rgb): ArtGrid {
  const grid = wallGrid(SHOP_W, SHOP_H, AWNING_DEPTH),
    frame = rgb("#7a4a3c"),
    top = SHOP_H - AWNING_H;
  grid.box(4, 0, 0, SHOP_W - 8, top + 2, 3, (_x, _y, _z, u, v) =>
    u < 3 || u >= SHOP_W - 11 || v < 8 ? (v === 7 || u === 2 ? tone(frame, 1.15) : frame) : frame,
  );
  grid
    .box(7, 8, 1, SHOP_W - 14, top - 6, 2, null)
    .box(7, 8, 0, SHOP_W - 14, top - 6, 1, shopDisplay(SHOP_W - 14, top - 6).paint());
  for (const x of [10, 40, 71]) grid.box(x, 2, 3, 23, 4, 1, tone(frame, 0.86));
  grid
    .box(2, 6, 0, SHOP_W - 4, 2, 5, tone(frame, 1.12))
    .box(40, 8, 0, 3, top - 6, 2, frame)
    .box(61, 8, 0, 3, top - 6, 2, frame);
  for (let z = 0; z < AWNING_DEPTH; z += 1) {
    const drop = Math.floor(z * AWNING_SLOPE);
    grid.box(0, SHOP_H - 2 - drop, z, SHOP_W, 2, 1, (x) => (x % 16 < 8 ? cloth : WHITE));
  }
  const hem = SHOP_H - 2 - Math.floor((AWNING_DEPTH - 1) * AWNING_SLOPE);
  return grid.shape(
    0,
    hem - 5,
    AWNING_DEPTH - 1,
    SHOP_W,
    5,
    1,
    (u, v) => v > 1 || (u % 8 > 0 && u % 8 < 7 && (v > 0 || (u % 8 > 1 && u % 8 < 6))),
    (x, y) => {
      const c = x % 16 < 8 ? cloth : WHITE;
      return y === hem - 2 ? tone(c, 0.9) : c;
    },
  );
}

function shopDisplay(w: number, h: number): Painting {
  const canvas = new Painting(w, h, 8),
    cream = rgb("#fff3dc"),
    shelf = rgb("#d9a066");
  canvas
    .fill((_x, y) => (y > 34 ? rgb("#f3b877") : rgb("#ffd694")))
    .rect(0, 0, w, 3, shelf)
    .rect(0, 2, w, 1, tone(shelf, 1.15))
    .rect(0, 20, 34, 2, shelf)
    .rect(57, 20, w - 57, 2, shelf);
  for (let x = 6; x < w; x += 17) canvas.rect(x, 36, 1, h - 36, INK).disc(x + 0.5, 35, 2.6, rgb("#fff6cf"));
  // Three big cupcakes over a pink cake on the left.
  const berry = rgb("#e2354a"),
    chocolate = rgb("#8a4f38");
  for (const [x, icing] of [[2, rgb("#ff9fc4")], [12, cream], [22, rgb("#9ad8c8")]] as const)
    canvas
      .rect(x + 1, 22, 6, 3, rgb("#b9653f"))
      .disc(x + 4, 25, 4.4, icing, 5)
      .disc(x + 4, 30, 1.6, berry);
  canvas.rect(13, 3, 6, 4, WHITE).rect(5, 7, 22, 2, WHITE).rect(7, 9, 18, 7, rgb("#ff9fc4")).rect(7, 14, 18, 2, cream);
  for (const x of [9, 16, 23]) canvas.disc(x, 17, 1.8, berry);
  // The sign and a chocolate cake in the middle.
  canvas
    .rect(36, 21, 18, 13, INK)
    .centredText(36, 54, 25, "CAKE", cream)
    .rect(37, 3, 16, 2, WHITE)
    .rect(38, 5, 14, 7, chocolate)
    .rect(38, 10, 14, 2, cream)
    .rect(41, 12, 8, 4, chocolate)
    .rect(41, 15, 8, 1, cream)
    .disc(45, 17.5, 1.8, berry);
  // Three jars over a row of round loaves on the right.
  for (const [x, jam] of [[60, TEAL.colour], [70, MUSTARD.colour], [80, CORAL.colour]] as const)
    canvas
      .rect(x, 22, 7, 8, jam)
      .rect(x, 30, 7, 2, chocolate)
      .rect(x + 1, 24, 5, 4, cream);
  for (const x of [64, 74, 84]) canvas.disc(x, 3, 6, rgb("#c9793c"), 9).disc(x - 1, 5, 4, rgb("#f2b469"), 6);
  return canvas.rect(0, 0, w, 3, shelf).rect(0, 2, w, 1, tone(shelf, 1.15));
}

const FRENCH_W = 60,
  FRENCH_H = 72;
/** Double glass doors to a small balcony. */
function balconyDoors(colour: Rgb): ArtGrid {
  const grid = wallGrid(FRENCH_W, FRENCH_H, 4),
    leaf = FRENCH_W / 2 - 3;
  grid
    .box(0, 0, 0, FRENCH_W, FRENCH_H, 3, (_x, _y, _z, u, v) => casingPaint(colour, FRENCH_W, FRENCH_H)(0, 0, 0, u, v))
    .box(3, 0, 1, FRENCH_W - 6, FRENCH_H - 3, 2, null);
  const view = new Painting(FRENCH_W - 6, FRENCH_H - 3);
  lakeView(view);
  addSheen(view);
  // The balcony railing outside.
  view
    .rect(0, 26, view.w, 2, INK)
    .rect(0, 8, view.w, 1, INK)
    .where((x, y) => y > 8 && y < 26 && x % 5 === 1, INK);
  grid.box(3, 0, 0, FRENCH_W - 6, FRENCH_H - 3, 1, view.paint());
  for (const x of [3, 3 + leaf]) {
    grid.shape(
      x,
      0,
      1,
      leaf,
      FRENCH_H - 3,
      1,
      (u, v) => u < 3 || u >= leaf - 3 || v < 10 || v >= FRENCH_H - 6 || Math.abs(v - 40) < 1,
      (_x, _y, _z, u, v) =>
        u === 0 || v === 9 || v === FRENCH_H - 4 ? tone(colour, 1.08) : u === leaf - 1 ? tone(colour, 0.82) : tone(colour, 0.96),
    );
    grid.box(x + 5, 2, 2, leaf - 10, 5, 1, tone(colour, 0.88));
  }
  return grid.box(FRENCH_W / 2 - 3, 30, 2, 2, 6, 2, BRASS).box(FRENCH_W / 2 + 1, 30, 2, 2, 6, 2, BRASS);
}

const SHUTTER_W = 72,
  SHUTTER_H = 44;
function shutterWindow(colour: Rgb): ArtGrid {
  const grid = wallGrid(SHUTTER_W, SHUTTER_H, SILL_DEPTH),
    wing = 16;
  grid.add(
    windowGrid(SHUTTER_W - wing * 2 + 4, SHUTTER_H, CREAM.colour, townView, { upright: [0.5], across: [0.5] }),
    wing - 2,
    0,
    0,
  );
  for (const x of [0, SHUTTER_W - wing]) {
    grid.box(x, 2, 0, wing, SHUTTER_H - 3, 2, (_x, _y, _z, u, v) =>
      u < 2 || u > wing - 3 || v < 3 || v > SHUTTER_H - 7 || Math.abs(v - 20) < 2
        ? u === 0
          ? tone(colour, 1.1)
          : colour
        : v % 4 < 1
          ? tone(colour, 0.7)
          : v % 4 === 3
            ? tone(colour, 1.12)
            : tone(colour, 0.92),
    );
    grid.box(x + wing / 2 - 1, 21, 2, 2, 3, 1, INK);
  }
  return grid;
}

const CURTAINED_W = 88,
  CURTAINED_H = 59;
function curtainedWindow(cloth: Rgb): ArtGrid {
  const grid = wallGrid(CURTAINED_W, CURTAINED_H, 5);
  grid.add(windowGrid(72, 42, rgb("#fbf3e4"), gardenView, { upright: [1 / 3, 2 / 3], across: [0.68] }), 8, 12, 0);
  drapePair(grid, 0, 0, CURTAINED_W, CURTAINED_H - 3, cloth);
  return curtainRod(grid, CURTAINED_W, CURTAINED_H - 3);
}

// ---- the list

type WindowDef = {
  id: string;
  name: LocalText;
  search: readonly string[];
  w: number;
  h: number;
  wall: number;
  view: Motif;
  bars: Bars;
};
const WINDOWS: readonly WindowDef[] = [
  {
    id: "wide",
    name: { en: "Wide window", th: "หน้าต่างบานกว้าง" },
    search: ["garden", "สวน"],
    w: 72,
    h: 42,
    wall: 26,
    view: gardenView,
    bars: { upright: [1 / 3, 2 / 3], across: [0.68] },
  },
  {
    id: "small",
    name: { en: "Small window", th: "หน้าต่างบานเล็ก" },
    search: ["square", "สี่เหลี่ยม"],
    w: 32,
    h: 34,
    wall: 32,
    view: cottageView,
    bars: { upright: [0.5], across: [0.62] },
  },
  {
    id: "panorama",
    name: { en: "Panorama window", th: "หน้าต่างชมวิว" },
    search: ["lake", "mountain", "ทะเลสาบ", "ภูเขา"],
    w: 98,
    h: 48,
    wall: 20,
    view: lakeView,
    bars: { upright: [0.25, 0.75] },
  },
  {
    id: "strip",
    name: { en: "High strip window", th: "หน้าต่างแถบสูง" },
    search: ["skylight", "ช่องแสง"],
    w: 98,
    h: 20,
    wall: 56,
    view: daySkyStrip,
    bars: { upright: [0.25, 0.5, 0.75] },
  },
  {
    id: "night",
    name: { en: "Window at night", th: "หน้าต่างยามค่ำคืน" },
    search: ["stars", "moon", "ดาว", "พระจันทร์"],
    w: 72,
    h: 42,
    wall: 26,
    view: nightView,
    bars: { upright: [1 / 3, 2 / 3], across: [0.68] },
  },
  {
    id: "rain",
    name: { en: "Rainy window", th: "หน้าต่างวันฝนตก" },
    search: ["rain", "ฝน"],
    w: 48,
    h: 42,
    wall: 26,
    view: rainView,
    bars: { upright: [0.5] },
  },
  {
    id: "snow",
    name: { en: "Snowy window", th: "หน้าต่างวันหิมะตก" },
    search: ["winter", "หิมะ", "ฤดูหนาว"],
    w: 48,
    h: 42,
    wall: 26,
    view: snowView,
    bars: { upright: [0.5], across: [0.6] },
  },
];

function daySkyStrip(canvas: Painting): void {
  daySky(canvas);
  cloud(canvas, 6, 2, 5, WHITE);
  cloud(canvas, 38, 5, 4.5, WHITE);
  cloud(canvas, 70, 1, 6, WHITE);
  birds(
    canvas,
    [[30, 10], [62, 11]],
    rgb("#5b7fb8"),
  );
}

type OwnWindow = {
  model: string;
  name: LocalText;
  search: readonly string[];
  size: readonly [number, number, number];
  wall: number;
  build: (colour: Rgb) => ArtGrid;
};
const OWN_WINDOWS: readonly OwnWindow[] = [
  {
    model: "window-arched",
    name: { en: "Tall arched window", th: "หน้าต่างโค้งทรงสูง" },
    search: ["arch", "โค้ง"],
    size: [ARCH_W, ARCH_H, SILL_DEPTH],
    wall: 14,
    build: archedWindow,
  },
  {
    model: "window-round",
    name: { en: "Round window", th: "หน้าต่างกลม" },
    search: ["porthole", "sea", "ทะเล"],
    size: [ROUND, ROUND, 4],
    wall: 26,
    build: roundWindow,
  },
  {
    model: "window-stained",
    name: { en: "Stained glass window", th: "หน้าต่างกระจกสี" },
    search: ["lotus", "ดอกบัว"],
    size: [STAINED_W, STAINED_H, SILL_DEPTH],
    wall: 16,
    build: stainedWindow,
  },
  {
    model: "window-flowers",
    name: { en: "Window with flower box", th: "หน้าต่างกับกระบะดอกไม้" },
    search: ["plants", "ดอกไม้"],
    size: [BOX_W, BOX_H, BOX_DEPTH],
    wall: 20,
    build: flowerBoxWindow,
  },
  {
    model: "window-cat",
    name: { en: "Window with a cat", th: "หน้าต่างกับแมวอาบแดด" },
    search: ["pet", "แมว"],
    size: [CAT_SILL_W, CAT_SILL_H, CAT_DEPTH],
    wall: 24,
    build: catWindow,
  },
  {
    model: "window-balcony",
    name: { en: "Balcony doors", th: "ประตูกระจกระเบียง" },
    search: ["french door", "ระเบียง"],
    size: [FRENCH_W, FRENCH_H, 4],
    wall: 0,
    build: balconyDoors,
  },
];

const SHUTTER_COLOURS = [TEAL, CORAL, NAVY, MUSTARD, ROSE] as const;
const AWNING_COLOURS = [CORAL, TEAL, MUSTARD, ROSE, NAVY] as const;
const WINDOW_WORDS = ["window", "view", "หน้าต่าง", "วิว"];

export const WINDOW_MODELS: readonly ArtModelDef[] = [
  ...WINDOWS.flatMap(({ id, name, search, w, h, wall, view, bars }) =>
    inFinishes(WINDOW_FRAMES, (finish) => ({
      model: `window-${id}`,
      category: "windows",
      name,
      search: [...WINDOW_WORDS, ...search],
      size: [w, h, SILL_DEPTH],
      wall,
      build: () => windowGrid(w, h, finish.colour, view, bars),
    })),
  ),
  ...OWN_WINDOWS.flatMap(({ model, name, search, size, wall, build }) =>
    inFinishes(WINDOW_FRAMES, (finish) => ({
      model,
      category: "windows",
      name,
      search: [...WINDOW_WORDS, ...search],
      size,
      wall,
      build: () => build(finish.colour),
    })),
  ),
  ...inFinishes(SHUTTER_COLOURS, (finish) => ({
    model: "window-shutters",
    category: "windows",
    name: { en: "Window with shutters", th: "หน้าต่างบานเกล็ดไม้" },
    search: [...WINDOW_WORDS, "shutter", "บานเกล็ด"],
    size: [SHUTTER_W, SHUTTER_H, SILL_DEPTH],
    wall: 26,
    build: () => shutterWindow(finish.colour),
  })),
  ...inFinishes(AWNING_COLOURS, (finish) => ({
    model: "window-shop",
    category: "windows",
    name: { en: "Shop window with awning", th: "หน้าร้านพร้อมกันสาด" },
    search: [...WINDOW_WORDS, "bakery", "cake", "ร้านเค้ก", "กันสาด"],
    size: [SHOP_W, SHOP_H, AWNING_DEPTH],
    wall: 4,
    build: () => shopWindow(finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "window-curtained",
    category: "windows",
    name: { en: "Window with curtains", th: "หน้าต่างพร้อมผ้าม่าน" },
    search: [...WINDOW_WORDS, "curtain", "ผ้าม่าน"],
    size: [CURTAINED_W, CURTAINED_H, 5],
    wall: 16,
    build: () => curtainedWindow(finish.colour),
  })),
];
