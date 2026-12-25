import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, HONEY, INK, LAMP_LIGHT, METAL, MUSTARD, NAVY, OAK, PAPER, ROSE, TEAL, WALNUT, WOODS,
  noise, rgb, tone, wood,
} from "../materials.js";
import { pottedSprout } from "../smallThings.js";
import { HILLS, photoFrame, wicker } from "./loungeKeepsakes.js";
import { disc, lathe, modulo, steam, trimmed } from "./loungeParts.js";
import { frontPicture, oval } from "./workParts.js";

// Things that keep a room warm, cool, fresh or on time.

const BRASS = rgb("#f0c25a");
const SOOT = rgb("#3a2530");
const EMBER = rgb("#ff7a3c"), FLAME = rgb("#ffb13d"), FLAME_HEART = rgb("#fff0a0");
const FIRE_LIGHT = { radiusM: 2.6, colour: rgb("#ffb066") };

/** Bricks in bond: every second row is shifted by half a brick. */
const bricks = (colour: Rgb): ArtPaint => (x, y, z) => {
  const row = Math.floor(y / 5), along = x + z + (row % 2) * 4;
  if (modulo(y, 5) === 4 || modulo(along, 8) === 7) return tone(colour, 0.76);
  return tone(colour, 0.94 + noise(Math.floor(along / 8), row, 3) * 0.18);
};

const FLAMES: readonly (readonly [dx: number, height: number, width: number])[] = [
  [-7, 9, 5],
  [-2, 15, 6],
  [4, 12, 6],
  [8, 7, 4],
];
/** Tongues of fire over crossed logs: a red edge, a yellow body and a pale heart. */
function fire(art: ArtGrid, cx: number, y: number, z: number, size = 1): void {
  const glow = ART_EFFECT.glow, bark = WALNUT.colour, reach = Math.round(10 * size);
  art.bar(cx - reach, y, z + 3, cx + reach, y + 1, z + 1, 3, bark)
    .bar(cx - reach + 2, y + 1, z, cx + reach - 1, y, z + 4, 3, tone(bark, 0.84));
  art.box(cx - 5, y, z + 1, 10, 2, 4, EMBER, glow);
  for (const [dx, height, width] of FLAMES) {
    const h = Math.round(height * size), left = Math.round(cx + dx * size - width / 2);
    for (let v = 0; v < h; v += 1) {
      const w = Math.max(1, Math.round(width * Math.sin(Math.min(1, 0.45 + v / h) * Math.PI)));
      const x = left + Math.floor((width - w) / 2) + (v > h / 2 ? 1 : 0);
      art.box(x, y + 2 + v, z + 1, w, 1, 2, EMBER, glow);
      if (w > 1 && v < h - 2) art.box(x + (w > 2 ? 1 : 0), y + 2 + v, z + 2, Math.max(1, w - 2), 1, 2, FLAME, glow);
      if (w > 3 && v < h * 0.45) art.box(x + 2, y + 2 + v, z + 3, w - 4, 1, 2, FLAME_HEART, glow);
    }
  }
}

const candle = (art: ArtGrid, x: number, y: number, z: number, h: number, wax: Rgb = CREAM.colour) =>
  art.box(x, y, z, 3, h, 3, (_x, _y, _z, u, v) => (v === h - 1 ? tone(wax, 1.2) : u === 0 ? tone(wax, 1.1) : wax))
    .box(x + 1, y + h, z + 1, 1, 2, 1, FLAME, ART_EFFECT.glow)
    .box(x + 1, y + h + 1, z + 1, 1, 1, 1, FLAME_HEART, ART_EFFECT.glow);

/** Brick fireplace with a wooden mantel and everything one puts on it. */
const MANTEL = 44;
function fireplace(brick: Rgb): ArtGrid {
  const w = 72, depth = 27, art = new ArtGrid(w, MANTEL + 23, depth), body = 18, wall = bricks(brick);
  // Hearth stone in front, chimney breast, and the hole for the fire with its round arch.
  art.box(0, 0, 0, w, 2, depth, (x, _y, z) => (modulo(x, 12) === 0 || z === 12 ? tone(brick, 0.7) : tone(brick, 0.9)));
  art.box(3, 2, 0, w - 6, MANTEL - 6, body, wall).box(1, MANTEL - 5, 0, w - 2, 2, body + 2, tone(brick, 1.12));
  art.shape(18, 2, 3, 36, 27, body, (u, v) => v < 18 || Math.hypot(u - 17.5, (v - 18) * 1.9) < 18, null);
  art.box(
    18, 2, 2, 36, 27, 1,
    (x, y) => tone(SOOT, modulo(y, 5) === 4 || modulo(x + (Math.floor(y / 5) % 2) * 4, 8) === 7 ? 0.8 : 1.1),
  )
    .box(18, 1, 3, 36, 1, body - 3, tone(SOOT, 0.9));
  // The arch of upright stones around the hole.
  art.shape(14, 2, body, 44, 32, 1, (u, v) => {
    const r = Math.hypot(u - 21.5, Math.max(0, (v - 18) * 1.62)), hole = Math.hypot(u - 21.5, (v - 18) * 1.9) < 18 || v < 18;
    return r < 22 && !(hole && Math.abs(u - 21.5) < 18 && (v < 18 || Math.hypot(u - 21.5, (v - 18) * 1.9) < 18));
  }, (_x, _y, _z, u, v) =>
    (v < 18 ? (v % 6 === 5 ? tone(CREAM.colour, 0.76) : tone(CREAM.colour, 0.94))
      : modulo(Math.floor(Math.atan2(v - 18, u - 21.5) * 9), 3) === 0 ? tone(CREAM.colour, 0.76)
      : tone(CREAM.colour, 0.94)));
  fire(art, 36, 2, 9);
  for (const x of [22, 47]) art.box(x, 2, 15, 2, 8, 2, INK).ball(x + 1, 11, 16, 1.8, 1.8, 1.8, BRASS);
  art.box(23, 5, 16, 25, 1, 1, INK);
  // Mantel with things on it; a scarf of leaves hangs along its edge.
  art.box(0, MANTEL - 3, 0, w, 3, body + 4, wood(HONEY.colour, 8));
  art.add(photoFrame(WALNUT.colour, HILLS), 27, MANTEL, 5);
  candle(art, 8, MANTEL, 9, 9); candle(art, 13, MANTEL, 11, 6, CORAL.colour); candle(art, 17, MANTEL, 8, 11);
  art.add(pottedSprout(TEAL.colour, 1), 50, MANTEL, 6)
    .box(62, MANTEL, 7, 3, 9, 8, NAVY.colour)
    .box(65, MANTEL, 8, 3, 8, 7, ROSE.colour);
  // Tools on the left and a basket of logs on the right.
  art.box(5, 2, 20, 5, 1, 5, INK).box(7, 3, 22, 1, 17, 1, INK).box(6, 18, 22, 3, 2, 1, BRASS).box(5, 5, 23, 2, 5, 2, METAL);
  art.box(57, 2, 19, 13, 7, 8, wicker());
  for (const [x, y] of [[58, 7], [62, 8], [66, 7], [60, 10], [64, 11]] as const) {
    art.box(
      x, y, 19, 4, 3, 7,
      (_x, _y, _z, u, v, t) =>
        (t === 6 && u > 0 && u < 3 && v === 1 ? tone(OAK.colour, 1.2) : t === 6 ? OAK.colour : WALNUT.colour),
    );
  }
  return art;
}

/** Cast-iron stove with a window; the kettle on top is always ready. */
function woodStove(enamel: Rgb): ArtGrid {
  const w = 34, depth = 30, top = 32, art = new ArtGrid(w + 2, 78, depth), iron = tone(INK, 1.1);
  art.roundTop(
    0, 0, 0, w + 2, 1, depth, 3,
    (x, _y, z) => (modulo(x, 8) === 0 || modulo(z, 8) === 0 ? tone(CREAM.colour, 0.8) : CREAM.colour),
  );
  for (const x of [5, w - 6]) for (const z of [4, depth - 9]) art.box(x, 1, z, 3, 5, 3, iron);
  art.softBox(
    3, 5, 2, w - 4, top - 7, depth - 7, 2,
    (_x, _y, _z, u, v) => (v === 6 || v === top - 11 ? tone(enamel, 0.76) : u < 2 ? tone(enamel, 1.1) : enamel),
  );
  art.roundTop(1, top - 3, 0, w, 3, depth - 3, 2, iron)
    .box(6, 6, depth - 5, w - 10, 4, 1, tone(enamel, 0.84))
    .box(16, 7, depth - 4, 4, 2, 1, BRASS);
  // The window with the fire behind it.
  art.softBox(6, 12, depth - 5, w - 10, 15, 2, 1, iron);
  art.box(8, 14, depth - 4, w - 14, 11, 2, (_x, _y, _z, u, v) => {
    const flame = 3 + Math.abs(Math.sin(u * 0.75)) * 6.5;
    return v < 1 ? EMBER : v < flame * 0.5 ? FLAME_HEART : v < flame ? FLAME : v < flame + 1.6 ? EMBER : rgb("#6b2f3a");
  }, ART_EFFECT.glow).box(17, 14, depth - 3, 1, 11, 1, iron).box(29, 17, depth - 4, 2, 5, 2, BRASS);
  // Pipe with a ring, and the kettle.
  art.cylinder(24, top, 8, 3.6, 46, (_x, y) => (y === top + 8 || y === top + 24 || y === top + 25 ? tone(METAL, 0.9) : iron))
    .cylinder(24, top, 8, 4.8, 2, tone(INK, 1.2));
  lathe(
    art, 11, top, 14, [4.4, 5.2, 5.6, 5.6, 5.2, 4.4, 3.4],
    (x, y) => (y === top + 1 ? PAPER : x < 9 ? tone(CORAL.colour, 1.16) : CORAL.colour),
  );
  art.box(10, top + 7, 13, 2, 2, 2, INK)
    .bar(15, top + 2, 14, 18, top + 6, 14, 2, CORAL.colour)
    .box(6, top + 9, 13, 10, 1, 2, INK)
    .box(6, top + 6, 13, 1, 3, 2, INK)
    .box(15, top + 6, 13, 1, 3, 2, INK);
  return steam(art, 18, top + 9, 14, 7);
}

const LOG = { halfWidth: 4, halfHeight: 5.2, step: 8.4, length: 5 } as const;
/** Low basket with a pile of logs whose cut ends look at the viewer. */
function logBasket(colour: Rgb): ArtGrid {
  const w = 38, depth = 15, art = new ArtGrid(w, 38, depth), birch = rgb("#f4ecdf");
  art.roundTop(0, 0, 0, w, 7, depth, 3, wicker(colour)).roundTop(0, 7, 0, w, 2, depth, 3, tone(colour, 1.2))
    .box(3, 5, 3, w - 6, 4, depth - 6, tone(colour, 0.5));
  // A pyramid of logs; each row lies in the gaps of the row below.
  for (let row = 0; row < 3; row += 1) for (let i = 0; i < 4 - row; i += 1) {
    const bark = row === 1 && i === 1 ? birch : (row + i) % 2 ? WALNUT.colour : tone(WALNUT.colour, 0.8);
    log(art, w / 2 + (i - (3 - row) / 2) * LOG.step, 12 + row * 8.4, depth - 4 - row, bark);
  }
  for (const x of [0, w - 3]) art.box(x, 9, 4, 3, 5, 2, tone(colour, 0.8)).box(x, 9, 10, 3, 5, 2, tone(colour, 0.8))
    .box(x, 13, 4, 3, 2, 8, tone(colour, 0.95));
  return art;
}
/** One log along z. Its front end is pale wood with one year ring; it is higher than wide, because height is seen shortened. */
function log(art: ArtGrid, cx: number, cy: number, front: number, bark: Rgb): void {
  const left = Math.floor(cx - LOG.halfWidth), low = Math.floor(cy - LOG.halfHeight), wood = rgb("#f0c98c");
  const reach = (u: number, v: number) => Math.hypot((left + u + 0.5 - cx) / LOG.halfWidth,
    (low + v + 0.5 - cy) / LOG.halfHeight);
  art.shape(left, low, front - LOG.length, 10, 12, LOG.length + 1, (u, v) => reach(u, v) <= 1, (_x, _y, z, u, v) => {
    if (z < front && z > front - LOG.length) return (z + u) % 6 === 0 ? tone(bark, 0.8) : bark;
    const r = reach(u, v);
    return r > 0.78 ? bark : r > 0.5 ? tone(wood, 1.12) : r > 0.28 ? tone(wood, 0.9) : tone(wood, 1.12);
  });
}

/** Old enamel fan: four pale blades before a dark disc, a thin guard, a foot with buttons. */
function standingFan(colour: Rgb): ArtGrid {
  const w = 32, h = 66, cx = 16, cy = h - 19.5, z = 6, art = new ArtGrid(w, h, 18), dark = tone(colour, 0.4);
  oval(oval(art, cx, 0, 9, 11, 7.6, 2, tone(colour, 0.84)), cx, 2, 9, 9, 6, 2, colour);
  art.box(cx - 2, 4, 6, 4, 26, 4, (x) => tone(METAL, x < cx ? 1.2 : 0.95)).box(cx - 3, 20, 5, 6, 4, 6, tone(colour, 0.9));
  [CORAL.colour, PAPER, MUSTARD.colour].forEach((button, i) => art.box(cx - 6 + i * 5, 4, 11, 3, 1, 2, button === colour
    ? NAVY.colour : button));
  art.softBox(cx - 4, cy - 5, 0, 8, 10, z, 2, colour).box(cx - 3, 28, 3, 6, 8, 4, tone(colour, 0.9));
  /** The disc is higher than wide, so that it looks round from above. */
  const far = (u: number, v: number) => Math.hypot(u + 0.5 - cx, (v + 0.5 - cy) * 0.8);
  const turn = (u: number, v: number) => Math.sin(Math.atan2((v + 0.5 - cy) * 0.8, u + 0.5 - cx) * 4 + far(u, v) * 0.1);
  art.shape(0, 0, z, w, h, 1, (u, v) => far(u, v) < 14, dark)
    .shape(0, 0, z + 1, w, h, 2, (u, v) => far(u, v) < 12.8 && turn(u, v) > -0.3,
      (_x, _y, _z, u, v) => (turn(u, v) > 0.5 ? tone(PAPER, 1.3) : rgb("#ffedc9")))
    .shape(0, 0, z + 1, w, h, 3, (u, v) => far(u, v) <= 15.4 && far(u, v) > 13.6, tone(colour, 1.1))
    .shape(0, 0, z + 3, w, h, 2, (u, v) => far(u, v) < 3.4, (_x, _y, _z, u, v) => (far(u, v) < 1.8 ? tone(colour, 1.2) : PAPER));
  return art;
}

/** Radiator on wheels: four broad ribs with a red-hot glow between them, one pair of mittens dries on a rail at its side. */
function heater(colour: Rgb): ArtGrid {
  const h = 36, art = new ArtGrid(54, h, 18), hot = rgb("#ff7a2e"), wide = 6;
  for (const x of [2, 29]) art.box(x, 0, 1, 5, 4, 16, tone(INK, 1.1));
  art.box(2, 6, 5, 27, 26, 7, (_x, y) => (y > 10 && y < 27 ? rgb("#ffb347") : hot), ART_EFFECT.glow);
  for (let i = 0; i < 4; i += 1) art.softBox(i * (wide + 1), 4, 2, wide, 31, 13, 2, (_x, _y, _z, u, v) =>
    (v < 2 || v > 28 ? tone(colour, 0.84) : u === 0 ? tone(colour, 1.24) : u > wide - 3 ? tone(colour, 0.8) : colour));
  art.softBox(29, 3, 1, 9, 31, 15, 2, tone(colour, 0.9));
  disc(art, 33.5, 25, 16, 3.4, PAPER).box(33, 25, 16, 1, 4, 1, INK).box(32, 14, 16, 3, 3, 1, EMBER, ART_EFFECT.glow);
  art.box(38, 30, 10, 16, 2, 2, tone(METAL, 1.2));
  mitten(art, 39, 12, 11, CORAL.colour);
  return mitten(art, 47, 12, 11, CORAL.colour);
}
/** A hanging mitten: light cuff above, round finger end below, the thumb to the right. */
function mitten(art: ArtGrid, x: number, y: number, z: number, tint: Rgb): ArtGrid {
  return art.softBox(x, y, z, 5, 14, 4, 2, tint).box(x, y + 12, z, 5, 6, 4, CREAM.colour)
    .softBox(x + 4, y + 4, z, 3, 6, 4, 1, tone(tint, 0.86));
}

const FRESH_LEAF = ["....lll", "..lllll", ".lllwll", ".llwlll", ".lwlll.", "lwll...", "w......"];
/** White tower with a broad air grille in front, a display with a green leaf, and fresh air that streams out of its top. */
function airPurifier(colour: Rgb): ArtGrid {
  const w = 26, h = 40, d = 16, art = new ArtGrid(w, h + 16, d), shell = rgb("#fbf4e8"), slot = tone(colour, 0.5);
  art.box(2, 0, 2, w - 4, 2, d - 4, INK).softBox(0, 1, 0, w, h - 1, d - 1, 3, shell);
  art.box(3, 4, d - 2, w - 6, 18, 1, (_x, y) => ((y - 4) % 4 < 2 ? tone(colour, 1.1) : slot));
  art.box(5, 25, d - 2, w - 10, 13, 1, rgb("#1f3b4d"));
  frontPicture(art, FRESH_LEAF, { l: rgb("#7ff08a"), w: rgb("#1f3b4d") }, 10, 27, d - 2, ART_EFFECT.glow);
  art.box(5, h - 1, 3, w - 10, 1, d - 8, (x) => (x % 3 === 0 ? tone(shell, 0.8) : slot));
  for (const x of [5, 12, 19]) for (let v = 0; v < 15; v += 1) {
    art.box(x + [0, 1, 1, 0, -1, -1][Math.floor(v / 2) % 6]!, h + v, 6, 2, 1, 2, rgb("#8fe0f5"), ART_EFFECT.steam);
  }
  return art;
}

/** Longcase clock: moon on the dial, brass pendulum behind the door. */
function floorClock(colour: Rgb): ArtGrid {
  const w = 30;
  const h = 82;
  const depth = 18;
  const art = new ArtGrid(w, h, depth);
  const light = tone(colour, 1.1);
  const dark = tone(colour, 0.76);
  const board = wood(colour, 9, "y");
  const front = 14;
  art.box(1, 0, 0, w - 2, 3, depth - 1, dark)
    .box(2, 3, 0, w - 4, 17, front + 1, board)
    .box(6, 6, front + 1, w - 12, 11, 1, light)
    .box(8, 8, front + 2, w - 16, 7, 1, tone(colour, 0.94))
    .box(1, 19, 0, w - 2, 2, depth - 1, light);
  art.box(5, 21, 0, w - 10, 29, front, board)
    .box(8, 24, 8, w - 16, 23, front, null)
    .box(8, 24, 7, w - 16, 23, 1, tone(colour, 0.5));
  // Pendulum and two weights hang behind the open door frame.
  art.box(14, 30, 10, 2, 17, 1, BRASS)
    .shape(11, 25, 10, 8, 8, 2, (u, v) =>
      Math.hypot(u - 3.5, v - 3.5) < 4, (_x, _y, _z, u, v) => (u < 3 && v > 3 ? LAMP_LIGHT : BRASS));
  for (const x of [9, 19]) art.box(x, 35 + (x === 9 ? 3 : 0), 10, 2, 7, 2, tone(BRASS, 0.84));
  for (const x of [7, w - 9]) art.box(x, 23, front, 2, 25, 1, light);
  art.box(7, 22, front, w - 14, 2, 1, light).box(7, 47, front, w - 14, 2, 1, light).box(20, 35, front + 1, 2, 3, 1, BRASS);
  // The head with the dial.
  art.box(2, 50, 0, w - 4, 25, front + 2, board)
    .box(1, 49, 0, w - 2, 2, depth - 1, light)
    .box(1, 73, 0, w - 2, 2, depth - 1, light);
  art.shape(4, 51, front + 2, 22, 22, 1, (u, v) => Math.hypot(u - 10.5, v - 10.5) < 11, (_x, _y, _z, u, v) => {
    const dx = u - 10.5, dy = v - 10.5, r = Math.hypot(dx, dy);
    if (r > 9.4) return BRASS;
    if ((Math.abs(dx) < 1 && dy > -1 && dy < 7) || (dx > -1 && dx < 5 && Math.abs(dy - dx * 0.5) < 1)) return INK;
    if (r > 6.8 && r < 9 && (Math.abs(dx) < 1 || Math.abs(dy) < 1)) return CORAL.colour;
    return (dx + 3) ** 2 + (dy + 4) ** 2 < 5 ? MUSTARD.colour : CREAM.colour;
  });
  art.shape(3, 75, 2, w - 6, 5, front, (u, v) => v < 5 - Math.abs(u - (w - 7) / 2) * 0.36, light);
  for (const [x, y] of [[3, 75], [w - 6, 75], [13, 79]] as const) {
    art.box(x, y, 6, 3, 2, 3, BRASS).box(x + 1, y + 2, 7, 1, 1, 1, BRASS);
  }
  return art;
}

const BRICKS = [
  {
    id: "brick",
    name: { en: "red brick", th: "อิฐแดง" },
    swatch: rgb("#c8674a"),
  }, { id: "sand", name: { en: "sandstone", th: "หินทราย" }, swatch: rgb("#e0b680") },
  {
    id: "white",
    name: { en: "white brick", th: "อิฐขาว" },
    swatch: rgb("#f0e6da"),
  }, {
    id: "slate",
    name: { en: "slate", th: "หินชนวน" },
    swatch: rgb("#7c88a6"),
  }, { id: "sage", name: { en: "sage green", th: "เขียวเสจ" }, swatch: rgb("#8fae84") },
] as const satisfies readonly ArtFinish[];
const ENAMELS = [CORAL, TEAL, MUSTARD, CREAM, NAVY, ROSE] as const;

type HomeModel = Pick<ArtModelDef, "model" | "name" | "size" | "search" | "light" | "small" | "solid">;
const home = (def: HomeModel, build: () => ArtGrid): Omit<ArtModelDef, "asset" | "finish"> =>
  ({ solid: true, ...def, category: "home", build: () => trimmed(build()) });

export const WARMTH_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(
    BRICKS,
    ({ swatch }) =>
      home(
        {
          model: "fireplace",
          name: { en: "Fireplace", th: "เตาผิง" },
          search: ["fire", "warm", "ไฟ", "อบอุ่น"],
          size: [72, 67, 27],
          light: FIRE_LIGHT,
        },
        () => fireplace(swatch),
      ),
  ),
  ...inFinishes(
    ENAMELS,
    ({ colour }) =>
      home(
        {
          model: "wood-stove",
          name: { en: "Wood stove with kettle", th: "เตาฟืนกับกาต้มน้ำ" },
          search: ["fire", "warm", "stove", "ไฟ", "กาน้ำ"],
          size: [36, 78, 30],
          light: FIRE_LIGHT,
        },
        () => woodStove(colour),
      ),
  ),
  ...inFinishes(
    [HONEY, WALNUT],
    ({ colour }) =>
      home(
        {
          model: "log-basket",
          name: { en: "Basket of logs", th: "ตะกร้าฟืน" },
          search: ["firewood", "wood", "ฟืน", "ไม้"],
          size: [38, 34, 15],
        },
        () => logBasket(colour),
      ),
  ),
  ...inFinishes(
    ENAMELS,
    ({ colour }) =>
      home(
        {
          model: "standing-fan",
          name: { en: "Electric fan", th: "พัดลมตั้งพื้น" },
          search: ["fan", "cool", "พัดลม", "เย็น"],
          size: [30, 66, 17],
        },
        () => standingFan(colour),
      ),
  ),
  ...inFinishes(
    [CREAM, TEAL, ROSE, NAVY],
    ({ colour }) =>
      home(
        {
          model: "heater",
          name: { en: "Heater with drying mittens", th: "ฮีตเตอร์กับถุงมือตากอยู่" },
          search: ["radiator", "warm", "เครื่องทำความร้อน", "อุ่น"],
          size: [54, 35, 16],
        },
        () => heater(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      home(
        {
          model: "air-purifier",
          name: { en: "Air purifier", th: "เครื่องฟอกอากาศ" },
          search: ["air", "clean", "อากาศ", "สะอาด"],
          size: [26, 55, 15],
        },
        () => airPurifier(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      home(
        {
          model: "floor-clock",
          name: { en: "Longcase clock", th: "นาฬิกาตั้งพื้น" },
          search: ["clock", "time", "pendulum", "เวลา", "ลูกตุ้ม"],
          size: [28, 82, 17],
        },
        () => floorClock(colour),
      ),
  ),
];
