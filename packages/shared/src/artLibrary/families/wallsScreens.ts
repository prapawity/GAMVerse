import { ART_EFFECT, type ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, INK, METAL, MUSTARD, NAVY, PLUM, RUBBER, TEAL, WHITEWOOD, rgb, tone } from "../materials.js";
import { BLACK, LEAF_LIGHT, LEAF_MID, WHITE, wallGrid } from "./wallsCommon.js";
import { cloud, worldMap, type Motif } from "./wallsMotifs.js";
import { Painting, type Point } from "./wallsPainting.js";

// Screens on the wall. Whatever they show is painted for the size of the screen it runs on.

const CHART_COLOURS = [CORAL.colour, MUSTARD.colour, TEAL.colour, rgb("#7f8cf0")];
const SCREEN_WHITE = rgb("#f7f8ff"),
  SCREEN_LINE = rgb("#d5dbf5"),
  SCREEN_BLUE = rgb("#6f7ce0");

/** Sales board: four thick bars, an arrow that rises over them, and a ring. */
const chartScreen: Motif = (canvas) => {
  const { w, h } = canvas,
    floor = 5,
    left = 4,
    step = Math.round(w * 0.14),
    room = h - 18;
  canvas
    .fill(SCREEN_WHITE)
    .rect(0, h - 6, w, 6, SCREEN_BLUE)
    .rect(3, h - 4, 14, 2, WHITE)
    .rect(left - 1, floor - 2, step * 4 + 1, 2, SCREEN_LINE);
  [0.3, 0.55, 0.42, 0.86].forEach((share, i) => canvas.rect(left + i * step, floor, step - 3, room * share, CHART_COLOURS[i]!));
  const tip: Point = [left + step * 3.6, h - 10],
    ink = rgb("#4a4f8f");
  canvas
    .path(
      [[left, floor + room * 0.46], [left + step * 1.4, floor + room * 0.8], [left + step * 2.4, floor + room * 0.7], tip],
      ink,
      2,
    )
    .polygon(
      [[tip[0] - 4, tip[1] + 2], [tip[0] + 4, tip[1] + 3], [tip[0] + 2, tip[1] - 5]],
      ink,
    );
  const cx = w - step * 1.2 - 2,
    cy = floor + room / 2,
    r = Math.min(step * 1.2, room * 0.52);
  canvas.where(
    (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > r * 0.45,
    (x, y) => {
      const turn = (Math.atan2(y + 0.5 - cy, x + 0.5 - cx) / Math.PI + 1) / 2;
      return turn < 0.35 ? TEAL.colour : turn < 0.6 ? MUSTARD.colour : CORAL.colour;
    },
  );
};

type Caller = { skin: string; hair: string; shirt: string; back: string; long?: boolean };
const CALLERS: readonly Caller[] = [
  { skin: "#f2c39b", hair: "#4a3440", shirt: "#3fa79a", back: "#ffd6a5", long: true },
  { skin: "#c98a5e", hair: "#2d2140", shirt: "#e9b44c", back: "#bde0fe" },
  { skin: "#ffd9b8", hair: "#e08a45", shirt: "#8d62b8", back: "#cdeac0" },
  { skin: "#8a5a42", hair: "#2d2140", shirt: "#e8735f", back: "#ffc8dd", long: true },
];
/** Head and shoulders of someone in a call: one block of hair, a face with two eyes and a smile, wide shoulders. */
function caller(canvas: Painting, x: number, y: number, w: number, h: number, { skin, hair, shirt, back, long }: Caller): void {
  const cx = Math.round(x + w / 2),
    big = h > 16,
    half = big ? 5 : 4,
    face = big ? 9 : 7,
    chin = Math.round(y + h * 0.3);
  canvas.rect(x, y, w, h, rgb(back));
  if (long) canvas.rect(cx - half - 2, chin - 1, half * 2 + 4, face + 2, rgb(hair));
  canvas
    .rect(cx - half - 4, y, half * 2 + 8, chin - y - 2, rgb(shirt))
    .rect(cx - half - 2, chin - 2, half * 2 + 4, 1, rgb(shirt))
    .rect(cx - 2, chin - 2, 4, 2, tone(rgb(skin), 0.86))
    .rect(cx - half, chin, half * 2, face, rgb(skin))
    .rect(cx - half - 1, chin + face - 2, half * 2 + 2, 3, rgb(hair))
    .rect(cx - half, chin + face + 1, half * 2, 1, rgb(hair));
  const eyes = chin + (big ? 3 : 1);
  canvas.rect(cx - 3, eyes, 2, 3, INK).rect(cx + 1, eyes, 2, 3, INK);
  if (big) canvas.rect(cx - 2, chin + 1, 4, 1, rgb("#c4574f"));
}
/** Four people on a big screen, two on a small one. */
const callScreen: Motif = (canvas) => {
  const { w, h } = canvas,
    rows = h > 34 ? 2 : 1,
    tileW = Math.floor((w - 3) / 2),
    tileH = Math.floor((h - 7 - rows) / rows);
  canvas.fill(rgb("#2f2c50"));
  CALLERS.slice(0, rows * 2).forEach((person, i) =>
    caller(canvas, 1 + (i % 2) * (tileW + 1), 7 + (rows - 1 - Math.floor(i / 2)) * (tileH + 1), tileW, tileH, person),
  );
  [rgb("#8f8bc4"), rgb("#ef5b5b"), rgb("#8f8bc4")].forEach((colour, i) => canvas.rect(w / 2 - 12 + i * 9, 2, 6, 3, colour));
};

/** A scene from a film: a child and a giant robot, hand in hand before the full moon. */
const filmScreen: Motif = (canvas) => {
  const { w, h } = canvas,
    ground = Math.round(h * 0.26),
    cx = Math.round(w * 0.52),
    dark = rgb("#2c2250");
  canvas
    .bands(h, [[rgb("#c65f8f"), (h * 0.45) | 0], [rgb("#7d4f9f"), (h * 0.22) | 0], [rgb("#4a3f86"), h]])
    .disc(cx, h * 0.52, h * 0.42, rgb("#ffe6b0"))
    .ridge((x) => ground + Math.sin(x / 10), rgb("#5b3570"));
  // The robot: legs, body, head with two shining eyes, an arm reaching down.
  canvas
    .rect(cx - 9, ground, 4, 6, dark)
    .rect(cx - 2, ground, 4, 6, dark)
    .rect(cx - 11, ground + 5, 15, 10, dark)
    .rect(cx - 9, ground + 16, 11, 7, dark)
    .rect(cx - 5, ground + 23, 2, 3, dark)
    .rect(cx - 7, ground + 18, 2, 3, rgb("#5fe0f0"))
    .rect(cx - 2, ground + 18, 2, 3, rgb("#5fe0f0"))
    .path(
      [[cx + 3, ground + 12], [cx + 8, ground + 7]],
      dark,
      2,
    );
  canvas
    .rect(cx + 9, ground, 5, 6, rgb("#d9434a"))
    .rect(cx + 9, ground + 6, 5, 3, rgb("#e0a070"))
    .rect(cx + 8, ground + 9, 7, 3, rgb("#8a4f38"))
    .rect(cx + 7, ground + 5, 3, 2, rgb("#d9434a"));
  canvas
    .rect(0, 0, w, 5, RUBBER)
    .rect(0, h - 4, w, 4, RUBBER);
  progressBar(canvas, 1);
};

/** The line below a video with its red part that has been played: everybody knows it from a telephone. */
function progressBar(canvas: Painting, y: number): void {
  const { w } = canvas,
    played = w * 0.4;
  canvas
    .rect(4, y + 1, w - 8, 1, rgb("#6b6488"))
    .rect(4, y, played, 2, rgb("#ff5f6b"))
    .disc(4 + played, y + 1, 2, WHITE);
}

const FIRE_FLOOR = 13;
/** A video of a wood fire, for cosy corners without a chimney: on a black screen, with the controls of the player. */
const fireScreen: Motif = (canvas) => {
  const { w, h } = canvas,
    cx = w / 2,
    black = rgb("#17121f");
  canvas.fill(black).disc(cx, FIRE_FLOOR + 6, 27, rgb("#3a1a2c"), 17).disc(cx, FIRE_FLOOR + 5, 20, rgb("#6b2538"), 13);
  canvas.rect(0, 0, w, FIRE_FLOOR - 5, black).rect(0, h - 3, w, 3, black);
  const flame = (x: number, tall: number, wide: number, colour: string) =>
    canvas.where(
      (px, py) =>
        py >= FIRE_FLOOR &&
        py < FIRE_FLOOR + tall &&
        Math.abs(px + 0.5 - x - Math.sin(py / 3 + x) * 1.5) <
          wide * Math.sqrt(1 - (py - FIRE_FLOOR) / tall) * (0.7 + 0.3 * Math.sin(py / 2)),
      rgb(colour),
    );
  for (const [x, tall, wide] of [[-9, 15, 6], [0, 24, 8], [9, 17, 6]] as const)
    flame(cx + x, tall, wide, "#ff6a3d");
  for (const [x, tall, wide] of [[-8, 10, 4], [0, 17, 5.5], [8, 11, 4]] as const)
    flame(cx + x, tall, wide, "#ffb03d");
  for (const [x, tall, wide] of [[-6, 6, 2], [1, 10, 3], [7, 6, 2]] as const)
    flame(cx + x, tall, wide, "#fff0a8");
  const logs = FIRE_FLOOR - 4;
  canvas
    .rect(cx - 15, logs, 30, 5, (x, y) => (y === logs + 4 ? rgb("#c98748") : x % 9 === 0 ? rgb("#5b3524") : rgb("#8a5a3c")))
    .disc(cx - 15, logs + 2.5, 2.6, rgb("#ecd0a0"))
    .disc(cx + 15, logs + 2.5, 2.6, rgb("#ecd0a0"));
  // Two white bars: the sign for "pause", and the line that shows how much has been played.
  canvas.rect(5, 5, 2, 6, WHITE).rect(9, 5, 2, 6, WHITE);
  progressBar(canvas, 1);
};

const HERO: readonly string[] = [
  "c    c   ",
  "cc  cc   ",
  "cccccc r ",
  "ckcckcrr ",
  "ccppccrrr",
  " cccc rr ",
  " rccc r  ",
  " c  c    ",
];
/** A game about a cat with a cape who gathers stars on floating islands. */
const gameScreen: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.bands(h, [[rgb("#7fb8f5"), 14], [rgb("#a6d4fa"), 12], [rgb("#d6ecfb"), h]]);
  cloud(canvas, 5, h - 16, 5, WHITE);
  cloud(canvas, w - 24, 5, 6, WHITE);
  cloud(canvas, w * 0.4, 1, 6, WHITE);
  const island = (x: number, y: number, width: number) => {
    canvas.where(
      (px, py) => py <= y && Math.abs(px + 0.5 - x) < (width / 2) * (1 - ((y - py) / (width * 0.55)) ** 2),
      (px, py) => (py > y - 3 ? LEAF_LIGHT : (px + py) % 5 === 0 ? rgb("#a5673f") : rgb("#c98748")),
    );
    canvas.where((px, py) => py === y - 3 && Math.abs(px + 0.5 - x) < width / 2 - 1 && px % 3 === 0, LEAF_MID);
  };
  island(13, 14, 26);
  island(w * 0.55, 20, 18);
  island(w - 11, 12, 22);
  canvas.stamp(8, 15, HERO, { c: rgb("#ffb04f"), k: INK, p: rgb("#ff8fa8"), r: rgb("#e2354a") });
  const star = (x: number, y: number) =>
    canvas
      .rect(x - 2, y, 5, 2, rgb("#ffd54a"))
      .rect(x - 1, y - 2, 3, 6, rgb("#ffd54a"))
      .dot(x, y + 1, WHITE);
  star(24, 29);
  star(31, 32);
  star(w * 0.55, 28);
  star(w - 18, 25);
  canvas.rect(w - 9, 13, 2, 12, rgb("#8a5a3c")).polygon(
    [[w - 7, 25], [w, 22], [w - 7, 18]],
    rgb("#8d62b8"),
  );
  canvas.text(3, h - 9, "95", WHITE);
  for (let i = 0; i < 3; i += 1) canvas.stamp(w - 22 + i * 7, h - 8, ["r r", "rrr", " r "], { r: rgb("#ef5b5b") });
};

const BEZEL = 2,
  TV_W = 76,
  TV_H = 46;
/** A flat screen on a wall bracket. The small light in its foot shows that it is on. */
function television(view: Motif, w = TV_W, h = TV_H): ArtGrid {
  const grid = wallGrid(w, h, 4),
    canvas = new Painting(w - BEZEL * 2, h - BEZEL * 2 - 1, BEZEL + 1);
  view(canvas);
  grid
    .box(w * 0.3, h * 0.25, 0, w * 0.4, h * 0.5, 1, METAL)
    .softBox(0, 0, 1, w, h, 2, 1, (_x, _y, _z, u, v) => (v === h - 1 || u === 0 ? tone(INK, 1.18) : v === 0 ? RUBBER : INK));
  return grid
    .box(BEZEL, BEZEL + 1, 3, canvas.w, canvas.h, 1, canvas.paint(), ART_EFFECT.glow)
    .box(w - 6, 1, 3, 2, 1, 1, rgb("#7dff9a"), ART_EFFECT.blink);
}

const PANEL_W = 58,
  PANEL_H = 36;
function screenWall(): ArtGrid {
  const grid = wallGrid(PANEL_W * 2, PANEL_H * 2, 4);
  const views: readonly Motif[] = [callScreen, numbersScreen, chartScreen, mapScreen];
  views.forEach((view, i) => grid.add(television(view, PANEL_W, PANEL_H), (i % 2) * PANEL_W, Math.floor(i / 2) * PANEL_H, 0));
  return grid;
}
const mapScreen: Motif = (canvas) => {
  const map = new Painting(canvas.w, canvas.h);
  worldMap(map);
  // The same map in the colours of a night dashboard, with four big pins.
  const water = [rgb("#74c3d6"), rgb("#66b9d0"), rgb("#3f93b0")];
  canvas.fill((x, y) => (water.includes(map.at(x, y)!) ? rgb("#2f3a78") : rgb("#4fbfb4")));
  for (const [x, y] of [[0.28, 0.64], [0.52, 0.7], [0.74, 0.5], [0.88, 0.26]] as const)
    canvas.disc(canvas.w * x, canvas.h * y, 3, rgb("#ff7f5f")).disc(canvas.w * x, canvas.h * y, 1.2, WHITE);
};
const numbersScreen: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas
    .fill(rgb("#2b2f63"))
    .rect(0, h - 5, w, 5, rgb("#3f4690"))
    .rect(2, h - 3, 12, 1, rgb("#aab4ff"));
  canvas.text(5, h - 19, "98", rgb("#7dffc0"), 2).text(28, h - 19, "+7", rgb("#ffe27a"), 2);
  canvas.ridge((x) => 5 + (x / w) * 6 + Math.sin(x / 5) * 1.6, rgb("#8d5fb8"));
};

const PROJECTOR_W = 92,
  PROJECTOR_H = 62;
/** Pull-down screen with a talk on it. */
function projectorScreen(casing: Rgb): ArtGrid {
  const grid = wallGrid(PROJECTOR_W, PROJECTOR_H, 5),
    w = PROJECTOR_W - 12,
    h = PROJECTOR_H - 14;
  const slide = new Painting(w, h, 6);
  slideScreen(slide);
  grid
    .box(4, 4, 1, PROJECTOR_W - 8, PROJECTOR_H - 9, 1, (_x, _y, _z, u, v) =>
      u < 1 || u > PROJECTOR_W - 10 || v < 2 ? INK : WHITE,
    )
    .box(6, 6, 2, w, h, 1, slide.paint(), ART_EFFECT.glow);
  grid.box(3, 2, 0, PROJECTOR_W - 6, 2, 4, METAL).box(PROJECTOR_W / 2 - 1, 0, 1, 3, 2, 2, CORAL.colour);
  return grid.softBox(0, PROJECTOR_H - 7, 0, PROJECTOR_W, 7, 5, 1, (_x, _y, _z, u, v) =>
    v > 4 ? tone(casing, 1.08) : u < 2 || u > PROJECTOR_W - 3 ? tone(casing, 0.82) : casing,
  );
}
const slideScreen: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.fill(rgb("#fff8ea")).rect(0, 0, w, 3, CORAL.colour).disc(0, h, 13, rgb("#ffe0a0")).disc(w, 3, 11, rgb("#cdeee6"));
  canvas.text(8, h - 16, "GO!", NAVY.colour, 2).rect(8, h - 20, 22, 2, MUSTARD.colour);
  [24, 18, 21].forEach((length, i) =>
    canvas.rect(8, 21 - i * 6, 2, 2, CORAL.colour).rect(12, 21 - i * 6, length, 2, rgb("#b9b4cc")),
  );
  // A stair of blocks with a flag on top.
  [6, 11, 17, 24].forEach((height, i) =>
    canvas
      .rect(w - 36 + i * 8, 6, 7, height, CHART_COLOURS[i]!)
      .rect(w - 36 + i * 8, 5 + height, 7, 1, tone(CHART_COLOURS[i]!, 1.2)),
  );
  canvas.rect(w - 9, 30, 1, 12, INK).polygon(
    [[w - 9, 42], [w - 1, 39], [w - 9, 35]],
    rgb("#ef5b5b"),
  );
};

const TVS: readonly { id: string; name: LocalText; search: readonly string[]; view: Motif }[] = [
  {
    id: "chart",
    name: { en: "Wall screen with charts", th: "จอติดผนังแสดงกราฟ" },
    search: ["dashboard", "กราฟ", "ยอดขาย"],
    view: chartScreen,
  },
  {
    id: "call",
    name: { en: "Wall screen with a video call", th: "จอติดผนังประชุมออนไลน์" },
    search: ["meeting", "ประชุม", "วิดีโอคอล"],
    view: callScreen,
  },
  {
    id: "film",
    name: { en: "Wall screen with a film", th: "ทีวีติดผนังฉายหนัง" },
    search: ["movie", "cinema", "หนัง"],
    view: filmScreen,
  },
  {
    id: "fire",
    name: { en: "Wall screen with a fireplace", th: "ทีวีติดผนังภาพเตาผิง" },
    search: ["fire", "cosy", "เตาผิง"],
    view: fireScreen,
  },
  {
    id: "game",
    name: { en: "Wall screen with a game", th: "ทีวีติดผนังเล่นเกม" },
    search: ["game", "console", "เกม"],
    view: gameScreen,
  },
];
const SCREEN_WORDS = ["tv", "screen", "monitor", "ทีวี", "จอ"];

export const SCREEN_MODELS: readonly ArtModelDef[] = [
  ...TVS.map(({ id, name, search, view }) =>
    single({
      model: `wall-tv-${id}`,
      category: "office",
      name,
      search: [...SCREEN_WORDS, ...search],
      size: [TV_W, TV_H, 4],
      wall: 28,
      build: () => television(view),
    }),
  ),
  single({
    model: "wall-tv-grid",
    category: "office",
    name: { en: "Screen wall, two by two", th: "ผนังจอสี่จอ" },
    search: [...SCREEN_WORDS, "dashboard", "ห้องควบคุม"],
    size: [PANEL_W * 2, PANEL_H * 2, 4],
    wall: 6,
    build: screenWall,
  }),
  ...inFinishes([WHITEWOOD, BLACK, PLUM], (finish) => ({
    model: "projector-screen",
    category: "office",
    name: { en: "Projector screen", th: "จอโปรเจกเตอร์" },
    search: [...SCREEN_WORDS, "presentation", "นำเสนอ"],
    size: [PROJECTOR_W, PROJECTOR_H, 5],
    wall: 14,
    build: () => projectorScreen(finish.colour),
  })),
];
