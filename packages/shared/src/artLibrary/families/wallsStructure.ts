import { mixRgb, type Rgb } from "../../voxelArt/artColour.js";
import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import {
  CORAL, CREAM, DARKWOOD, FABRICS, HONEY, INK, METAL, MUSTARD, NAVY, OAK, PLUM, ROSE, TEAL, WALNUT, WHITEWOOD, WOODS, cloth,
  foliage, noise, rgb, tone,
} from "../materials.js";
import { bookPile, mug, pottedSprout } from "../smallThings.js";
import { BLACK, BRASS, GOLD, LEAF_DARK, LEAF_LIGHT, LEAF_MID, SOIL, WHITE, colourFinish, leafy } from "./wallsCommon.js";
import { CHERRY } from "./funParts.js";
import { Painting } from "./wallsPainting.js";

// Standing structure: columns, partitions, folding screens, arches. All of it is finished on every side.

const WALL_HEIGHT = 80;

// ---- columns

/** A square slab around the middle of the grid: plinths, capitals, mouldings. */
function slab(grid: ArtGrid, y: number, size: number, h: number, colour: Rgb): void {
  const at = Math.round((grid.nx - size) / 2);
  grid.box(at, y, at, size, h, size, (_x, _y, _z, _u, v) =>
    v === h - 1 ? tone(colour, 1.1) : v === 0 ? tone(colour, 0.86) : colour,
  );
}

/** The top of a column is the largest thing the 2D view shows of it, so it gets a moulding and a sunk field. */
function capital(grid: ArtGrid, y: number, size: number, h: number, colour: Rgb): void {
  const at = Math.round((grid.nx - size) / 2);
  slab(grid, y, size, h, colour);
  grid.box(at, y + h - 1, at, size, 1, size, (_x, _y, _z, u, _v, t) => {
    const fromRim = Math.min(u, t, size - 1 - u, size - 1 - t);
    if (fromRim === 3) return tone(colour, u === 3 || t === 3 ? 0.8 : 1.24);
    return fromRim < 3 ? tone(colour, 1.1) : tone(colour, 1);
  });
}

const PLAIN = 20;
/** Square column: a stepped foot and head, and one deep panel on each side. */
function plainColumn(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(PLAIN, WALL_HEIGHT, PLAIN),
    trim = tone(colour, 0.86);
  slab(grid, 0, 20, 7, trim);
  slab(grid, 7, 18, 3, tone(colour, 1.08));
  const panel: ArtPaint = (_x, y, _z, u, _v, t) => {
    const side = t === 0 || t === 15 ? u : t,
      edge = Math.min(side, 15 - side, y - 13, 68 - y);
    if (edge < 3) return colour;
    return edge === 3 ? tone(colour, 0.68) : tone(colour, 0.9);
  };
  grid.box(2, 10, 2, 16, 61, 16, panel);
  slab(grid, 68, 17, 3, tone(colour, 1.08));
  slab(grid, 71, 18, 3, trim);
  capital(grid, 74, 20, 6, colour);
  return grid;
}

function woodColumn(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(PLAIN, WALL_HEIGHT, PLAIN),
    iron = rgb("#4a4262");
  slab(grid, 0, 18, 6, tone(colour, 0.8));
  grid.box(3, 6, 3, 14, 68, 14, (_x, _y, _z, u, _v, t) => {
    const side = t === 0 || t === 13 ? u : t;
    return side % 5 === 4 ? tone(colour, 0.8) : side % 5 === 0 ? tone(colour, 1.1) : colour;
  });
  for (const y of [12, 62]) {
    grid.box(2, y, 2, 16, 4, 16, (_x, _y, _z, _u, v) => tone(iron, v === 3 ? 1.2 : 1));
    for (const a of [4, 14])
      grid
        .box(a, y + 1, 18, 2, 2, 1, METAL)
        .box(a, y + 1, 1, 2, 2, 1, METAL)
        .box(18, y + 1, a, 1, 2, 2, METAL)
        .box(1, y + 1, a, 1, 2, 2, METAL);
  }
  // Struts under the ceiling beam.
  for (let step = 0; step < 6; step += 1)
    grid
      .box(3 - Math.floor(step / 2), 68 + step, 7, 14 + Math.floor(step / 2) * 2, 1, 6, tone(colour, 0.9))
      .box(7, 68 + step, 3 - Math.floor(step / 2), 6, 1, 14 + Math.floor(step / 2) * 2, tone(colour, 0.9));
  capital(grid, 74, 20, 6, tone(colour, 0.92));
  // End grain: rings of the tree on the cut top.
  grid.box(4, 79, 4, 12, 1, 12, (_x, _y, _z, u, _v, t) => tone(colour, Math.round(Math.hypot(u - 5, t - 6)) % 2 ? 0.86 : 1.08));
  return grid;
}

const GREEK = 26;
/** Fluted shaft on a round base, with rolled scrolls under the top slab. */
function greekColumn(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(GREEK, WALL_HEIGHT, GREEK),
    c = GREEK / 2,
    shade = tone(colour, 0.84);
  slab(grid, 0, 24, 5, colour);
  grid.cylinder(c, 5, c, 11, 3, colour).cylinder(c, 8, c, 9.6, 2, shade).cylinder(c, 10, c, 10.4, 2, colour);
  grid.cylinder(
    c,
    12,
    c,
    8.8,
    54,
    (x, _y, z) => {
      const turn = ((Math.atan2(z + 0.5 - c, x + 0.5 - c) / (Math.PI * 2) + 1) * 14) % 1;
      return turn < 0.34 ? tone(colour, 0.8) : turn < 0.5 ? tone(colour, 0.92) : tone(colour, 1.05);
    },
    0,
    7.8,
  );
  grid.cylinder(c, 66, c, 9, 2, shade).cylinder(c, 68, c, 10, 2, colour);
  const scroll: ArtPaint = (_x, _y, _z, u, v) => {
    const d = Math.hypot(u - 3.5, v - 3.5);
    return d < 1.2 ? tone(colour, 0.7) : d > 2.2 && d < 3.2 ? tone(colour, 0.78) : colour;
  };
  grid.box(3, 70, 4, GREEK - 6, 5, GREEK - 8, colour);
  for (const x of [0, GREEK - 8]) grid.shape(x, 67, 2, 8, 8, GREEK - 4, (u, v) => Math.hypot(u - 3.5, v - 3.5) < 4.3, scroll);
  capital(grid, 75, 26, 5, colour);
  return grid;
}

/** A plain dark column with one thick upright light tube on each side, between a broad foot and a broad head. */
function neonColumn(light: Rgb): ArtGrid {
  const grid = new ArtGrid(PLAIN, WALL_HEIGHT, PLAIN),
    body = rgb("#3a3350"),
    trim = rgb("#6a6388"),
    glow = mixRgb(light, WHITE, 0.55);
  slab(grid, 0, 20, 8, trim);
  grid.box(2, 8, 2, 16, 62, 16, body);
  // On each side a tube in its colour with a white core, held by two dark clips.
  const tube: ArtPaint = (_x, y, _z, u, _v, t) => {
    const across = Math.max(u, t);
    if (y === 24 || y === 25 || y === 54 || y === 55) return trim;
    return across === 2 || across === 3 ? glow : light;
  };
  for (const at of [1, 18]) grid.box(7, 12, at, 6, 54, 1, tube, ART_EFFECT.glow).box(at, 12, 7, 1, 54, 6, tube, ART_EFFECT.glow);
  slab(grid, 70, 18, 3, tone(trim, 0.8));
  capital(grid, 73, 20, 7, trim);
  return grid;
}

/** Big bricks laid in a bond, with a poster on each of the four sides. */
function brickColumn(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(PLAIN, WALL_HEIGHT, PLAIN),
    joint = tone(colour, 0.72);
  slab(grid, 0, 20, 6, rgb("#c9b7ae"));
  grid.box(1, 6, 1, 18, 68, 18, (_x, y, _z, u, _v, t) => {
    const side = t === 0 || t === 17 ? u : t,
      row = Math.floor((y - 6) / 5),
      place = side + (row % 2) * 5;
    return (y - 6) % 5 === 4 || place % 10 === 9 ? joint : tone(colour, (Math.floor(place / 10) + row) % 3 ? 1.06 : 0.94);
  });
  const poster =
    (sun: Rgb, land: Rgb): ArtPaint =>
    (_x, _y, _z, u, v, t) => {
      const across = Math.max(u, t);
      if (across === 0 || across === 11 || v === 0 || v === 17) return CREAM.colour;
      return Math.hypot(across - 5.5, v - 11) < 3.6 ? sun : v < 6 ? land : rgb("#ffe3a3");
    };
  grid
    .box(4, 36, 19, 12, 18, 1, poster(CORAL.colour, NAVY.colour))
    .box(4, 36, 0, 12, 18, 1, poster(PLUM.colour, TEAL.colour))
    .box(19, 36, 4, 1, 18, 12, poster(TEAL.colour, PLUM.colour))
    .box(0, 36, 4, 1, 18, 12, poster(MUSTARD.colour, CORAL.colour));
  capital(grid, 74, 20, 6, rgb("#c9b7ae"));
  return grid;
}

/** White column that ivy has climbed all the way round, with small flowers. */
function ivyColumn(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(GREEK, WALL_HEIGHT, GREEK),
    c = GREEK / 2;
  slab(grid, 0, 20, 6, colour);
  slab(grid, 6, 18, 2, tone(colour, 0.88));
  grid.cylinder(c, 8, c, 7.4, 64, (x) => (x % 4 === 0 ? tone(colour, 0.92) : colour));
  slab(grid, 72, 18, 2, tone(colour, 0.88));
  capital(grid, 74, 20, 6, colour);
  for (let i = 0; i < 34; i += 1) {
    const a = i * 0.62,
      y = 5 + i * 2.05,
      r = 8,
      x = c + Math.cos(a) * r,
      z = c + Math.sin(a) * r;
    grid.ball(x, y, z, 3.6, 2.8, 3.6, foliage());
    if (i % 3 === 0)
      grid.softBox(
        c + Math.cos(a) * (r + 2.6) - 1.5,
        y - 1,
        c + Math.sin(a) * (r + 2.6) - 1.5,
        3,
        3,
        3,
        1,
        i % 2 ? rgb("#ffc4d8") : WHITE,
      );
  }
  return grid;
}

// ---- partitions

const PARTITION_H = 44,
  PARTITION_D = 14;
/** One sheet pinned to a panel, with two thick lines of writing. */
function pinnedNote(grid: ArtGrid, x: number, y: number, z: number, paper: Rgb): void {
  const [w, h] = [11, 13],
    ink = tone(paper, 0.45);
  grid
    .box(x, y, z, w, h, 1, (_x, _y, _z, u, v) => ((v === 3 || v === 7) && u > 1 && u < w - (v === 3 ? 4 : 2) ? ink : paper))
    .box(x + 4, y + h - 3, z, 3, 2, 1, CHERRY);
}
/** A thin wall of cloth between two desks: one metre of cloth between steel posts, on long flat feet that stand across. */
function lowPartition(w: number, colour: Rgb): ArtGrid {
  const grid = new ArtGrid(w, PARTITION_H, PARTITION_D, 0.86),
    panel = tone(colour, 1.14),
    steel = rgb("#c9cfdd"),
    [middle, thick] = [6, 2],
    posts = w < 40 ? [0, w - 3] : [0, w / 2 - 1, w - 3];
  grid.box(0, 7, middle, w, PARTITION_H - 9, thick, (_x, y) =>
    y < 10 || y > PARTITION_H - 6 ? tone(colour, 0.84) : panel,
  );
  for (const x of posts)
    grid
      .box(x, 2, middle, 3, PARTITION_H - 2, thick, (_x, y) => (y > PARTITION_H - 3 ? tone(steel, 1.2) : steel))
      .box(x, 0, 0, 3, 2, PARTITION_D, tone(steel, 0.8));

  const yellow = rgb("#ffd23f"),
    pink = rgb("#ff86a6"),
    notes: readonly (readonly [x: number, y: number, paper: Rgb])[] =
      w < 40 ? [[10, 20, yellow]] : [[6, 22, yellow], [19, 13, WHITE], [43, 18, pink]];
  for (const [x, y, paper] of notes) {
    pinnedNote(grid, x, y, middle + thick, paper);
    pinnedNote(grid, w - x - 11, y, middle - 1, paper);
  }
  return grid;
}

/** Partition with a trough of plants along its top. */
function plantPartition(colour: Rgb): ArtGrid {
  const w = 64,
    grid = new ArtGrid(w, 50, 14);
  grid.box(1, 2, 3, w - 2, 26, 8, (x) =>
    (x - 1) % 16 === 15 ? tone(colour, 0.76) : (x - 1) % 16 === 0 ? tone(colour, 1.12) : colour,
  );
  for (const x of [0, w - 4]) grid.box(x, 0, 2, 4, 28, 10, HONEY.colour).box(x, 0, 0, 4, 2, 14, INK);
  grid
    .box(0, 27, 0, w, 9, 14, (x, y) =>
      y === 35
        ? tone(HONEY.colour, 1.12)
        : x % 21 === 20
          ? tone(HONEY.colour, 0.8)
          : y === 31
            ? tone(HONEY.colour, 0.9)
            : HONEY.colour,
    )
    .box(2, 34, 2, w - 4, 2, 10, SOIL);
  for (let i = 0; i < 11; i += 1) {
    const x = 5 + i * 5.4,
      kind = (i * 3) % 4;
    if (kind === 1)
      for (const [dx, dz, tall] of [[-2, 0, 11], [0, 2, 14], [2, -1, 10]] as const)
        grid.box(x + dx, 36, 6 + dz, 2, tall, 1, dx ? LEAF_MID : LEAF_LIGHT);
    else grid.ball(x, 38, 7, 5, 4.4 + kind, 5.4, foliage());
    if (kind === 2)
      grid
        .box(x - 1, 42, 10, 2, 2, 2, CORAL.colour)
        .box(x + 2, 40, 11, 2, 2, 2, MUSTARD.colour)
        .box(x - 2, 41, 2, 2, 2, 2, CORAL.colour);
    if (i % 3 === 0) grid.box(x - 1, 28, 13, 2, 9, 1, LEAF_LIGHT).box(x + 1, 30, 0, 2, 7, 1, LEAF_DARK);
  }
  return grid;
}

const GLASS = { wide: 64, high: 72, deep: 16 } as const;
/**
 * Two panes of plain glass between three posts, on feet that stand across. Pale blue with broad streaks of light means
 * "glass"; the frosted band keeps people from walking into it. No picture on it: that would make it a window or a screen.
 */
function glassPartition(frame: Rgb): ArtGrid {
  const { wide, high, deep } = GLASS,
    grid = new ArtGrid(wide, high, deep, 0.95),
    z = 7,
    half = wide / 2,
    [clear, streak, frost] = [rgb("#a9dcec"), rgb("#e4f8fd"), rgb("#f7fcfd")];
  grid.box(0, 6, z, wide, high - 8, 1, (x, y) => {
    if (y >= 34 && y < 46) return y === 36 || y === 37 || y === 42 || y === 43 ? clear : frost;
    // Each pane has one broad and one narrow streak that run up to the right.
    const along = (x % half) - (y - 6) * 0.42 + 8;
    return (along >= 0 && along < 6) || (along >= 9 && along < 12) ? streak : clear;
  });
  grid.box(0, 4, z - 1, wide, 2, 3, frame).box(0, high - 2, z - 1, wide, 2, 3, tone(frame, 1.15));
  for (const x of [0, half - 1, wide - 3])
    grid
      .box(x, 0, z - 1, 3, high, 3, frame)
      .roundTop(x - (x ? 1 : 0), 0, 0, 5, 3, deep, 1, (_x, y) => tone(frame, y === 2 ? 1.2 : 0.8));
  return grid;
}

const SCREEN_W = 88,
  SCREEN_H = 62,
  SCREEN_D = 15,
  WING_W = 24;
type ScreenArt = { id: string; name: LocalText; search: readonly string[]; paint: (canvas: Painting) => void };
/** Three leaves: the wide middle one stands straight and shows its picture without slant, the two wings come forward. */
function foldingScreen(frame: Rgb, { paint }: ScreenArt): ArtGrid {
  const grid = new ArtGrid(SCREEN_W, SCREEN_H, SCREEN_D),
    scene = new Painting(SCREEN_W, SCREEN_H);
  paint(scene);
  for (let x = 0; x < SCREEN_W; x += 1) {
    const toSide = Math.min(x, SCREEN_W - 1 - x),
      wing = toSide < WING_W,
      z = wing ? 1 + Math.round(((WING_W - 1 - toSide) / (WING_W - 1)) * 5) * 2 : 1,
      post = toSide < 2 || (toSide >= WING_W - 2 && toSide < WING_W + 2);
    grid.box(x, post ? 0 : 5, z, 1, SCREEN_H - (post ? 0 : 5), 3, (_x, y, _z, _u, _v, t) => {
      if (post || y < 8 || y > SCREEN_H - 5) return y === SCREEN_H - 1 ? tone(frame, 1.16) : frame;
      return t === 0 ? CREAM.colour : scene.at(x, y);
    });
  }
  return grid;
}

/** A cloud of blossom: a dark rim below, light in the middle. */
function blossom(canvas: Painting, x: number, y: number, r: number): void {
  canvas.disc(x, y, r, rgb("#f07fa8"), r * 1.2).disc(x - 0.5, y + 1, r - 1.4, rgb("#ffb7d0"), r * 1.2 - 2);
}
/** Three thick stems with leaves in pairs. */
function bambooStems(canvas: Painting, left: number): void {
  [[2, LEAF_MID], [9, LEAF_DARK], [16, LEAF_MID]].forEach(([x, colour], i) => {
    const at = left + (x as number);
    canvas.rect(at, 8, 3, SCREEN_H, (_x, y) => ((y + i * 5) % 14 < 2 ? rgb("#d6f0b8") : (colour as Rgb)));
    for (let y = 22 + i * 7; y < SCREEN_H - 6; y += 21)
      canvas
        .path(
          [[at + 3, y], [at + 7, y + 5]],
          LEAF_LIGHT,
          3,
        )
        .path(
          [[at, y + 4], [at - 4, y + 9]],
          LEAF_LIGHT,
          3,
        );
  });
}
const SCREEN_ART: readonly ScreenArt[] = [
  {
    id: "cherry",
    name: { en: "Folding screen with cherry blossom", th: "ฉากพับลายดอกซากุระ" },
    search: ["blossom", "ซากุระ"],
    paint: (canvas) => {
      const bark = rgb("#7a4a3f");
      canvas
        .fill(rgb("#ffedc4"))
        .disc(54, 46, 7, rgb("#f4694f"), 9)
        .ridge((x) => 20 + Math.sin(x / 9) * 4, rgb("#a5d3c4"))
        .ridge((x) => 14 + Math.sin(x / 13 + 2) * 2, rgb("#5fa89c"));
      canvas
        .path(
          [[42, 10], [40, 24], [33, 38]],
          bark,
          4,
        )
        .path(
          [[40, 24], [50, 32]],
          bark,
          3,
        );
      for (const [x, y, r] of [[33, 48, 7], [40, 40, 6.4], [30, 38, 5], [51, 34, 5.4]] as const)
        blossom(canvas, x, y, r);
      // On the wings a branch comes in from the outer edge.
      canvas
        .path(
          [[2, 34], [12, 42], [20, 46]],
          bark,
          3,
        )
        .path(
          [[86, 40], [76, 46], [68, 48]],
          bark,
          3,
        );
      for (const [x, y, r] of [[8, 42, 5], [16, 48, 5], [79, 47, 5], [71, 51, 4.6]] as const)
        blossom(canvas, x, y, r);
    },
  },
  {
    id: "bamboo",
    name: { en: "Folding screen with bamboo", th: "ฉากพับลายไผ่" },
    search: ["bamboo", "ไผ่", "แพนด้า"],
    paint: (canvas) => {
      canvas.fill(rgb("#f3f3d8"));
      bambooStems(canvas, 1);
      bambooStems(canvas, SCREEN_W - 21);
      canvas.ridge((x) => 14 + Math.sin(x / 9), rgb("#8fcf7f"));
      // A big panda sits in the middle and holds a stem.
      const c = SCREEN_W / 2;
      canvas.disc(c, 21, 12, WHITE, 13);
      for (const side of [-1, 1])
        canvas
          .disc(c + side * 9, 14, 5, INK, 6)
          .disc(c + side * 9, 26, 4, INK, 6)
          .disc(c + side * 8.5, 53, 3.6, INK, 4.6);
      canvas.disc(c, 41, 11.4, WHITE, 13);
      for (const side of [-1, 1]) canvas.disc(c + side * 5, 41, 3, INK, 4.4).rect(c - 1 + side * 5, 41, 2, 3, WHITE);
      canvas
        .rect(c - 2, 34, 4, 3, INK)
        .path(
          [[c - 3, 31], [c, 30], [c + 3, 31]],
          INK,
          2,
        )
        .rect(c + 8, 18, 3, 24, LEAF_MID)
        .path(
          [[c + 11, 34], [c + 15, 39]],
          LEAF_LIGHT,
          3,
        );
    },
  },
];

const SLATS_W = 66,
  SLATS_H = 74;
/** Upright slats on a long trough with bushes. */
function slatDivider(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(SLATS_W, SLATS_H, 14),
    base = tone(colour, 0.86);
  grid
    .box(0, 0, 0, SLATS_W, 8, 14, (_x, _y, _z, _u, v) => (v === 7 ? tone(base, 1.12) : base))
    .box(2, 6, 2, SLATS_W - 4, 2, 10, SOIL);
  for (let x = 2; x < SLATS_W - 3; x += 6)
    grid.box(x, 7, 5, 3, SLATS_H - 11, 4, (_x, _y, _z, u) =>
      u === 0 ? tone(colour, 1.12) : u === 2 ? tone(colour, 0.84) : colour,
    );
  grid
    .box(0, SLATS_H - 5, 3, SLATS_W, 5, 8, (_x, _y, _z, _u, v, t) =>
      v < 4 ? colour : t === 4 ? tone(colour, 0.94) : tone(colour, 1.12),
    )
    .box(1, 38, 6, SLATS_W - 2, 3, 2, base);
  // Round bushes in the trough, in front and behind.
  for (const [x, z, r] of [[10, 10, 7], [33, 10, 5.4], [54, 10, 7], [22, 3, 5.4], [44, 3, 6]] as const)
    grid.ball(x, 10, z, r, r * 0.8, 3.4, leafy(7, 7 + r * 1.4));
  return grid;
}

const OPEN_SHELF_W = 68,
  OPEN_SHELF_TOP = 62,
  OPEN_SHELF_H = 76,
  OPEN_SHELF_D = 14;
/** Shelf without a back, to be seen from both sides. */
function shelfDivider(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(OPEN_SHELF_W, OPEN_SHELF_H, OPEN_SHELF_D),
    cell = 22,
    rise = 19;
  for (let row = 0; row <= 3; row += 1)
    grid.box(0, 2 + row * rise, 0, OPEN_SHELF_W, 3, OPEN_SHELF_D, (_x, _y, z, u, v) =>
      v === 2 ? (z % 7 === 6 ? tone(colour, 0.9) : tone(colour, 1.05)) : u % 23 === 0 ? tone(colour, 0.8) : colour,
    );
  for (let column = 0; column <= 3; column += 1)
    grid.box(column * cell - (column === 3 ? 1 : 0), 0, 0, 3, OPEN_SHELF_TOP, OPEN_SHELF_D, (_x, y, z, u) => {
      // The outer sides are large and plain, so they show two boards held by brass strips.
      if ((column === 0 && u === 0) || (column === 3 && u === 2))
        return y === 14 || y === 46
          ? BRASS
          : z === 7
            ? tone(colour, 0.8)
            : noise(z >> 1, y >> 3) > 0.8
              ? tone(colour, 0.92)
              : colour;
      return u === 0 ? tone(colour, 1.08) : u === 2 ? tone(colour, 0.86) : colour;
    });
  grid.box(0, OPEN_SHELF_TOP - 3, 0, OPEN_SHELF_W, 3, OPEN_SHELF_D, (_x, _y, z) =>
    z % 7 === 6 ? tone(colour, 0.92) : tone(colour, 1.06),
  );
  const shelf = (row: number) => 5 + row * rise,
    bay = (column: number) => column * cell + 4;
  const books = (x: number, y: number, count: number, seed: number) => {
    for (let i = 0; i < count; i += 1) {
      const cover = [CORAL, NAVY, MUSTARD, TEAL, PLUM, ROSE][(i * 5 + seed) % 6]!.colour,
        tall = 10 + ((i * 7 + seed) % 5);
      grid.box(x + i * 3, y, 3, 3, tall, 8, (_x, py, _z, u) =>
        py === y + tall - 3 ? tone(cover, 1.3) : u === 2 ? tone(cover, 0.84) : cover,
      );
    }
  };
  const basket = (x: number, y: number) =>
    grid
      .softBox(x, y, 2, 17, 11, 10, 1, (px, py) => ((px + (py >> 1)) % 4 < 2 ? rgb("#d9a86a") : rgb("#c28f52")))
      .box(x + 5, y + 7, 1, 7, 2, 12, tone(HONEY.colour, 0.7))
      .box(x + 1, y + 10, 3, 15, 2, 8, cloth(ROSE.colour));
  books(bay(0), shelf(0), 5, 1);
  basket(bay(1), shelf(0));
  grid.add(bookPile(2), bay(2) + 1, shelf(0), 3).add(mug(MUSTARD.colour), bay(2) + 12, shelf(0), 5);
  grid.add(pottedSprout(CREAM.colour, 1), bay(0) + 4, shelf(1), 3);
  books(bay(1), shelf(1), 4, 3);
  grid
    .add(mug(CORAL.colour), bay(1) + 13, shelf(1), 6)
    .ball(bay(2) + 9, shelf(1) + 7, 7, 5, 5.4, 5, (x, y, z) =>
      noise(x >> 1, y >> 1, z >> 1) > 0.55 ? LEAF_LIGHT : rgb("#5fb0dc"),
    )
    .box(bay(2) + 6, shelf(1), 5, 6, 2, 4, BRASS);
  grid.add(bookPile(4), bay(0), shelf(2), 3).add(pottedSprout(TEAL.colour), bay(0) + 10, shelf(2), 3);
  basket(bay(1), shelf(2));
  books(bay(2), shelf(2), 5, 2);
  // On top: a trailing plant, a pile of books with a cup, a little lamp.
  const above = OPEN_SHELF_TOP;
  grid.softBox(4, above, 2, 15, 6, 10, 2, CREAM.colour).ball(11, above + 9, 7, 9, 5, 6.6, foliage());
  for (const [x, long] of [[2, 14], [7, 9], [15, 17]] as const)
    grid.box(x, above - long, OPEN_SHELF_D - 1, 2, long + 6, 1, (_x, y) => (y % 4 < 2 ? LEAF_LIGHT : LEAF_MID));
  grid
    .add(bookPile(3), 27, above, 2)
    .box(54, above, 5, 5, 2, 5, BRASS)
    .box(56, above + 2, 7, 1, 4, 1, BRASS);
  return grid
    .cylinder(56.5, above + 5, 7.5, 5.4, 8, (_x, y) => (y === above + 5 || y === above + 12 ? MUSTARD.colour : CORAL.colour))
    .cylinder(56.5, above + 12, 7.5, 4, 1, rgb("#fff0b8"));
}

// ---- cloth and rope

const RAIL_W = 76,
  RAIL_H = 76,
  RAIL_D = 14;
function railCurtain(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(RAIL_W, RAIL_H, RAIL_D),
    metal = rgb("#4f4668"),
    top = RAIL_H - 5;
  for (const x of [1, RAIL_W - 4])
    grid
      .box(x, 0, 6, 3, RAIL_H - 2, 3, metal)
      .box(x, 0, 0, 3, 2, RAIL_D, metal)
      .ball(x + 1.5, RAIL_H - 2, 7.5, 2.4, 2, 2.4, BRASS);
  grid.box(1, top, 6, RAIL_W - 2, 2, 2, tone(metal, 1.2));
  const drawn = RAIL_W - 22,
    fold = (u: number) => (u / 6.2) % 1;
  grid.shape(
    6,
    3,
    5,
    drawn,
    top - 5,
    5,
    (u, _v, t) => {
      const f = fold(u);
      return f < 0.5 ? t > 0 : t < 4;
    },
    (_x, _y, z, u, v) => {
      const f = fold(u),
        front = z > 7,
        light = front ? (f < 0.5 ? (f < 0.14 ? 0.86 : 1.08) : 0.86) : f < 0.5 ? 0.86 : 1.06;
      return tone(v < 4 && v > 0 ? tone(colour, 1.2) : colour, light);
    },
  );
  for (let x = 8; x < 6 + drawn; x += 6) grid.box(x, top - 2, 5, 2, 5, 4, BRASS);
  return grid;
}

const ROPE_W = 64,
  ROPE_H = 35;
function ropeBarrier(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(ROPE_W, ROPE_H, 14);
  for (const x of [7, ROPE_W - 7]) {
    grid
      .cylinder(x, 0, 7, 6.6, 2, tone(BRASS, 0.84))
      .cylinder(x, 2, 7, 5, 2, BRASS)
      .cylinder(x, 4, 7, 1.9, 25, (px) => (px < x - 1 ? tone(BRASS, 1.24) : BRASS))
      .cylinder(x, 26, 7, 3, 3, tone(BRASS, 1.1))
      .ball(x, 32, 7, 3.4, 3.4, 3.4, (px, y) => (px < x && y > 32 ? rgb("#fff0b8") : BRASS));
  }
  for (let x = 9; x < ROPE_W - 9; x += 1) {
    const t = (x - 9) / (ROPE_W - 19),
      y = 26 - Math.round(4 * t * (1 - t) * 13);
    grid.softBox(x, y, 5, 1, 4, 4, 0, (px, py, pz) =>
      (px + py + pz) % 4 === 0 ? tone(colour, 0.8) : (px + py) % 4 === 2 ? tone(colour, 1.16) : colour,
    );
  }
  return grid.box(8, 24, 5, 3, 5, 4, BRASS).box(ROPE_W - 11, 24, 5, 3, 5, 4, BRASS);
}

// ---- arches

const ARCH_SPAN = 76,
  ARCH_LEG = 13;
const archOpening = (u: number, v: number) => {
  const c = ARCH_SPAN / 2,
    r = c - ARCH_LEG,
    spring = WALL_HEIGHT - r - 9;
  return Math.abs(u + 0.5 - c) < r && (v < spring || Math.hypot(u + 0.5 - c, v + 0.5 - spring) < r);
};
const STONE_W = 13,
  STONE_H = 9,
  RIM = 8;
/** Passage of big stones: a ring of wedge stones, a keystone that stands out, ivy with flowers on one leg. */
function plainArch(colour: Rgb): ArtGrid {
  const grid = new ArtGrid(ARCH_SPAN, WALL_HEIGHT, 14),
    c = ARCH_SPAN / 2,
    r = c - ARCH_LEG,
    spring = WALL_HEIGHT - r - 9,
    joint = tone(colour, 0.7);
  const fromRim = (u: number, v: number) =>
    v < spring ? Math.abs(u + 0.5 - c) - r : Math.hypot(u + 0.5 - c, v + 0.5 - spring) - r;
  // Three shades of stone in turn, so that neighbours never look the same.
  const wall: ArtPaint = (_x, _y, _z, u, v) => {
    const row = Math.floor(v / STONE_H),
      place = u + (row % 2) * 6;
    return v % STONE_H === STONE_H - 1 || place % STONE_W === STONE_W - 1
      ? joint
      : tone(colour, [1, 0.88, 1.08][(Math.floor(place / STONE_W) + row * 2) % 3]!);
  };
  grid.shape(0, 0, 2, ARCH_SPAN, WALL_HEIGHT - 4, 10, (u, v) => !archOpening(u, v), wall);
  const wedge = (u: number, v: number) =>
    v < spring ? Math.floor(v / STONE_H) : Math.floor((Math.atan2(v - spring, u + 0.5 - c) / Math.PI) * 9) + 21;
  grid.shape(
    0,
    0,
    1,
    ARCH_SPAN,
    WALL_HEIGHT - 4,
    12,
    (u, v) => !archOpening(u, v) && fromRim(u, v) < RIM,
    (_x, _y, _z, u, v) =>
      wedge(u, v) !== wedge(u, v + 1) || wedge(u, v) !== wedge(u + 1, v) || fromRim(u, v) > RIM - 1
        ? joint
        : tone(colour, wedge(u, v) % 2 ? 1 : 1.18),
  );
  grid
    .box(c - 5, WALL_HEIGHT - 16, 0, 10, 13, 14, (_x, _y, _z, u) => (u === 0 || u === 9 ? joint : tone(colour, 1.24)))
    .box(0, WALL_HEIGHT - 4, 0, ARCH_SPAN, 4, 14, (_x, _y, _z, u, v) =>
      (u + 6) % STONE_W === STONE_W - 1 ? joint : v < 3 ? tone(colour, 0.9) : tone(colour, 1.1),
    );
  for (const x of [0, ARCH_SPAN - ARCH_LEG])
    grid.box(x, 0, 0, ARCH_LEG, 6, 14, (_x, _y, _z, _u, v) => tone(colour, v === 5 ? 1.1 : 0.84));
  for (const z of [1, 13])
    for (const [y, x, size] of [[4, 5, 5], [13, 8, 4.4], [22, 4, 4.4], [31, 7, 3.6]] as const)
      grid.ball(x, y, z, size, size, 2, leafy(y - 4, y + 4));
  for (const [x, y] of [[4, 5], [8, 15], [3, 23]] as const)
    grid.box(x, y, 13, 3, 3, 1, ROSE.colour);
  return grid;
}

const ROSE_ARCH_D = 16,
  ROSE_ARCH_R = ARCH_SPAN / 2 - 8,
  ROSE_ARCH_SPRING = WALL_HEIGHT - ROSE_ARCH_R - 6;
/** A place on the rose arch: `way` runs 0..1 from the left foot over the top to the right foot. */
function onRoseArch(way: number): { x: number; y: number } {
  const c = ARCH_SPAN / 2,
    bow = ROSE_ARCH_R * Math.PI,
    along = way * (ROSE_ARCH_SPRING * 2 + bow);
  if (along < ROSE_ARCH_SPRING) return { x: c - ROSE_ARCH_R, y: along };
  if (along > ROSE_ARCH_SPRING + bow) return { x: c + ROSE_ARCH_R, y: ROSE_ARCH_SPRING * 2 + bow - along };
  const angle = Math.PI - (along - ROSE_ARCH_SPRING) / ROSE_ARCH_R;
  return { x: c + Math.cos(angle) * ROSE_ARCH_R, y: ROSE_ARCH_SPRING + Math.sin(angle) * ROSE_ARCH_R };
}
/** A garden arch grown over with roses: one rounded hedge, flowers on both sides, two wooden tubs at its feet. */
function roseArch(flowers: Rgb): ArtGrid {
  const grid = new ArtGrid(ARCH_SPAN, WALL_HEIGHT, ROSE_ARCH_D),
    c = ARCH_SPAN / 2;
  const fromFrame = (u: number, v: number) =>
    v < ROSE_ARCH_SPRING
      ? Math.abs(Math.abs(u + 0.5 - c) - ROSE_ARCH_R)
      : Math.abs(Math.hypot(u + 0.5 - c, v + 0.5 - ROSE_ARCH_SPRING) - ROSE_ARCH_R);
  const bumpy = (u: number, v: number) => (noise(u >> 2, v >> 2) > 0.5 ? 1 : 0);
  grid.shape(
    0,
    4,
    2,
    ARCH_SPAN,
    WALL_HEIGHT - 4,
    ROSE_ARCH_D - 4,
    (u, v, t) => {
      const reach = fromFrame(u, v + 4),
        rim = t < 2 || t > ROSE_ARCH_D - 7;
      return reach < (rim ? 3.4 : 4.8) + bumpy(u, v);
    },
    foliage(),
  );
  const petals = [flowers, tone(flowers, 1.3), WHITE],
    blooms = 23;
  for (let i = 0; i < blooms; i += 1) {
    const { x, y } = onRoseArch(0.07 + (i / (blooms - 1)) * 0.86),
      petal = petals[i % 3]!;
    const fx = Math.round(x - 2.5 + (i % 2 ? 1.6 : -1.6)),
      fy = Math.round(y - 2.5 + ((i * 3) % 4) - 1.5);
    for (const [z, heart] of [[ROSE_ARCH_D - 2, ROSE_ARCH_D - 1], [1, 0]] as const) {
      if (heart === 0 && i % 2) continue;
      grid.shape(
        fx,
        fy,
        z,
        5,
        5,
        1,
        (u, v) => u % 4 !== 0 || v % 4 !== 0,
        (_x, _y, _z, u, v) => (v === 0 || u === 4 ? tone(petal, 0.84) : petal),
      );
      grid.box(fx + 1, fy + 1, heart, 3, 3, 1, (_x, _y, _z, u, v) => (u === 1 && v === 1 ? MUSTARD.colour : tone(petal, 0.9)));
    }
  }
  for (const x of [0, ARCH_SPAN - 16]) {
    grid.box(x, 0, 0, 16, 9, ROSE_ARCH_D, (px, y) =>
      y === 8 ? tone(HONEY.colour, 1.14) : y === 5 ? INK : px % 4 === 3 ? tone(HONEY.colour, 0.8) : HONEY.colour,
    );
    grid.box(x + 1, 8, 1, 14, 1, ROSE_ARCH_D - 2, SOIL);
  }
  return grid;
}

// ---- finishes and list

const PLASTERS = [
  colourFinish("cream", "cream", "ครีม", "#f6e6cb"),
  colourFinish("white", "white", "ขาว", "#f3eee6"),
  colourFinish("sage", "sage", "เขียวเสจ", "#b9cfa8"),
  colourFinish("blush", "blush", "ชมพูอ่อน", "#f3c6b8"),
  colourFinish("sky", "sky blue", "ฟ้าอ่อน", "#a9cde6"),
] as const;
const MARBLES = [
  colourFinish("ivory", "ivory", "งาช้าง", "#f4e9d6"),
  colourFinish("rose", "rose marble", "หินอ่อนชมพู", "#efc3ba"),
  colourFinish("jade", "jade", "หยก", "#a9d6bd"),
] as const;
const TUBES = [
  colourFinish("pink", "pink", "ชมพู", "#ff7fc0"),
  colourFinish("blue", "blue", "ฟ้า", "#5fc8ff"),
  colourFinish("green", "green", "เขียว", "#6fef8f"),
  colourFinish("orange", "orange", "ส้ม", "#ff9a4a"),
] as const;
const BRICKS = [
  colourFinish("red", "red brick", "อิฐแดง", "#d9785a"),
  colourFinish("pale", "pale brick", "อิฐอ่อน", "#ecc9a5"),
  colourFinish("plum", "plum brick", "อิฐม่วง", "#a8708f"),
] as const;
const LACQUER = [WALNUT, HONEY, GOLD, colourFinish("red", "red lacquer", "แดงแล็กเกอร์", "#c9483f"), DARKWOOD] as const;
const ROPES = [colourFinish("red", "red", "แดง", "#d9434a"), NAVY, PLUM, TEAL] as const;
const PROFILES = [BLACK, WHITEWOOD, OAK, WALNUT] as const;
const COLUMN_WORDS = ["column", "pillar", "เสา"],
  DIVIDER_WORDS = ["divider", "partition", "ฉากกั้น", "กั้นห้อง"];

export const STRUCTURE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(PLASTERS, (finish) => ({
    model: "column-plain",
    category: "dividers",
    name: { en: "Column with panels", th: "เสาเหลี่ยมมีบัว" },
    search: COLUMN_WORDS,
    size: [PLAIN, WALL_HEIGHT, PLAIN],
    solid: true,
    build: () => plainColumn(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "column-wood",
    category: "dividers",
    name: { en: "Wooden post", th: "เสาไม้" },
    search: [...COLUMN_WORDS, "wood", "ไม้"],
    size: [PLAIN, WALL_HEIGHT, PLAIN],
    solid: true,
    build: () => woodColumn(finish.colour),
  })),
  ...inFinishes(MARBLES, (finish) => ({
    model: "column-greek",
    category: "dividers",
    name: { en: "Fluted stone column", th: "เสาหินแบบกรีก" },
    search: [...COLUMN_WORDS, "greek", "marble", "กรีก", "หินอ่อน"],
    size: [GREEK, WALL_HEIGHT, GREEK],
    solid: true,
    build: () => greekColumn(finish.colour),
  })),
  ...inFinishes(TUBES, (finish) => ({
    model: "column-neon",
    category: "dividers",
    name: { en: "Column with light tubes", th: "เสาไฟนีออน" },
    search: [...COLUMN_WORDS, "neon", "light", "นีออน"],
    size: [PLAIN, WALL_HEIGHT, PLAIN],
    solid: true,
    light: { radiusM: 2.4, colour: finish.colour },
    build: () => neonColumn(finish.colour),
  })),
  ...inFinishes(BRICKS, (finish) => ({
    model: "column-brick",
    category: "dividers",
    name: { en: "Brick column with posters", th: "เสาอิฐติดโปสเตอร์" },
    search: [...COLUMN_WORDS, "brick", "loft", "อิฐ", "ลอฟต์"],
    size: [PLAIN, WALL_HEIGHT, PLAIN],
    solid: true,
    build: () => brickColumn(finish.colour),
  })),
  ...inFinishes(PLASTERS.slice(0, 3), (finish) => ({
    model: "column-ivy",
    category: "dividers",
    name: { en: "Column with ivy", th: "เสาพันไม้เลื้อย" },
    search: [...COLUMN_WORDS, "ivy", "plant", "ไม้เลื้อย"],
    size: [GREEK, WALL_HEIGHT, GREEK],
    solid: true,
    blocks: [20, 20],
    build: () => ivyColumn(finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "desk-divider",
    category: "dividers",
    name: { en: "Low partition with notes", th: "ฉากกั้นเตี้ยติดโน้ต" },
    search: [...DIVIDER_WORDS, "desk"],
    size: [64, PARTITION_H, PARTITION_D],
    solid: true,
    build: () => lowPartition(64, finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "desk-divider-short",
    category: "dividers",
    name: { en: "Low partition with notes, one metre", th: "ฉากกั้นเตี้ยติดโน้ต ขนาด 1 เมตร" },
    search: [...DIVIDER_WORDS, "desk"],
    size: [32, PARTITION_H, PARTITION_D],
    solid: true,
    build: () => lowPartition(32, finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "desk-divider-plants",
    category: "dividers",
    name: { en: "Partition with plants on top", th: "ฉากกั้นมีกระบะต้นไม้" },
    search: [...DIVIDER_WORDS, "planter", "ต้นไม้"],
    size: [64, 50, 14],
    solid: true,
    build: () => plantPartition(finish.colour),
  })),
  ...inFinishes(PROFILES, (finish) => ({
    model: "glass-screen",
    category: "dividers",
    name: { en: "Glass partition", th: "ฉากกั้นกระจกใส" },
    search: [...DIVIDER_WORDS, "glass", "frosted", "กระจก", "กระจกฝ้า"],
    size: [GLASS.wide, GLASS.high, GLASS.deep],
    solid: true,
    build: () => glassPartition(finish.colour),
  })),
  ...SCREEN_ART.flatMap((art) =>
    inFinishes(LACQUER, (finish) => ({
      model: `folding-screen-${art.id}`,
      category: "dividers",
      name: art.name,
      search: [...DIVIDER_WORDS, "folding screen", "ฉากพับ", ...art.search],
      size: [SCREEN_W, SCREEN_H, SCREEN_D],
      solid: true,
      build: () => foldingScreen(finish.colour, art),
    })),
  ),
  ...inFinishes(WOODS, (finish) => ({
    model: "divider-slats",
    category: "dividers",
    name: { en: "Slatted wood divider", th: "ฉากระแนงไม้" },
    search: [...DIVIDER_WORDS, "slats", "ระแนง"],
    size: [SLATS_W, SLATS_H, 14],
    solid: true,
    build: () => slatDivider(finish.colour),
  })),
  ...inFinishes(WOODS, (finish) => ({
    model: "divider-shelf",
    category: "dividers",
    name: { en: "Open shelf divider", th: "ชั้นโปร่งกั้นห้อง" },
    search: [...DIVIDER_WORDS, "shelf", "bookcase", "ชั้นวางของ"],
    size: [OPEN_SHELF_W, OPEN_SHELF_H, OPEN_SHELF_D],
    solid: true,
    build: () => shelfDivider(finish.colour),
  })),
  ...inFinishes(FABRICS, (finish) => ({
    model: "divider-curtain",
    category: "dividers",
    name: { en: "Curtain on a rail", th: "ม่านกั้นห้องแบบราว" },
    search: [...DIVIDER_WORDS, "curtain", "ผ้าม่าน"],
    size: [RAIL_W, RAIL_H, RAIL_D],
    solid: true,
    build: () => railCurtain(finish.colour),
  })),
  ...inFinishes(ROPES, (finish) => ({
    model: "velvet-rope",
    category: "dividers",
    name: { en: "Velvet rope on gold posts", th: "เสาทองกั้นเชือกกำมะหยี่" },
    search: ["queue", "barrier", "velvet rope", "คิว", "เสากั้น"],
    size: [ROPE_W, ROPE_H, 14],
    solid: true,
    build: () => ropeBarrier(finish.colour),
  })),
  ...inFinishes([...PLASTERS, BRICKS[0]], (finish) => ({
    model: "arch-stone",
    category: "dividers",
    name: { en: "Archway", th: "ซุ้มประตูโค้ง" },
    search: ["arch", "door", "ซุ้ม", "ทางเข้า"],
    size: [ARCH_SPAN, WALL_HEIGHT, 14],
    build: () => plainArch(finish.colour),
  })),
  ...inFinishes([ROSE, CORAL, MUSTARD, PLUM], (finish) => ({
    model: "arch-roses",
    category: "dividers",
    name: { en: "Wedding arch with roses", th: "ซุ้มกุหลาบงานแต่ง" },
    search: ["arch", "wedding", "flowers", "ซุ้ม", "งานแต่ง", "ดอกไม้"],
    size: [ARCH_SPAN, WALL_HEIGHT, ROSE_ARCH_D],
    build: () => roseArch(finish.colour),
  })),
];
