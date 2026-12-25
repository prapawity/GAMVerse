import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, MUSTARD, PAPER, noise, rgb, tone } from "../materials.js";
import {
  DEEP_GREEN,
  FRESH_GREEN,
  GOLDEN_ANGLE,
  GOLD_LEAF,
  GREEN,
  ORANGE_LEAF,
  PINK_BLOSSOM,
  RED_LEAF,
  VIOLET_BLOSSOM,
  WHITE_BLOSSOM,
  archingLeaf,
  bark,
  crown,
  dab,
  flower,
  hangFruit,
  leafClump,
  limb,
  paintFlower,
  ribbed,
  roundFruit,
  surfaceAt,
  toothed,
  trimmed,
  trunk,
  type FlowerLook,
  type Leaf,
  type LeafTones,
} from "./gardenParts.js";

// Trees of the garden and the street. People walk under the crown, so only the trunk blocks the way.

const BARK_BROWN = rgb("#8f5f42"), BARK_GREY = rgb("#a3917f"), CREAM_BARK = rgb("#f4ede1");

export type LeafFinish = ArtFinish & { leaves: LeafTones };
export const leafFinish = (id: string, en: string, th: string, leaves: LeafTones): LeafFinish => ({
  id,
  name: { en, th },
  swatch: leaves[2],
  leaves,
});
const SUMMER_GREEN = leafFinish("green", "green", "เขียว", GREEN),
  SPRING = leafFinish("spring", "spring green", "เขียวใบอ่อน", FRESH_GREEN);
const DEEP = leafFinish("deep", "deep green", "เขียวเข้ม", DEEP_GREEN);
const GOLD = leafFinish("gold", "gold", "เหลืองทอง", GOLD_LEAF), ORANGE = leafFinish("orange", "orange", "ส้ม", ORANGE_LEAF);
const RED = leafFinish("red", "red", "แดง", RED_LEAF);
const LEAFY = [SUMMER_GREEN, SPRING, DEEP, GOLD, ORANGE, RED] as const;
const BLOSSOMS = [
  leafFinish("pink", "pink", "ชมพู", PINK_BLOSSOM),
  leafFinish("white", "white", "ขาว", WHITE_BLOSSOM),
  leafFinish("violet", "violet", "ม่วง", VIOLET_BLOSSOM),
] as const;

type Bunch = readonly [x: number, y: number, z: number, size: number];
/** Leaf bunches at chosen places; `flatness` is their half height compared with their radius. */
function bunches(tree: ArtGrid, places: readonly Bunch[], leaves: LeafTones, flatness = 0.4): void {
  for (const [x, y, z, size] of places) leafClump(tree, x, y, z, size, size * flatness, size * 0.94, leaves);
}

function roundTree(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(80, 100, 80),
    c = 40;
  trunk(tree, c, c, 46, 6, 4.8, BARK_BROWN);
  crown(
    tree,
    c,
    c,
    [
      { count: 1, radius: 0, y: 55, size: 19 }, { count: 6, radius: 15, y: 50, size: 12.4, turn: 0.52 },
      { count: 5, radius: 10, y: 63, size: 12, turn: 0.95 }, { count: 1, radius: 0, y: 70, size: 12.4 },
    ],
    leaves,
  );
  return trimmed(tree);
}

/** A tree that the wind has bent: the long slanting trunk stays in sight and the crown sits to one side. */
function leaningTree(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(80, 100, 72),
    foot = 32,
    cz = 36,
    brown = bark(BARK_BROWN);
  trunk(tree, foot, cz, 8, 7, 6, BARK_BROWN);
  limb(tree, [foot, 4, cz], [foot + 12, 48, cz], 9, brown);
  limb(tree, [foot + 7, 32, cz], [foot - 4, 52, cz + 1], 5, brown);
  bunches(
    tree,
    [
      [48, 56, 34, 17], [24, 55, 37, 11], [62, 52, 38, 12], [42, 50, 48, 11], [56, 64, 28, 12], [38, 66, 30, 12],
      [54, 62, 44, 11], [48, 75, 34, 11],
    ],
    leaves,
  );
  return trimmed(tree);
}

/** The big old oak: thick roots, low heavy branches, and an owl that lives in its trunk. */
function oldOak(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(124, 122, 116),
    cx = 62,
    cz = 54,
    colour = tone(BARK_BROWN, 0.94),
    brown = bark(colour);
  trunk(tree, cx, cz, 54, 13, 10, colour, 5);
  crown(
    tree,
    cx,
    cz - 2,
    [
      { count: 1, radius: 0, y: 78, size: 29 }, { count: 6, radius: 25, y: 77, size: 16, turn: 0.52 },
      { count: 5, radius: 15, y: 93, size: 16, turn: 0.95 }, { count: 1, radius: 0, y: 103, size: 15.5 },
    ],
    leaves,
  );
  // The lower bunches leave a gap at the front, where the owl looks out.
  for (const angle of [0.55, -0.7, -2.4, 2.6]) {
    const x = cx + Math.cos(angle) * 36,
      y = 60 + noise(Math.round(angle * 10)) * 5,
      z = cz + Math.sin(angle) * 32;
    limb(tree, [cx, 36, cz], [x, y - 4, z], 7, brown);
    leafClump(tree, x, y, z, 16.4, 6, 15.4, leaves);
  }
  owlHollow(tree, cx, 14, surfaceAt(tree, cx, cz, Math.PI / 2, 24)![2]);
  return trimmed(tree);
}
/** A dark hole in the bark with a lighter rim, and a round owl that looks out with two big eyes. */
function owlHollow(grid: ArtGrid, cx: number, y0: number, z: number): void {
  const feather = rgb("#c9925c"),
    chest = rgb("#f3d9ae"),
    beak = rgb("#ff9a4d");
  const fromHole = (x: number, y: number) => ((x + 0.5 - cx) / 8) ** 2 + ((y + 0.5 - y0 - 9) / 10) ** 2;
  grid.box(cx - 11, y0 - 3, z - 7, 22, 24, 8, (x, y, pz) => {
    if (!grid.at(x, y, pz) || fromHole(x, y) > 1.45) return null;
    return fromHole(x, y) < 1 ? INK : tone(BARK_BROWN, 1.25);
  });
  grid.softBox(cx - 6, y0, z - 3, 12, 14, 5, 3, (_x, y, _z, u) => (y < y0 + 6 && u > 2 && u < 9 ? chest : feather));
  for (const x of [cx - 5, cx + 1])
    grid.box(x, y0 + 7, z + 2, 4, 5, 1, (px, y) => (px > x && px < x + 3 && y > y0 + 7 && y < y0 + 11 ? INK : PAPER));
  grid
    .box(cx - 1, y0 + 5, z + 2, 2, 3, 1, beak)
    .box(cx - 6, y0 + 13, z - 1, 3, 3, 2, feather)
    .box(cx + 3, y0 + 13, z - 1, 3, 3, 2, feather);
}

/** Cherry: a wide, low cloud of blossom with dark forked branches showing below it. */
function cherryTree(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(100, 104, 88),
    cx = 50,
    cz = 44,
    brown = bark(rgb("#7a4c4a"));
  trunk(tree, cx, cz, 22, 6, 5, rgb("#7a4c4a"));
  for (const [dx, y, dz] of [
    [-24, 48, 4], [23, 46, 6], [-8, 56, -14], [12, 56, -10], [-3, 48, 18],
  ] as const) {
    const knee = [cx + dx * 0.45, 36, cz + dz * 0.4] as const;
    limb(tree, [cx, 20, cz], knee, 5, brown);
    limb(tree, knee, [cx + dx, y + 8, cz + dz], 3, brown);
  }
  bunches(
    tree,
    [
      [50, 64, 38, 20], [22, 58, 46, 14.5], [38, 56, 56, 14], [61, 55, 58, 14], [79, 59, 46, 14], [70, 68, 32, 14],
      [31, 69, 32, 14], [40, 73, 46, 14], [62, 73, 46, 14], [51, 84, 38, 14],
    ],
    leaves,
    0.42,
  );
  for (const [x, z] of [
    [24, 72], [40, 78], [66, 74], [80, 64], [16, 60],
  ] as const)
    flower(tree, x, 0, z, "small", { petal: leaves[2], heart: leaves[0] });
  return trimmed(tree);
}

function birchTree(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(64, 112, 60),
    cx = 32,
    cz = 30;
  // The black rings of the white bark, three cubes high and only on one side at a time.
  const white: ArtPaint = (x, y) => (y % 12 < 3 && (x + Math.floor(y / 12) * 2) % 5 < 3 ? INK : CREAM_BARK);
  // Two slim stems from one foot.
  tree.bar(cx - 1, 0, cz, cx - 7, 84, cz, 6, white).bar(cx + 3, 0, cz + 1, cx + 13, 70, cz + 2, 5, white);
  bunches(
    tree,
    [
      [31, 66, 28, 13], [18, 56, 32, 10], [46, 57, 33, 11], [38, 68, 36, 10], [20, 71, 32, 10], [43, 78, 28, 10],
      [27, 84, 30, 11], [26, 97, 28, 8],
    ],
    leaves,
    0.46,
  );
  return trimmed(tree);
}

/** Fir: five skirts of branches with pointed rims, the lower ones wider; `snow` lies on their upper sides. */
function pineTree(leaves: LeafTones, snow: Rgb | null): ArtGrid {
  const tree = new ArtGrid(72, 108, 72), c = 36, tiers = 5, points = 9;
  trunk(tree, c, c, 22, 5, 4.4, BARK_BROWN);
  for (let tier = 0; tier < tiers; tier += 1) {
    const reach = 32 - tier * 5.4, low = 13 + tier * 17;
    // Every skirt is three wide steps: a pointed rim, a shoulder and the collar below the next skirt.
    for (const [share, up, tall] of [[1, 0, 6], [0.74, 6, 6], [0.48, 12, 6]] as const) {
      const radius = reach * share, turn = tier * 0.9;
      tree.box(0, low + up, 0, 72, tall, 72, (x, y, z) => {
        const dx = x + 0.5 - c, dz = z + 0.5 - c, away = Math.hypot(dx, dz);
        if (away > radius) return null;
        const point = Math.abs(Math.cos(((Math.atan2(dz, dx) + turn) * points) / 2));
        if (away > radius * (0.84 + 0.16 * point)) return null;
        const isTop = y === low + up + tall - 1;
        if (snow !== null && isTop) return snow;
        return isTop ? (away > radius * 0.8 ? leaves[3] : leaves[2]) : y < low + up + 2 + point * 2 ? leaves[0] : leaves[1];
      });
    }
  }
  leafClump(tree, c, 102, c, 4, 4, 4, snow === null ? leaves : [snow, snow, snow, snow]);
  return trimmed(tree);
}

/** Italian cypress: one tall slim flame, brushed upwards in long strokes. */
function cypress(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(30, 112, 30),
    c = 15;
  trunk(tree, c, c, 14, 3.6, 3, BARK_BROWN, 4);
  // From below: how high each piece starts, how tall it is and how wide.
  const pieces = [
      [9, 10, 10.4], [19, 44, 13], [63, 20, 11], [83, 13, 8], [96, 9, 4.6],
    ] as const,
    tongues = 12;
  for (const [low, tall, radius] of pieces)
    tree.box(0, low, 0, 30, tall, 30, (x, y, z) => {
      const dx = x + 0.5 - c,
        dz = z + 0.5 - c;
      if (Math.hypot(dx, dz) > radius) return null;
      if (y === low + tall - 1) return leaves[3];
      // Long pointed tongues of light run up the sides.
      const around = ((Math.atan2(dz, dx) / Math.PI + 1) / 2) * tongues,
        tongue = Math.floor(around),
        fromMiddle = Math.abs(around - tongue - 0.5) * 2;
      const up = (y + tongue * 19) % 46;
      return up < 34 * (1 - fromMiddle ** 2) ? leaves[2] : up > 42 ? leaves[0] : leaves[1];
    });
  return trimmed(tree);
}

/** Japanese maple: flat layers of leaves with pointed rims on a many-armed trunk, and some leaves on the ground. */
function mapleTree(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(96, 96, 84),
    cx = 48,
    cz = 40,
    reddish = rgb("#7d5146"),
    brown = bark(reddish);
  trunk(tree, cx, cz, 20, 6, 5.4, reddish, 6);
  const layers: readonly Bunch[] = [
    [21, 50, 42, 15], [75, 50, 42, 15], [61, 54, 56, 13], [34, 54, 56, 13], [48, 61, 38, 18], [65, 69, 40, 12.4],
    [31, 69, 40, 12.4], [48, 78, 36, 15],
  ];
  for (const [x, y, z] of layers.slice(0, 4)) limb(tree, [cx, 22, cz], [x, y - 3, z], 4, brown);
  // Pointed rims instead of round scallops: that is what tells a maple from the other round trees.
  for (const [x, y, z, size] of layers) leafClump(tree, x, y, z, size, size * 0.3, size * 0.94, leaves, { tongues: 6, depth: 3 });
  for (let i = 0; i < 6; i += 1) {
    const angle = i * GOLDEN_ANGLE,
      x = Math.round(cx + Math.cos(angle) * (18 + (i % 3) * 5)),
      z = Math.round(cz + Math.sin(angle) * (18 + (i % 3) * 5));
    tree.box(x, 0, z - 1, 1, 1, 3, leaves[2]).box(x - 1, 0, z, 3, 1, 1, leaves[1 + (i % 3)]!);
  }
  return trimmed(tree);
}

type Fronds = { angles: readonly number[]; reach: number; rise: number; droop: number; half?: number; rung?: number };
function fronds(
  grid: ArtGrid,
  from: readonly [number, number, number],
  { angles, reach, rise, droop, half = 6.4, rung = 3 }: Fronds,
  leaves: LeafTones,
): void {
  for (const angle of angles) archingLeaf(grid, { from, angle, reach, rise, droop, half, rung, paint: toothed(leaves) });
}

/** Royal palm: a tall, smooth, pale trunk with a green neck and a round crown that is held high. */
function royalPalm(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(92, 124, 92), c = 46, pale = rgb("#ddd0bc"), neck = 62;
  tree.cylinder(c, 0, c, 8, 3, tone(pale, 0.8));
  for (const [low, tall, radius] of [[3, 17, 5.6], [20, 24, 6.6], [44, 18, 5.4]] as const) {
    tree.cylinder(c, low, c, radius, tall, (_x, y) => (y % 9 === 0 ? tone(pale, 0.8) : pale));
  }
  tree.cylinder(c, neck, c, 4.6, 16, (x) => (x < c - 1 ? leaves[2] : leaves[1]));
  fronds(tree, [c, neck + 13, c], { angles: [0.35, 1.05, 2.1, 2.8, 3.75, 4.7, 5.65], reach: 33, rise: 24, droop: 34 }, leaves);
  fronds(tree, [c, neck + 13, c], { angles: [0.9, 2.5, 4.2], reach: 17, rise: 34, droop: 12, half: 5 }, leaves);
  return trimmed(tree);
}

/** Coconut palm: a trunk that leans out in a long curve, and big nuts that hang free below the leaves. */
function coconutPalm(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(116, 120, 96), foot = 50, cz = 48, husk = rgb("#b08457"), height = 72;
  const lean = (y: number) => Math.round(foot + 18 * Math.sin((y / height) * 1.5));
  tree.cylinder(foot, 0, cz, 8, 3, tone(husk, 0.82));
  for (let y = 0; y < height; y += 8) {
    tree.cylinder(lean(y) + 0.5, y, cz, y < 9 ? 6 : 4.6, 8, (_x, py) => (py % 8 < 2 ? tone(husk, 0.78) : tone(husk, 1.06)));
  }
  const top = lean(height);
  fronds(tree, [top, height, cz], { angles: [0.1, 3.05, 3.9, 5.5], reach: 37, rise: 20, droop: 38, half: 7.4, rung: 4 }, leaves);
  fronds(tree, [top, height, cz], { angles: [0.95, 2.2, 4.7], reach: 25, rise: 22, droop: 20, half: 6, rung: 4 }, leaves);
  const nuts = [[-10, 9, "#b9cf52"], [0, 13, "#e0a545"], [10, 9, "#b9cf52"], [-5, -7, "#e0a545"], [6, -7, "#b9cf52"]] as const;
  for (const [dx, dz, colour] of nuts) roundFruit(tree, top + dx - 4, height - 13, cz + dz - 4, 9, rgb(colour));
  return trimmed(tree);
}

type BananaStem = { x: number; z: number; height: number; size: number; angles: readonly number[] };
const BANANA_STEMS: readonly BananaStem[] = [
  { x: 46, z: 40, height: 50, size: 1, angles: [-0.15, 0.55, 2.55, 3.35, 4.7] },
  { x: 30, z: 48, height: 24, size: 0.6, angles: [2.4, 4.0] },
  { x: 62, z: 50, height: 15, size: 0.5, angles: [0.4, 5.6] },
];
/** Banana: fat stems, torn paddle leaves and one hanging bunch with its purple flower. */
function bananaPlant(): ArtGrid {
  const plant = new ArtGrid(96, 104, 88),
    stem = rgb("#b7c468");
  for (const { x, z, height, size, angles } of BANANA_STEMS) {
    plant.cylinder(
      x,
      0,
      z,
      5 * size + 1,
      height,
      (px, y) => (noise(px, y >> 3, x) > 0.66 ? rgb("#93774c") : px % 3 === 0 ? tone(stem, 0.84) : stem),
      0,
      3 * size + 1,
    );
    angles.forEach((angle, i) =>
      archingLeaf(plant, {
        from: [x, height - 2, z],
        angle,
        reach: 31 * size,
        rise: 27 * size,
        droop: 30 * size,
        half: 7 * size + 0.5,
        belly: 0.52,
        rung: 3,
        paint: bananaLeaf(i % 2 ? GREEN : FRESH_GREEN),
      }),
    );
    for (const angle of size === 1 ? [1.6, 4.0] : []) {
      archingLeaf(plant, {
        from: [x, height - 2, z],
        angle,
        reach: 13 * size,
        rise: 42 * size,
        droop: 12 * size,
        half: 6 * size,
        rung: 4,
        paint: bananaLeaf(FRESH_GREEN),
      });
    }
  }
  bananaBunch(plant, 46, 50, 46, stem);
  return trimmed(plant);
}
/** Pale rib, broad cross veins, a few tears from the wind and a dry tip. */
const bananaLeaf = (leaves: LeafTones): Leaf["paint"] => (along, across, cubeAlong, cubeAcross) => {
  if (cubeAcross === 0) return FRESH_GREEN[3];
  if (cubeAlong % 13 === (cubeAcross > 0 ? 8 : 3) && Math.abs(across) > 0.4) return null;
  return along > 0.92 ? rgb("#c9a94f") : leaves[across < 0 ? 2 : 1];
};
/** Three hands of thick fingers around a stalk beside the stem, with the purple flower hanging below. */
function bananaBunch(grid: ArtGrid, x: number, y: number, z: number, stem: Rgb): void {
  const ripe = rgb("#ffd849"),
    gap = rgb("#c98a26"),
    purple = rgb("#a04a78"),
    hang = x + 16,
    half = 7;
  limb(grid, [x + 2, y, z - 4], [hang, y - 1, z + 3], 4, stem);
  grid.box(hang - 1, y - 32, z + 2, 2, 32, 2, stem);
  for (let hand = 0; hand < 3; hand += 1) {
    const low = y - 12 - hand * 9,
      wide = half - (hand > 1 ? 1.5 : 0),
      fingers = hand > 1 ? 7 : 9;
    grid.cylinder(hang, low + 1, z + 3, wide - 1, 5, gap);
    for (let i = 0; i < fingers; i += 1) {
      const angle = (i / fingers) * Math.PI * 2 + Math.PI / 2,
        [fx, fz] = [Math.round(hang + Math.cos(angle) * wide - 1.5), Math.round(z + 3 + Math.sin(angle) * wide - 1.5)];
      // Every finger is thick, light on one side, and its tip turns up with a brown end.
      grid.box(fx, low, fz, 3, 8, 3, (px, py) =>
        py === low + 7 ? rgb("#8a5a34") : px === fx ? tone(ripe, 1.4) : py < low + 2 ? tone(ripe, 0.86) : ripe,
      );
    }
  }
  grid.softBox(hang - 4, y - 42, z - 1, 8, 10, 8, 3, (_x, py) => (py > y - 35 ? rgb("#e0567a") : purple));
}

/** Frangipani: fat grey branches, a low dome of leaves and bunches of open flowers on every tip. */
function frangipani(look: FlowerLook): ArtGrid {
  const tree = new ArtGrid(92, 84, 88), cx = 46, cz = 42, bare = rgb("#bfae9b"), grey = bark(bare);
  trunk(tree, cx, cz, 14, 6, 5.6, bare, 5);
  const tips: readonly Bunch[] = [
    [18, 42, 46, 12], [74, 43, 44, 12], [33, 37, 62, 12], [60, 38, 62, 12], [32, 49, 26, 12], [61, 50, 26, 12], [46, 55, 42, 14],
  ];
  for (const [x, y, z] of tips) {
    const knee = [Math.round((cx + x) / 2), 24, Math.round((cz + z) / 2)] as const;
    limb(tree, [cx, 11, cz], knee, 6, grey);
    limb(tree, knee, [x, y - 4, z], 5, grey);
  }
  tips.forEach(([x, y, z, size], i) => {
    // A star of long pointed leaves around the tip, and three flowers on it.
    const leaves = i % 2 ? GREEN : DEEP_GREEN;
    leafClump(tree, x, y, z, size + 3, 3, size + 2, leaves, { tongues: 7, depth: 6 });
    for (const [dx, dz] of [[-4, 1], [4, -2], [1, 6]] as const) paintFlower(tree, x + dx, z + dz, "open", look);
  });
  for (const [x, z] of [[26, 74], [64, 77], [80, 62]] as const) flower(tree, x, 0, z, "small", look);
  return trimmed(tree);
}
const CANES: readonly (readonly [x: number, z: number, height: number])[] = [
  [27, 20, 62], [33, 16, 82], [39, 27, 68], [45, 18, 90], [51, 27, 72], [57, 20, 80],
];
/** Bamboo: thick jointed canes that stand close at the foot and bend apart above, with sprays of pointed leaves. */
function bambooGrove(): ArtGrid {
  const grove = new ArtGrid(104, 118, 74),
    middle = 42,
    fresh = rgb("#a7cf5c"),
    old = rgb("#dcd27a"),
    joint = rgb("#557d38"),
    segment = 12;
  const bend = (x: number, q: number) => Math.round(x + 10 + (x - middle) * 0.9 * q ** 2.4);
  CANES.forEach(([x, z, height], i) => {
    const colour = i % 3 === 1 ? old : fresh;
    for (let y = 0; y < height; y += 6) {
      const ring = (y + i * 6) % segment === 0,
        left = bend(x, y / height);
      grove.box(left, y, z + 6, 5, 6, 5, (px, py) => (ring && py < y + 2 ? joint : px <= left + 1 ? tone(colour, 1.2) : colour));
    }
  });
  CANES.forEach(([x, z, height], i) => {
    for (const [q, count, reach] of [
      [1, 5, 13], [0.66, i % 5 === 0 ? 2 : 0, 12],
    ] as const)
      for (let k = 0; k < count; k += 1) {
        archingLeaf(grove, {
          from: [bend(x, q) + 2, height * q, z + 8],
          angle: i + k * GOLDEN_ANGLE,
          reach,
          rise: 5,
          droop: 13,
          half: 3,
          rung: 4,
          paint: ribbed(k % 2 ? GREEN : FRESH_GREEN),
        });
      }
  });
  // New shoots push up in front.
  for (const [x, z, h] of [
    [24, 44, 10], [44, 50, 14], [66, 46, 10],
  ] as const) {
    grove.cylinder(x, 0, z, 3.4, h, (_x, y) => (y % 4 === 0 ? tone(HONEY.colour, 0.75) : HONEY.colour), 0, 1);
  }
  return trimmed(grove);
}

/** Weeping willow: a round head and long thin branches that hang down all around it like a curtain with gaps. */
function willow(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(100, 104, 96),
    cx = 50,
    cz = 46,
    brown = bark(BARK_BROWN);
  trunk(tree, cx, cz, 54, 7.5, 5.4, BARK_BROWN, 6);
  limb(tree, [cx, 34, cz], [cx - 17, 60, cz + 2], 4, brown);
  limb(tree, [cx, 36, cz], [cx + 17, 60, cz + 2], 4, brown);
  crown(
    tree,
    cx,
    cz,
    [
      { count: 1, radius: 0, y: 72, size: 26 }, { count: 7, radius: 21, y: 71, size: 14, turn: 0.22 },
      { count: 5, radius: 12, y: 83, size: 14, turn: 0.95 }, { count: 1, radius: 0, y: 90, size: 13.6 },
    ],
    leaves,
  );
  const strands = 32;
  for (let i = 0; i < strands; i += 1) {
    const angle = (i / strands) * Math.PI * 2,
      out = 27 + (i % 3) * 4,
      front = Math.sin(angle) > 0.8;
    // In front of the trunk the branches are short, so that it stays in sight.
    const length = front ? 18 + (i % 3) * 5 : 30 + Math.floor(noise(i, 3) * 26),
      top = 66;
    const colour = leaves[i % 3]!,
      [ax, az] = [Math.cos(angle), Math.sin(angle) * 0.92];
    for (const [share, more, thick] of [
      [0, 0, 4], [0.4, 2, 3], [0.75, 3, 2],
    ] as const) {
      const from = Math.round(top - length * share),
        to = share === 0.75 ? top - length : Math.round(top - length * (share === 0 ? 0.4 : 0.75));
      tree.box(
        Math.round(cx + ax * (out + more)),
        to,
        Math.round(cz + az * (out + more)),
        thick,
        from - to + 1,
        thick,
        share === 0.75 ? leaves[3] : colour,
      );
    }
  }
  return trimmed(tree);
}

/** Places all around a crown where fruit hangs: [angle, height], most of them toward the front and the sides. */
type FruitPlaces = readonly (readonly [angle: number, y: number])[];
const APPLES: FruitPlaces = [
  [1.15, 43], [1.95, 45], [1.55, 55], [2.6, 48], [0.55, 49], [0.9, 62], [2.2, 63], [3.4, 50], [4.2, 46], [4.9, 55], [5.7, 48],
  [3.1, 60], [0.05, 58],
];
function appleTree(colour: Rgb): ArtGrid {
  const tree = new ArtGrid(88, 92, 84),
    cx = 42,
    cz = 40;
  trunk(tree, cx, cz, 34, 6, 4.8, BARK_BROWN);
  crown(
    tree,
    cx,
    cz,
    [
      { count: 1, radius: 0, y: 52, size: 20 }, { count: 6, radius: 16, y: 47, size: 13.8, turn: 0.52 },
      { count: 5, radius: 10, y: 60, size: 13.8, turn: 0.95 }, { count: 1, radius: 0, y: 67, size: 13.8 },
    ],
    GREEN,
  );
  for (const [angle, y] of APPLES) hangFruit(tree, cx, cz, angle, y, 7, colour);
  // Two that fell, and the basket somebody put down.
  roundFruit(tree, 22, 0, 56, 7, colour);
  roundFruit(tree, 48, 0, 62, 7, colour);
  appleBasket(tree, 67, 54, colour);
  return trimmed(tree);
}
function appleBasket(grid: ArtGrid, x: number, z: number, colour: Rgb): void {
  const straw = rgb("#d6a35f");
  grid
    .cylinder(x, 0, z, 7, 7, (_x, y) => (y === 6 ? tone(straw, 1.15) : y % 3 === 2 ? tone(straw, 0.8) : straw), 0, 8)
    .cylinder(x, 6, z, 6.4, 1, tone(straw, 0.6));
  for (const [dx, dz] of [
    [-5, -4], [0, -5], [-3, 0], [2, 0],
  ] as const)
    roundFruit(grid, x + dx, 5, z + dz, 5, colour);
}

const GOLD_BLOSSOM: LeafTones = [rgb("#dd9c1f"), rgb("#f4bd31"), rgb("#ffd94a"), rgb("#fff1a0")];
/** Golden shower, the national tree of Thailand: a fresh green crown full of long hanging chains of yellow flowers. */
function goldenShower(): ArtGrid {
  const tree = new ArtGrid(96, 104, 92),
    cx = 48,
    cz = 44,
    grey = bark(BARK_GREY);
  trunk(tree, cx, cz, 50, 5.8, 4.4, BARK_GREY);
  limb(tree, [cx, 28, cz], [cx - 17, 56, cz + 2], 4, grey);
  limb(tree, [cx, 30, cz], [cx + 17, 57, cz - 2], 4, grey);
  crown(
    tree,
    cx,
    cz,
    [
      { count: 1, radius: 0, y: 66, size: 20 }, { count: 6, radius: 16, y: 64, size: 13.8, turn: 0.52 },
      { count: 4, radius: 9, y: 76, size: 13.8, turn: 0.95 },
    ],
    FRESH_GREEN,
  );
  // Three rings of chains, the inner ones start higher. In front they are shorter, so that the trunk stays in sight.
  for (const [count, out, top, length] of [
    [14, 29, 66, 30], [10, 21, 80, 25], [5, 12, 89, 20],
  ] as const) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + 0.3,
        isFront = Math.sin(angle) > 0.8;
      const x = Math.round(cx + Math.cos(angle) * out),
        z = Math.round(cz + Math.sin(angle) * out);
      flowerChain(tree, x, top - (i % 2) * 3, z, isFront ? length - 5 : length + (i % 3) * 3);
    }
  }
  for (const [x, z] of [
    [26, 66], [62, 72], [74, 54], [40, 76], [18, 48],
  ] as const)
    flower(tree, x, 0, z, "small", { petal: GOLD_BLOSSOM[2], heart: GOLD_BLOSSOM[0] });
  return trimmed(tree);
}
/** A chain of blossoms that hangs down from (x, top, z): bunches left and right in turn that get smaller, a bud at the end. */
function flowerChain(grid: ArtGrid, x: number, top: number, z: number, length: number): void {
  const bunch = 4;
  for (let down = 0; down < length; down += bunch) {
    const width = down === 0 ? 3 : down > length * 0.8 ? 1 : down > length * 0.6 ? 2 : down > length * 0.35 ? 4 : 5,
      isLeft = (down / bunch) % 2 === 0;
    const left = x - (width >> 1) + (width > 3 ? (isLeft ? -1 : 1) : 0),
      low = top - down - bunch;
    grid.roundTop(left, low, z - (width >> 1), width, bunch, width, width > 3 ? 1 : 0, (_px, y) =>
      y === low ? GOLD_BLOSSOM[1] : isLeft ? GOLD_BLOSSOM[2] : tone(GOLD_BLOSSOM[2], 1.15),
    );
  }
}

const MANGOES: FruitPlaces = [
  [1.2, 40], [1.45, 47], [1.95, 41], [1.75, 58], [2.25, 50], [0.75, 45], [0.95, 57], [2.7, 43], [0.2, 46], [3.3, 45], [4.1, 47],
  [4.8, 44], [5.5, 47],
];
/** Mango tree: a dense dark dome with groups of long golden fruit in front of it. */
function mangoTree(): ArtGrid {
  const tree = new ArtGrid(96, 96, 90),
    cx = 48,
    cz = 42;
  trunk(tree, cx, cz, 36, 7.4, 6, BARK_BROWN, 6);
  crown(
    tree,
    cx,
    cz,
    [
      { count: 1, radius: 0, y: 54, size: 26 }, { count: 7, radius: 21, y: 49, size: 14, turn: 0.22 },
      { count: 5, radius: 13, y: 64, size: 14, turn: 0.95 }, { count: 1, radius: 0, y: 73, size: 14 },
    ],
    DEEP_GREEN,
  );
  for (const [angle, y] of MANGOES) {
    const spot = surfaceAt(tree, cx, cz, angle, y);
    if (spot) mango(tree, Math.round(spot[0] + Math.cos(angle) * 3), y - 4, Math.round(spot[2] + Math.sin(angle) * 3));
  }
  return trimmed(tree);
}
/** One mango on its stalk: an egg shape with a red cheek and a bent tip. */
function mango(grid: ArtGrid, x: number, y: number, z: number): void {
  const ripe = rgb("#ffc534"),
    cheek = rgb("#f58a3c");
  grid
    .box(x, y + 4, z, 1, 5, 1, FRESH_GREEN[2])
    .softBox(x - 4, y - 4, z - 3, 8, 9, 7, 3, (px, py) =>
      px < x - 1 && py > y ? tone(ripe, 1.35) : px > x + 1 || py < y - 2 ? cheek : ripe,
    );
}

/** A young tree tied to two poles. */
function sapling(leaves: LeafTones): ArtGrid {
  const tree = new ArtGrid(44, 72, 32), cx = 22, cz = 16, pole = HONEY.colour, tie = rgb("#d9402f");
  tree.cylinder(cx, 0, cz, 9, 1, rgb("#6b4632")).cylinder(cx, 1, cz, 6, 1, rgb("#7d5540"));
  // The thin pale trunk stands free between two poles; soft ties hold it to both of them.
  tree.box(cx - 1, 0, cz - 1, 3, 50, 3, (_x, y, _z, u) => tone(rgb("#d9b48a"), y % 11 === 5 ? 0.7 : u === 2 ? 0.82 : 1.05));
  for (const x of [cx - 12, cx + 10]) tree.box(x, 0, cz - 1, 3, 30, 3, (_x, _y, _z, u) => tone(pole, u === 2 ? 0.8 : 1));
  tree.box(cx - 9, 23, cz, 19, 3, 2, tie).box(cx - 2, 22, cz - 2, 5, 5, 5, tie);
  leafClump(tree, cx - 5, 51, cz + 1, 6.5, 4.5, 6, leaves);
  leafClump(tree, cx + 6, 54, cz, 6.5, 4.5, 6, leaves);
  leafClump(tree, cx, 61, cz - 1, 7, 5, 6.5, leaves);
  return trimmed(tree);
}

/** Rings of a cut trunk; `u` and `v` count from the middle. */
const rings = (u: number, v: number, radius: number): Rgb => {
  const away = Math.hypot(u, v * 1.06);
  return away > radius - 1.6 ? BARK_BROWN
    : Math.abs(u - v) < 0.8 && u > 1 ? rgb("#b57f4c")
    : Math.floor(away + 0.4) % 3 === 0 ? rgb("#cf9a62")
    : rgb("#f0c88c");
};
const STUMP_HEIGHT = 14;
function treeStump(): ArtGrid {
  const stump = new ArtGrid(44, 24, 40),
    cx = 21,
    cz = 19;
  for (let i = 0; i < 6; i += 1) {
    const angle = 0.4 + i * 1.047;
    stump.bar(cx, 4, cz, cx + Math.cos(angle) * 17, 0, cz + Math.sin(angle) * 15, 5, bark(tone(BARK_BROWN, 0.92)));
  }
  stump.cylinder(
    cx,
    0,
    cz,
    13.5,
    STUMP_HEIGHT,
    (x, y, z) =>
      y === STUMP_HEIGHT - 1
        ? rings(x + 0.5 - cx, z + 0.5 - cz, 12.4)
        : (bark(BARK_BROWN) as (x: number, y: number, z: number, u: number, v: number, w: number) => Rgb)(x, y, z, 0, 0, 0),
    0,
    12.4,
  );
  // Moss on the shady side, a family of mushrooms and a new twig.
  for (const [x, y, z, r] of [
    [9, 9, 25, 5], [12, 4, 30, 5], [31, 3, 26, 4],
  ] as const)
    dab(stump, x, y, z, r, FRESH_GREEN[1]);
  toadstool(stump, 36, 26, 9, CORAL.colour);
  toadstool(stump, 32, 32, 6, CORAL.colour);
  toadstool(stump, 40, 31, 5, CORAL.colour);
  stump
    .box(12, STUMP_HEIGHT, 12, 1, 6, 1, BARK_BROWN)
    .roundTop(8, STUMP_HEIGHT + 5, 11, 5, 1, 3, 1, FRESH_GREEN[2])
    .roundTop(12, STUMP_HEIGHT + 7, 10, 5, 1, 3, 1, FRESH_GREEN[3])
    .box(12, STUMP_HEIGHT + 5, 12, 1, 3, 1, BARK_BROWN);
  return trimmed(stump);
}
/** Red cap with three big white dots; `h` is the whole height. */
export function toadstool(grid: ArtGrid, x: number, z: number, h: number, cap: Rgb): void {
  const half = Math.max(2, Math.round(h * 0.5)),
    stalk = h > 6 ? 3 : 2,
    off = Math.floor(stalk / 2),
    rim = h - 4;
  grid.box(x - off, 0, z - off, stalk, h - 2, stalk, PAPER);
  grid.roundTop(x - half, rim, z - half, half * 2 + 1, 3, half * 2 + 1, Math.min(3, half), (_x, y) =>
    y === rim ? tone(cap, 0.76) : cap,
  );
  grid.roundTop(x - half + 1, h - 1, z - half + 1, half * 2 - 1, 1, half * 2 - 1, Math.min(2, half - 1), tone(cap, 1.08));
  const dot = h > 6 ? 2 : 1;
  for (const [dx, dz] of [
    [-half + 1, 0], [0, -half + 2], [half - 2, half - 2],
  ] as const) {
    const top = h - (Math.max(Math.abs(dx), Math.abs(dz)) >= half ? 2 : 1);
    grid.box(x + dx, top, z + dz, dot, 1, dot, PAPER);
  }
}

const LOG_SEAT = 14;
/** A log to sit on: rings at both ends, bark, moss and small mushrooms on its back. */
function fallenLog(): ArtGrid {
  const log = new ArtGrid(72, 22, 24),
    cy = 7.5,
    cz = 11,
    radius = 7.4,
    bend = (x: number) => Math.round(Math.sin(x / 26) * 1.4);
  log.shape(2, 0, 0, 66, 15, 24, null, (x, y, z) => {
    const dy = y + 0.5 - cy,
      dz = z + 0.5 - cz - bend(x),
      away = Math.hypot(dy, dz);
    if (away > radius) return null;
    if (x === 2 || x === 67) return rings(dz, dy, radius);
    const groove = (Math.round(Math.atan2(dy, dz) * 5) + 40) % 4 === 0 && noise(x >> 3, y) > 0.3;
    return noise(x >> 2, z >> 2, 5) > 0.66 && dy > 3
      ? FRESH_GREEN[(x + z) % 4 ? 1 : 2]!
      : groove
        ? tone(BARK_BROWN, 0.78)
        : tone(BARK_BROWN, noise(x >> 3, y, z) > 0.7 ? 1.08 : 1);
  });
  // A broken branch, and shelf mushrooms on the side.
  log.bar(34, 12, 9, 39, 19, 5, 4, bark(BARK_BROWN)).box(38, 20, 4, 3, 1, 3, rgb("#f0c88c"));
  for (const [x, y, w] of [
    [14, 9, 7], [20, 6, 6], [12, 5, 5],
  ] as const)
    log.roundTop(x, y, 17, w, 2, 5, 2, (_x, py) => (py === y ? PAPER : MUSTARD.colour));
  toadstool(log, 60, 20, 7, CORAL.colour);
  toadstool(log, 65, 21, 5, CORAL.colour);
  return trimmed(log);
}

const TREE_WORDS = ["tree", "ต้นไม้", "สวน"];
export const TREE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(LEAFY, ({ leaves }) => ({
    model: "tree-round",
    name: { en: "Round tree", th: "ต้นไม้ทรงพุ่มกลม" },
    category: "garden",
    search: TREE_WORDS,
    size: [50, 75, 56],
    solid: true,
    blocks: [16, 16],
    build: () => roundTree(leaves),
  })),
  ...inFinishes(LEAFY, ({ leaves }) => ({
    model: "tree-leaning",
    name: { en: "Leaning tree", th: "ต้นไม้ลำต้นเอน" },
    category: "garden",
    search: TREE_WORDS,
    size: [68, 80, 44],
    solid: true,
    blocks: [30, 16],
    build: () => leaningTree(leaves),
  })),
  ...inFinishes([SUMMER_GREEN, DEEP, ORANGE], ({ leaves }) => ({
    model: "tree-oak",
    name: { en: "Old oak with an owl", th: "ต้นโอ๊กใหญ่มีนกฮูก" },
    category: "garden",
    search: [...TREE_WORDS, "big", "owl", "ต้นใหญ่"],
    size: [92, 109, 96],
    solid: true,
    blocks: [28, 28],
    build: () => oldOak(leaves),
  })),
  ...inFinishes(BLOSSOMS, ({ leaves }) => ({
    model: "tree-cherry",
    name: { en: "Cherry blossom", th: "ต้นซากุระ" },
    category: "garden",
    search: [...TREE_WORDS, "sakura", "spring", "ดอกไม้"],
    size: [84, 90, 74],
    solid: true,
    blocks: [16, 16],
    build: () => cherryTree(leaves),
  })),
  ...inFinishes([SPRING, SUMMER_GREEN, GOLD], ({ leaves }) => ({
    model: "tree-birch",
    name: { en: "Birch", th: "ต้นเบิร์ชเปลือกขาว" },
    category: "garden",
    search: [...TREE_WORDS, "white bark"],
    size: [50, 100, 30],
    solid: true,
    blocks: [16, 12],
    build: () => birchTree(leaves),
  })),
  ...inFinishes([DEEP, SUMMER_GREEN], ({ leaves }) => ({
    model: "tree-pine",
    name: { en: "Pine", th: "ต้นสน" },
    category: "garden",
    search: [...TREE_WORDS, "fir", "evergreen"],
    size: [64, 106, 64],
    solid: true,
    blocks: [16, 16],
    build: () => pineTree(leaves, null),
  })),
  single({
    model: "tree-pine-snow",
    name: { en: "Snowy pine", th: "ต้นสนหิมะปกคลุม" },
    category: "garden",
    search: [...TREE_WORDS, "winter", "snow", "หิมะ"],
    size: [64, 106, 64],
    solid: true,
    blocks: [16, 16],
    build: () => pineTree(DEEP_GREEN, rgb("#f4f6ff")),
  }),
  ...inFinishes([DEEP, SUMMER_GREEN], ({ leaves }) => ({
    model: "tree-cypress",
    name: { en: "Cypress", th: "ต้นสนไซเปรส" },
    category: "garden",
    search: [...TREE_WORDS, "tall", "ต้นสูง"],
    size: [26, 105, 26],
    solid: true,
    blocks: [16, 16],
    build: () => cypress(leaves),
  })),
  ...inFinishes([RED, ORANGE, GOLD, SPRING], ({ leaves }) => ({
    model: "tree-maple",
    name: { en: "Maple", th: "ต้นเมเปิล" },
    category: "garden",
    search: [...TREE_WORDS, "autumn", "ใบไม้เปลี่ยนสี"],
    size: [82, 83, 62],
    solid: true,
    blocks: [18, 18],
    build: () => mapleTree(leaves),
  })),
  ...inFinishes([SUMMER_GREEN, SPRING], ({ leaves }) => ({
    model: "tree-palm",
    name: { en: "Royal palm", th: "ปาล์มขวด" },
    category: "garden",
    search: [...TREE_WORDS, "palm", "ปาล์ม"],
    size: [64, 99, 66],
    solid: true,
    blocks: [14, 14],
    build: () => royalPalm(leaves),
  })),
  ...inFinishes([SUMMER_GREEN, SPRING], ({ leaves }) => ({
    model: "tree-coconut",
    name: { en: "Coconut palm", th: "ต้นมะพร้าว" },
    category: "garden",
    search: [...TREE_WORDS, "palm", "beach", "มะพร้าว", "ทะเล"],
    size: [94, 84, 52],
    solid: true,
    blocks: [30, 14],
    build: () => coconutPalm(leaves),
  })),
  single({
    model: "tree-banana",
    name: { en: "Banana plant", th: "ต้นกล้วย" },
    category: "garden",
    search: [...TREE_WORDS, "fruit", "กล้วย"],
    size: [64, 80, 70],
    solid: true,
    blocks: [34, 20],
    build: bananaPlant,
  }),
  ...inFinishes(
    [
      { id: "white", name: { en: "white", th: "ขาว" }, swatch: rgb("#fff7ea"), petal: rgb("#fff7ea"), heart: rgb("#ffcf4a") },
      { id: "pink", name: { en: "pink", th: "ชมพู" }, swatch: rgb("#ff9cb8"), petal: rgb("#ff9cb8"), heart: rgb("#ffd75e") },
    ],
    (look) => ({
      model: "tree-frangipani",
      name: { en: "Frangipani", th: "ต้นลีลาวดี" },
      category: "garden",
      search: [...TREE_WORDS, "plumeria", "flower", "ลั่นทม", "ดอกไม้"],
      size: [84, 58, 72],
      solid: true,
      blocks: [16, 16],
      build: () => frangipani(look),
    }),
  ),
  single({
    model: "tree-bamboo",
    name: { en: "Bamboo grove", th: "กอไผ่" },
    category: "garden",
    search: [...TREE_WORDS, "bamboo", "ไผ่"],
    size: [88, 96, 50],
    solid: true,
    blocks: [54, 30],
    build: bambooGrove,
  }),
  ...inFinishes([SPRING, SUMMER_GREEN], ({ leaves }) => ({
    model: "tree-willow",
    name: { en: "Weeping willow", th: "ต้นหลิว" },
    category: "garden",
    search: [...TREE_WORDS, "pond", "ริมน้ำ"],
    size: [74, 98, 74],
    solid: true,
    blocks: [18, 18],
    build: () => willow(leaves),
  })),
  ...inFinishes(
    [
      { id: "red", name: { en: "red apples", th: "แอปเปิลแดง" }, swatch: rgb("#e4413c"), colour: rgb("#e4413c") },
      { id: "green", name: { en: "green apples", th: "แอปเปิลเขียว" }, swatch: rgb("#c4dd5a"), colour: rgb("#c4dd5a") },
      { id: "orange", name: { en: "oranges", th: "ส้ม" }, swatch: rgb("#ff9a3c"), colour: rgb("#ff9a3c") },
    ],
    ({ colour }) => ({
      model: "tree-fruit",
      name: { en: "Fruit tree", th: "ต้นไม้ออกผล" },
      category: "garden",
      search: [...TREE_WORDS, "apple", "orange", "แอปเปิล", "ส้ม", "ผลไม้"],
      size: [70, 75, 64],
      solid: true,
      blocks: [16, 16],
      build: () => appleTree(colour),
    }),
  ),
  single({
    model: "tree-golden-shower",
    name: { en: "Golden shower tree", th: "ต้นราชพฤกษ์" },
    category: "garden",
    search: [...TREE_WORDS, "yellow", "thai", "คูน", "ดอกไม้"],
    size: [66, 89, 66],
    solid: true,
    blocks: [14, 14],
    build: goldenShower,
  }),
  single({
    model: "tree-mango",
    name: { en: "Mango tree", th: "ต้นมะม่วง" },
    category: "garden",
    search: [...TREE_WORDS, "fruit", "มะม่วง", "ผลไม้"],
    size: [82, 80, 86],
    solid: true,
    blocks: [18, 18],
    build: mangoTree,
  }),
  ...inFinishes([SPRING, SUMMER_GREEN, BLOSSOMS[0]], ({ leaves }) => ({
    model: "tree-young",
    name: { en: "Young tree on poles", th: "ต้นไม้เล็กมีไม้ค้ำ" },
    category: "garden",
    search: [...TREE_WORDS, "sapling", "small", "กล้าไม้"],
    size: [26, 66, 18],
    solid: true,
    blocks: [20, 12],
    build: () => sapling(leaves),
  })),
  single({
    model: "tree-stump",
    name: { en: "Tree stump", th: "ตอไม้" },
    category: "garden",
    search: ["seat", "rings", "mushroom", "ที่นั่ง", "เห็ด"],
    size: [44, 22, 36],
    solid: true,
    seat: STUMP_HEIGHT,
    build: treeStump,
  }),
  single({
    model: "fallen-log",
    name: { en: "Fallen log", th: "ขอนไม้" },
    category: "garden",
    search: ["seat", "wood", "mushroom", "ที่นั่ง", "เห็ด"],
    size: [68, 22, 24],
    solid: true,
    seat: LOG_SEAT,
    build: fallenLog,
  }),
];
