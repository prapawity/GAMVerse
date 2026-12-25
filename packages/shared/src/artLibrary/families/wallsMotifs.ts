import type { Rgb } from "../../voxelArt/artColour.js";
import { INK, noise, rgb, tone } from "../materials.js";
import { LEAF_DARK, LEAF_LIGHT, LEAF_MID, LEAF_PALE, WHITE } from "./wallsCommon.js";
import { scattered, type Ink, type Painting, type Palette, type Point } from "./wallsPainting.js";

// Parts of landscapes and the landscapes themselves. Pictures, posters, tapestries and window views all use them.

export type Motif = (canvas: Painting) => void;

// ---- parts

export type Peak = readonly [x: number, height: number, slope: number];
type Rock = { lit: Rgb; shade: Rgb; snow?: Rgb; snowDepth?: number };

/** A mountain range: each peak is lit on its left side and may carry snow with a ragged lower edge. */
export function mountains(canvas: Painting, peaks: readonly Peak[], { lit, shade, snow, snowDepth = 6 }: Rock): void {
  canvas.where(
    (x, y) => peaks.some((peak) => y < surface(peak, x)),
    (x, y) => {
      const peak = peaks.reduce((best, other) => (surface(other, x) > surface(best, x) ? other : best));
      const sunny = x < peak[0] + (peak[1] - y) * 0.25 - noise(y >> 1, peak[0]) * 2;
      if (snow !== undefined && y > peak[1] - snowDepth + ((x * 5) % 3)) return sunny ? snow : tone(snow, 0.86);
      return sunny ? lit : shade;
    },
  );
}
const surface = ([px, height, slope]: Peak, x: number) => height - Math.abs(x - px) * slope;

export function cloud(canvas: Painting, x: number, y: number, size: number, colour: Rgb): void {
  const under = tone(colour, 0.9);
  const puffs: readonly Point[] = [[0, size * 0.45], [size, size * 0.8], [size * 1.9, size * 0.5]];
  puffs.forEach(([dx, r]) =>
    canvas.where(
      (px, py) => py >= y && (px + 0.5 - x - dx - size * 0.4) ** 2 + (py - y) ** 2 <= r * r,
      (_px, py) => (py === y ? under : colour),
    ),
  );
}

export function pine(canvas: Painting, x: number, y: number, height: number, colour: Rgb): void {
  for (let v = 0; v < height; v += 1) {
    const tier = (height - v) % 5,
      half = Math.floor((height - v) / 5) + Math.floor(tier / 2);
    canvas.rect(x - half, y + v, half * 2 + 1, 1, colour);
  }
}

/** Palm leaves as arcs: how far each reaches to the side, how high it rises and how far its tip hangs. */
const PALM_LEAVES: readonly (readonly [reach: number, rise: number, drop: number])[] = [
  [-9, 2.5, 4], [-7, 4, 0], [-4, 1, 6], [9, 2.5, 4], [7, 4, 0], [4, 1, 6],
];
export function palm(canvas: Painting, x: number, y: number, height: number, trunk: Rgb, leaf: Rgb): void {
  const top = y + height,
    cx = x + 3;
  canvas.path(
    [[x, y], [x + 1, y + height * 0.5], [cx, top]],
    trunk,
    2,
  );
  for (const [reach, rise, drop] of PALM_LEAVES)
    for (let t = 0; t <= 1; t += 0.08) {
      canvas.rect(cx + reach * t, top + rise * 4 * t * (1 - t) - drop * t * t, 1, t < 0.75 ? 2 : 1, leaf);
    }
}

export function birds(canvas: Painting, places: readonly Point[], colour: Rgb): void {
  places.forEach(([x, y]) =>
    canvas
      .dot(x - 2, y + 1, colour)
      .dot(x - 1, y + 1, colour)
      .dot(x, y, colour)
      .dot(x + 1, y + 1, colour)
      .dot(x + 2, y + 1, colour),
  );
}

/** Short bright dashes that make a flat area read as water. */
export function glints(canvas: Painting, x: number, y: number, w: number, h: number, colour: Rgb, seed = 0): void {
  for (let row = 0; row < h; row += 3)
    for (let i = 0; i < w; i += 1) {
      if (noise((i + row * 2) >> 2, row, seed) > 0.72) canvas.dot(x + i, y + row, colour);
    }
}

// ---- landscapes

export const sunsetMountains: Motif = (canvas) => {
  const { w, h } = canvas,
    lake = 7;
  canvas.bands(h, [[rgb("#7b5fb5"), 5], [rgb("#b868ae"), 5], [rgb("#ee7f8e"), 5], [rgb("#ffa877"), 5], [rgb("#ffd58c"), 20]]);
  canvas.disc(w * 0.62, 17, 7.5, rgb("#ffe6a0")).disc(w * 0.62, 17, 5.5, rgb("#fffbe0"));
  mountains(
    canvas,
    [[5, 18, 0.7], [w * 0.4, 19, 0.6], [w - 5, 20, 0.7]],
    { lit: rgb("#c987bd"), shade: rgb("#a56cae") },
  );
  mountains(
    canvas,
    [[w * 0.24, 23, 1.05], [w * 0.5, 14, 0.7], [w * 0.8, 18, 0.9]],
    { lit: rgb("#8a63ad"), shade: rgb("#5f468c"), snow: rgb("#ffe3d8") },
  );
  canvas.ridge((x) => 9 + Math.sin(x / 4) * 1.5, rgb("#44407c"));
  canvas.rect(0, 0, w, lake, rgb("#e88a90")).rect(0, 0, w, 3, rgb("#a565a5"));
  canvas.where((x, y) => y < lake && Math.abs(x - w * 0.62) < 6 - y * 0.4 && y % 2 === 0, rgb("#ffe6a0"));
  for (const [x, height] of [[2, 14], [7, 10], [11, 7], [w - 4, 13], [w - 9, 9]] as const)
    pine(canvas, x, 0, height, rgb("#2d2f5c"));
  birds(
    canvas,
    [[w * 0.45, h - 6], [w * 0.56, h - 4]],
    rgb("#5f468c"),
  );
};

export const seaAndSail: Motif = (canvas) => {
  const { w, h } = canvas,
    horizon = 12;
  canvas.bands(h, [[rgb("#6cc3ec"), 6], [rgb("#97d9f2"), 6], [rgb("#c9edf5"), 20]]);
  cloud(canvas, 2, h - 9, 5, WHITE);
  cloud(canvas, w - 13, h - 7, 4, WHITE);
  canvas.polygon(
    [[w - 12, horizon], [w - 8, horizon + 4], [w, horizon + 5], [w, horizon]],
    rgb("#6fb56b"),
  );
  canvas
    .rect(w - 6, horizon + 4, 3, 8, (_x, y) => (y % 4 < 2 ? rgb("#f2705e") : WHITE))
    .rect(w - 6, horizon + 12, 3, 2, rgb("#ffe27a"))
    .rect(w - 5, horizon + 14, 1, 1, INK);
  canvas
    .rect(0, 0, w, horizon, rgb("#3ba5c4"))
    .rect(0, 0, w, 4, rgb("#2b86ad"))
    .rect(0, horizon - 1, w, 1, rgb("#8fdbe4"));
  glints(canvas, 0, 1, w, horizon - 2, rgb("#a9ecee"));
  const mast = Math.round(w * 0.42),
    deck = 9;
  canvas
    .polygon(
      [[mast - 11, deck], [mast + 11, deck], [mast + 7, deck - 5], [mast - 8, deck - 5]],
      rgb("#a2543c"),
    )
    .rect(mast - 11, deck - 1, 22, 1, rgb("#ffd9a0"));
  canvas.rect(mast, deck, 1, 19, rgb("#6b4636"));
  canvas.polygon(
    [[mast + 1, deck + 2], [mast + 1, deck + 18], [mast + 11, deck + 2]],
    (_x, y) => ((y - deck) % 6 < 3 ? rgb("#ff7f66") : rgb("#fff3dc")),
  );
  canvas.polygon(
    [[mast - 1, deck + 2], [mast - 1, deck + 15], [mast - 9, deck + 2]],
    rgb("#fff8e8"),
  );
  canvas.rect(mast - 3, deck + 19, 3, 1, rgb("#ffd257")).rect(mast - 7, 2, 14, 1, rgb("#d6f5f0"));
  birds(
    canvas,
    [[w - 8, h - 14], [w - 13, h - 11]],
    rgb("#ffffff"),
  );
};

/** Houses side by side: `[left, width, height, colour]`. A share of their windows is lit. */
function skyline(
  canvas: Painting,
  ground: number,
  houses: readonly (readonly [number, number, number, Rgb])[],
  lights: readonly Rgb[],
  litShare: number,
): void {
  houses.forEach(([left, width, height, colour], house) => {
    canvas.rect(left, ground, width, height, (x) => (x === left ? tone(colour, 1.12) : colour));
    for (let v = 2; v < height - 2; v += 4)
      for (let u = 2; u < width - 1; u += 3) {
        const lit = noise(u, v, house) < litShare;
        canvas.rect(
          left + u,
          ground + v,
          1,
          2,
          lit ? lights[Math.floor(noise(u, v, house + 9) * lights.length)]! : tone(colour, 0.8),
        );
      }
  });
}

export const cityAtNight: Motif = (canvas) => {
  const { w, h } = canvas,
    quay = 7;
  canvas.bands(h, [[rgb("#3b3a86"), 6], [rgb("#5b4aa4"), 5], [rgb("#8f58b0"), 5], [rgb("#d0709f"), 4], [rgb("#f6a08a"), 20]]);
  canvas.rect(0, h - 11, w, 11, scattered(0.05, 3, [rgb("#fff6cf"), rgb("#c9d6ff")]));
  canvas.disc(w - 8, h - 6, 4.6, rgb("#fff0b8")).disc(w - 10, h - 5, 3.6, rgb("#5b4aa4"));
  const far = rgb("#8a5cae"),
    mid = rgb("#3d3f86"),
    near = rgb("#2c2d66"),
    lights = [rgb("#ffd76b"), rgb("#ffb35c"), rgb("#ffeeb0")];
  skyline(
    canvas,
    quay,
    [[0, 7, 11, far], [9, 6, 14, far], [18, 8, 10, far], [28, 5, 15, far], [40, 6, 12, far], [47, 7, 9, far]],
    [rgb("#ffc4d8")],
    0.4,
  );
  skyline(
    canvas,
    quay,
    [[3, 8, 8, mid], [12, 8, 15, near], [21, 8, 9, mid], [31, 9, 14, near], [42, 9, 8, mid]],
    lights,
    0.66,
  );
  canvas
    .rect(15, quay + 15, 1, 4, near)
    .dot(15, quay + 19, rgb("#ff6b7a"))
    .polygon(
      [[31, quay + 14], [35.5, quay + 18], [40, quay + 14]],
      near,
    );
  canvas.rect(0, 0, w, quay, rgb("#4a4f9e")).rect(0, quay - 1, w, 1, rgb("#24235a"));
  for (let x = 3; x < w; x += 4) canvas.rect(x, 1 + (x % 3), 2, 1, rgb("#d987a8")).rect(x, 3 - (x % 2), 1, 2, lights[x % 3]!);
};

export const moonAndClouds: Motif = (canvas) => {
  const { w, h } = canvas,
    cx = w * 0.5,
    cy = h * 0.56,
    r = w * 0.3;
  canvas.bands(h, [[rgb("#2b2c68"), (h * 0.3) | 0], [rgb("#3a4a94"), (h * 0.3) | 0], [rgb("#5a72bd"), h]]);
  canvas.fill(scattered(0.05, 8, [rgb("#fff6cf"), rgb("#ffd9ec")]));
  canvas
    .disc(cx, cy, r + 2.5, rgb("#6f82c9"))
    .disc(cx, cy, r, rgb("#ffe9a3"))
    .where((x, y) => Math.hypot(x - cx, y - cy) < r - 0.5 && Math.hypot(x - cx + 3, y - cy - 3) > r, rgb("#f5c972"));
  for (const [dx, dy, size] of [[-3, 3, 1.8], [3, 0, 1.4], [-1, -4, 1.3]] as const)
    canvas.disc(cx + dx, cy + dy, size, rgb("#f5cd7d"));
  cloud(canvas, w * 0.45, h * 0.32, 6, rgb("#ffd3e4"));
  cloud(canvas, -2, h * 0.2, 6.5, rgb("#e3b4e0"));
  cloud(canvas, w * 0.3, h * 0.02, 7, rgb("#b48fd6"));
  cloud(canvas, -5, -2, 6, rgb("#9478c8"));
  cloud(canvas, w * 0.75, -2, 6, rgb("#9478c8"));
};

const TEMPLE_GOLD = rgb("#ffc94d"),
  TEMPLE_ROOF = rgb("#ea6a3c"),
  TEMPLE_RIM = rgb("#2f9468");

/** One roof tier seen from the front: a steep gable with a green rim and golden horns at its corners. */
function templeGable(canvas: Painting, cx: number, base: number, half: number, height: number): void {
  canvas.where(
    (x, y) => y >= base && y < base + height && Math.abs(x - cx) <= half * (1 - (y - base) / height) ** 1.25 + 0.4,
    (x, y) => {
      const reach = half * (1 - (y - base) / height) ** 1.25 - Math.abs(x - cx);
      return reach < 1 ? TEMPLE_GOLD : reach < 2.6 ? TEMPLE_RIM : TEMPLE_ROOF;
    },
  );
  for (const side of [-1, 1])
    canvas.path(
      [[cx + side * half, base], [cx + side * (half + 2), base + 1], [cx + side * (half + 2), base + 3]],
      TEMPLE_GOLD,
    );
}

/** A golden bell-shaped stupa with its ringed spire. */
function stupa(canvas: Painting, cx: number, base: number, size: number): void {
  const gold = (x: number) => (x < cx - 1 ? rgb("#ffe08a") : x > cx + size * 0.3 ? rgb("#d98a3a") : TEMPLE_GOLD);
  for (let step = 0; step < 3; step += 1)
    canvas.rect(cx - size + step * 1.5, base + step * 2, (size - step * 1.5) * 2 + 1, 2, (x, y) =>
      y % 2 ? tone(gold(x), 0.85) : gold(x),
    );
  canvas.where(
    (x, y) =>
      y >= base + 6 &&
      y < base + 6 + size * 1.5 &&
      Math.abs(x - cx) <= size * 0.72 * Math.sqrt(Math.max(0, 1 - ((y - base - 6) / (size * 1.6)) ** 2)),
    gold,
  );
  const neck = base + 6 + Math.floor(size * 1.5);
  canvas.where(
    (x, y) => y >= neck && y < neck + size * 1.7 && Math.abs(x - cx) <= Math.max(0, 1.8 - (y - neck) * (1.8 / (size * 1.7))),
    (x, y) => (y % 2 ? TEMPLE_GOLD : tone(gold(x), 0.9)),
  );
}

export const templeAtDusk: Motif = (canvas) => {
  const { w, h } = canvas,
    ground = 6,
    cx = Math.round(w * 0.62);
  canvas.bands(h, [[rgb("#6a4f9f"), 6], [rgb("#a55ba4"), 6], [rgb("#e97a86"), 6], [rgb("#ffab78"), 6], [rgb("#ffd796"), 20]]);
  canvas.disc(w * 0.38, 15, 5, rgb("#fff0bd"));
  cloud(canvas, 2, h - 8, 4, rgb("#d884b2"));
  cloud(canvas, w - 9, h - 10, 4, rgb("#f3a0a0"));
  canvas.ridge((x) => ground + 3 + Math.sin(x / 3) * 1.4 + Math.sin(x / 7) * 1.5, rgb("#59407f"));
  stupa(canvas, Math.round(w * 0.22), ground, 6);
  const hall = 9;
  canvas.rect(cx - 9, ground, 19, hall, rgb("#fff1dc")).rect(cx - 9, ground, 19, 2, rgb("#d9a98c"));
  for (const x of [cx - 8, cx - 4, cx + 3, cx + 7]) canvas.rect(x, ground + 2, 2, hall - 2, TEMPLE_GOLD);
  canvas.rect(cx - 1, ground + 2, 3, 6, rgb("#a3364a")).dot(cx, ground + 4, TEMPLE_GOLD);
  templeGable(canvas, cx, ground + hall - 1, 13, 11);
  templeGable(canvas, cx, ground + hall + 3, 9, 11);
  templeGable(canvas, cx, ground + hall + 7, 5.5, 8);
  canvas.path(
    [[cx, ground + hall + 14], [cx, ground + hall + 18], [cx + 1, ground + hall + 19]],
    TEMPLE_GOLD,
  );
  canvas.rect(0, 0, w, ground, rgb("#6b4c93")).rect(0, ground - 1, w, 1, rgb("#4b3873"));
  canvas
    .where((x, y) => y < ground - 1 && y % 2 === 0 && Math.abs(x - cx) < 9 - y, rgb("#f08e6c"))
    .where((x, y) => y < ground - 1 && y % 2 === 1 && Math.abs(x - w * 0.22) < 5 - y * 0.6, TEMPLE_GOLD);
};

const ELEPHANT = rgb("#8f95c4");
/** An elephant that walks to the right. `size` 1 is about 24 pixels long. */
function elephant(canvas: Painting, x: number, y: number, size: number, colour = ELEPHANT): void {
  const s = (n: number) => n * size,
    dark = tone(colour, 0.82),
    light = tone(colour, 1.12);
  for (const dx of [2, 11]) canvas.rect(x + s(dx) + 2, y, Math.ceil(s(3)), s(7), dark);
  canvas.disc(x + s(9), y + s(10), s(9), colour, s(6.5));
  for (const dx of [2, 10])
    canvas.rect(x + s(dx), y, Math.ceil(s(4)), s(8), colour).rect(x + s(dx), y, Math.ceil(s(4)), 1, WHITE);
  canvas.disc(x + s(19), y + s(12.5), s(5), colour, s(5));
  canvas.path(
    [[x + s(22), y + s(11)], [x + s(24), y + s(6)], [x + s(24.5), y + s(3)], [x + s(27), y + s(2.5)]],
    colour,
    Math.max(2, Math.round(s(2.4))),
  );
  canvas.disc(x + s(15.5), y + s(12), s(4), dark, s(5)).disc(x + s(15), y + s(12.5), s(3.2), light, s(4.2));
  canvas.path(
    [[x + s(21), y + s(8)], [x + s(23.5), y + s(7.5)]],
    WHITE,
    size > 0.8 ? 2 : 1,
  );
  canvas.dot(x + s(20.5), y + s(13.5), INK).path(
    [[x, y + s(12)], [x - s(1.5), y + s(7)]],
    dark,
  );
}

export const elephants: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.bands(h, [[rgb("#f9a26c"), 6], [rgb("#ffbf78"), 6], [rgb("#ffd98f"), 30]]);
  canvas.disc(w * 0.76, h * 0.62, 6.5, rgb("#ff7b5c"));
  canvas
    .ridge((x) => 9 + Math.sin(x / 6) * 2, rgb("#d98a6c"))
    .ridge((x) => 6 + Math.sin(x / 9 + 2), rgb("#8fae55"))
    .rect(0, 0, w, 3, rgb("#6f9447"));
  palm(canvas, 1, 5, 15, rgb("#8a5a3c"), LEAF_MID);
  elephant(canvas, 7, 3, 1);
  elephant(canvas, w - 14, 2, 0.52, rgb("#a9aedb"));
  for (let x = 2; x < w; x += 6) canvas.rect(x, 0, 1, 3 + (x % 4), LEAF_DARK).rect(x + 1, 0, 1, 2 + (x % 3), LEAF_LIGHT);
};

const HAT = rgb("#f2cf7d");
/** A farmer or seller with the wide straw hat of the countryside, 7 pixels wide. */
function strawHatPerson(canvas: Painting, x: number, y: number, shirt: Rgb): void {
  canvas.rect(x + 1, y, 5, 5, shirt).rect(x + 2, y + 5, 3, 2, rgb("#d99a70"));
  canvas
    .rect(x, y + 7, 7, 1, tone(HAT, 0.85))
    .rect(x + 1, y + 8, 5, 1, HAT)
    .rect(x + 2, y + 9, 3, 1, HAT);
}

export const riceField: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.bands(h, [[rgb("#7fcdee"), 5], [rgb("#a9e0f2"), 4], [rgb("#dff3e4"), 30]]);
  canvas.disc(8, h - 5, 3.4, rgb("#fff0a8"));
  cloud(canvas, w * 0.32, h - 6, 4.5, WHITE);
  mountains(
    canvas,
    [[10, 21, 0.45], [28, 23, 0.55], [43, 20, 0.5]],
    { lit: rgb("#7fb8ab"), shade: rgb("#639f9b") },
  );
  // Three broad terraces: a far field, water with young rice, and the field in front.
  const terraces: readonly [height: number, wave: number, colour: string][] = [
    [16, 0.4, "#5fae5a"], [12, 1.6, "#a9e0dc"], [6, 2.7, "#8bcf5c"],
  ];
  terraces.forEach(([height, phase, colour]) => {
    const edge = (x: number) => height + Math.sin(x / 8 + phase) * 1.2;
    canvas.ridge(edge, (x, y) => tone(rgb(colour), y > edge(x) - 1.3 ? 1.18 : 1));
  });
  farmer(canvas, 11, 5);
  buffalo(canvas, 31, 4);
};

/** A farmer in a wide straw hat with a stick; `x` is the middle. */
function farmer(canvas: Painting, x: number, y: number): void {
  canvas
    .rect(x - 3, y, 2, 3, rgb("#3a3f78"))
    .rect(x + 1, y, 2, 3, rgb("#3a3f78"))
    .rect(x - 3, y + 3, 6, 6, rgb("#4a63b8"))
    .rect(x + 3, y + 5, 4, 2, rgb("#4a63b8"))
    .rect(x + 6, y - 1, 1, 13, rgb("#8a5a3c"))
    .rect(x - 2, y + 9, 4, 3, rgb("#e0a070"))
    .polygon(
      [[x - 6, y + 11], [x, y + 16], [x + 6, y + 11]],
      rgb("#ffe08a"),
    );
}
/** A water buffalo that looks to the right, with its horns up; `x` is the middle of its body. */
function buffalo(canvas: Painting, x: number, y: number): void {
  const hide = rgb("#5b5278");
  for (const dx of [-7, -4, 2, 5]) canvas.rect(x + dx, y, 2, 4, tone(hide, 0.8));
  canvas
    .disc(x, y + 7, 8, hide, 4.6)
    .disc(x + 9, y + 9, 3.4, hide)
    .rect(x + 10, y + 5, 4, 4, tone(hide, 1.2))
    .rect(x + 9, y + 9, 1, 2, WHITE)
    .path(
      [[x + 6, y + 12], [x + 4, y + 15], [x + 6, y + 17]],
      rgb("#f3e6cf"),
      2,
    )
    .path(
      [[x + 10, y + 12], [x + 13, y + 14], [x + 13, y + 17]],
      rgb("#f3e6cf"),
      2,
    );
}

/** A long market boat; `goods` are the colours of the heaps it carries. */
function marketBoat(canvas: Painting, x: number, y: number, length: number, hull: Rgb, goods: readonly Rgb[]): void {
  goods.forEach((colour, i) =>
    canvas.disc(x + 8 + i * 6, y + 5, 3.2, (px, py) => ((px + py) % 3 === 0 ? tone(colour, 1.2) : colour), 3.4),
  );
  canvas.where(
    (px, py) => {
      const u = (px - x) / length;
      return u >= 0 && u <= 1 && py >= y + (Math.abs(u - 0.5) * 2) ** 3 * 4 && py < y + 4 + (Math.abs(u - 0.5) * 2) ** 3 * 4;
    },
    (px, py) => (py > y + 2 + (Math.abs((px - x) / length - 0.5) * 2) ** 3 * 4 ? tone(hull, 1.15) : hull),
  );
}

export const floatingMarket: Motif = (canvas) => {
  const { w, h } = canvas,
    water = 17;
  canvas.bands(h, [[rgb("#ffd88f"), 5], [rgb("#ffe8b5"), 20]]);
  canvas
    .where((x, y) => y > water + 4 && y < h - 2 && Math.sin(x / 2.6) * 2 + y < h - 4, LEAF_MID)
    .where((x, y) => y > water + 4 && Math.sin(x / 2.6) * 2 + y < h - 7, LEAF_DARK);
  for (const [x, wall, roof] of [[0, "#c98748", "#d6604d"], [17, "#a96b45", "#3fa79a"], [34, "#d9a066", "#8d62b8"]] as const) {
    canvas
      .rect(x + 1, water - 3, 1, 4, INK)
      .rect(x + 12, water - 3, 1, 4, INK)
      .rect(x, water + 1, 15, 8, (px) => (px % 3 === 0 ? tone(rgb(wall), 0.86) : rgb(wall)));
    canvas
      .rect(x + 5, water + 2, 5, 5, rgb("#5b3524"))
      .rect(x + 6, water + 3, 3, 3, rgb("#ffdc85"))
      .polygon(
        [[x - 1, water + 8], [x + 3, water + 13], [x + 12, water + 13], [x + 16, water + 8]],
        (_px, py) => (py % 2 ? rgb(roof) : tone(rgb(roof), 0.88)),
      );
  }
  canvas
    .rect(0, 0, w, water - 1, rgb("#3f9d92"))
    .rect(0, 0, w, 6, rgb("#33857f"))
    .rect(0, water - 2, w, 1, rgb("#8fd8c0"));
  glints(canvas, 0, 2, w, water - 4, rgb("#9fe3cd"), 4);
  strawHatPerson(canvas, 27, water - 8, rgb("#ec93a5"));
  marketBoat(canvas, 14, water - 10, 32, rgb("#7a4a35"), [rgb("#ff8a4a"), rgb("#ffd257"), rgb("#ef5b5b")]);
  strawHatPerson(canvas, 3, 4, rgb("#46569c"));
  marketBoat(canvas, -5, 1, 34, rgb("#935438"), [rgb("#ff8a4a"), rgb("#ff8a4a"), rgb("#74c763"), rgb("#ffd257")]);
};

export const spaceRocket: Motif = (canvas) => {
  const { w, h } = canvas,
    cx = w * 0.5,
    base = 9;
  canvas.bands(h, [[rgb("#2a2660"), 12], [rgb("#3a3280"), 12], [rgb("#4f3f98"), 30]]);
  canvas.fill(scattered(0.07, 21, [rgb("#fff6cf"), rgb("#9fe0ff"), rgb("#ffc6e2")]));
  canvas
    .disc(4, h - 8, 3.4, rgb("#ff9d6b"))
    .disc(3, h - 7, 1.6, rgb("#ffc08a"))
    .line(-1, h - 10, 8, h - 6, rgb("#ffe6a3"));
  canvas.disc(w - 4, 14, 3, rgb("#63c9c0")).disc(w - 5, 15, 1.4, rgb("#a6ebdd"));
  canvas
    .polygon(
      [[cx - 4, base], [cx, base - 9], [cx + 4, base]],
      rgb("#ff8a4a"),
    )
    .polygon(
      [[cx - 2, base], [cx, base - 6], [cx + 2, base]],
      rgb("#ffe27a"),
    );
  canvas
    .polygon(
      [[cx - 5, base + 8], [cx - 9, base - 1], [cx - 4, base + 1]],
      rgb("#e2574f"),
    )
    .polygon(
      [[cx + 5, base + 8], [cx + 9, base - 1], [cx + 4, base + 1]],
      rgb("#c13f4c"),
    );
  canvas.where(
    (x, y) =>
      y >= base &&
      y < h - 3 &&
      Math.abs(x + 0.5 - cx) <= 5.2 * Math.sqrt(Math.max(0, 1 - (Math.max(0, y - base - 8) / (h - 11 - base)) ** 2)),
    (x, y) =>
      y > h - 11 ? (x < cx ? rgb("#ff7466") : rgb("#d94b50")) : x < cx - 2 ? WHITE : x > cx + 2 ? rgb("#c5c2e0") : rgb("#eeeaf5"),
  );
  canvas
    .rect(cx - 5, base, 10, 2, rgb("#6f6a9c"))
    .disc(cx, base + 11, 3, rgb("#6f6a9c"))
    .disc(cx, base + 11, 2.1, rgb("#8fe3ff"));
};

export const retroSun: Motif = (canvas) => {
  const { w, h } = canvas,
    cx = w / 2,
    cy = h * 0.55,
    r = w * 0.38;
  canvas.fill(rgb("#fdeac4"));
  [rgb("#e9564f"), rgb("#f58549"), rgb("#f9b14a"), rgb("#fdd77e")].forEach((colour, i) =>
    canvas.where((x, y) => y < h * 0.36 && Math.abs(x + 0.5 - cx) < w && y >= 0 && y + x * 0.0 < h * 0.36 - i * 3.4, colour),
  );
  canvas.disc(cx, cy, r, (_x, y) =>
    y < cy && Math.floor(cy - y) % 4 > 2 - Math.floor((cy - y) / 5) + 1
      ? null
      : y > cy + r * 0.35
        ? rgb("#ffcf5c")
        : y > cy - r * 0.15
          ? rgb("#ff9f4d")
          : rgb("#f4675a"),
  );
  palm(canvas, 2, 0, h * 0.55, rgb("#4a3568"), rgb("#4a3568"));
  birds(
    canvas,
    [[w * 0.68, h - 5], [w * 0.52, h - 3]],
    rgb("#4a3568"),
  );
};

// ---- still pictures

export const fruitStillLife: Motif = (canvas) => {
  const { w } = canvas,
    table = 9;
  canvas.fill((x) => (x % 8 < 4 ? rgb("#4d8f8b") : rgb("#458480")));
  canvas.rect(0, 0, w, table, (x, y) => ((x + y) % 6 < 3 ? rgb("#fff4e0") : rgb("#f3a08c"))).rect(0, table, w, 1, rgb("#c9705f"));
  canvas
    .rect(3, table - 3, 6, 11, rgb("#3a7a4a"))
    .rect(4, table + 8, 4, 2, rgb("#3a7a4a"))
    .rect(5, table + 10, 2, 6, rgb("#3a7a4a"))
    .rect(5, table + 15, 2, 2, rgb("#c98748"))
    .rect(3, table, 6, 5, rgb("#fbf0d0"))
    .rect(4, table - 1, 1, 9, rgb("#7fc38a"));
  canvas
    .disc(16, table + 7, 3.6, rgb("#ef5b4f"))
    .disc(15, table + 8, 1.2, rgb("#ff9a86"))
    .disc(22, table + 7, 3.5, rgb("#ffb347"))
    .disc(21, table + 8, 1.2, rgb("#ffdc9a"));
  canvas
    .disc(19, table + 11, 3, rgb("#9ccf52"))
    .disc(19, table + 14, 1.8, rgb("#9ccf52"))
    .rect(19, table + 15, 1, 3, rgb("#6b4636"))
    .rect(20, table + 16, 3, 1, LEAF_MID);
  canvas.where(
    (x, y) => y <= table + 5 && y >= table - 3 && Math.hypot(x - 19, (y - table - 5) * 1.1) < 9,
    (x, y) => (y === table + 5 ? rgb("#ffffff") : x > 23 ? rgb("#3a4f9a") : y % 4 === 1 ? rgb("#8fa4ea") : rgb("#5069c0")),
  );
  for (const [x, y] of [[28, 9], [30, 9], [32, 9], [29, 7], [31, 7], [30, 5]] as const)
    canvas.disc(x, y, 1.7, rgb("#8d5ab8")).dot(x - 1, y, rgb("#c49be0"));
  canvas
    .path(
      [[30, 11], [31, 13]],
      rgb("#6b4636"),
    )
    .disc(5.5 + 6, 5, 2.4, rgb("#ef5b4f"))
    .dot(11, 6, rgb("#ffb3a0"));
};

export const abstractShapes: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.fill(rgb("#fbead0"));
  canvas.disc(w * 0.68, h * 0.74, 6.5, rgb("#f28a5b"));
  for (const [r, colour] of [[11, "#3fa79a"], [8, "#fbead0"], [6.5, "#e9b44c"], [3.5, "#fbead0"]] as const)
    canvas.where(
      (x, y) =>
        x + 0.5 < w * 0.42 + r && x + 0.5 > w * 0.42 - r && (y < h * 0.32 || Math.hypot(x + 0.5 - w * 0.42, y - h * 0.32) < r),
      rgb(colour),
    );
  canvas
    .where((x, y) => Math.hypot(x - w, y) < 11, rgb("#46569c"))
    .where((x, y) => Math.hypot(x - w, y) < 11 && (x + y) % 4 === 0, rgb("#8fa4ea"));
  canvas
    .path(
      [[2, h - 4], [6, h - 8], [10, h - 4], [14, h - 8]],
      INK,
      1,
    )
    .disc(4, h * 0.6, 1.8, rgb("#e8735f"))
    .rect(w - 7, h * 0.42, 6, 1, INK)
    .rect(w - 7, h * 0.42 + 3, 6, 1, INK);
};

export const botanicalLeaf: Motif = (canvas) => {
  const { w, h } = canvas,
    cx = w / 2;
  canvas.fill(rgb("#fdf4dd"));
  canvas.where(
    (x, y) => leafHalf(y - 7, h - 11) > Math.abs(x + 0.5 - cx),
    (x, y) => {
      const side = Math.abs(x + 0.5 - cx),
        slot = (y - Math.floor(side * 0.8) + 40) % 6;
      if (side > leafHalf(y - 7, h - 11) * 0.35 && slot === 0) return null;
      if (side < 1) return rgb("#cdeaa0");
      return slot === 3 ? LEAF_LIGHT : x < cx ? LEAF_MID : LEAF_DARK;
    },
  );
  canvas
    .path(
      [[cx - 0.5, 8], [cx, 5], [cx + 2, 2]],
      LEAF_DARK,
      2,
    )
    .rect(3, 1, 7, 1, rgb("#c4a98a"));
};
const leafHalf = (v: number, length: number) =>
  v < 0 || v > length ? 0 : 8.6 * Math.sin(Math.PI * Math.min(1, (v / length) ** 0.62)) + 0.5;

const mirrored = (halves: readonly string[]) => halves.map((half) => half + [...half].reverse().join(""));

const CAT: readonly string[] = mirrored([
  "  oo       ",
  " oPoo      ",
  " oPPooooooo",
  " oPooooooDD",
  " ooooDooooD",
  " oooooooDoD",
  "ooooooooooo",
  "ooookkooooo",
  "oookGGkoooo",
  "oookGkkooww",
  "Dooogkooowp",
  "oorroooowwp",
  "DDrrooowwkw",
  " oooooowwwk",
  "  ooooowwww",
  "   oooooooo",
  "    BBBoooo",
  "   oBBBBBBb",
  "  ooBBBBBBb",
  " oooBBBooww",
  " oooooooowww",
]);
const CAT_COLOURS: Palette = {
  o: rgb("#f4a14e"),
  D: rgb("#d4753a"),
  P: rgb("#ffc0b0"),
  k: rgb("#2d2140"),
  G: rgb("#8fe07c"),
  g: rgb("#5fae5a"),
  w: rgb("#fff4e2"),
  p: rgb("#f27a8c"),
  r: rgb("#ffb487"),
  B: rgb("#4a63b8"),
  b: rgb("#8fa4ea"),
};

const DOG: readonly string[] = mirrored(
  [
    "     oooooo",
    "   ooooooow",
    "  Doooooooww",
    " DDDoooooow",
    " DDDooooooow",
    "DDDDookkooow",
    "DDDDokWkooow",
    "DDDDokkkooww",
    "DDDDooooowww",
    " DDDooowwwkk",
    " DDDoowwwwkk",
    "  DDoowwwwwk",
    "   Doowwkkkk",
    "    oowwwwRR",
    "     owwwwRR",
    "     SSSSSrr",
    "   SSSSSSSSS",
    "   SsSsSsSsS",
    "    SSSSSSSS",
    "   oooowwwww",
  ].map((row) => row.slice(0, 11)),
);
const DOG_COLOURS: Palette = {
  o: rgb("#d79a5e"),
  D: rgb("#8a5a3c"),
  w: rgb("#fff4e2"),
  k: rgb("#2d2140"),
  W: rgb("#ffffff"),
  R: rgb("#f27a8c"),
  r: rgb("#d95a70"),
  S: rgb("#3fa79a"),
  s: rgb("#a6ebdd"),
};

const portrait =
  (rows: readonly string[], colours: Palette, back: Ink): Motif =>
  (canvas) => {
    canvas.fill(back);
    canvas.stamp(Math.floor((canvas.w - rows[0]!.length) / 2), 0, rows, colours);
  };
const burst =
  (light: Rgb, dark: Rgb): Ink =>
  (x, y) =>
    Math.floor(((Math.atan2(y - 12, x - 13) + Math.PI) / Math.PI) * 8) % 2 ? light : dark;
export const catPortrait = portrait(CAT, CAT_COLOURS, burst(rgb("#6fc3b4"), rgb("#5cb1a4")));
export const dogPortrait = portrait(DOG, DOG_COLOURS, burst(rgb("#ffd57a"), rgb("#f7c35c")));

/** Coast lines in degrees, simplified until they read at this size. */
const COASTS: readonly (readonly Point[])[] = [
  [
    [-168, 66], [-140, 70], [-95, 73], [-80, 68], [-62, 58], [-55, 50], [-66, 44], [-75, 38], [-81, 30], [-80, 25], [-85, 30],
    [-97, 27], [-97, 19], [-88, 17], [-82, 8], [-95, 14], [-106, 21], [-117, 33], [-124, 42], [-127, 51], [-140, 60], [-165, 58],
  ],
  [[-55, 83], [-22, 83], [-20, 74], [-43, 60], [-54, 68]],
  [
    [-79, 9], [-62, 11], [-50, 1], [-35, -6], [-40, -21], [-48, -28], [-58, -39], [-66, -47], [-68, -56], [-75, -50], [-72, -30],
    [-71, -18], [-82, -5],
  ],
  [
    [-6, 36], [10, 37], [20, 32], [33, 31], [43, 12], [52, 11], [40, -5], [40, -16], [33, -27], [27, -34], [18, -35], [12, -17],
    [9, 1], [5, 5], [-8, 4], [-17, 14], [-16, 23],
  ],
  [
    [-10, 37], [-9, 44], [-1, 44], [-4, 48], [8, 54], [8, 58], [5, 61], [15, 69], [28, 72], [60, 70], [75, 74], [105, 78],
    [140, 74], [179, 70], [179, 65], [162, 60], [157, 52], [155, 60], [138, 56], [135, 44], [128, 41], [127, 35], [121, 38],
    [122, 30], [110, 20], [108, 11], [104, 9], [103, 1], [99, 10], [94, 17], [88, 22], [80, 14], [77, 7], [72, 20], [60, 25],
    [57, 18], [44, 12], [35, 29], [36, 37], [27, 38], [22, 37], [14, 45], [8, 44], [0, 38],
  ],
  [[-6, 50], [2, 52], [-3, 59], [-7, 56]],
  [[130, 31], [142, 36], [145, 44], [138, 38]],
  [[113, -22], [131, -11], [137, -16], [142, -10], [154, -27], [150, -38], [140, -39], [130, -32], [115, -35]],
  [[94, 6], [100, 4], [107, -6], [102, -4]],
  [[108, 1], [117, 7], [118, -1], [112, -4]],
  [[131, -1], [148, -6], [147, -11], [138, -8]],
  [[43, -14], [51, -14], [47, -26]],
  [[166, -46], [173, -40], [177, -36], [178, -41], [170, -47]],
];
const LANDS = [
  "#8ccf74",
  "#eaf5ec",
  "#f5c35f",
  "#f2a25c",
  "#b6d468",
  "#b6d468",
  "#f08d74",
  "#f08d74",
  "#74c79a",
  "#74c79a",
  "#74c79a",
  "#f2a25c",
  "#f08d74",
].map(rgb);

export const worldMap: Motif = (canvas) => {
  const { w, h } = canvas,
    place = ([lon, lat]: Point): Point => [((lon + 172) / 354) * w, ((lat + 60) / 148) * h];
  canvas.fill((x, y) => (x % 10 === 0 || y % 9 === 0 ? rgb("#74c3d6") : rgb("#66b9d0")));
  COASTS.forEach((coast) =>
    canvas.polygon(
      coast.map(([lon, lat]) => {
        const [x, y] = place([lon, lat]);
        return [x + 0.6, y - 1.2] as const;
      }),
      rgb("#3f93b0"),
    ),
  );
  COASTS.forEach((coast, i) =>
    canvas.polygon(coast.map(place), (x, y) => (noise(x >> 1, y >> 1, i) > 0.82 ? tone(LANDS[i]!, 0.92) : LANDS[i]!)),
  );
  const pins: readonly Point[] = [[100, 14], [-74, 41], [0, 52], [139, 36], [150, -33]];
  canvas.path(pins.slice(1, 3).map(place), rgb("#fff4d8"));
  pins.forEach((pin) => {
    const [x, y] = place(pin);
    canvas.rect(x - 1, y, 2, 3, rgb("#e2354a")).dot(x - 1, y + 2, WHITE);
  });
  const [cx, cy] = [9, 9];
  canvas
    .ring(cx, cy, 5, 1, rgb("#fff4d8"))
    .polygon(
      [[cx - 1.5, cy], [cx, cy + 7], [cx + 1.5, cy]],
      rgb("#e2354a"),
    )
    .polygon(
      [[cx - 1.5, cy], [cx, cy - 7], [cx + 1.5, cy]],
      rgb("#fff4d8"),
    );
};

export const blueprint: Motif = (canvas) => {
  const { w, h } = canvas,
    chalk = rgb("#eaf6ff"),
    paper = rgb("#3868bd");
  canvas.fill((x, y) => (x % 5 === 0 || y % 5 === 0 ? rgb("#4577ca") : paper));
  // The front of a house with its measure line.
  canvas
    .path(
      [[4, 6], [4, 15], [15, 24], [26, 15], [26, 6], [4, 6]],
      chalk,
    )
    .path(
      [[2, 13], [15, 24], [28, 13]],
      chalk,
    )
    .rect(21, 19, 2, 5, chalk);
  canvas
    .path(
      [[12, 6], [12, 13], [17, 13], [17, 6]],
      chalk,
    )
    .dot(16, 9, chalk);
  for (const x of [6, 20])
    canvas
      .path(
        [[x, 9], [x + 4, 9], [x + 4, 13], [x, 13], [x, 9]],
        chalk,
      )
      .rect(x + 2, 9, 1, 4, chalk);
  canvas.line(4, 2, 26, 2, chalk).rect(4, 1, 1, 3, chalk).rect(26, 1, 1, 3, chalk);
  // A detail in a circle and the notes.
  canvas.ring(w - 8.5, h - 8.5, 6, 1, chalk).path(
    [[w - 12, h - 9], [w - 9, h - 5], [w - 5, h - 9]],
    rgb("#ffd76b"),
  );
  [10, 8, 11].forEach((length, i) => canvas.rect(w - 14, 2 + i * 3, length, 1, chalk));
};

// ---- extra pictures

export const koiPond: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.fill((x, y) => (noise(x >> 2, y >> 2, 5) > 0.7 ? rgb("#2f8fa8") : rgb("#3a9db5")));
  canvas.ring(w * 0.55, h * 0.5, 9, 1, rgb("#6fc6d4")).ring(w * 0.55, h * 0.5, 13, 1, rgb("#58b5c8"));
  const koi = (x: number, y: number, dir: 1 | -1, spot: Rgb) => {
    canvas.disc(x, y, 6, WHITE, 2.8).polygon(
      [[x - dir * 5, y], [x - dir * 10, y + 4], [x - dir * 9, y - 3]],
      rgb("#ffd9c8"),
    );
    canvas
      .disc(x + dir * 2.5, y + 0.6, 2.6, spot, 2)
      .disc(x - dir * 3, y, 2, spot, 1.6)
      .dot(x + dir * 5 - 1, y + 1, INK)
      .path(
        [[x, y - 3], [x - dir * 2, y - 5]],
        rgb("#ffd9c8"),
        2,
      );
  };
  koi(12, h - 9, 1, rgb("#f26a3d"));
  koi(w - 12, 9, -1, rgb("#ffb13d"));
  for (const [x, y, r] of [[5, 7, 4.5], [w - 6, h - 6, 5], [15, 3, 3]] as const)
    canvas.where(
      (px, py) => Math.hypot(px - x, py - y) < r && !(px > x && Math.abs(py - y) < (px - x) * 0.5),
      (px, py) => ((px - x) * (py - y) === 0 ? LEAF_PALE : LEAF_MID),
    );
  canvas.disc(5.5, 8, 2, rgb("#ff9fc4")).dot(5, 8, rgb("#ffe27a"));
};

export const balloons: Motif = (canvas) => {
  const { w, h } = canvas;
  canvas.bands(h, [[rgb("#8ed6f0"), 9], [rgb("#b5e6f0"), 9], [rgb("#ffe9c4"), 30]]);
  mountains(
    canvas,
    [[7, 11, 0.6], [20, 13, 0.7], [34, 10, 0.6]],
    { lit: rgb("#8ec89a"), shade: rgb("#6fb08c") },
  );
  canvas.ridge((x) => 4 + Math.sin(x / 5) * 1.4, LEAF_LIGHT);
  const balloon = (x: number, y: number, r: number, a: string, b: string) => {
    canvas.where(
      (px, py) =>
        Math.hypot(px + 0.5 - x, py - y) <= r ||
        (py < y && py > y - r * 1.5 && Math.abs(px + 0.5 - x) < r * (1 - (y - py) / (r * 1.9))),
      (px, py) =>
        Math.floor(Math.abs((px + 0.5 - x) / Math.sqrt(Math.max(1, r * r - (py - y) ** 2 * 0.6))) * 2.6) % 2 ? rgb(b) : rgb(a),
    );
    canvas.rect(x - r * 0.35, y - r * 1.5 - 4, Math.max(2, r * 0.7), 3, rgb("#a5673f"));
  };
  cloud(canvas, w - 13, h - 8, 4, WHITE);
  balloon(13, h - 10, 7.5, "#f2705e", "#ffd76b");
  balloon(w - 8, h - 17, 4.5, "#4a63b8", "#fff1d6");
  balloon(24, h - 6, 3, "#8d62b8", "#ffc0dc");
};

export const cherryBranch: Motif = (canvas) => {
  const { w, h } = canvas,
    bark = rgb("#7a4a3f");
  canvas.fill((_x, y) => (y > h * 0.55 ? rgb("#cdebf3") : rgb("#ddf2f0")));
  canvas.disc(w * 0.68, h * 0.66, 6, rgb("#fff1c2"));
  canvas
    .path(
      [[0, 5], [7, 11], [13, 14], [17, 22], [16, 28]],
      bark,
      2,
    )
    .path(
      [[11, 13], [18, 12], [23, 15]],
      bark,
    )
    .path(
      [[7, 11], [5, 18], [7, 23]],
      bark,
    );
  const bloom = (x: number, y: number, r: number) =>
    canvas
      .disc(x, y, r, rgb("#ffa9c6"))
      .disc(x - 0.5, y + 0.5, r - 1, rgb("#ffd3e1"))
      .dot(x - 1, y, rgb("#e2577f"));
  for (const [x, y, r] of [
    [3, 9, 2.6], [8, 12, 2], [6, 23, 3], [14, 16, 2.4], [17, 23, 3], [15, 29, 2.6], [23, 15, 3], [18, 11, 2], [5, 17, 2],
  ] as const)
    bloom(x, y, r);
  for (const [x, y] of [[20, 5], [13, 6], [23, 9], [9, 3]] as const)
    canvas.rect(x, y, 2, 1, rgb("#ffa9c6"));
};

export const whale: Motif = (canvas) => {
  const { h } = canvas,
    body = rgb("#4f78c4");
  canvas.bands(h, [[rgb("#ffe3b5"), 9], [rgb("#ffd0a8"), 30]]);
  canvas.disc(6, h - 6, 4, rgb("#ff9873"));
  canvas.where(
    (x, y) => ((x - 18) / 13) ** 2 + ((y - 9) / 8) ** 2 <= 1 && y > 4,
    (x, y) => (y < 8 && (x + 2) % 3 !== 0 ? rgb("#e9f1ff") : y < 8 ? rgb("#b9cdf0") : body),
  );
  canvas
    .path(
      [[29, 10], [34, 14], [35, 18]],
      body,
      3,
    )
    .polygon(
      [[35, 17], [30, 22], [35, 21], [40, 24], [38, 17]],
      body,
    )
    .rect(10, 10, 2, 2, INK)
    .dot(10, 11, WHITE)
    .path(
      [[7, 8], [11, 7], [14, 8]],
      rgb("#35539a"),
    );
  canvas
    .path(
      [[17, 17], [17, 21], [14, 24]],
      rgb("#8fdcf5"),
      2,
    )
    .path(
      [[17, 21], [21, 24]],
      rgb("#8fdcf5"),
      2,
    )
    .dot(12, 23, WHITE)
    .dot(23, 23, WHITE);
  canvas.ridge((x) => 6 + Math.sin(x / 2.4) * 1.4, rgb("#3fa7c0")).ridge((x) => 3 + Math.sin(x / 2.4 + 2) * 1.2, rgb("#2f8cab"));
};
