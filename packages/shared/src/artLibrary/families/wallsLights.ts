import { mixRgb, type Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, type ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, INK, LAMP_LIGHT, MUSTARD, ROSE, TEAL, WHITEWOOD, foliage, rgb, tone, wood,
} from "../materials.js";
import { BLACK, BRASS, GOLD, WHITE, colourFinish, seenBelow, wallGrid } from "./wallsCommon.js";
import type { Point } from "./wallsPainting.js";

// Neon signs, wall lamps and lights on a string.

// ---- neon

/** One glass tube, bent along its points. Without a colour it takes the colour of the sign. */
type Tube = { points: readonly Point[]; colour?: Rgb };
type NeonDef = { id: string; name: LocalText; search: readonly string[]; tubes: readonly Tube[] };

const NEON_BOARD = rgb("#352c52"),
  NEON_DEPTH = 4;
/** Height of the middle of every sign, so that several in a row line up. */
const NEON_MIDDLE = 52;
const TUBE_CORE = 0.8,
  TUBE_EDGE = 1.75,
  HALO = 3.2,
  BOARD_EDGE = 5.2;

/** The size of a sign and its tubes moved to fit into it: the board reaches five cubes beyond every tube. */
function fitted(tubes: readonly Tube[]): { w: number; h: number; tubes: Tube[] } {
  const all = tubes.flatMap(({ points }) => points),
    xs = all.map(([x]) => x),
    ys = all.map(([, y]) => y),
    room = 5;
  const left = Math.min(...xs) - room,
    low = Math.min(...ys) - room;
  return {
    w: Math.round(Math.max(...xs) + room - left),
    h: Math.round(Math.max(...ys) + room - low),
    tubes: tubes.map((tube) => ({ ...tube, points: tube.points.map(([x, y]) => [x - left, y - low] as const) })),
  };
}

function distanceTo(points: readonly Point[], x: number, y: number): number {
  let least = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    const [ax, ay] = points[i - 1]!,
      [bx, by] = points[i]!,
      dx = bx - ax,
      dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    least = Math.min(least, (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2);
  }
  return Math.sqrt(least);
}

/** Which places lie outside the board: far from every tube and connected to the rim, so that the board gets no small holes. */
function outsideBoard(w: number, h: number, distance: Float32Array): Uint8Array {
  const outside = new Uint8Array(w * h),
    open: number[] = [];
  const visit = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h || outside[y * w + x] || distance[y * w + x]! <= BOARD_EDGE) return;
    outside[y * w + x] = 1;
    open.push(y * w + x);
  };
  for (let x = 0; x < w; x += 1) {
    visit(x, 0);
    visit(x, h - 1);
  }
  for (let y = 0; y < h; y += 1) {
    visit(0, y);
    visit(w - 1, y);
  }
  for (let i = open.pop(); i !== undefined; i = open.pop()) {
    const x = i % w,
      y = Math.floor(i / w);
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }
  return outside;
}

/** Glowing tubes in front of a dark board that is cut along their outline and catches a little of their light. */
function neonSign(w: number, h: number, tubes: readonly Tube[], main: Rgb): ArtGrid {
  const grid = wallGrid(w, h, NEON_DEPTH),
    distance = new Float32Array(w * h).fill(Infinity),
    nearest = new Int32Array(w * h).fill(main);
  tubes.forEach(({ points, colour = main }) =>
    distance.forEach((least, i) => {
      const own = distanceTo(points, (i % w) + 0.5, Math.floor(i / w) + 0.5);
      if (own < least) {
        distance[i] = own;
        nearest[i] = colour;
      }
    }),
  );
  const outside = outsideBoard(w, h, distance);
  distance.forEach((d, i) => {
    if (outside[i]) return;
    const x = i % w,
      y = Math.floor(i / w),
      colour = nearest[i]!;
    grid.box(
      x,
      y,
      0,
      1,
      1,
      2,
      d < HALO ? mixRgb(NEON_BOARD, colour, 0.42) : d > BOARD_EDGE - 1 && d < BOARD_EDGE ? tone(NEON_BOARD, 1.12) : NEON_BOARD,
    );
    if (d < TUBE_EDGE) grid.box(x, y, 2, 1, 1, 2, d < TUBE_CORE ? mixRgb(colour, WHITE, 0.62) : colour, ART_EFFECT.glow);
  });
  return grid;
}

const TURN = Math.PI * 2;
/** Points along an arc, angles in turns, counter-clockwise from the right. */
const arc = (cx: number, cy: number, rx: number, from: number, to: number, ry = rx): Point[] =>
  Array.from({ length: 15 }, (_, i) => {
    const a = (from + ((to - from) * i) / 14) * TURN;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const;
  });
const closed = (points: readonly Point[]): Point[] => [...points, points[0]!];
const starPoints = (cx: number, cy: number, r: number, inner = 0.5): Point[] =>
  closed(
    Array.from({ length: 10 }, (_, i) => {
      const a = Math.PI / 2 + (i * Math.PI) / 5,
        d = i % 2 ? r * inner : r;
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d] as const;
    }),
  );
const heartPoints = (cx: number, cy: number, s: number): Point[] =>
  Array.from({ length: 25 }, (_, i) => {
    const t = (i / 24) * TURN;
    return [
      cx + s * 16 * Math.sin(t) ** 3,
      cy + s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
    ] as const;
  });

/** The tilted ring of the planet; the part behind it is left out. */
const ringArc = (from: number, to: number): Point[] =>
  arc(33, 25, 25, from, to, 5).map(([x, y]) => [x, y + (x - 33) * 0.36] as const);

const CYAN = rgb("#6fe8ff"),
  YELLOW = rgb("#ffe066"),
  GREEN = rgb("#7dff9a");
const NEONS: readonly NeonDef[] = [
  {
    id: "heart",
    name: { en: "Neon heart", th: "ไฟนีออนรูปหัวใจ" },
    search: ["love", "หัวใจ"],
    tubes: [{ points: heartPoints(22, 23, 1) }, { points: arc(16, 27, 5, 0.3, 0.52), colour: WHITE }],
  },
  { id: "star", name: { en: "Neon star", th: "ไฟนีออนรูปดาว" }, search: ["ดาว"], tubes: [{ points: starPoints(24, 22, 18) }] },
  {
    id: "coffee",
    name: { en: "Neon coffee cup", th: "ไฟนีออนรูปถ้วยกาแฟ" },
    search: ["cafe", "กาแฟ", "คาเฟ่"],
    tubes: [
      {
        points: closed([[8, 26], [33, 26], [31, 14], [27, 10], [14, 10], [10, 14]]),
      },
      { points: arc(34, 19.5, 6, 0.2, -0.24) },
      {
        points: [[7, 6], [35, 6]],
      },
      {
        points: [[15, 32], [13, 36], [17, 40], [15, 44]],
        colour: CYAN,
      },
      {
        points: [[26, 32], [24, 36], [28, 40], [26, 44]],
        colour: CYAN,
      },
    ],
  },
  {
    id: "bolt",
    name: { en: "Neon lightning", th: "ไฟนีออนรูปสายฟ้า" },
    search: ["power", "energy", "สายฟ้า"],
    tubes: [
      {
        points: closed([[21, 44], [7, 23], [16, 23], [12, 6], [29, 28], [19, 28], [27, 44]]),
      },
    ],
  },
  {
    id: "cloud",
    name: { en: "Neon cloud", th: "ไฟนีออนรูปเมฆ" },
    search: ["sky", "rain", "เมฆ", "ฝน"],
    tubes: [
      { points: closed([...arc(14, 23, 7, 0.75, 0.3), ...arc(25, 29, 10, 0.4, 0.08), ...arc(39, 24, 8, 0.2, -0.25)]) },
      {
        points: [[17, 11], [15, 6]],
        colour: CYAN,
      },
      {
        points: [[27, 11], [25, 6]],
        colour: CYAN,
      },
      {
        points: [[37, 11], [35, 6]],
        colour: CYAN,
      },
    ],
  },
  {
    id: "hi",
    name: { en: "Neon HI", th: "ไฟนีออนคำว่า HI" },
    search: ["hello", "greeting", "สวัสดี"],
    tubes: [
      {
        points: [[8, 7], [8, 33]],
      },
      {
        points: [[23, 7], [23, 33]],
      },
      {
        points: [[8, 20], [23, 20]],
      },
      {
        points: [[33, 7], [33, 33]],
        colour: CYAN,
      },
      {
        points: [[41, 17], [41, 33]],
        colour: YELLOW,
      },
      {
        points: [[41, 7], [41, 8]],
        colour: YELLOW,
      },
    ],
  },
  {
    id: "go",
    name: { en: "Neon GO", th: "ไฟนีออนคำว่า GO" },
    search: ["start", "ลุย"],
    tubes: [
      { points: [...arc(18, 20, 10, 0.1, 0.92, 13), [28, 19], [20, 19]] },
      { points: arc(41, 20, 10, 0, 1, 13), colour: CYAN },
    ],
  },
  {
    id: "moon",
    name: { en: "Neon moon", th: "ไฟนีออนรูปพระจันทร์" },
    search: ["night", "พระจันทร์"],
    tubes: [
      { points: closed([...arc(21, 24, 16, 0.14, 0.86), ...arc(30, 24, 11.5, 0.72, 0.28)]) },
      { points: starPoints(33, 26, 6, 0.45), colour: YELLOW },
    ],
  },
  {
    id: "cat",
    name: { en: "Neon cat", th: "ไฟนีออนรูปแมว" },
    search: ["pet", "แมว"],
    tubes: [
      { points: closed([[8, 43], [9, 20], ...arc(25, 20, 16, 0.5, 1, 13), [42, 43], [32, 33], [18, 33]]) },
      {
        points: [[14, 22], [16.5, 25.5], [19, 22]],
        colour: CYAN,
      },
      {
        points: [[31, 22], [33.5, 25.5], [36, 22]],
        colour: CYAN,
      },
      {
        points: [[22, 17], [25, 14.5], [28, 17]],
        colour: WHITE,
      },
    ],
  },
  {
    id: "arrow",
    name: { en: "Neon arrow", th: "ไฟนีออนรูปลูกศร" },
    search: ["direction", "ลูกศร", "ทางไป"],
    tubes: [
      {
        points: closed([[7, 14], [36, 14], [36, 6], [57, 20], [36, 34], [36, 26], [7, 26]]),
      },
      {
        points: [[13, 20], [40, 20]],
        colour: YELLOW,
      },
    ],
  },
  {
    id: "open",
    name: { en: "Neon OPEN", th: "ไฟนีออนคำว่า OPEN" },
    search: ["shop", "เปิด", "ร้าน"],
    tubes: [
      { points: arc(14, 17, 7, 0, 1, 10) },
      {
        points: [[27, 7], [27, 27], [34, 27], [37, 24], [37, 19], [34, 16], [27, 16]],
        colour: CYAN,
      },
      {
        points: [[54, 27], [45, 27], [45, 7], [54, 7]],
      },
      {
        points: [[45, 17], [52, 17]],
      },
      {
        points: [[62, 7], [62, 27], [73, 7], [73, 27]],
        colour: CYAN,
      },
    ],
  },
  {
    id: "music",
    name: { en: "Neon music note", th: "ไฟนีออนรูปตัวโน้ต" },
    search: ["song", "ดนตรี", "เพลง"],
    tubes: [
      { points: arc(12, 11, 5, 0, 1, 4.4) },
      { points: arc(30, 14, 5, 0, 1, 4.4) },
      {
        points: [[17, 11], [17, 38], [35, 42], [35, 14]],
      },
      {
        points: [[17, 31], [35, 35]],
        colour: GREEN,
      },
    ],
  },
  {
    id: "planet",
    name: { en: "Neon planet", th: "ไฟนีออนรูปดาวเคราะห์" },
    search: ["space", "อวกาศ"],
    tubes: [
      { points: arc(33, 25, 12, 0, 1) },
      { points: ringArc(0.4, 1.1), colour: CYAN },
      { points: ringArc(0.1, 0.17), colour: CYAN },
      { points: ringArc(0.33, 0.4), colour: CYAN },
      { points: starPoints(12, 41, 3.6, 0.4), colour: YELLOW },
    ],
  },
];
const NEON_COLOURS = [
  colourFinish("pink", "pink", "ชมพู", "#ff7fc0"),
  colourFinish("yellow", "yellow", "เหลือง", "#ffd84a"),
  colourFinish("blue", "blue", "ฟ้า", "#5fc8ff"),
  colourFinish("green", "green", "เขียว", "#6fef8f"),
  colourFinish("orange", "orange", "ส้ม", "#ff9a4a"),
] as const;

// ---- lamps

const BULB = rgb("#fff3c4"),
  WARM = rgb("#ffd98a"),
  AMBER = rgb("#f0b45e");

/** A round wall plate that a lamp hangs on, with a lit upper edge. */
function wallRose(grid: ArtGrid, cx: number, cy: number, r: number, metal: Rgb): ArtGrid {
  const size = Math.ceil(r * 2);
  return grid.shape(
    Math.round(cx - r),
    Math.round(cy - r),
    0,
    size,
    size,
    2,
    (u, v) => Math.hypot(u + 0.5 - r, v + 0.5 - r) <= r,
    (_x, _y, _z, u, v) => (v - u > r * 0.4 ? tone(metal, 1.16) : u - v > r * 0.6 ? tone(metal, 0.82) : metal),
  );
}

const SHADE_W = 24,
  SHADE_H = 38,
  SHADE_D = 9;
/** A wide cloth shade on a brass arm. Its lower rim shines, and the light shows through the cloth in the middle. */
function shadeLamp(cloth: Rgb): ArtGrid {
  const grid = wallGrid(SHADE_W, SHADE_H, SHADE_D),
    c = SHADE_W / 2,
    low = 22,
    tall = SHADE_H - low;
  wallRose(grid, c, 4, 4, BRASS)
    .box(c - 1, 3, 2, 2, 2, 3, tone(BRASS, 1.1))
    .box(c - 1, 3, 4, 2, 20, 2, tone(BRASS, 1.1));
  // Half as deep as wide, so that seen from above the plate and the arm stay in view.
  const inside = (margin: number) => (u: number, v: number, t: number) => {
    const reach = c - margin - (v / (tall - 1)) * 5;
    return ((u + 0.5 - c) / reach) ** 2 + ((t + 0.5 - 4) / (reach * 0.42)) ** 2 <= 1;
  };
  grid.shape(
    0,
    low,
    0,
    SHADE_W,
    tall,
    SHADE_D,
    inside(0),
    (_x, _y, _z, u, v) => {
      const fromMiddle = Math.abs(u + 0.5 - c);
      if (v === tall - 1) return tone(cloth, 1.25);
      if (v < 5) return v === 4 ? tone(cloth, 0.7) : fromMiddle < 7 ? BULB : WARM;
      return fromMiddle < 3
        ? mixRgb(cloth, BULB, 0.55)
        : fromMiddle < 6
          ? mixRgb(cloth, BULB, 0.25)
          : fromMiddle > 9
            ? tone(cloth, 0.86)
            : cloth;
    },
    ART_EFFECT.glow,
  );
  return grid.shape(0, SHADE_H - 1, 0, SHADE_W, 1, SHADE_D, (u, _v, t) => inside(2)(u, tall - 1, t), BULB, ART_EFFECT.glow);
}

const GLOBES_W = 42,
  GLOBES_H = 25,
  GLOBES_D = 11;
/** Three round glasses, each on its own arm; the middle one stands higher. */
function globeLamp(metal: Rgb): ArtGrid {
  const grid = wallGrid(GLOBES_W, GLOBES_H, GLOBES_D),
    c = GLOBES_W / 2,
    z = 6;
  wallRose(grid, c, 5, 5, metal).box(6, 2, 1, GLOBES_W - 12, 2, 2, tone(metal, 1.1));
  const globe = (x: number, y: number) => {
    grid
      .bar(x, 2, 2, x, y - 7, z, 2, metal)
      .cylinder(x, y - 7, z, 3, 2, tone(metal, 1.15))
      .ball(
        x,
        y,
        z,
        6,
        4.8,
        4.8,
        (bx, by, bz) => {
          const right = bx + 0.5 - x,
            below = seenBelow(by + 0.5 - y, bz + 0.5 - z);
          if (right < -1 && right > -4 && below < -1 && below > -4) return WHITE;
          return Math.hypot(right, below) < 4.4 ? BULB : right + below > 2 ? AMBER : WARM;
        },
        ART_EFFECT.glow,
      );
  };
  globe(6, 14);
  globe(GLOBES_W - 6, 14);
  globe(c, 20);
  return grid;
}

const LANTERN_W = 26,
  LANTERN_H = 42,
  LANTERN_D = 9;
/** A lantern that hangs from a hooked arm. The roof is small, so that the flame behind the glass is what one sees. */
function lanternLamp(metal: Rgb): ArtGrid {
  const grid = wallGrid(LANTERN_W, LANTERN_H, LANTERN_D),
    left = 9,
    w = 16,
    c = left + w / 2,
    glassLow = 4,
    glassH = 22;
  grid
    .softBox(0, 14, 0, 5, 24, 2, 1, metal)
    .bar(3, 24, 2, 7, 36, 3, 2, metal)
    .bar(3, 36, 2, 9, 40, 4, 2, tone(metal, 1.15))
    .bar(9, 40, 4, c, 40, 5, 2, tone(metal, 1.15))
    .box(c - 1, 28, 4, 2, 12, 2, metal);
  grid.box(
    left + 2,
    glassLow,
    2,
    w - 4,
    glassH,
    6,
    (_x, y, _z, u) => {
      const v = y - glassLow - 2,
        flame = Math.abs(u + 0.5 - 6);
      if (v >= 0 && flame < 1.2 && v < 6) return WHITE;
      if (v >= 0 && flame < (v < 5 ? 3 : (11 - v) * 0.5)) return rgb("#ff9f3e");
      return u < 2 && v > 6 ? WHITE : v < 9 ? WARM : BULB;
    },
    ART_EFFECT.glow,
  );
  for (const [x, z] of [[left, 1], [left + w - 2, 1], [left, 7], [left + w - 2, 7]] as const)
    grid.box(x, glassLow, z, 2, glassH, 2, metal);
  return grid
    .roundTop(left - 1, 1, 0, w + 2, 3, LANTERN_D, 2, tone(metal, 0.92))
    .roundTop(left + 4, 0, 3, w - 8, 1, 5, 1, tone(metal, 0.8))
    .roundTop(left - 1, glassLow + glassH, 0, w + 2, 2, LANTERN_D, 2, metal)
    .roundTop(left + 4, glassLow + glassH + 2, 3, w - 8, 3, 3, 1, tone(metal, 1.12));
}

const UPDOWN_W = 22,
  UPDOWN_H = 46;
/** A tube on a plate, with the two fans of light that it throws up and down: they tell what it is. */
function upDownLamp(body: Rgb): ArtGrid {
  const grid = wallGrid(UPDOWN_W, UPDOWN_H, 9),
    c = UPDOWN_W / 2,
    mid = UPDOWN_H / 2,
    bodyH = 18,
    plate = tone(body, 0.6);
  const lightOn = (u: number, v: number) => {
    const beside = Math.abs(u + 0.5 - c),
      out = Math.abs(v + 0.5 - mid) - bodyH / 2;
    if (beside > 5 + out * 0.5) return null;
    return out + beside * 0.5 < 5 ? WHITE : out + beside * 0.5 < 10 ? BULB : WARM;
  };
  grid
    .softBox(0, 0, 0, UPDOWN_W, UPDOWN_H, 2, 1, (_x, _y, _z, u, v) =>
      Math.min(u, UPDOWN_W - 1 - u, v, UPDOWN_H - 1 - v) === 0 ? tone(body, 0.8) : plate,
    )
    .box(0, 0, 1, UPDOWN_W, UPDOWN_H, 1, (_x, _y, _z, u, v) => lightOn(u, v), ART_EFFECT.glow);
  grid.cylinder(c, mid - bodyH / 2, 4, 4.9, bodyH, (_x, _y, _z, u, v) =>
    v === 2 || v === bodyH - 3 ? BRASS : u < 3 ? tone(body, 1.25) : u > 7 ? tone(body, 0.84) : body,
  );
  return grid.cylinder(c, mid + bodyH / 2 - 1, 4, 3, 1, WHITE, ART_EFFECT.glow);
}

const CANDLES_W = 32,
  CANDLES_H = 34;
/** Three candles on curled arms, wax running down. */
function candleSconce(metal: Rgb): ArtGrid {
  const grid = wallGrid(CANDLES_W, CANDLES_H, 8),
    c = CANDLES_W / 2;
  grid
    .softBox(c - 4, 2, 0, 8, 18, 2, 3, metal)
    .ball(c, 4, 2, 2.4, 2.4, 1.6, tone(metal, 1.2))
    .box(c - 1, 0, 0, 2, 3, 2, metal);
  const candle = (x: number, y: number, tall: number) => {
    grid
      .cylinder(x, y, 5, 3.4, 2, tone(metal, 1.08))
      .cylinder(x, y + 2, 5, 2.1, tall, (_x, _y, _z, u, v) =>
        v > tall - 2 ? tone(CREAM.colour, 1.2) : u === 0 ? tone(CREAM.colour, 0.9) : CREAM.colour,
      )
      .box(x + 1, y + tall - 3, 6, 1, 4, 1, WHITE);
    grid.softBox(
      x - 1.5,
      y + tall + 2,
      4,
      3,
      5,
      2,
      1,
      (_x, _y, _z, _u, v) => (v < 2 ? rgb("#ff9f4a") : v < 4 ? rgb("#ffd75e") : BULB),
      ART_EFFECT.glow,
    );
  };
  grid
    .bar(c, 8, 3, 7, 8, 5, 2, metal)
    .bar(7, 8, 5, 5, 11, 5, 2, metal)
    .bar(c, 8, 3, CANDLES_W - 7, 8, 5, 2, metal)
    .bar(CANDLES_W - 7, 8, 5, CANDLES_W - 5, 11, 5, 2, metal)
    .box(c - 1, 14, 2, 2, 2, 3, metal);
  candle(5, 11, 8);
  candle(c, 15, 12);
  candle(CANDLES_W - 5, 11, 10);
  return grid;
}

const PICTURE_LAMP_W = 38,
  PICTURE_LAMP_H = 18;
/** Gallery light above a painting: a slim tube on one curved arm, shining along its whole lower side. */
function pictureLamp(metal: Rgb): ArtGrid {
  const grid = wallGrid(PICTURE_LAMP_W, PICTURE_LAMP_H, 9),
    c = PICTURE_LAMP_W / 2;
  wallRose(grid, c, 13, 4.5, metal)
    .box(c - 1, 13, 2, 2, 2, 5, tone(metal, 1.2))
    .box(c - 1, 6, 6, 2, 8, 2, tone(metal, 1.1));
  return grid
    .softBox(0, 3, 5, PICTURE_LAMP_W, 4, 3, 1, (_x, _y, _z, u, v) =>
      u < 2 || u > PICTURE_LAMP_W - 3 ? tone(metal, 0.8) : v > 1 ? tone(metal, 1.15) : metal,
    )
    .box(2, 0, 5, PICTURE_LAMP_W - 4, 4, 4, (_x, _y, _z, _u, v) => (v < 1 ? WARM : v < 3 ? BULB : WHITE), ART_EFFECT.glow);
}

const MOON_LAMP = 34;
function moonLamp(): ArtGrid {
  const grid = wallGrid(MOON_LAMP, MOON_LAMP, 5),
    inside = (grow: number) => (u: number, v: number) =>
      Math.hypot(u + 0.5 - 16, v + 0.5 - 17) < 15.5 + grow && Math.hypot(u + 0.5 - 24, v + 0.5 - 20) > 12 - grow;
  grid.shape(0, 0, 0, MOON_LAMP, MOON_LAMP, 1, inside(1.4), rgb("#d9b26a"));
  grid.shape(
    0,
    0,
    1,
    MOON_LAMP,
    MOON_LAMP,
    3,
    inside(0),
    (_x, _y, _z, u, v) =>
      Math.hypot(u - 7, v - 20) < 2 || Math.hypot(u - 10, v - 9) < 2.4 || Math.hypot(u - 5, v - 14) < 1.3
        ? rgb("#ffdf8c")
        : v > 22
          ? WHITE
          : rgb("#fff0b8"),
    ART_EFFECT.glow,
  );
  // It sleeps, and a star hangs from its tip.
  grid
    .box(10, 17, 4, 4, 1, 1, INK)
    .box(9, 18, 4, 1, 1, 1, INK)
    .box(14, 18, 4, 1, 1, 1, INK)
    .box(11, 11, 4, 3, 1, 1, rgb("#c97a5a"))
    .box(7, 13, 4, 2, 2, 1, ROSE.colour);
  return grid
    .box(25, 20, 2, 1, 10, 1, BRASS)
    .box(22, 16, 1, 7, 2, 3, MUSTARD.colour, ART_EFFECT.glow)
    .box(24, 13, 1, 3, 8, 3, MUSTARD.colour, ART_EFFECT.glow)
    .box(23, 14, 1, 5, 2, 3, MUSTARD.colour, ART_EFFECT.glow);
}

// ---- lights on a string; the ends meet at the same height, so that several pieces join

const STRING_W = 96,
  WIRE = rgb("#6d5f8a");
/** Height of the wire below its ends when it hangs in `swags` equal bows. */
const sag = (x: number, swags: number, depth: number) => {
  const t = ((x + 0.5) / STRING_W) * swags;
  const f = t - Math.floor(t);
  return 4 * f * (1 - f) * depth;
};
function wire(grid: ArtGrid, top: number, swags: number, depth: number, colour = WIRE, thick = 1): void {
  for (let x = 0; x < STRING_W; x += 1) grid.box(x, Math.round(top - sag(x, swags, depth)), 1, 1, thick, thick, colour);
  for (let i = 0; i <= swags; i += 1)
    grid.box(
      Math.min(STRING_W - 1, Math.max(0, (i * STRING_W) / swags - 1)),
      top - 1,
      0,
      i === 0 || i === swags ? 1 : 2,
      3,
      2,
      BRASS,
    );
}

function bulbString(colours: readonly Rgb[]): ArtGrid {
  const grid = wallGrid(STRING_W, 21, 5),
    top = 19;
  wire(grid, top, 2, 7);
  for (let i = 0; i < 10; i += 1) {
    const x = 5 + Math.round(i * 9.6),
      y = Math.round(top - sag(x, 2, 7)),
      colour = colours[i % colours.length]!;
    grid
      .box(x - 1, y - 2, 1, 2, 3, 2, INK)
      .softBox(
        x - 3,
        y - 9,
        0,
        6,
        7,
        5,
        2,
        (_x, _y, _z, u, v) => (u > 0 && u < 3 && v > 2 && v < 6 ? mixRgb(colour, WHITE, 0.7) : colour),
        ART_EFFECT.glow,
      );
  }
  return grid;
}

/** Big paper lanterns: wide, ribbed, with a gold cap above and below and a tassel. */
function lanternString(colours: readonly Rgb[]): ArtGrid {
  const grid = wallGrid(STRING_W, 34, 11),
    top = 32,
    gold = MUSTARD.colour,
    rx = 9;
  wire(grid, top, 1, 6);
  for (let i = 0; i < 4; i += 1) {
    const x = 12 + i * 24,
      y = Math.round(top - sag(x, 1, 6)) - 12,
      colour = colours[i % colours.length]!;
    grid
      .box(x - 1, y + 7, 1, 2, 6, 2, WIRE)
      .ball(
        x,
        y,
        5,
        rx,
        7.4,
        5,
        (bx, by) => {
          const fromMiddle = Math.abs(bx + 0.5 - x);
          if ((by - y + 42) % 4 === 0) return tone(colour, 0.8);
          return fromMiddle < 3 ? mixRgb(colour, BULB, 0.5) : fromMiddle < 6 ? mixRgb(colour, BULB, 0.2) : colour;
        },
        ART_EFFECT.glow,
      )
      .box(x - 4, y + 6, 2, 8, 2, 6, gold)
      .box(x - 4, y - 8, 2, 8, 2, 7, gold)
      .box(x - 1, y - 13, 6, 2, 5, 2, gold);
  }
  return grid;
}

const CURTAIN_W = 72,
  CURTAIN_H = 56;
/** Rows of lights in front of a sheer evening-blue cloth, which makes them bright on a wall of any colour. */
function lightCurtain(light: Rgb): ArtGrid {
  const grid = wallGrid(CURTAIN_W, CURTAIN_H, 4),
    cloth = rgb("#5b5596"),
    glow = mixRgb(cloth, light, 0.45);
  const hem = (u: number) => 1 + Math.round(Math.sin(((u % 12) / 12) * Math.PI) * 2);
  grid.shape(
    2,
    0,
    0,
    CURTAIN_W - 4,
    CURTAIN_H - 3,
    1,
    (u, v) => v >= 3 - hem(u),
    (_x, _y, _z, u) => (u % 12 > 9 ? tone(cloth, 0.8) : u % 12 < 3 ? tone(cloth, 1.12) : cloth),
  );
  grid.box(0, CURTAIN_H - 5, 0, CURTAIN_W, 3, 3, wood(rgb("#c98748"), 9, "x"));
  for (const x of [0, CURTAIN_W - 3]) grid.box(x, CURTAIN_H - 6, 0, 3, 6, 4, BRASS);
  for (let column = 0; column < 6; column += 1)
    for (let row = 0; row < 4; row += 1) {
      const x = 6 + column * 11,
        y = 5 + row * 12 + (column % 2) * 6;
      if (y > CURTAIN_H - 11) continue;
      grid
        .box(x, y, 1, 5, 5, 1, glow)
        .box(x + 1, y, 2, 3, 5, 1, light, ART_EFFECT.glow)
        .box(x, y + 1, 2, 5, 3, 1, light, ART_EFFECT.glow);
      grid.box(x + 2, y + 2, 3, 1, 2, 1, WHITE, ART_EFFECT.glow);
    }
  return grid;
}

/** Leaves with small lights between them. */
function leafLights(flowers: readonly Rgb[]): ArtGrid {
  const grid = wallGrid(STRING_W, 16, 6),
    top = 13;
  wire(grid, top, 2, 8, rgb("#5f7a44"), 2);
  for (let i = 0; i < 24; i += 1) {
    const x = 2 + i * 4,
      y = Math.round(top - sag(x, 2, 8));
    grid.ball(x, y, 2.4, 3.6, 2.6 + (i % 3) * 0.5, 2.4, foliage()).box(x - 1, y - 3 - (i % 3), 1, 2, 3, 2, foliage());
    if (i % 3 === 1)
      grid
        .box(x - 3, y - 1, 4, 6, 4, 1, flowers[(i >> 1) % flowers.length]!)
        .box(x - 2, y - 2, 4, 4, 6, 1, flowers[(i >> 1) % flowers.length]!)
        .box(x - 1, y, 5, 2, 2, 1, MUSTARD.colour);
    else if (i % 3 === 0) grid.box(x, y - 2, 4, 2, 2, 1, BULB, ART_EFFECT.glow);
  }
  return grid;
}

const METALS = [GOLD, BLACK, WHITEWOOD, colourFinish("copper", "copper", "ทองแดง", "#d98a62")] as const;
/** Sets of colours for one string; the swatch shows the leading one. */
type ColourSet = ReturnType<typeof colourFinish> & { set: readonly Rgb[] };
export const colourSet = (id: string, en: string, th: string, hexes: readonly string[]): ColourSet => ({
  ...colourFinish(id, en, th, hexes[0]!),
  set: hexes.map(rgb),
});
const BULB_SETS = [
  colourSet("warm", "warm white", "ขาวอุ่น", ["#ffe08a"]),
  colourSet("party", "colourful", "หลากสี", ["#ff8a78", "#ffd75e", "#7dffc0", "#8fd0ff", "#ff9fe0"]),
  colourSet("sunset", "sunset", "สียามเย็น", ["#ff9a5a", "#ff7f8f", "#ffd06a"]),
  colourSet("ocean", "sea", "สีทะเล", ["#6fd8ff", "#7dffd8", "#c0e8ff"]),
] as const;
const LANTERN_SETS = [
  colourSet("red", "red", "แดง", ["#f2604e"]),
  colourSet("party", "colourful", "หลากสี", ["#f58a6a", "#f5c35f", "#6fd0bc", "#f59fc0", "#a5a0f0"]),
  colourSet("pastel", "pastel", "พาสเทล", ["#ffc4d4", "#fff0c4", "#c4ecd8", "#d4d0ff"]),
] as const;
const FLOWER_SETS = [
  colourSet("rose", "roses", "กุหลาบ", ["#ec93a5", "#fff0f4", "#e8735f"]),
  colourSet("sun", "sunny", "เหลืองสดใส", ["#ffd75e", "#fff6dc", "#ffab5e"]),
  colourSet("lilac", "lilac", "ม่วงอ่อน", ["#c4a0ec", "#fff0ff", "#8fb0f5"]),
] as const;
const NEON_WORDS = ["neon", "sign", "light", "นีออน", "ป้ายไฟ"],
  LAMP_WORDS = ["lamp", "sconce", "light", "โคมไฟ", "ไฟผนัง"],
  STRING_WORDS = ["string lights", "garland", "fairy lights", "ไฟราว", "ไฟประดับ"];

export const LIGHT_MODELS: readonly ArtModelDef[] = [
  ...NEONS.map((neon) => ({ ...neon, ...fitted(neon.tubes) })).flatMap(({ id, name, search, w, h, tubes }) =>
    inFinishes(NEON_COLOURS, (finish) => ({
      model: `neon-${id}`,
      category: "lighting",
      name,
      search: [...NEON_WORDS, ...search],
      size: [w, h, NEON_DEPTH],
      wall: NEON_MIDDLE - Math.round(h / 2),
      light: { radiusM: 1.8, colour: finish.colour },
      build: () => neonSign(w, h, tubes, finish.colour),
    })),
  ),
  ...inFinishes(FABRICS, (finish) => ({
    model: "lamp-wall-shade",
    category: "lighting",
    name: { en: "Wall lamp with cloth shade", th: "โคมไฟผนังโป๊ะผ้า" },
    search: LAMP_WORDS,
    size: [SHADE_W, SHADE_H, SHADE_D],
    wall: 38,
    light: { radiusM: 2, colour: LAMP_LIGHT },
    build: () => shadeLamp(finish.colour),
  })),
  ...inFinishes(METALS, (finish) => ({
    model: "lamp-wall-globes",
    category: "lighting",
    name: { en: "Wall lamp with three globes", th: "โคมไฟผนังสามลูกแก้ว" },
    search: [...LAMP_WORDS, "globe", "bathroom", "ลูกแก้ว"],
    size: [GLOBES_W, GLOBES_H, GLOBES_D],
    wall: 48,
    light: { radiusM: 2.4, colour: LAMP_LIGHT },
    build: () => globeLamp(finish.colour),
  })),
  ...inFinishes([GOLD, BLACK, TEAL], (finish) => ({
    model: "lamp-wall-lantern",
    category: "lighting",
    name: { en: "Wall lantern", th: "โคมไฟตะเกียงติดผนัง" },
    search: [...LAMP_WORDS, "lantern", "outdoor", "ตะเกียง"],
    size: [LANTERN_W, LANTERN_H, LANTERN_D],
    wall: 32,
    light: { radiusM: 2.2, colour: LAMP_LIGHT },
    build: () => lanternLamp(finish.colour),
  })),
  ...inFinishes([BLACK, WHITEWOOD, CORAL, TEAL, MUSTARD], (finish) => ({
    model: "lamp-wall-updown",
    category: "lighting",
    name: { en: "Up and down wall light", th: "ไฟผนังส่องขึ้นลง" },
    search: [...LAMP_WORDS, "modern", "สมัยใหม่"],
    size: [UPDOWN_W, UPDOWN_H, 9],
    wall: 28,
    light: { radiusM: 1.8, colour: LAMP_LIGHT },
    build: () => upDownLamp(finish.colour),
  })),
  ...inFinishes([GOLD, BLACK, METALS[3]], (finish) => ({
    model: "lamp-wall-candles",
    category: "lighting",
    name: { en: "Candle holder for the wall", th: "เชิงเทียนติดผนัง" },
    search: [...LAMP_WORDS, "candle", "เทียน"],
    size: [CANDLES_W, CANDLES_H, 8],
    wall: 36,
    light: { radiusM: 1.8, colour: rgb("#ffcf7a") },
    build: () => candleSconce(finish.colour),
  })),
  ...inFinishes(METALS, (finish) => ({
    model: "lamp-picture",
    category: "lighting",
    name: { en: "Picture light", th: "ไฟส่องภาพ" },
    search: [...LAMP_WORDS, "gallery", "แกลเลอรี"],
    size: [PICTURE_LAMP_W, PICTURE_LAMP_H, 9],
    wall: 62,
    light: { radiusM: 1.4, colour: LAMP_LIGHT },
    build: () => pictureLamp(finish.colour),
  })),
  single({
    model: "lamp-wall-moon",
    category: "lighting",
    name: { en: "Sleeping moon lamp", th: "โคมไฟพระจันทร์หลับ" },
    search: [...LAMP_WORDS, "night light", "kids", "พระจันทร์", "เด็ก"],
    size: [MOON_LAMP, MOON_LAMP, 5],
    wall: 36,
    light: { radiusM: 1.8, colour: LAMP_LIGHT },
    build: moonLamp,
  }),
  ...inFinishes(BULB_SETS, (finish) => ({
    model: "wall-bulbs",
    category: "lighting",
    name: { en: "Light bulbs along the wall", th: "ไฟราวหลอดกลมติดผนัง" },
    search: STRING_WORDS,
    size: [STRING_W, 21, 5],
    wall: 54,
    light: { radiusM: 2, colour: finish.colour },
    build: () => bulbString(finish.set),
  })),
  ...inFinishes(LANTERN_SETS, (finish) => ({
    model: "wall-lanterns",
    category: "lighting",
    name: { en: "Paper lanterns along the wall", th: "ราวโคมกระดาษติดผนัง" },
    search: [...STRING_WORDS, "paper lantern", "festival", "โคมกระดาษ", "งานวัด"],
    size: [STRING_W, 34, 11],
    wall: 43,
    light: { radiusM: 2.2, colour: finish.colour },
    build: () => lanternString(finish.set),
  })),
  ...inFinishes(FLOWER_SETS, (finish) => ({
    model: "string-leaves",
    category: "lighting",
    name: { en: "Flower garland with lights", th: "พวงดอกไม้ประดับไฟ" },
    search: [...STRING_WORDS, "flowers", "leaves", "ดอกไม้"],
    size: [STRING_W, 16, 6],
    wall: 59,
    light: { radiusM: 1.6, colour: LAMP_LIGHT },
    build: () => leafLights(finish.set),
  })),
  ...inFinishes([BULB_SETS[0], NEON_COLOURS[0], NEON_COLOURS[2]], (finish) => ({
    model: "light-curtain",
    category: "lighting",
    name: { en: "Curtain of small lights", th: "ม่านไฟดวงเล็ก" },
    search: [...STRING_WORDS, "stars", "ม่านไฟ", "ดาว"],
    size: [CURTAIN_W, CURTAIN_H, 4],
    wall: 20,
    light: { radiusM: 2, colour: finish.colour },
    build: () => lightCurtain(finish.colour),
  })),
];
