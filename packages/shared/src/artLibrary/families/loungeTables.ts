import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, FABRICS, HONEY, INK, LEAVES, METAL, MUSTARD, NAVY, OAK, PAPER, ROSE, TEAL, WALNUT, WOODS, rgb, tone,
  wood,
} from "../materials.js";
import { bookPile, mug, pottedSprout } from "../smallThings.js";
import { blossomBranch, fruitBowl, lyingBook, openBook, teapot, wicker, woolBall } from "./loungeKeepsakes.js";
import { accentsFor, cornerFeet, modulo, steam, surface, tartan, trimmed, type Surface } from "./loungeParts.js";
import { oval } from "./workParts.js";

// Low tables for sofas and beds. Each one keeps free room on its top, so that people can put their own things there.

const COFFEE_TOP = 15;
const BRASS = rgb("#f0c25a");
const GLOW = ART_EFFECT.glow;
const GRASS = LEAVES[1]!;

/** Round slice of wood: straight boards with a darker rim. */
function roundBoard(colour: Rgb, cx: number, cz: number, radius: number): Surface {
  const boards = surface(wood(colour, 7));
  return (x, y, z, u, v, t) =>
    (Math.hypot(x + 0.5 - cx, z + 0.5 - cz) > radius - 1.6 ? tone(colour, 0.86) : boards(x, y, z, u, v, t));
}

/** Legs, an open shelf and a rounded top with end boards. */
function coffeeTable(colour: Rgb): ArtGrid {
  const width = 48, depth = 27, art = new ArtGrid(width, 28, depth), dark = tone(colour, 0.76);
  for (const x of [3, width - 7]) for (const z of [3, depth - 7]) art.box(x, 0, z, 4, COFFEE_TOP - 3, 4, dark);
  art.box(4, 4, 4, width - 8, 2, depth - 8, wood(tone(colour, 0.88), 6))
    .box(5, COFFEE_TOP - 5, 4, width - 10, 2, depth - 8, dark);
  const boards = surface(wood(colour, 8)), ends = tone(colour, 0.9);
  art.roundTop(
    0, COFFEE_TOP - 3, 0, width, 3, depth, 4,
    (x, y, z, u, v, t) =>
      (u < 4 || u > width - 5 ? (u === 3 || u === width - 4 ? tone(colour, 0.78) : ends) : boards(x, y, z, u, v, t)),
  );
  // On the shelf: magazines and a basket.
  art.add(lyingBook(NAVY.colour, 13, 9), 8, 6, 13)
    .box(27, 6, 11, 13, 5, 12, wicker())
    .box(28, 10, 12, 11, 1, 10, tone(CREAM.colour, 0.96));
  return art;
}
function dressedCoffeeTable(colour: Rgb): ArtGrid {
  const art = coffeeTable(colour);
  art.add(bookPile(3), 5, COFFEE_TOP, 4).add(pottedSprout(TEAL.colour, 1), 34, COFFEE_TOP, 3);
  art.cylinder(21, COFFEE_TOP, 19, 3.6, 1, ROSE.colour).add(mug(CORAL.colour), 19, COFFEE_TOP + 1, 17);
  return steam(art, 20, COFFEE_TOP + 6, 18, 4);
}

/** Three slanted legs under a round top with a crocheted mat, on it cake and a fork. */
function roundCoffeeTable(colour: Rgb): ArtGrid {
  const size = 38, c = size / 2, art = new ArtGrid(size, COFFEE_TOP + 9, size), board = roundBoard(colour, c, c, 18.8);
  for (const angle of [0.5, 2.6, 4.7]) {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    art.bar(c + dx * 9, COFFEE_TOP - 3, c + dz * 9, c + dx * 14, 0, c + dz * 14, 3, tone(colour, 0.76));
  }
  art.cylinder(c, COFFEE_TOP - 4, c, 14, 1, tone(colour, 0.7));
  /** The mat lies level with the wood: cream, with one coloured round and a scalloped edge. */
  art.cylinder(c, COFFEE_TOP - 3, c, 18.9, 3, (x, y, z, u, v, t) => {
    const dx = x + 0.5 - c, dz = z + 0.5 - c, r = Math.hypot(dx, dz);
    if (y < COFFEE_TOP - 1 || r > 11.4 + Math.cos(Math.atan2(dz, dx) * 12) * 0.8) return board(x, y, z, u, v, t);
    return r > 8.6 && r < 10 ? TEAL.colour : CREAM.colour;
  });
  art.cylinder(17.5, COFFEE_TOP, 18, 6.4, 1, tone(PAPER, 1.1)).box(26, COFFEE_TOP, 14, 1, 1, 10, METAL)
    .box(25, COFFEE_TOP, 12, 3, 1, 3, METAL);
  art.shape(
    13, COFFEE_TOP + 1, 14, 9, 5, 9,
    (u, _v, t) => u + t < 9,
    (_x, _y, _z, u, v, t) => (v === 4 ? tone(ROSE.colour, 1.1) : v === 2 ? PAPER : u + t === 8 ? tone(MUSTARD.colour, 1.25)
      : MUSTARD.colour),
  );
  return art.box(14, COFFEE_TOP + 6, 15, 3, 2, 3, CORAL.colour);
}

/** A sheet of glass in a slim frame: it shows the shelf below in paler colours. */
function glassTable(frame: Rgb): ArtGrid {
  const width = 48, depth = 28, art = new ArtGrid(width, COFFEE_TOP + 1, depth), glass = rgb("#a9dde2");
  for (const x of [1, width - 4]) for (const z of [1, depth - 4]) art.box(x, 0, z, 3, COFFEE_TOP - 2, 3, frame);
  for (const x of [1, width - 4]) art.box(x + 1, 3, 4, 1, 1, depth - 8, frame);
  art.box(3, 4, 3, width - 6, 1, depth - 6, wood(HONEY.colour, 6))
    .add(lyingBook(CORAL.colour, 14, 10), 7, 5, 14)
    .add(lyingBook(NAVY.colour, 13, 9), 27, 5, 14);
  /** What lies on the shelf shines through the glass, moved up a little because one looks at it from above. */
  const through: ArtPaint = (x, _y, z) => {
    if (x < 2 || z < 2 || x > width - 3 || z > depth - 3) return tone(frame, 1.1);
    if (modulo(x + z, 29) < 3 || modulo(x + z, 29) === 5) return tone(glass, 1.4);
    if (z > 5 && z < 15 && x > 6 && x < 21) return tone(CORAL.colour, 1.24);
    if (z > 5 && z < 14 && x > 26 && x < 40) return rgb("#8fa3d8");
    return z === 22 || z === 15 ? tone(glass, 0.93) : glass;
  };
  art.roundTop(0, COFFEE_TOP - 2, 0, width, 2, depth, 2, through);
  return art.add(openBook(TEAL.colour), 25, COFFEE_TOP - 2, 6);
}

/** Travelling trunk with belts, brass corners and stickers from three journeys. */
function trunkTable(colour: Rgb): ArtGrid {
  const width = 48, depth = 28, top = 17, art = new ArtGrid(width, top + 1, depth), strap = tone(WALNUT.colour, 0.9);
  const skin: ArtPaint = (_x, y, _z, u) => {
    if (y === 11) return tone(colour, 0.62);
    if ((u > 8 && u < 13) || (u > width - 14 && u < width - 9)) {
      return y % 5 === 1 && (u === 9 || u === width - 13) ? BRASS : strap;
    }
    return y === 12 ? tone(colour, 1.16) : u % 6 === 0 ? tone(colour, 0.92) : colour;
  };
  art.softBox(1, 1, 1, width - 2, top - 1, depth - 2, 1, skin).box(3, 0, 3, width - 6, 1, depth - 6, INK);
  for (const x of [0, width - 5]) {
    for (const y of [1, top - 4]) for (const z of [0, depth - 5]) art.softBox(x, y, z, 5, 4, 5, 1, BRASS);
  }
  art.box(21, 7, depth - 2, 6, 6, 2, (_x, _y, _z, u, v) => (u > 1 && u < 4 && v > 0 && v < 3 ? INK : BRASS));
  for (const x of [0, width - 1]) {
    art.box(x, 7, 9, 1, 3, 10, (_x, _y, _z, _u, v, t) => (v === 0 || t < 2 || t > 7 ? strap : null));
  }
  // Stickers on top and on the front: a sun, a wave and a flag.
  art.box(
    17, top - 1, 6, 9, 1, 7,
    (_x, _y, _z, u, _v, t) => ((u - 4) ** 2 + (t - 3) ** 2 < 7 ? MUSTARD.colour : tone(CORAL.colour, 1.1)),
  );
  art.box(
    26, top - 1, 14, 8, 1, 8,
    (_x, _y, _z, u, _v, t) =>
      ((u - 3.5) ** 2 + (t - 3.5) ** 2 > 17 ? null : modulo(t + Math.abs((u % 4) - 2), 4) < 2 ? PAPER : TEAL.colour),
  );
  return art.box(14, 3, depth - 2, 6, 5, 1, (_x, _y, _z, u) => (u < 2 ? NAVY.colour : u < 4 ? PAPER : CORAL.colour))
    .box(29, 4, depth - 2, 6, 5, 1, (_x, _y, _z, u, v) => ((u + v) % 3 === 0 ? PAPER : ROSE.colour));
}

/** Tray with a rim on crossed legs, set for tea. */
function trayTable(colour: Rgb): ArtGrid {
  const width = 44, depth = 28, art = new ArtGrid(width, 28, depth), leg = tone(colour, 0.76);
  for (const z of [3, depth - 4]) {
    art.bar(6, 0, z, width - 8, COFFEE_TOP - 4, z, 3, leg).bar(width - 8, 0, z, 6, COFFEE_TOP - 4, z, 3, tone(leg, 0.9));
  }
  for (const x of [5, width - 8]) art.box(x, 1, 4, 2, 2, depth - 8, leg).box(x, COFFEE_TOP - 4, 4, 2, 2, depth - 8, leg);
  art.roundTop(0, COFFEE_TOP - 2, 0, width, 5, depth, 3, wood(tone(colour, 1.04), 40))
    .roundTop(2, COFFEE_TOP, 2, width - 4, 3, depth - 4, 2, null);
  art.roundTop(
    2, COFFEE_TOP - 1, 2, width - 4, 1, depth - 4, 2,
    (_x, _y, _z, u, _v, t) => (modulo(u + t, 8) < 1 || modulo(u - t, 8) < 1 ? tone(colour, 0.8) : tone(colour, 0.94)),
  );
  for (const x of [0, width - 2]) {
    art.box(x, COFFEE_TOP + 1, 10, 2, 1, 8, null).box(x, COFFEE_TOP + 2, 10, 2, 1, 8, tone(colour, 1.2));
  }
  art.add(teapot(TEAL.colour), 4, COFFEE_TOP, 4).add(mug(PAPER), 26, COFFEE_TOP, 6);
  return steam(art, 28, COFFEE_TOP + 5, 8, 5);
}

const NEST_TOP = 20;
/** Three tables of the same wood that slide under each other, pulled out like the steps of a stair. */
function nestOfTables(colour: Rgb): ArtGrid {
  const art = new ArtGrid(48, NEST_TOP + 6, 30), leg = tone(colour, 0.7), edge = tone(colour, 0.72);
  const table = (x: number, z: number, w: number, d: number, top: number) => {
    for (const lx of [x + 1, x + w - 4]) for (const lz of [z + 1, z + d - 4]) art.box(lx, 0, lz, 3, top - 2, 3, leg);
    const board = surface(wood(tone(colour, 1.06), 8));
    art.roundTop(x, top - 2, z, w, 2, d, 2, (px, py, pz, u, v, t) =>
      (u === 0 || t === 0 || u === w - 1 || t === d - 1 ? edge : board(px, py, pz, u, v, t)));
  };
  table(24, 10, 24, 18, 9);
  table(12, 5, 25, 20, NEST_TOP - 6);
  table(0, 0, 26, 22, NEST_TOP);
  return art.cylinder(43, 9, 19, 2.8, 4, CORAL.colour).cylinder(43, 12, 19, 1.8, 1, WALNUT.colour);
}

/** Round side table with a drawer and a shelf. */
const SIDE_TOP = 21;
function sideTable(colour: Rgb): ArtGrid {
  const size = 24, c = size / 2, art = new ArtGrid(size, SIDE_TOP + 1, size), dark = tone(colour, 0.78);
  for (const [x, z] of [[4, 5], [17, 5], [4, 16], [17, 16]] as const) {
    art.bar(x + 1.5, SIDE_TOP - 4, z + 1.5, x < 9 ? x : x + 3, 0, z < 9 ? z : z + 3, 3, dark);
  }
  art.cylinder(c, 5, c, 9, 2, wood(tone(colour, 0.92), 5)).add(lyingBook(CORAL.colour, 11, 8), 7, 7, 9);
  art.cylinder(c, SIDE_TOP - 9, c, 9.6, 7, tone(colour, 0.94))
    .box(5, SIDE_TOP - 8, 18, 14, 5, 4, tone(colour, 1.08))
    .box(10, SIDE_TOP - 7, 22, 4, 2, 1, BRASS);
  return art.cylinder(c, SIDE_TOP - 2, c, 11.9, 2, roundBoard(colour, c, c, 11.9))
    .roundTop(7, SIDE_TOP, 7, 10, 1, 10, 4, (_x, _y, _z, u, _v, t) => ((u + t) % 3 === 0 ? tone(PAPER, 0.86) : PAPER));
}

/** A light wicker basket with a handle at each side; a wooden lid makes it a table, a striped blanket hangs out in front. */
function basketTable(colour: Rgb): ArtGrid {
  const width = 34, depth = 24, cx = 17, cz = 11, art = new ArtGrid(width, SIDE_TOP, depth), straw = rgb("#ffcc66");
  const weave: Surface = (x, y) =>
    (y < 2 ? tone(straw, 0.6) : (Math.floor(x / 5) + Math.floor(y / 5)) % 2 ? tone(straw, 0.82) : tone(straw, 1.2));
  oval(art, cx, 0, cz, 12.4, 11, SIDE_TOP - 3, weave);
  for (const side of [0, width - 6]) art.box(side, 5, 11, 6, 11, 4, (_x, _y, _z, u, v) =>
    (v > 2 && v < 8 && (side === 0 ? u > 2 : u < 3) ? null : tone(straw, 0.6)));
  art.box(12, 4, 20, 10, 14, 3, (_x, _y, _z, u) => (u > 3 && u < 6 ? PAPER : TEAL.colour));
  const lid = surface(wood(tone(colour, 1.05), 7));
  return oval(art, cx, SIDE_TOP - 3, cz - 1, 12.6, 9.6, 3, (x, y, z, u, v, t) =>
    (Math.hypot((x + 0.5 - cx) / 12.6, (z + 1.5 - cz) / 9.6) > 0.86 ? tone(colour, 0.8) : lid(x, y, z, u, v, t)));
}

/** A slice of a log: bark around it, rings on top, a mushroom at its foot. */
function stumpTable(bark: Rgb): ArtGrid {
  const width = 30, depth = 27, top = 17, art = new ArtGrid(width, top, depth), c = 14, cz = 13, core = rgb("#efcf95");
  const edge = (x: number, z: number) => 11.6 + Math.sin(Math.atan2(z - cz, x - c) * 5) * 0.8;
  const furrows: Surface = (x, y, z) => {
    const a = Math.floor((Math.atan2(z + 0.5 - cz, x + 0.5 - c) + 4) * 7);
    return modulo(a + Math.floor(y / 6), 3) === 0 ? tone(bark, 0.74) : modulo(a, 3) === 1 ? tone(bark, 1.1) : bark;
  };
  art.shape(0, 0, 0, width, top, depth, (u, v, t) =>
    Math.hypot(u + 0.5 - c, t + 0.5 - cz) <= edge(u, t) + (v < 2 ? 1.6 : v < 4 ? 0.7 : 0), (x, y, z, u, v, t) => {
      const r = Math.hypot(x + 0.5 - c, z + 0.5 - cz);
      if (y < top - 1 || r > edge(x, z) - 1.4) return furrows(x, y, z, u, v, t);
      return r < 1.4 || Math.floor(r + Math.sin(Math.atan2(z - cz, x - c) * 3) * 0.6) % 3 === 0 ? tone(core, 0.84) : core;
    });
  art.box(4, 12, 23, 7, 3, 2, GRASS).box(5, 15, 21, 4, 1, 3, tone(GRASS, 1.12));
  return art.box(24, 0, 20, 2, 5, 2, PAPER)
    .roundTop(22, 5, 18, 6, 2, 6, 2, (_x, _y, _z, u, _v, t) => ((u * 2 + t) % 5 === 0 ? PAPER : CORAL.colour))
    .box(23, 7, 19, 4, 1, 4, CORAL.colour)
    .box(20, 0, 23, 2, 3, 2, PAPER)
    .box(19, 3, 22, 4, 2, 4, CORAL.colour);
}

/** Narrow table for a wall or the back of a sofa. */
const CONSOLE_TOP = 27;
function consoleTable(colour: Rgb): ArtGrid {
  const width = 64, depth = 16, art = new ArtGrid(width, CONSOLE_TOP + 49, depth), dark = tone(colour, 0.78);
  cornerFeet(art, 1, 1, width - 2, depth - 3, CONSOLE_TOP - 2, dark);
  art.box(2, 4, 2, width - 4, 2, depth - 5, wood(tone(colour, 0.9), 5))
    .box(2, CONSOLE_TOP - 9, 2, width - 4, 7, depth - 5, tone(colour, 0.92));
  for (const x of [5, 25, 45]) {
    art.box(x, CONSOLE_TOP - 8, depth - 3, 15, 5, 1, tone(colour, 1.08)).box(x + 6, CONSOLE_TOP - 6, depth - 2, 3, 2, 1, BRASS);
  }
  art.roundTop(0, CONSOLE_TOP - 2, 0, width, 2, depth, 2, wood(colour, 6));
  for (const [x, w] of [[7, 16], [41, 16]] as const) art.box(x, 6, 2, w, 8, 11, wicker()).box(x + 1, 13, 3, w - 2, 1, 9, null);
  art.add(woolBall(CORAL.colour, 4), 9, 9, 3)
    .add(woolBall(TEAL.colour, 4), 15, 8, 4)
    .box(43, 12, 3, 12, 3, 9, (x, y, z) => tartan(MUSTARD.colour, tone(MUSTARD.colour, 1.2), PAPER, 5)(x, y + z));
  for (let i = 0; i < 4; i += 1) {
    art.box(27 + i * 3, 6, 4, 2, 9 + (i % 3), 8, [NAVY.colour, CREAM.colour, ROSE.colour, TEAL.colour][i]!);
  }
  art.add(blossomBranch(CREAM.colour), 1, CONSOLE_TOP, 1);
  // Bowl for the keys.
  return art.cylinder(51, CONSOLE_TOP, 8, 3, 3, NAVY.colour, 0, 5)
    .cylinder(51, CONSOLE_TOP + 2, 8, 3.6, 1, BRASS)
    .box(50, CONSOLE_TOP + 3, 7, 4, 1, 2, METAL);
}

/** Low table with a thick quilt that swells out from under its top. In front the quilt is lifted: it glows warm below. */
function kotatsu(quilt: Rgb): ArtGrid {
  const width = 68, depth = 58, top = 13, art = new ArtGrid(width, top + 13, depth), [first] = accentsFor(quilt), fold = 9;
  const dark = tone(quilt, 0.74), light = tone(quilt, 1.2);
  /** Cubes from the outer edge of the quilt; its rim waves in and out with the folds. */
  const place = (x: number, z: number) => {
    const fromSide = Math.min(x, width - 1 - x), fromEnd = Math.min(z, depth - 1 - z), side = fromSide < fromEnd;
    const run = modulo(side ? z - 2 : x + 2, fold), corner = Math.max(0, 9 - Math.max(fromSide, fromEnd));
    return { run, inset: Math.min(fromSide, fromEnd) - (run < 2 ? 1.5 : 0) - corner * 0.7 };
  };
  const swell = (inset: number) => (inset < 0 ? 0 : inset < 2 ? 4 : inset < 5 ? 7 : inset < 9 ? 10 : 11);
  art.shape(0, 0, 0, width, 11, depth, (u, v, t) => v < swell(place(u, t).inset), (x, y, z) => {
    const { run, inset } = place(x, z);
    if (y < 2 || inset < 1) return first;
    return run < 2 ? dark : run < 4 ? light : quilt;
  });
  // The lifted corner of the quilt and the light of the heater behind it.
  art.shape(24, 0, depth - 12, 20, 9, 12, (u, v) => Math.abs(u - 9.5) < 10 - v, null)
    .shape(24, 0, depth - 13, 20, 9, 1, (u, v) => Math.abs(u - 9.5) < 10 - v, (_x, y) =>
      (y < 4 ? rgb("#ffd257") : rgb("#ff9238")), GLOW)
    .shape(24, 0, depth - 12, 20, 1, 10, (u) => Math.abs(u - 9.5) < 9, (_x, _y, z) =>
      (z > depth - 6 ? rgb("#e8813a") : rgb("#ffb347")), GLOW);
  art.roundTop(10, top - 2, 9, width - 20, 2, depth - 22, 3, wood(tone(OAK.colour, 1.06), 9));
  art.add(fruitBowl(NAVY.colour, rgb("#ff9d3c")), 18, top, 14).add(mug(PAPER), 42, top, 20);
  return steam(art, 43, top + 5, 21, 4);
}

const TRUNK_SKINS = [
  {
    id: "cognac",
    name: { en: "cognac leather", th: "หนังสีคอนยัก" },
    swatch: rgb("#c07a40"),
  }, { id: "green", name: { en: "green", th: "เขียว" }, swatch: rgb("#5b9a72") },
  {
    id: "blue",
    name: { en: "blue", th: "น้ำเงิน" },
    swatch: rgb("#4f78b8"),
  }, { id: "red", name: { en: "red", th: "แดง" }, swatch: rgb("#c4584e") },
] as const satisfies readonly ArtFinish[];
const FRAMES = [
  {
    id: "brass",
    name: { en: "brass", th: "ทองเหลือง" },
    swatch: BRASS,
  }, {
    id: "black",
    name: { en: "black", th: "ดำ" },
    swatch: INK,
  }, { id: "walnut", name: { en: "walnut", th: "ไม้วอลนัต" }, swatch: WALNUT.colour },
] as const satisfies readonly ArtFinish[];
const BARKS = [
  {
    id: "oak",
    name: { en: "oak bark", th: "เปลือกไม้โอ๊ก" },
    swatch: rgb("#8a5a3c"),
  }, { id: "birch", name: { en: "birch bark", th: "เปลือกไม้เบิร์ช" }, swatch: rgb("#eadfce") },
] as const satisfies readonly ArtFinish[];

const TABLE_WORDS = ["table", "โต๊ะ"] as const;
type TableModel = Pick<ArtModelDef, "model" | "name" | "size"> & { top: number; words?: readonly string[] };
const table = ({ words = [], ...rest }: TableModel, build: () => ArtGrid): Omit<ArtModelDef, "asset" | "finish"> =>
  ({ ...rest, category: "home", search: [...TABLE_WORDS, ...words], solid: true, build: () => trimmed(build()) });
const COFFEE_WORDS = ["coffee table", "sofa table", "โต๊ะกลาง", "โต๊ะกาแฟ"] as const;

export const TABLE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      table(
        {
          model: "coffee-table",
          name: { en: "Coffee table with books and tea", th: "โต๊ะกลางพร้อมหนังสือและชา" },
          words: COFFEE_WORDS,
          size: [48, 26, 27],
          top: COFFEE_TOP,
        },
        () => dressedCoffeeTable(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      table(
        {
          model: "coffee-table-plain",
          name: { en: "Coffee table", th: "โต๊ะกลาง" },
          words: COFFEE_WORDS,
          size: [48, COFFEE_TOP, 27],
          top: COFFEE_TOP,
        },
        () => coffeeTable(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      table(
        {
          model: "coffee-table-round",
          name: { en: "Round coffee table with cake", th: "โต๊ะกลางทรงกลมกับเค้ก" },
          words: [...COFFEE_WORDS, "cake", "เค้ก"],
          size: [38, 23, 38],
          top: COFFEE_TOP,
        },
        () => roundCoffeeTable(colour),
      ),
  ),
  ...inFinishes(
    FRAMES,
    ({ swatch }) =>
      table(
        {
          model: "coffee-table-glass",
          name: { en: "Glass coffee table", th: "โต๊ะกลางกระจก" },
          words: [...COFFEE_WORDS, "glass", "กระจก"],
          size: [48, COFFEE_TOP + 1, 28],
          top: COFFEE_TOP,
        },
        () => glassTable(swatch),
      ),
  ),
  ...inFinishes(
    TRUNK_SKINS,
    ({ swatch }) =>
      table(
        {
          model: "coffee-table-trunk",
          name: { en: "Travelling trunk", th: "หีบเดินทาง" },
          words: [...COFFEE_WORDS, "chest", "travel", "หีบ"],
          size: [48, 17, 28],
          top: 17,
        },
        () => trunkTable(swatch),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      table(
        {
          model: "coffee-table-tray",
          name: { en: "Tray table set for tea", th: "โต๊ะถาดน้ำชา" },
          words: [...COFFEE_WORDS, "tray", "ถาด"],
          size: [44, 27, 28],
          top: COFFEE_TOP,
        },
        () => trayTable(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      table(
        {
          model: "nest-of-tables",
          name: { en: "Nest of three tables", th: "โต๊ะซ้อนชุดสามตัว" },
          words: ["nested", "ซ้อน"],
          size: [48, 20, 28],
          top: NEST_TOP,
        },
        () => nestOfTables(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      table(
        {
          model: "side-table",
          name: { en: "Round side table", th: "โต๊ะข้างทรงกลม" },
          words: ["bedside", "ข้างเตียง"],
          size: [24, SIDE_TOP + 1, 24],
          top: SIDE_TOP,
        },
        () => sideTable(colour),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      table(
        {
          model: "side-table-basket",
          name: { en: "Basket side table", th: "โต๊ะข้างตะกร้าหวาย" },
          words: ["basket", "wicker", "ตะกร้า"],
          size: [34, 21, 23],
          top: SIDE_TOP,
        },
        () => basketTable(colour),
      ),
  ),
  ...inFinishes(
    BARKS,
    ({ swatch }) =>
      table(
        {
          model: "side-table-stump",
          name: { en: "Tree stump table", th: "โต๊ะตอไม้" },
          words: ["log", "tree", "ตอไม้"],
          size: [27, 17, 27],
          top: 17,
        },
        () => stumpTable(swatch),
      ),
  ),
  ...inFinishes(
    WOODS,
    ({ colour }) =>
      table(
        {
          model: "console-table",
          name: { en: "Console table", th: "โต๊ะคอนโซลติดผนัง" },
          words: ["hall", "entrance", "ทางเข้า"],
          size: [64, 75, 16],
          top: CONSOLE_TOP,
        },
        () => consoleTable(colour),
      ),
  ),
  ...inFinishes(
    FABRICS,
    ({ colour }) =>
      table(
        {
          model: "kotatsu",
          name: { en: "Warm table with quilt", th: "โต๊ะอุ่นขาแบบญี่ปุ่น" },
          words: ["kotatsu", "japanese", "โคทัตสึ", "ญี่ปุ่น"],
          size: [68, 26, 58],
          top: 13,
        },
        () => kotatsu(colour),
      ),
  ),
];
