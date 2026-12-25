import type { Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, LAMP_LIGHT, MUSTARD, NAVY, PLUM, TEAL, WALNUT, WOODS, rgb, tone, wood,
} from "../materials.js";
import { BRASS, GOLD, WHITE, colourFinish } from "./wallsCommon.js";
import { paintAt } from "./funParts.js";
import { drapePair } from "./wallsCurtains.js";
import { Painting, scattered } from "./wallsPainting.js";

// Steps, stage floor and the curtain behind it. The stage is only two cubes high: people walk over things that lie flat,
// and nobody could perform on a stage that they have to walk around. Its height is painted: a light edge, and below it a
// broad dark front with footlights.

const STEP_HEIGHT = 2,
  STAGE = 64,
  /** Depth of the painted front of the stage, with its light edge. */
  FRONT = 14,
  EDGE = 3;
const FRONT_DARK = rgb("#4a2838"),
  FRONT_LOW = rgb("#2f1826"),
  LAMP_GLOW = rgb("#a8623e");

const LAMP_STEP = 16,
  LAMP_SIZE = 4;
/** The dark front seen from `near` = 0 at its foot; `along` runs beside it. Lamps with a soft glow every half metre. */
function stageFront(near: number, along: number, colour: Rgb): Rgb {
  const up = near - 1;
  if (near >= FRONT - EDGE) return near === FRONT - EDGE ? BRASS : tone(colour, 1.22);
  if (near < 2) return FRONT_LOW;
  const fromLamp = Math.hypot((((along % LAMP_STEP) + LAMP_STEP) % LAMP_STEP) - LAMP_STEP / 2 + 0.5, up - 4.5);
  return fromLamp < 4.6 ? LAMP_GLOW : FRONT_DARK;
}
/** The lamps themselves: they shine, so they are set as cubes of their own. */
function footlights(grid: ArtGrid, side: "front" | "right"): void {
  for (let i = LAMP_STEP / 2 - LAMP_SIZE / 2; i < STAGE; i += LAMP_STEP) {
    const at = STAGE - 1 - 7;
    grid.box(side === "front" ? i : at, 1, side === "front" ? at : i, LAMP_SIZE, 1, LAMP_SIZE, LAMP_LIGHT, ART_EFFECT.glow);
  }
}
/** A thick cross of tape that shows where to stand. */
function tapeMark(grid: ArtGrid, x: number, z: number, colour: Rgb): void {
  for (let i = -5; i <= 5; i += 1) grid.box(x + i - 1, 1, z + i, 4, 1, 1, colour).box(x + i - 1, 1, z - i, 4, 1, 1, colour);
}
const stageBoards = (colour: Rgb): ArtPaint => wood(colour, 8, "x");

/** The middle of a stage: boards, and the pool of a spotlight around the mark for the speaker. */
function stageFloor(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(STAGE, STEP_HEIGHT, STAGE),
    boards = stageBoards(colour),
    [cx, cz] = [32, 32];
  grid.box(0, 0, 0, STAGE, STEP_HEIGHT, STAGE, boards);
  grid.box(0, 1, 0, STAGE, 1, STAGE, (x, y, z) => {
    const far = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
    if (far > 24) return null;
    return tone(paintAt(boards, x, y, z) ?? colour, far > 22 ? 1.28 : 1.16);
  });
  tapeMark(grid, 31, 32, CORAL.colour);
  return grid;
}
/** Boards with a dark lamp-lit front toward the viewer. */
function stageEdge(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(STAGE, STEP_HEIGHT, STAGE),
    boards = stageBoards(colour);
  grid.box(0, 0, 0, STAGE, STEP_HEIGHT, STAGE, (x, y, z) => {
    const near = STAGE - 1 - z;
    return near < FRONT ? stageFront(near, x, colour) : paintAt(boards, x, y, z);
  });
  footlights(grid, "front");
  return grid;
}
/** The same with a second front to the right and a round corner between the two. */
function stageCorner(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(STAGE, STEP_HEIGHT, STAGE),
    boards = stageBoards(colour),
    bend = STAGE - FRONT - 4,
    radius = STAGE - bend;
  /** Distance from the outer edge, around the bend as well as along the straight sides. */
  const fromEdge = (x: number, z: number) =>
    radius - (x > bend && z > bend ? Math.hypot(x + 0.5 - bend, z + 0.5 - bend) : Math.max(x, z) + 1 - bend);
  grid.box(0, 0, 0, STAGE, STEP_HEIGHT, STAGE, (x, y, z) => {
    const near = Math.floor(fromEdge(x, z));
    if (near < 0) return null;
    return near < FRONT ? stageFront(near, z > x ? x : z, colour) : paintAt(boards, x, y, z);
  });
  for (const side of ["front", "right"] as const) footlights(grid, side);
  // No lamp fits into the bend.
  return grid.box(bend, 1, bend, radius, 1, radius, (x, _y, z) => {
    const near = Math.floor(fromEdge(x, z));
    return near >= 0 && near < FRONT ? stageFront(near, 0, colour) : null;
  });
}

const STEPS = { wide: 52, deep: 32, tread: 10, riser: 6 } as const;
/** Two steps up to the stage: each a light tread with a brass edge over a dark front, lamps in both fronts. */
function stageStep(colour: Rgb): ArtGrid {
  const { wide, deep, tread, riser } = STEPS,
    grid = new ArtGrid(wide, STEP_HEIGHT, deep),
    one = tread + riser;
  grid.box(0, 0, 0, wide, STEP_HEIGHT, deep, (_x, _y, z) => {
    const t = z % one;
    if (t < tread - 2) return t % 5 === 4 ? tone(colour, 0.9) : tone(colour, 1.14);
    if (t < tread) return t === tread - 1 ? BRASS : tone(colour, 1.3);
    return t === one - 1 ? FRONT_LOW : FRONT_DARK;
  });
  for (const z of [tread + 1, one + tread + 1])
    for (const x of [6, 18, 30, 42]) grid.box(x, 1, z, 4, 1, 3, LAMP_LIGHT, ART_EFFECT.glow);
  // The upper step is narrower: that is what makes a stair out of two boards.
  for (const x of [0, wide - 4]) grid.box(x, 0, 0, 4, STEP_HEIGHT, one, null);
  return grid;
}

const DOOR_STEP = { wide: 56, deep: 34 } as const;
const HI = ["# # #", "# #  ", "### #", "# # #", "# # #"];
/** A stone-edged door step with a thick green mat: bristles, a pale border, a fringe at both ends, and "Hi". */
function doorStep(colour: Rgb): ArtGrid {
  const { wide, deep } = DOOR_STEP,
    grid = new ArtGrid(wide, STEP_HEIGHT, deep),
    green = rgb("#2f6b45"),
    [w, d] = [42, 24];
  grid.box(0, 0, 0, wide, STEP_HEIGHT, deep, (_x, _y, z) =>
    z > deep - 5 ? (z === deep - 4 ? tone(colour, 1.25) : tone(colour, 0.5)) : z % 7 === 6 ? tone(colour, 0.78) : colour,
  );
  const mat: ArtPaint = (_x, _y, _z, u, _v, t) => {
    const edge = Math.min(u, t, w - 1 - u, d - 1 - t);
    if (edge >= 2 && edge < 4) return CREAM.colour;
    return (u >> 1) % 2 === (t >> 1) % 2 ? green : tone(green, 0.86);
  };
  const [left, back] = [(wide - w) / 2, 3];
  grid.box(left, 1, back, w, 1, d, mat);
  // The fringe: short threads that lie on the boards at both ends.
  for (let z = back; z < back + d; z += 4)
    grid.box(left - 3, 1, z, w + 6, 1, 2, (x) => (x < left || x >= left + w ? CREAM.colour : null));
  HI.forEach((row, line) =>
    [...row].forEach((cell, i) => {
      if (cell === "#") grid.box(left + 14 + i * 3, 1, back + 7 + line * 2, 3, 1, 2, CREAM.colour);
    }),
  );
  return grid;
}

const STAIRS_W = 44,
  STAIRS_H = 42,
  TREADS = 4,
  RISE = 5,
  GOING = 10;
/** Four steps with a runner and a rail on both sides. */
function smallStairs(colour: Rgb): ArtGrid {
  const depth = TREADS * GOING,
    grid = new ArtGrid(STAIRS_W, STAIRS_H, depth),
    runner = rgb("#d9575a");
  for (let step = 0; step < TREADS; step += 1) {
    const height = (step + 1) * RISE,
      z = depth - (step + 1) * GOING;
    grid.box(2, 0, z, STAIRS_W - 4, height, GOING, (_x, _y, _z, u, v) =>
      v >= height - 2 ? tone(colour, 1.08) : u % 10 === 9 ? tone(WHITE, 0.86) : WHITE,
    );
    grid
      .box(12, 1, z, 20, height, GOING, (_x, _y, _z, u) =>
        u === 1 || u === 18 ? MUSTARD.colour : u === 0 || u === 19 ? tone(runner, 0.8) : runner,
      )
      .box(11, height, z, 22, 1, 1, BRASS);
  }
  for (const x of [0, STAIRS_W - 3]) {
    for (let step = 0; step < TREADS; step += 1) {
      const z = depth - (step + 1) * GOING;
      grid
        .box(x, 0, z, 3, (step + 1) * RISE, GOING, tone(colour, 0.9))
        .box(x + 1, (step + 1) * RISE, z + 4, 2, 15, 2, WHITE)
        .box(x + 1, (step + 1) * RISE, z + 9, 2, 13, 1, WHITE);
    }
    grid.bar(x + 1.5, RISE + 14, depth - 3, x + 1.5, TREADS * RISE + 15, 2, 3, tone(colour, 1.08));
    grid
      .box(x, 0, depth - 4, 3, 21, 4, colour)
      .box(x, 21, depth - 4, 3, 3, 4, tone(colour, 1.16))
      .box(x, TREADS * RISE, 0, 3, 20, 3, colour)
      .box(x, STAIRS_H - 2, 0, 3, 2, 3, tone(colour, 1.16));
  }
  return grid;
}

const DROP_W = 128,
  DROP_H = 80,
  DROP_D = 14;
/** Hanging bows of cloth with a gold fringe along the top of the curtain. */
function valance(grid: ArtGrid, colour: Rgb): void {
  const swag = 32;
  grid.shape(
    0,
    DROP_H - 24,
    9,
    DROP_W,
    20,
    4,
    (u, v) => {
      const f = ((u % swag) + 0.5) / swag,
        hang = 7 + 4 * f * (1 - f) * 12;
      return v >= 20 - hang;
    },
    (_x, _y, _z, u, v) => {
      const f = ((u % swag) + 0.5) / swag,
        hang = 7 + 4 * f * (1 - f) * 12,
        low = v - (20 - hang);
      if (low < 2.4) return u % 2 ? GOLD.colour : tone(GOLD.colour, 0.8);
      if (low < 3.6) return tone(GOLD.colour, 1.2);
      return tone(
        colour,
        Math.floor(low + Math.abs(f - 0.5) * 3) % 5 === 0 ? 0.8 : Math.floor(low + Math.abs(f - 0.5) * 3) % 5 < 3 ? 1.12 : 1,
      );
    },
  );
  for (let x = 0; x <= DROP_W; x += swag)
    grid.box(Math.min(DROP_W - 4, Math.max(0, x - 2)), DROP_H - 24, 10, 4, 18, 4, (_x, _y, _z, _u, v) =>
      v < 5 ? (v % 2 ? GOLD.colour : tone(GOLD.colour, 0.8)) : v === 5 ? tone(GOLD.colour, 1.2) : tone(colour, 1.05),
    );
  grid.box(0, DROP_H - 5, 5, DROP_W, 5, 9, (_x, _y, _z, u, v, t) => {
    // Seen from above the cornice is a wide band, so it carries a row of lozenges.
    if (v === 4)
      return t === 0 || t === 8
        ? tone(GOLD.colour, 0.8)
        : Math.abs((u % 16) - 7.5) + Math.abs(t - 4) * 1.6 < 5.4
          ? colour
          : tone(GOLD.colour, 1.14);
    if (v === 0) return tone(GOLD.colour, 0.8);
    return u % 8 < 3 && v === 2 ? WHITE : GOLD.colour;
  });
}
/** What the audience does not see: posts, beams and the plain side of the cloth. */
function backFrame(grid: ArtGrid, colour: Rgb): void {
  grid.box(0, 0, 3, DROP_W, DROP_H - 5, 2, (_x, _y, _z, u) => (u % 9 === 0 ? tone(colour, 0.62) : tone(colour, 0.76)));
  for (const x of [2, DROP_W / 2 - 2, DROP_W - 6])
    grid.box(x, 0, 0, 4, DROP_H - 2, 3, wood(HONEY.colour, 4, "y")).box(x, 0, 0, 4, 3, 5, tone(HONEY.colour, 0.8));
  grid.box(0, DROP_H - 6, 0, DROP_W, 4, 3, HONEY.colour).box(0, 34, 1, DROP_W, 3, 2, tone(HONEY.colour, 0.9));
}
function closedBackdrop(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(DROP_W, DROP_H, DROP_D),
    middle = DROP_W / 2,
    h = DROP_H - 5;
  backFrame(grid, colour);
  const place = (u: number) => u / 7.1 - Math.floor(u / 7.1),
    light = (u: number) => {
      const f = place(u);
      return f < 0.16 ? 0.76 : f < 0.5 ? 1.12 : f < 0.8 ? 1 : 0.88;
    };
  const paint: ArtPaint = (_x, _y, _z, u, v) =>
    Math.abs(u + 0.5 - middle) < 1
      ? tone(colour, 0.6)
      : v > 1 && v < 6
        ? tone(GOLD.colour, light(u) * (v === 2 || v === 5 ? 0.86 : 1.04))
        : tone(colour, light(u));
  grid.box(0, 0, 5, DROP_W, h, 4, paint).shape(0, 1, 9, DROP_W, h - 1, 2, (u) => place(u) >= 0.16 && place(u) < 0.8, paint);
  valance(grid, colour);
  return grid;
}
/** The same curtain drawn aside: a painted night sky with a big moon behind it. */
function openBackdrop(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(DROP_W, DROP_H, DROP_D),
    sky = new Painting(DROP_W, DROP_H - 5),
    front = new ArtGrid(DROP_W, DROP_H - 8, 5);
  backFrame(grid, colour);
  sky.bands(sky.h, [[rgb("#2f3278"), 26], [rgb("#4a4a9e"), 16], [rgb("#7a5fb8"), 12], [rgb("#c97ab8"), 40]]);
  sky.fill(scattered(0.03, 9, [rgb("#fff6cf"), rgb("#ffd9ec")]));
  const moon = { x: 64, y: 34 };
  sky.disc(moon.x, moon.y, 13, rgb("#5f5fb8")).disc(moon.x, moon.y, 10.6, rgb("#ffe9a3"));
  for (const [dx, dy, r] of [[-4, 3, 2.4], [4, -3, 3], [1, 6, 1.6]] as const)
    sky.disc(moon.x + dx, moon.y + dy, r, rgb("#f5cd7d"));
  for (const [x, y] of [[38, 47], [90, 50], [46, 30], [84, 28]] as const)
    sky.rect(x - 2, y, 5, 1, WHITE).rect(x, y - 2, 1, 5, WHITE);
  sky.ridge((x) => 14 + Math.sin(x / 9) * 5, rgb("#4f4a94")).ridge((x) => 8 + Math.sin(x / 7 + 2) * 3, rgb("#37346f"));
  grid.box(0, 0, 5, DROP_W, DROP_H - 5, 1, sky.paint());
  drapePair(front, -2, 0, DROP_W + 4, DROP_H - 8, colour);
  grid.add(front, 0, 0, 6);
  valance(grid, colour);
  return grid;
}

const VELVETS = [colourFinish("red", "red", "แดง", "#cf3f4a"), NAVY, PLUM, TEAL] as const;
const STAGE_WORDS = ["stage", "show", "podium", "เวที", "การแสดง"];

export const STAGE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(WOODS, (finish) => ({
    model: "stage-floor",
    category: "dividers",
    name: { en: "Stage floor", th: "พื้นเวที" },
    search: STAGE_WORDS,
    size: [STAGE, STEP_HEIGHT, STAGE],
    flat: true,
    build: () => stageFloor(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "stage-front",
    category: "dividers",
    name: { en: "Stage edge with lamps", th: "ขอบเวทีพร้อมไฟ" },
    search: [...STAGE_WORDS, "lights", "ไฟ"],
    size: [STAGE, STEP_HEIGHT, STAGE],
    flat: true,
    light: { radiusM: 1.6, colour: LAMP_LIGHT },
    build: () => stageEdge(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "stage-corner",
    category: "dividers",
    name: { en: "Stage corner with lamps", th: "มุมเวทีพร้อมไฟ" },
    search: [...STAGE_WORDS, "corner", "มุม"],
    size: [STAGE, STEP_HEIGHT, STAGE],
    flat: true,
    light: { radiusM: 1.6, colour: LAMP_LIGHT },
    build: () => stageCorner(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "stage-step",
    category: "dividers",
    name: { en: "Steps to the stage", th: "บันไดขึ้นเวที" },
    search: [...STAGE_WORDS, "step", "ขั้นบันได"],
    size: [STEPS.wide, STEP_HEIGHT, STEPS.deep],
    flat: true,
    light: { radiusM: 1, colour: LAMP_LIGHT },
    build: () => stageStep(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "door-step",
    category: "dividers",
    name: { en: "Door step with a mat", th: "ขั้นหน้าประตูพร้อมพรมเช็ดเท้า" },
    search: ["doormat", "entrance", "พรมเช็ดเท้า", "ทางเข้า"],
    size: [DOOR_STEP.wide, STEP_HEIGHT, DOOR_STEP.deep],
    flat: true,
    build: () => doorStep(finish.colour),
  })),
  ...inFinishes([HONEY, WALNUT, TEAL, NAVY], (finish) => ({
    model: "small-stairs",
    category: "dividers",
    name: { en: "Small stairs with rails", th: "บันไดเล็กมีราวจับ" },
    search: ["stairs", "steps", "บันได"],
    size: [STAIRS_W, STAIRS_H, TREADS * GOING],
    solid: true,
    build: () => smallStairs(finish.colour),
  })),
  ...inFinishes(VELVETS, (finish) => ({
    model: "stage-curtain",
    category: "dividers",
    name: { en: "Stage curtain", th: "ม่านเวทีกำมะหยี่" },
    search: [...STAGE_WORDS, "theatre", "backdrop", "ฉากหลัง", "ละคร"],
    size: [DROP_W, DROP_H, DROP_D],
    solid: true,
    build: () => closedBackdrop(finish.colour),
  })),
  ...inFinishes(VELVETS, (finish) => ({
    model: "stage-curtain-open",
    category: "dividers",
    name: { en: "Open stage curtain with night sky", th: "ม่านเวทีเปิดฉากท้องฟ้ายามค่ำ" },
    search: [...STAGE_WORDS, "theatre", "backdrop", "ฉากหลัง", "ละคร"],
    size: [DROP_W, DROP_H, DROP_D],
    solid: true,
    build: () => openBackdrop(finish.colour),
  })),
];
