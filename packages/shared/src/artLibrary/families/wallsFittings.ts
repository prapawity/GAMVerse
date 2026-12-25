import type { Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, type ArtGrid } from "../../voxelArt/artGrid.js";
import { inFinishes, single, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, INK, METAL, MUSTARD, PAPER, RUBBER, TEAL, WHITEWOOD, cloth, noise, rgb, tone,
} from "../materials.js";
import { BLACK, STEEL, WHITE, colourFinish, leafy, wallGrid } from "./wallsCommon.js";
import { Painting } from "./wallsPainting.js";

// Things a building needs on its walls: safety, air, switches, and panels that swallow noise.

const SAFETY_RED = rgb("#e8463c"),
  SAFETY_GREEN = rgb("#2fb56d");

/** Green box with a white cross, the sign that is free for everybody to use, and a handle on top. */
function firstAidBox(): ArtGrid {
  const grid = wallGrid(32, 29, 8),
    lidLine = 17;
  grid
    .softBox(0, 0, 0, 32, 25, 7, 2, (_x, _y, _z, u, v) =>
      v === lidLine ? tone(SAFETY_GREEN, 0.66) : u === 0 || v === 24 ? tone(SAFETY_GREEN, 1.15) : SAFETY_GREEN,
    )
    .box(13, 3, 7, 6, 18, 1, WHITE)
    .box(8, 9, 7, 16, 6, 1, WHITE);
  for (const x of [3, 26]) grid.box(x, lidLine - 2, 7, 3, 5, 1, STEEL);
  return grid.box(10, 25, 2, 3, 2, 3, WHITE).box(19, 25, 2, 3, 2, 3, WHITE).box(10, 27, 2, 12, 2, 3, WHITE);
}

function fireExtinguisher(): ArtGrid {
  const grid = wallGrid(22, 48, 12),
    c = 9;
  // The sign above it, then the bottle on its bracket.
  const sign = new Painting(14, 12, 35)
    .fill(SAFETY_RED)
    .stamp(3, 1, ["   #  ", "  ##  ", " ### #", " #### ", "######", "## ###", " #### "], { "#": WHITE });
  grid
    .box(2, 35, 0, 14, 12, 1, sign.paint())
    .box(1, 34, 0, 16, 1, 1, WHITE)
    .box(1, 47, 0, 16, 1, 1, WHITE)
    .box(1, 34, 0, 1, 14, 1, WHITE)
    .box(16, 34, 0, 1, 14, 1, WHITE);
  grid
    .box(c - 3, 6, 0, 6, 18, 2, METAL)
    .cylinder(c, 0, 6.5, 5.3, 24, (_x, y, _z, u) =>
      y === 0
        ? RUBBER
        : y > 8 && y < 17 && u > 1 && u < 9
          ? y === 13 || y === 11
            ? tone(PAPER, 0.8)
            : y === 15
              ? MUSTARD.colour
              : PAPER
          : u === 2
            ? tone(SAFETY_RED, 1.2)
            : SAFETY_RED,
    )
    .cylinder(c, 24, 6.5, 5.3, 3, SAFETY_RED, 0, 2.4);
  grid.box(c - 6, 18, 1, 2, 2, 6, METAL).box(c + 4, 18, 1, 2, 2, 6, METAL);
  grid
    .box(c - 2, 27, 5, 4, 3, 4, INK)
    .box(c - 2, 30, 4, 8, 2, 3, INK)
    .box(c - 1, 32, 4, 9, 1, 3, tone(INK, 1.25))
    .box(c - 2, 28, 9, 3, 3, 1, WHITE)
    .box(c - 1, 29, 9, 1, 1, 1, SAFETY_GREEN);
  return grid
    .bar(c - 2, 28, 6, c - 7, 26, 8, 2, RUBBER)
    .bar(c - 7, 26, 8, c - 7, 12, 9, 2, RUBBER)
    .box(c - 8, 6, 8, 3, 7, 3, RUBBER);
}

const RUNNER: readonly string[] = [
  "     ##   ",
  "     ##   ",
  "  ####    ",
  " # ###  # ",
  "   ## ##  ",
  "  ###     ",
  " ## ##    ",
  "##   ##   ",
  "      ##  ",
];
function exitSign(colour: Rgb): ArtGrid {
  const grid = wallGrid(48, 22, 6),
    face = new Painting(44, 17, 3),
    dark = tone(colour, 0.76);
  face
    .fill(WHITE)
    .rect(1, 1, 42, 15, colour)
    .rect(3, 2, 9, 13, WHITE)
    .stamp(4, 2, RUNNER, { "#": dark })
    .text(15, 4, "EXIT", WHITE);
  face.rect(33, 7, 7, 2, WHITE).polygon(
    [[37, 3], [42, 8], [37, 13]],
    WHITE,
  );
  grid
    .box(12, 20, 1, 3, 2, 3, METAL)
    .box(33, 20, 1, 3, 2, 3, METAL)
    .box(0, 1, 0, 48, 19, 5, (_x, _y, _z, u, v) => (v > 17 ? STEEL : u === 0 ? WHITE : tone(STEEL, 0.94)));
  return grid.box(2, 3, 5, 44, 16, 1, face.paint(), ART_EFFECT.glow).box(44, 0, 3, 2, 1, 2, rgb("#ffd75e"), ART_EFFECT.blink);
}

const AIR_W = 66;
function airConditioner(): ArtGrid {
  const grid = wallGrid(AIR_W, 30, 14),
    white = rgb("#fbf8f3"),
    y0 = 7;
  grid.softBox(0, y0, 0, AIR_W, 23, 12, 3, (_x, _y, _z, u, v) =>
    v === 7 ? tone(white, 0.82) : u < 2 ? tone(white, 0.94) : white,
  );
  grid.box(3, y0 + 21, 3, AIR_W - 6, 1, 7, (x) => (x % 3 === 0 ? tone(white, 0.7) : tone(white, 0.9)));
  grid
    .box(4, y0 + 1, 11, AIR_W - 8, 5, 1, INK)
    .box(4, y0, 11, AIR_W - 8, 2, 3, tone(white, 0.96))
    .box(4, y0 + 4, 11, AIR_W - 8, 1, 2, tone(white, 0.9));
  const display = new Painting(9, 9, y0 + 10).fill(rgb("#3b4668")).text(1, 1, "24", rgb("#9fe8ff"));
  grid
    .box(AIR_W - 15, y0 + 10, 12, 9, 9, 1, display.paint(), ART_EFFECT.glow)
    .box(AIR_W - 19, y0 + 13, 12, 2, 2, 1, rgb("#7dff9a"), ART_EFFECT.blink)
    .box(5, y0 + 12, 12, 6, 3, 1, TEAL.colour);
  // Two paper streamers show the wind.
  for (const [x, colour] of [[16, CORAL.colour], [46, TEAL.colour]] as const)
    grid.box(x, 4, 13, 3, 4, 1, colour).box(x + 1, 0, 13, 3, 5, 1, tone(colour, 1.2));
  return grid;
}

/** Air grille: broad slats with dark openings between them, painted flat so that no slat hides an opening. */
function airVent(colour: Rgb): ArtGrid {
  const grid = wallGrid(42, 30, 3);
  grid
    .softBox(0, 0, 0, 42, 30, 2, 1, (_x, _y, _z, u, v) => (u === 0 || v === 29 ? tone(colour, 1.15) : colour))
    .box(5, 5, 1, 32, 20, 1, (_x, _y, _z, _u, v) => (v % 7 < 3 ? RUBBER : v % 7 === 6 ? tone(colour, 1.2) : tone(colour, 0.86)));
  for (const [x, y] of [[1, 1], [38, 1], [1, 26], [38, 26]] as const)
    grid.box(x, y, 2, 3, 3, 1, tone(METAL, 0.8));
  return grid;
}

const SWITCH_W = 32,
  SWITCH_H = 28;
/** Two equal rockers. The left one is pressed in at the bottom and on, the right one is pressed in at the top and off. */
function switchPanel(colour: Rgb): ArtGrid {
  const grid = wallGrid(SWITCH_W, SWITCH_H, 6),
    [w, h, low] = [10, 18, 5];
  grid.softBox(0, 0, 0, SWITCH_W, SWITCH_H, 2, 2, (_x, _y, _z, u, v) =>
    v === SWITCH_H - 1 || u === 0 ? tone(colour, 1.12) : colour,
  );
  for (const [x, on] of [[4, true], [18, false]] as const) {
    grid.box(x - 1, low - 2, 1, w + 2, h + 3, 1, tone(colour, 0.36));
    // The half that stands out catches the light, the half that is pressed in lies in the shade.
    for (const [y, isOut] of [[low, !on], [low + h / 2, on]] as const)
      grid.box(x, y, 2, w, h / 2, isOut ? 2 : 1, tone(colour, isOut ? 1.24 : 0.76));
    grid.box(x + w / 2 - 1.5, 18, on ? 4 : 3, 3, 3, 1, on ? rgb("#35b85a") : tone(colour, 0.45), on ? ART_EFFECT.glow : 0);
  }
  return grid;
}

/** Round dial that sets the temperature. */
function thermostat(colour: Rgb): ArtGrid {
  const grid = wallGrid(22, 22, 5),
    c = 11,
    face = new Painting(22, 22);
  face
    .fill(rgb("#33304f"))
    .where(
      (x, y) => {
        const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
        return d < 8 && d > 6 && y > 6;
      },
      (x) => (x < 8 ? rgb("#6fd0ff") : x < 14 ? rgb("#ffd75e") : rgb("#ff8a5e")),
    )
    .text(8, 8, "24", WHITE);
  grid.shape(
    0,
    0,
    0,
    22,
    22,
    4,
    (u, v) => Math.hypot(u + 0.5 - c, v + 0.5 - c) < 11,
    (_x, _y, _z, u, v) => (v - u > 0 ? tone(colour, 1.12) : tone(colour, 0.9)),
  );
  return grid.shape(0, 0, 4, 22, 22, 1, (u, v) => Math.hypot(u + 0.5 - c, v + 0.5 - c) < 8.6, face.paint(), ART_EFFECT.glow);
}

/** Telephone from the hallway of a grandmother, with a dial and a curly cord. */
function wallPhone(colour: Rgb): ArtGrid {
  const grid = wallGrid(26, 38, 12),
    body = colour,
    dark = tone(colour, 0.82);
  grid.softBox(3, 6, 0, 20, 26, 6, 2, (_x, _y, _z, u, v) => (u === 0 || v === 25 ? tone(body, 1.14) : body));
  const dial = new Painting(16, 16);
  dial.disc(8, 8, 8, CREAM.colour).disc(8, 8, 3, tone(colour, 1.2));
  for (let i = 0; i < 10; i += 1) {
    const a = (i * Math.PI) / 5.6;
    dial.rect(7 + Math.cos(a) * 5.4, 7 + Math.sin(a) * 5.4, 2, 2, INK);
  }
  grid.shape(5, 8, 6, 16, 16, 1, (u, v) => Math.hypot(u - 7.5, v - 7.5) < 8, dial.paint());
  // The receiver lies across the top.
  grid
    .box(6, 30, 3, 3, 4, 4, METAL)
    .box(17, 30, 3, 3, 4, 4, METAL)
    .softBox(0, 33, 3, 26, 5, 6, 2, tone(body, 1.08))
    .softBox(0, 28, 3, 7, 8, 7, 2, dark)
    .softBox(19, 28, 3, 7, 8, 7, 2, dark);
  for (let y = 4; y < 28; y += 1) grid.box(1 + (y % 4 < 2 ? 0 : 1), y, 5, 1, 1, 2, INK);
  for (let x = 2; x < 13; x += 1) grid.box(x, 3 + (x % 4 < 2 ? 0 : 1), 5, 1, 1, 2, INK);
  return grid.box(12, 3, 3, 2, 4, 2, INK).box(10, 0, 0, 6, 3, 2, tone(colour, 0.7)).box(10, 3, 0, 6, 4, 2, tone(colour, 0.7));
}

/** Parcel shelf of the network: blinking router with three aerials. */
function router(): ArtGrid {
  const grid = wallGrid(34, 26, 8),
    shell = rgb("#fbf8f3");
  for (const [x, lean] of [[4, -2], [16, 0], [28, 2]] as const)
    grid.bar(x + 1, 10, 3, x + 1 + lean, 24, 3, 2, INK);
  grid.softBox(0, 2, 0, 34, 10, 7, 2, (_x, _y, _z, u, v) =>
    v > 7 && u % 3 === 0 ? tone(shell, 0.76) : v < 2 ? tone(TEAL.colour, 1) : shell,
  );
  for (let i = 0; i < 5; i += 1)
    grid.box(
      5 + i * 5,
      6,
      7,
      2,
      2,
      1,
      [rgb("#5fe08a"), rgb("#5fe08a"), rgb("#ffcf5f"), rgb("#5fe08a"), rgb("#6fd0ff")][i]!,
      i % 2 ? ART_EFFECT.blink : ART_EFFECT.glow,
    );
  return grid.box(26, 0, 2, 2, 3, 2, rgb("#5b9bff")).box(8, 0, 2, 2, 3, 2, INK);
}

// ---- acoustic panels

const PANEL_W = 76,
  PANEL_H = 48;
const shadesOf = (colour: Rgb): readonly Rgb[] => [
  colour,
  tone(colour, 1.2),
  tone(colour, 0.84),
  tone(colour, 1.36),
  CREAM.colour,
];

/** Felt six-sided tiles in several shades and thicknesses, some left out. */
function hexagonPanels(colour: Rgb): ArtGrid {
  const grid = wallGrid(PANEL_W, PANEL_H, 4),
    shades = shadesOf(colour),
    rx = 8.4,
    ry = 9.4;
  for (let column = 0; column < 6; column += 1)
    for (let row = 0; row < 3; row += 1) {
      if ((column === 0 && row === 2) || (column === 5 && row === 0) || (column === 3 && row === 2)) continue;
      const cx = 8.5 + column * 11.8,
        cy = 8.6 + row * 14.6 + (column % 2) * 7.3,
        kind = (column * 3 + row * 2) % 5;
      const inside = (u: number, v: number) => {
        const dx = Math.abs(u + 0.5 - cx),
          dy = Math.abs(v + 0.5 - cy);
        return dy < ry * 0.72 && dx < rx - dy * 0.56;
      };
      grid.shape(0, 0, 0, PANEL_W, PANEL_H, 2 + (kind % 3), inside, (_x, _y, _z, u, v) =>
        !inside(u, v + 1) || !inside(u - 1, v)
          ? tone(shades[kind]!, 1.12)
          : !inside(u, v - 1)
            ? tone(shades[kind]!, 0.84)
            : noise(u >> 1, v >> 1) > 0.88
              ? tone(shades[kind]!, 1.06)
              : shades[kind]!,
      );
    }
  return grid;
}

/** Soft waves of felt. */
function wavePanel(colour: Rgb): ArtGrid {
  const grid = wallGrid(PANEL_W, PANEL_H, 4),
    shades = shadesOf(colour);
  const band = (u: number, v: number) => Math.floor((v + Math.sin(u / 9) * 5 + 10) / 8);
  return grid.shape(
    0,
    0,
    0,
    PANEL_W,
    PANEL_H,
    4,
    (u, v, t) => t <= 1 + (((band(u - (u % 2), v) % 3) + 3) % 3),
    (_x, _y, _z, u, v) => {
      const b = band(u - (u % 2), v),
        shade = shades[((b % 5) + 5) % 5]!;
      return band(u - (u % 2), v + 1) !== b ? tone(shade, 1.14) : band(u - (u % 2), v - 1) !== b ? tone(shade, 0.86) : shade;
    },
  );
}

const SLATS_D = 10;
/** Broad upright slats over dark felt, every third one thicker, with a small shelf for a plant. */
function slatPanel(colour: Rgb): ArtGrid {
  const grid = wallGrid(PANEL_W, 60, SLATS_D);
  grid.box(0, 0, 0, PANEL_W, 60, 1, rgb("#40384f"));
  for (let i = 0; i * 7 < PANEL_W; i += 1) {
    const w = Math.min(5, PANEL_W - i * 7),
      thick = i % 3 === 1 ? 4 : 2,
      shade = i % 3 === 1 ? tone(colour, 1.08) : colour;
    grid.box(i * 7, 0, 1, w, 60, thick, (_x, _y, _z, u) =>
      u === 0 ? tone(shade, 1.2) : u === w - 1 ? tone(shade, 0.78) : shade,
    );
  }
  grid.box(42, 20, 3, 26, 3, SLATS_D - 3, (_x, _y, _z, _u, v) => tone(colour, v === 2 ? 1.2 : 0.76));
  grid
    .cylinder(60, 23, 7, 2.6, 6, CREAM.colour, 0, 3.4)
    .ball(60, 32, 6.4, 6, 5, 3.4, leafy(28, 36))
    .box(45, 23, 4, 3, 9, 5, CORAL.colour)
    .box(48, 23, 4, 3, 11, 5, MUSTARD.colour)
    .box(51, 23, 4, 3, 8, 5, TEAL.colour);
  return grid;
}

/** Square cushions, set like tiles with a button in each. */
function cushionPanel(colour: Rgb): ArtGrid {
  const grid = wallGrid(PANEL_W, 52, 4),
    size = 13,
    weave = cloth(colour);
  for (let column = 0; column < 6; column += 1)
    for (let row = 0; row < 4; row += 1) {
      const x = column * size - (column ? 1 : 0) + (column > 0 ? column * 0 : 0),
        light = (column + row) % 2 ? 1 : 1.12;
      grid.softBox(Math.min(PANEL_W - size + 1, x), row * size, 0, size, size, 4, 2, (px, py, pz, u, v) =>
        tone(
          typeof weave === "function" ? (weave(px, py, pz, u, v, 0) ?? colour) : colour,
          light * (v < 2 ? 0.86 : v > size - 3 ? 1.08 : 1),
        ),
      );
      grid.box(Math.min(PANEL_W - size + 1, x) + 5, row * size + 5, 3, 3, 3, 1, tone(colour, 0.7));
    }
  return grid;
}

const ACOUSTIC: readonly { id: string; name: LocalText; h: number; build: (colour: Rgb) => ArtGrid }[] = [
  { id: "hexagons", name: { en: "Sound panels, hexagons", th: "แผ่นซับเสียงหกเหลี่ยม" }, h: PANEL_H, build: hexagonPanels },
  { id: "waves", name: { en: "Sound panel, waves", th: "แผ่นซับเสียงลายคลื่น" }, h: PANEL_H, build: wavePanel },
  { id: "cushions", name: { en: "Sound panel, soft squares", th: "แผ่นซับเสียงบุนวม" }, h: 52, build: cushionPanel },
];

const SIGN_LIGHTS = [colourFinish("green", "green", "เขียว", "#2fb56d"), colourFinish("red", "red", "แดง", "#e8463c")] as const;
const PLATES = [WHITEWOOD, BLACK, colourFinish("brass", "brass", "ทองเหลือง", "#e0ad4e"), TEAL] as const;
const SLAT_WOODS = [
  colourFinish("oak", "oak", "ไม้โอ๊ก", "#d9a066"),
  colourFinish("walnut", "walnut", "ไม้วอลนัต", "#9a6545"),
  colourFinish("white", "white", "ขาว", "#f3eee6"),
] as const;
const SAFETY_WORDS = ["safety", "emergency", "ความปลอดภัย", "ฉุกเฉิน"];

export const FITTING_MODELS: readonly ArtModelDef[] = [
  single({
    model: "first-aid",
    category: "walls",
    name: { en: "First-aid box", th: "ตู้ปฐมพยาบาล" },
    search: [...SAFETY_WORDS, "medicine", "กล่องยา", "พยาบาล"],
    size: [32, 29, 8],
    wall: 36,
    build: firstAidBox,
  }),
  single({
    model: "fire-extinguisher",
    category: "walls",
    name: { en: "Fire extinguisher", th: "ถังดับเพลิง" },
    search: [...SAFETY_WORDS, "fire", "ไฟไหม้"],
    size: [22, 48, 12],
    wall: 10,
    build: fireExtinguisher,
  }),
  ...inFinishes(SIGN_LIGHTS, (finish) => ({
    model: "exit-sign",
    category: "walls",
    name: { en: "Exit sign", th: "ป้ายทางออก" },
    search: [...SAFETY_WORDS, "exit", "way out", "ทางหนีไฟ"],
    size: [48, 22, 6],
    wall: 56,
    light: { radiusM: 1.2, colour: finish.colour },
    build: () => exitSign(finish.colour),
  })),
  single({
    model: "air-conditioner",
    category: "walls",
    name: { en: "Air conditioner", th: "เครื่องปรับอากาศ" },
    search: ["aircon", "cooling", "แอร์"],
    size: [AIR_W, 30, 14],
    wall: 48,
    build: airConditioner,
  }),
  ...inFinishes(PLATES, (finish) => ({
    model: "air-vent",
    category: "walls",
    name: { en: "Air vent", th: "ช่องระบายอากาศ" },
    search: ["ventilation", "grille", "ช่องลม"],
    size: [42, 30, 3],
    wall: 48,
    build: () => airVent(finish.colour),
  })),
  ...inFinishes(PLATES, (finish) => ({
    model: "light-switch",
    category: "walls",
    name: { en: "Light switches", th: "แผงสวิตช์ไฟ" },
    search: ["switch", "สวิตช์"],
    size: [SWITCH_W, SWITCH_H, 6],
    wall: 30,
    build: () => switchPanel(finish.colour),
  })),
  ...inFinishes(PLATES, (finish) => ({
    model: "thermostat",
    category: "walls",
    name: { en: "Thermostat", th: "แผงปรับอุณหภูมิ" },
    search: ["temperature", "heating", "อุณหภูมิ"],
    size: [22, 22, 5],
    wall: 38,
    build: () => thermostat(finish.colour),
  })),
  ...inFinishes([CORAL, TEAL, MUSTARD, CREAM, BLACK], (finish) => ({
    model: "wall-phone",
    category: "walls",
    name: { en: "Old wall telephone", th: "โทรศัพท์ติดผนังย้อนยุค" },
    search: ["telephone", "retro", "โทรศัพท์"],
    size: [26, 38, 12],
    wall: 32,
    build: () => wallPhone(finish.colour),
  })),
  single({
    model: "wall-router",
    category: "office",
    name: { en: "Wi-Fi router for the wall", th: "เราเตอร์ไวไฟติดผนัง" },
    search: ["wifi", "internet", "network", "อินเทอร์เน็ต"],
    size: [34, 26, 8],
    wall: 50,
    build: router,
  }),
  ...ACOUSTIC.flatMap(({ id, name, h, build }) =>
    inFinishes(FABRICS, (finish) => ({
      model: `acoustic-${id}`,
      category: "walls",
      name,
      search: ["acoustic", "sound", "panel", "ซับเสียง", "กันเสียง"],
      size: [PANEL_W, h, 4],
      wall: 24,
      build: () => build(finish.colour),
    })),
  ),
  ...inFinishes(SLAT_WOODS, (finish) => ({
    model: "acoustic-slats",
    category: "walls",
    name: { en: "Sound panel, wooden slats", th: "แผ่นซับเสียงระแนงไม้" },
    search: ["acoustic", "slats", "ระแนง", "ซับเสียง"],
    size: [PANEL_W, 60, SLATS_D],
    wall: 16,
    build: () => slatPanel(finish.colour),
  })),
];
