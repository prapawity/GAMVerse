import type { LocalText } from "../artLibrary/artModelTypes.js";
import { artNoise as noise, hexRgb as rgb, mixRgb, toneRgb as tone, type Rgb } from "../voxelArt/artColour.js";

/** Colour of one art pixel (1/32 m), counted from the north-west corner of the map. */
export type GroundPaint = (x: number, y: number) => Rgb;

/**
 * How a floor meets what lies under it.
 * plain: a straight edge. bound: a sewn border. fringe: grass grows over the edge. shore: a stone rim around water.
 * raised: boards that stand a little above the ground.
 */
export type FloorEdge = "plain" | "bound" | "fringe" | "shore" | "raised";
/** What one sees of the ground where it ends above something lower. */
export type FloorSide = "turf" | "stone" | "boards" | "cloth";

export type FloorLook = {
  name: LocalText;
  /** Colour when the map names none. */
  colour: string;
  edge: FloorEdge;
  place: "indoor" | "outdoor";
  /** How far it lies above or below the ground around it, in cubes of 1/32 m: a path is trodden down, a deck stands up. */
  relief: number;
  side: FloorSide;
  /** People cannot walk on it. */
  blocks?: boolean;
  paint: (colour: Rgb) => GroundPaint;
};

const smoothStep = (t: number) => t * t * (3 - 2 * t);
/** Soft noise with hills `size` pixels apart. */
function hills(x: number, y: number, size: number, seed: number): number {
  const cx = Math.floor(x / size), cy = Math.floor(y / size), fx = smoothStep(x / size - cx), fy = smoothStep(y / size - cy);
  const north = noise(cx, cy, seed) * (1 - fx) + noise(cx + 1, cy, seed) * fx;
  const south = noise(cx, cy + 1, seed) * (1 - fx) + noise(cx + 1, cy + 1, seed) * fx;
  return north * (1 - fy) + south * fy;
}
/**
 * How far a pattern is drawn back toward the floor's own colour. People and furniture have to stand out at a glance, so
 * a floor says what it is made of without calling attention to every joint.
 */
const CALM = 0.5, CALM_MEADOW = 0.12, CALM_WATER = 0.1;
const calm = (paint: FloorLook["paint"], share: number): FloorLook["paint"] => (colour) => { const draw = paint(colour); return (x, y) => mixRgb(draw(x, y), colour, share); };

/** The colour in a few fixed strengths, so that painting a pixel is only a lookup. */
const shades = (colour: Rgb, from: number, to: number, count = 6) => Array.from({ length: count }, (_, i) => tone(colour, from + ((to - from) * i) / (count - 1)));
const pickShade = (list: readonly Rgb[], value: number) => list[Math.min(list.length - 1, Math.floor(value * list.length))]!;

function planks(colour: Rgb): GroundPaint {
  const BOARD = 9, LENGTH = 74, boards = shades(colour, 0.935, 1.065), joint = tone(colour, 0.84);
  const lit = boards.map((c) => tone(c, 1.05)), grain = boards.map((c) => tone(c, 0.95));
  return (x, y) => {
    const row = Math.floor(y / BOARD), shifted = x + Math.floor(noise(row, 1) * 90), along = shifted % LENGTH;
    if (y % BOARD === BOARD - 1 || along === 0) return joint;
    const value = noise(row, Math.floor(shifted / LENGTH));
    if (y % BOARD === 0) return pickShade(lit, value);
    return pickShade(noise(Math.floor(x / 11), y, 4) > 0.9 ? grain : boards, value);
  };
}

/** Boards three times as long as wide that meet at right angles in a zigzag. */
function herringbone(colour: Rgb): GroundPaint {
  const CELL = 8, LENGTH = 3, boards = shades(colour, 0.92, 1.08), joint = tone(colour, 0.8), lit = boards.map((c) => tone(c, 1.06));
  return (x, y) => {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), i = x % CELL, j = y % CELL;
    const step = (((cx - cy) % (LENGTH * 2)) + LENGTH * 2) % (LENGTH * 2), lying = step < LENGTH;
    const part = lying ? step : LENGTH * 2 - 1 - step, value = lying ? noise(cx - part, cy, 1) : noise(cx, cy - part, 2);
    const across = lying ? j : i, along = lying ? i : j;
    if (across === 0 || (along === 0 && part === 0)) return joint;
    return pickShade(across === 1 ? lit : boards, value);
  };
}

/** Squares of four short boards that change direction. */
function parquet(colour: Rgb): GroundPaint {
  const SQUARE = 32, BOARD = 8, boards = shades(colour, 0.92, 1.08), joint = tone(colour, 0.83);
  return (x, y) => {
    const cx = Math.floor(x / SQUARE), cy = Math.floor(y / SQUARE), i = x % SQUARE, j = y % SQUARE;
    const across = (cx + cy) % 2 ? i : j;
    return i === 0 || j === 0 || across % BOARD === 0 ? joint : pickShade(boards, noise(cx, cy, Math.floor(across / BOARD)));
  };
}

function carpet(colour: Rgb): GroundPaint {
  const TILE = 32, both = [tone(colour, 0.94), colour], line = both.map((c) => tone(c, 0.95)), light = both.map((c) => tone(c, 1.05)), dark = both.map((c) => tone(c, 0.96));
  return (x, y) => {
    const tile = (Math.floor(x / TILE) + Math.floor(y / TILE)) % 2;
    if (x % TILE === 0 || y % TILE === 0) return line[tile]!;
    return (x * 5 + y * 3) % 13 === 0 ? light[tile]! : (x + y * 2) % 9 === 0 ? dark[tile]! : both[tile]!;
  };
}

/** Deep soft carpet with small sewn crosses. */
function plush(colour: Rgb): GroundPaint {
  const pile = shades(colour, 0.955, 1.03, 4), cross = tone(colour, 1.14);
  return (x, y) => {
    const i = (x + (Math.floor(y / 16) % 2) * 8) % 16, j = y % 16;
    if ((i === 8 && j > 6 && j < 10) || (j === 8 && i > 6 && i < 10)) return cross;
    return pickShade(pile, noise(x >> 1, y >> 1));
  };
}

function squares(light: Rgb, dark: Rgb, size: number): GroundPaint {
  const both = [light, dark], joint = both.map((c) => tone(c, 0.88)), lit = both.map((c) => tone(c, 1.08)), worn = both.map((c) => tone(c, 0.96));
  return (x, y) => {
    const cx = Math.floor(x / size), cy = Math.floor(y / size), i = x % size, j = y % size, kind = (cx + cy) % 2;
    if (i === 0 || j === 0) return joint[kind]!;
    return i === 1 || j === 1 ? lit[kind]! : noise(cx, cy) > 0.85 ? worn[kind]! : both[kind]!;
  };
}

/** Polished floor with chips of other stone in it. */
function terrazzo(colour: Rgb): GroundPaint {
  const chips = [tone(colour, 0.84), tone(colour, 0.9), rgb("#d18a70"), rgb("#7fb0a6"), rgb("#bba272")], joint = tone(colour, 0.9);
  const SHAPES = [[1, 1, 3, 2], [2, 1, 2, 3], [0, 2, 4, 1], [1, 0, 2, 2], [3, 3, 1, 1], [1, 2, 3, 3]] as const;
  return (x, y) => {
    if (x % 64 === 0 || y % 64 === 0) return joint;
    const cx = Math.floor(x / 5), cy = Math.floor(y / 5), chip = noise(cx, cy, 5);
    if (chip > 0.5) return colour;
    const [left, top, width, height] = SHAPES[Math.floor(noise(cx, cy, 6) * SHAPES.length)]!, i = (x % 5) - left, j = (y % 5) - top;
    const cut = i === width - 1 && j === height - 1 && width + height > 4;
    return i >= 0 && j >= 0 && i < width && j < height && !cut ? chips[Math.floor(chip * 9.99)]! : colour;
  };
}

/** Large slabs with a soft vein. */
function slabs(colour: Rgb): GroundPaint {
  const SIZE = 40, faces = shades(colour, 0.95, 1.04), joint = tone(colour, 0.78), vein = tone(colour, 0.93), lit = tone(colour, 1.1);
  return (x, y) => {
    const row = Math.floor(y / SIZE), shifted = x + (row % 2) * (SIZE / 2), column = Math.floor(shifted / SIZE), i = shifted % SIZE, j = y % SIZE;
    if (i === 0 || j === 0) return joint;
    if (i === 1 || j === 1) return lit;
    return Math.abs(hills(x, y, 18, 7) - 0.5) < 0.018 ? vein : pickShade(faces, noise(column, row));
  };
}

function concrete(colour: Rgb): GroundPaint {
  const faces = shades(colour, 0.95, 1.03), joint = tone(colour, 0.84);
  return (x, y) => (x % 96 === 0 || y % 96 === 0 ? joint : noise(x, y, 9) > 0.985 ? joint : pickShade(faces, hills(x, y, 30, 8) * 0.8 + noise(x >> 1, y >> 1) * 0.2));
}

function deckBoards(colour: Rgb): GroundPaint {
  const BOARD = 10, LENGTH = 96, joint = tone(colour, 0.72), lit = tone(colour, 1.1), worn = tone(colour, 0.95), nail = tone(colour, 0.6);
  return (x, y) => {
    const board = Math.floor(x / BOARD), i = x % BOARD, along = (y + board * 37) % LENGTH;
    if (i === BOARD - 1 || along === 0) return joint;
    if (i === 0) return lit;
    return along === 3 && (i === 2 || i === 7) ? nail : noise(board, Math.floor(y / 13)) > 0.8 ? worn : colour;
  };
}

/** Steel plates with a raised tread, for spaceships and workshops. */
function plates(colour: Rgb): GroundPaint {
  const SIZE = 32, faces = shades(colour, 0.94, 1.02), joint = tone(colour, 0.68), lit = tone(colour, 1.1);
  return (x, y) => {
    const i = x % SIZE, j = y % SIZE;
    if (i === SIZE - 1 || j === SIZE - 1) return joint;
    if (i === 0 || j === 0) return lit;
    if (i > 2 && j > 2 && i < 29 && j < 29 && j % 6 === 3 && (i + (j % 12 === 3 ? 0 : 3)) % 6 < 2) return lit;
    return (i === 2 || i === 28) && (j === 2 || j === 28) ? joint : pickShade(faces, noise(Math.floor(x / SIZE), Math.floor(y / SIZE)));
  };
}

const FLOWERS = ["#ffffff", "#ffb3cf", "#c9b6ff", "#ffe27a"].map(rgb), FLOWER_HEART = rgb("#ffd257");
/** The mounds repeat after this many pixels (32 m), are worked out once in blocks of 2 × 2 pixels and then only looked up. */
const MOUND_REPEAT_PX = 1024, MOUND_BLOCKS = MOUND_REPEAT_PX / 2;
let moundLight: Uint8Array | null = null;
/** Soft mounds: 0 in the shade to 255 in the light, which falls from the north-west as on every model. */
function mounds(): Uint8Array {
  if (moundLight) return moundLight;
  const wrap = (value: number, period: number) => ((value % period) + period) % period;
  const heights = (size: number, seed: number) => {
    const period = MOUND_BLOCKS / size;
    return Float32Array.from({ length: MOUND_BLOCKS * MOUND_BLOCKS }, (_, at) => {
      const x = (at % MOUND_BLOCKS) / size, y = Math.floor(at / MOUND_BLOCKS) / size, cx = Math.floor(x), cy = Math.floor(y), fx = smoothStep(x - cx), fy = smoothStep(y - cy);
      const corner = (dx: number, dy: number) => noise(wrap(cx + dx, period), wrap(cy + dy, period), seed);
      return (corner(0, 0) * (1 - fx) + corner(1, 0) * fx) * (1 - fy) + (corner(0, 1) * (1 - fx) + corner(1, 1) * fx) * fy;
    });
  };
  const broad = heights(32, 2), small = heights(16, 3), light = new Uint8Array(MOUND_BLOCKS * MOUND_BLOCKS);
  const slope = (field: Float32Array, x: number, y: number, reach: number) =>
    field[wrap(y - reach, MOUND_BLOCKS) * MOUND_BLOCKS + wrap(x - reach, MOUND_BLOCKS)]! - field[wrap(y + reach, MOUND_BLOCKS) * MOUND_BLOCKS + wrap(x + reach, MOUND_BLOCKS)]!;
  for (let y = 0; y < MOUND_BLOCKS; y += 1) for (let x = 0; x < MOUND_BLOCKS; x += 1)
    light[y * MOUND_BLOCKS + x] = Math.max(0, Math.min(255, (0.5 - slope(broad, x, y, 6) * 0.75 - slope(small, x, y, 2) * 0.4) * 255));
  return (moundLight = light);
}
/** Meadow with mounds and tufts; `flowers` is the share of 25 cm fields with a flower. */
const meadow = (flowers: number) => (colour: Rgb): GroundPaint => {
  // The shade goes toward blue and the light toward yellow, as outdoors: that reads as height, not as dirt.
  const greens = [mixRgb(tone(colour, 0.82), 0x24705f, 0.16), tone(colour, 0.92), colour, mixRgb(tone(colour, 1.05), 0xd8dc5a, 0.1), mixRgb(tone(colour, 1.1), 0xe8e468, 0.18)];
  const blade = tone(colour, 0.62), bladeLit = mixRgb(tone(colour, 1.2), 0xf4f08a, 0.25), field = mounds();
  return (x, y) => {
    const light = field[((y & (MOUND_REPEAT_PX - 1)) >> 1) * MOUND_BLOCKS + ((x & (MOUND_REPEAT_PX - 1)) >> 1)]! / 255 + (((x + y) & 1) - 0.5) * 0.03, step = light < 0.24 ? 0 : light < 0.4 ? 1 : light < 0.62 ? 2 : light < 0.78 ? 3 : 4, green = greens[step]!;
    const cx = x >> 3, cy = y >> 3, i = x & 7, j = y & 7, value = noise(cx, cy, 8);
    // Tufts of three blades with their own small shadow, more of them where the ground is dark.
    if (value > (step < 2 ? 0.86 : 0.93)) {
      if ((i === 4 && j > 0 && j < 6) || (i === 2 && j > 2 && j < 6)) return bladeLit;
      if ((i === 3 && j > 2 && j < 6) || (i === 6 && j > 2 && j < 6) || (j === 6 && i > 2 && i < 8)) return blade;
      return green;
    }
    if (value >= flowers || i < 3 || i > 5 || j < 3 || j > 6) return green;
    if (j === 6) return i === 4 ? blade : green;
    return i === 4 && j === 4 ? FLOWER_HEART : i === 4 || j === 4 ? FLOWERS[(cx * 7 + cy * 3) % FLOWERS.length]! : green;
  };
};

function paving(colour: Rgb): GroundPaint {
  const WIDTH = 22, DEPTH = 14, faces = shades(colour, 0.92, 1.08), joint = tone(colour, 0.7), lit = faces.map((c) => tone(c, 1.1)), dark = faces.map((c) => tone(c, 0.86)), pit = faces.map((c) => tone(c, 0.92));
  return (x, y) => {
    const row = Math.floor(y / DEPTH), shifted = x + (row % 2) * 11, i = shifted % WIDTH, j = y % DEPTH;
    if (i < 1 || j < 1 || ((i === 1 || i === WIDTH - 1) && (j === 1 || j === DEPTH - 1))) return joint;
    const value = noise(row, Math.floor(shifted / WIDTH));
    return pickShade(j === 1 || i === 1 ? lit : j === DEPTH - 1 || i === WIDTH - 1 ? dark : noise(x, y, 6) > 0.95 ? pit : faces, value);
  };
}

/** Round stones of uneven size. */
function cobbles(colour: Rgb): GroundPaint {
  const CELL = 10, faces = shades(colour, 0.86, 1.08), joint = tone(colour, 0.66);
  return (x, y) => {
    let best = 99, second = 99, stone = 0;
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    for (let gy = cy - 1; gy <= cy + 1; gy += 1) for (let gx = cx - 1; gx <= cx + 1; gx += 1) {
      const dx = (gx + 0.25 + noise(gx, gy, 1) * 0.5) * CELL - x, dy = (gy + 0.25 + noise(gx, gy, 2) * 0.5) * CELL - y, distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < best) { second = best; best = distance; stone = noise(gx, gy, 3); } else if (distance < second) second = distance;
    }
    return second - best < 1.6 ? joint : pickShade(faces, stone * 0.75 + (best < 2.4 ? 0.24 : 0));
  };
}

/** Loose ground: gravel, sand and soil differ in how coarse and how strong the grains are. */
const loose = (grain: number, strength: number) => (colour: Rgb): GroundPaint => {
  const faces = shades(colour, 1 - strength, 1 + strength), soft = shades(colour, 1 - strength * 0.35, 1 + strength * 0.35, 4);
  return (x, y) => {
    const speck = noise(Math.floor(x / grain), Math.floor(y / grain), 5);
    return speck > 0.8 ? pickShade(faces, noise(Math.floor(x / grain), Math.floor(y / grain), 6)) : pickShade(soft, hills(x, y, 22, 4));
  };
};

function water(colour: Rgb): GroundPaint {
  const foam = mixRgb(colour, 0xf6feff, 0.75), light = mixRgb(colour, 0xd8f6ff, 0.4), dark = tone(colour, 0.86);
  return (x, y) => {
    const wave = Math.sin(x / 9 + Math.sin(y / 5) * 1.6) + Math.sin(y / 4);
    return wave > 1.55 ? foam : wave > 1 ? light : wave < -1.4 ? dark : colour;
  };
}

function asphalt(colour: Rgb): GroundPaint {
  const faces = shades(colour, 0.94, 1.04, 4), speck = tone(colour, 1.18);
  return (x, y) => (noise(x, y, 3) > 0.97 ? speck : pickShade(faces, hills(x, y, 26, 6)));
}

/** Tatami mats of 2 × 1 m with a dark cloth edge. */
function tatami(colour: Rgb): GroundPaint {
  const straw = shades(colour, 0.96, 1.05, 4), cloth = tone(colour, 0.55), clothLit = tone(colour, 0.66);
  return (x, y) => {
    const cx = Math.floor(x / 64), cy = Math.floor(y / 64), upright = (cx + cy) % 2 === 1, across = (upright ? x : y) % 32, along = upright ? y : x;
    if (across < 2 || across > 29) return along % 4 < 2 ? cloth : clothLit;
    return along % 64 === 0 ? clothLit : pickShade(straw, noise(Math.floor(along / 7), across));
  };
}

const RELIEF: Record<FloorEdge, number> = { plain: 0, bound: 1, fringe: -2, shore: -9, raised: 5 };
type LookExtras = { calm?: number; relief?: number; side?: FloorSide; blocks?: boolean };
function look(en: string, th: string, colour: string, edge: FloorEdge, place: FloorLook["place"], paint: FloorLook["paint"], { calm: share = CALM, relief = RELIEF[edge], side = "stone", blocks }: LookExtras = {}): FloorLook {
  return { name: { en, th }, colour, edge, place, relief, side, paint: calm(paint, share), ...(blocks ? { blocks } : {}) };
}

/** Every floor and ground a map can use. The ids are saved in maps: never rename one. */
export const FLOOR_LOOKS = {
  planks: look("Wooden boards", "พื้นไม้กระดาน", "#c48548", "plain", "indoor", planks),
  herringbone: look("Herringbone wood", "พื้นไม้ก้างปลา", "#ab6a38", "plain", "indoor", herringbone),
  parquet: look("Parquet", "พื้นปาร์เกต์", "#b67a42", "plain", "indoor", parquet),
  carpet: look("Carpet tiles", "พรมแผ่น", "#478a80", "plain", "indoor", carpet),
  plush: look("Soft carpet", "พรมนุ่ม", "#7c52a8", "bound", "indoor", plush, { side: "cloth" }),
  checker: look("Café squares", "พื้นตารางคาเฟ่", "#f0d2ae", "plain", "indoor", (c) => squares(c, rgb("#cf7352"), 16)),
  tiles: look("Small tiles", "กระเบื้องเล็ก", "#a9d3cc", "plain", "indoor", (c) => squares(c, tone(c, 0.94), 8)),
  slabs: look("Stone slabs", "แผ่นหิน", "#cbbda6", "plain", "indoor", slabs),
  terrazzo: look("Terrazzo", "หินขัด", "#d9cbb6", "plain", "indoor", terrazzo),
  concrete: look("Concrete", "คอนกรีต", "#9d9aa8", "plain", "indoor", concrete),
  tatami: look("Tatami mats", "เสื่อทาทามิ", "#b8b260", "plain", "indoor", tatami),
  plates: look("Ship plates", "แผ่นเหล็กยานอวกาศ", "#838e9e", "plain", "indoor", plates),
  grass: look("Grass", "สนามหญ้า", "#5fa648", "plain", "outdoor", meadow(0.03), { calm: CALM_MEADOW, side: "turf" }),
  flowers: look("Flower meadow", "ทุ่งดอกไม้", "#5fa648", "plain", "outdoor", meadow(0.24), { calm: CALM_MEADOW, side: "turf" }),
  paving: look("Paving stones", "ทางเดินปูหิน", "#cdb485", "fringe", "outdoor", paving),
  cobbles: look("Cobblestones", "ทางหินกรวดมน", "#978ea3", "fringe", "outdoor", cobbles),
  gravel: look("Gravel", "กรวด", "#b8a58b", "fringe", "outdoor", loose(2, 0.16)),
  sand: look("Sand", "ทราย", "#e2be74", "fringe", "outdoor", loose(1, 0.07), { side: "turf" }),
  soil: look("Garden soil", "ดินปลูกต้นไม้", "#69402c", "fringe", "outdoor", loose(3, 0.16), { relief: 2, side: "turf" }),
  deck: look("Garden deck", "ระเบียงไม้", "#a16136", "raised", "outdoor", deckBoards, { side: "boards" }),
  asphalt: look("Asphalt", "ถนนลาดยาง", "#4d4e64", "plain", "outdoor", asphalt, { relief: -3 }),
  water: look("Water", "น้ำ", "#3596cb", "shore", "outdoor", water, { calm: CALM_WATER, blocks: true }),
} as const satisfies Record<string, FloorLook>;
export type FloorLookId = keyof typeof FLOOR_LOOKS;
export const isFloorLook = (value: unknown): value is FloorLookId => typeof value === "string" && Object.hasOwn(FLOOR_LOOKS, value);
