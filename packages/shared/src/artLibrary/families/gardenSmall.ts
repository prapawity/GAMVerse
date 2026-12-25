import { ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { CORAL, HONEY, INK, MUSTARD, NAVY, PAPER, TEAL, WOODS, rgb, tone, wood } from "../materials.js";
import {
  BLUE_GREEN, DEEP_GREEN, FRESH_GREEN, GREEN, OLIVE_GREEN, POTS, TERRACOTTA_POT,
  archingLeaf, flower, leafClump, pot, ribbed, toothed, trimmed, type LeafTones, type PotFinish,
} from "./gardenParts.js";
import { splitLeaf } from "./gardenIndoor.js";
import { decal, drawFront, oval, rounded } from "./kitchenParts.js";

// Plants for desks, tables, window sills and shelves.

const YELLOW = rgb("#ffd75e"), BRASS = rgb("#e0b04f"), GLASS_SHINE = rgb("#f4ffff");
const POT_HEIGHT = 10, POT_RADIUS = 4.6;
/** The plants below are drawn as if their soil lay at this height; `potted` lifts them onto the real pot. */
const DRAWN_SOIL = 6, LIFT = POT_HEIGHT - 1 - DRAWN_SOIL;

/** An empty grid for one plant and its middle. */
const plantGrid = (nx: number, ny: number, nz: number) => ({ plant: new ArtGrid(nx, ny, nz), cx: nx / 2, cz: nz / 2 });
/** Puts the finished plant into a pot that is high enough to show below the leaves. */
function potted(plant: ArtGrid, look: PotFinish): ArtGrid {
  const whole = new ArtGrid(plant.nx, plant.ny + LIFT, plant.nz);
  pot(whole, plant.nx / 2, plant.nz / 2, POT_RADIUS, POT_HEIGHT, look);
  return trimmed(whole.add(plant, 0, LIFT, 0));
}

/** Spiky thing in quiet upright ribs, two cubes dark and one light, so that it still reads when small. */
const cactusRibs = (light: Rgb, dark: Rgb): ArtPaint => (_x, _y, _z, u) => (u % 3 === 1 ? light : dark);

/** Small round bunches that make one dense bush: a ring below, a ring above it and one on top. */
const BASIL_BUNCHES: readonly [dx: number, y: number, dz: number][] = [
  [-7, 14, 1], [7, 14, 1], [0, 14, 6], [0, 14, -6], [-5, 20, -4], [5, 20, -4], [-5, 19, 4], [5, 19, 4], [0, 24, 0],
];
const TAG = [
  "wwwwwwwwwwww", "wwwwwwgggwww", "wwwwggggggww", "wwwgggglgwww",
  "wwggllgggwww", "wwgggggwwwww", "wgwwwwwwwwww", "wwwwwwwwwwww",
] as const;
/** The white name tag with one large basil leaf on it. */
function drawTag(grid: ArtGrid, x: number, y: number, z: number): void {
  drawFront(grid, x, y, z, TAG, { w: PAPER, g: GREEN[1], l: FRESH_GREEN[3] });
}

const small = {
  monstera(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(34, 28, 34);
    const leaves: readonly [angle: number, out: number, y: number][] = [
      [0.5, 7, 12], [2.6, 7, 14], [4.6, 3, 21],
    ];
    leaves.forEach(([angle, out, y], i) => {
      const x = cx + Math.cos(angle) * out,
        z = cz + Math.sin(angle) * out;
      plant.bar(cx, 6, cz, x, y - 1, z, 1, FRESH_GREEN[0]);
      splitLeaf(plant, x, y, z, angle, 7, i % 2 ? GREEN : FRESH_GREEN);
    });
    return potted(plant, look);
  },
  snake(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(18, 26, 14),
      edge = rgb("#f0ea8a");
    const blades: readonly [dx: number, dz: number, height: number][] = [
      [-1, -2, 19], [3, -1, 14], [-5, 0, 13], [-2, 2, 10], [2, 3, 8],
    ];
    blades.forEach(([dx, dz, height], i) => {
      // A yellow edge, a light and a dark half: the look everybody knows.
      const halves = [edge, GREEN[2], DEEP_GREEN[1]];
      plant
        .box(cx + dx - 1, 5, cz + dz, 3, height - 2, 2, (_x, _y, _z, u) => halves[u]!)
        .box(cx + dx - 1 + (i % 2), 3 + height, cz + dz, 1, 3, 2, edge);
    });
    return potted(plant, look);
  },
  fern(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(32, 24, 32);
    for (let i = 0; i < 9; i += 1) {
      const isInner = i > 5,
        angle = isInner ? i * 2.1 : (i / 6) * Math.PI * 2 + 0.4;
      archingLeaf(plant, {
        from: [cx - 0.5, 6, cz - 0.5],
        angle,
        reach: isInner ? 6 : 12,
        rise: isInner ? 15 : 12,
        droop: isInner ? 7 : 13,
        half: 2.8,
        paint: toothed(i % 2 ? GREEN : FRESH_GREEN, 3),
      });
    }
    return potted(plant, look);
  },
  /** Round coin leaves on thin red stems, plain green with a small lighter eye. */
  pilea(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(30, 26, 30);
    const coins: readonly [dx: number, dz: number, y: number][] = [
      [-8, 3, 9], [8, 4, 10], [0, 8, 8], [-7, -5, 15], [8, -4, 16], [0, -2, 20],
    ];
    coins.forEach(([dx, dz, y], i) => {
      const leaf = i % 2 ? GREEN[2] : FRESH_GREEN[1];
      plant.bar(cx, 6, cz, cx + dx, y - 1, cz + dz, 1, rgb("#b5573f"));
      plant.cylinder(cx + dx, y, cz + dz, 4.6, 1, (x, _y, z) => {
        const away = Math.hypot(x + 0.5 - cx - dx, z + 0.5 - cz - dz);
        return away < 1 ? FRESH_GREEN[3] : away > 3.7 ? tone(leaf, 0.78) : leaf;
      });
    });
    return potted(plant, look);
  },
  violet(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(26, 18, 26),
      purple = { petal: rgb("#8f5fe0"), heart: YELLOW };
    for (let i = 0; i < 7; i += 1) {
      archingLeaf(plant, {
        from: [cx - 0.5, 6, cz - 0.5],
        angle: i * 0.9 + 0.2,
        reach: 10,
        rise: 5,
        droop: 6,
        half: 3,
        belly: 0.65,
        paint: ribbed(GREEN),
      });
    }
    for (const [dx, dz, y] of [
      [-4, 1, 10], [3, 2, 10], [0, -4, 12], [6, -3, 10], [-6, -4, 10],
    ] as const)
      flower(plant, cx + dx, y, cz + dz, "small", purple);
    return potted(plant, look);
  },
  daisies(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(26, 24, 26),
      white = { petal: PAPER, heart: YELLOW };
    leafClump(plant, cx, 8, cz, 7, 3.4, 7, GREEN);
    for (const [dx, dz, y] of [
      [-6, 0, 13], [1, -5, 18], [6, 0, 14], [0, 5, 11],
    ] as const) {
      plant.box(cx + dx, 8, cz + dz, 1, y - 8, 1, GREEN[1]);
      flower(plant, cx + dx, y, cz + dz, "daisy", white);
    }
    return potted(plant, look);
  },
  tulips(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(22, 26, 18),
      cups = [CORAL.colour, MUSTARD.colour, rgb("#ff8fb8")];
    (
      [
        [-6, 1, 14], [0, -2, 19], [6, 1, 15],
      ] as const
    ).forEach(([dx, dz, y], i) => {
      const x = cx + dx,
        z = cz + dz,
        cup = cups[i]!;
      plant.bar(cx + dx * 0.3, 6, z, x, y, z, 2, FRESH_GREEN[1]);
      // Cup with three points, the middle one in front.
      plant
        .softBox(x - 2, y, z - 2, 5, 4, 5, 1, (_x, py) => (py === y ? tone(cup, 0.8) : cup))
        .box(x - 2, y + 4, z - 1, 1, 2, 3, cup)
        .box(x + 2, y + 4, z - 1, 1, 2, 3, cup)
        .box(x, y + 4, z - 1, 1, 2, 3, tone(cup, 1.2));
    });
    for (const [dx, lean] of [
      [-3, -6], [3, 6], [0, 1],
    ] as const)
      plant.bar(cx + dx, 6, cz + 2, cx + dx + lean, 14, cz + 3, 2, FRESH_GREEN[2]);
    return potted(plant, look);
  },
  /** Thin spikes in a fan, each with air around it. */
  lavender(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(30, 28, 18),
      light = rgb("#b79bea"),
      dark = rgb("#7f5fd0");
    leafClump(plant, cx, 7, cz, 5.4, 2.6, 5.4, OLIVE_GREEN);
    for (const [lean, dz, y] of [
      [-11, 0, 11], [-7, -3, 15], [-3, 1, 14], [0, -4, 19], [4, 1, 14], [7, -3, 16], [11, 0, 11], [-6, 4, 9], [6, 4, 9],
    ] as const) {
      plant
        .bar(cx + lean * 0.25, 7, cz + dz * 0.5, cx + lean, y, cz + dz, 1, OLIVE_GREEN[2])
        .box(cx + lean - 1, y, cz + dz - 1, 2, 5, 2, (_x, _y, _z, u) => (u ? dark : light))
        .box(cx + lean - 1, y + 5, cz + dz - 1, 1, 2, 1, light);
    }
    return potted(plant, look);
  },
  /** Kitchen basil: a dense round bush of many small leaves in a wide pot, with a white name tag in front. */
  basil(look: PotFinish) {
    const whole = new ArtGrid(26, 32, 26), c = 13;
    pot(whole, c, c, 8, 12, look);
    for (const [dx, y, dz] of BASIL_BUNCHES) leafClump(whole, c + dx, y, c + dz, 5, 4, 4.6, FRESH_GREEN);
    // The tag stands in the earth: a green leaf on white.
    whole.box(c - 1, 8, c + 9, 2, 3, 1, HONEY.colour);
    drawTag(whole, c - 6, 1, c + 9);
    return trimmed(whole);
  },
  /** The cactus of every picture book: a thick column and two arms. */
  cactus(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(20, 26, 14),
      ribs = cactusRibs(FRESH_GREEN[3], GREEN[1]);
    plant
      .softBox(cx - 3, 5, cz - 3, 6, 16, 6, 1.6, ribs)
      .box(cx + 3, 11, cz - 1, 3, 2, 3, GREEN[0])
      .softBox(cx + 5, 11, cz - 1, 3, 7, 3, 1, ribs)
      .box(cx - 6, 8, cz - 1, 3, 2, 3, GREEN[0])
      .softBox(cx - 8, 8, cz - 1, 3, 7, 3, 1, ribs);
    flower(plant, cx, 21, cz, "small", { petal: rgb("#ff7fae"), heart: YELLOW });
    return potted(plant, look);
  },
  /** A round cactus with a blush and a flower hat: the one everybody wants on the desk. */
  happy(look: PotFinish) {
    const { plant, cx, cz } = plantGrid(16, 22, 16),
      front = cz + 5,
      blush = rgb("#ff9eb5");
    plant.softBox(cx - 6, 6, cz - 5, 12, 11, 11, 4, (x, y, z) =>
      z < cz + 3 && x % 3 === 0 ? FRESH_GREEN[2] : GREEN[y > 14 ? 2 : 1],
    );
    for (const x of [cx - 3, cx + 1]) plant.box(x, 11, front, 2, 3, 1, INK).box(x, 13, front, 1, 1, 1, PAPER);
    plant
      .box(cx - 1, 9, front, 2, 1, 1, INK)
      .box(cx - 5, 9, front - 1, 2, 2, 2, (x, y, z) => (plant.at(x, y, z) ? blush : null))
      .box(cx + 3, 9, front - 1, 2, 2, 2, (x, y, z) => (plant.at(x, y, z) ? blush : null));
    flower(plant, cx, 17, cz - 2, "small", { petal: rgb("#ff7fae"), heart: YELLOW });
    return potted(plant, look);
  },
} satisfies Record<string, (look: PotFinish) => ArtGrid>;

// ---------- pieces with a look of their own

/** Three cacti that are easy to tell apart: a column with arms, a ball with a flower, a prickly pear with ears. */
function cactusTrio(colour: Rgb): ArtGrid {
  const tray = new ArtGrid(48, 30, 15),
    ribs = cactusRibs(FRESH_GREEN[3], GREEN[1]),
    pink = { petal: rgb("#ff7fae"), heart: YELLOW };
  tray.roundTop(0, 0, 0, 48, 3, 15, 2, wood(colour, 5));
  [POTS[1]!, POTS[2]!, POTS[4]!].forEach((look, i) => pot(tray, 8 + i * 16, 7.5, 5.4, 7, look, "barrel", 3));
  tray
    .softBox(5, 9, 5, 6, 15, 6, 1.6, ribs)
    .box(11, 14, 7, 2, 2, 3, GREEN[0])
    .softBox(12, 14, 7, 3, 6, 3, 1, ribs)
    .box(3, 12, 7, 2, 2, 3, GREEN[0])
    .softBox(1, 12, 7, 3, 6, 3, 1, ribs);
  tray.softBox(18, 9, 2, 12, 9, 11, 4, ribs);
  flower(tray, 24, 18, 6, "small", pink);
  const pad = (x: number, y: number, w: number, h: number) =>
    tray.softBox(x, y, 6, w, h, 4, 2.4, (px) => BLUE_GREEN[px < x + w / 2 ? 3 : 1]);
  pad(35, 9, 9, 9);
  pad(32, 17, 6, 7);
  pad(41, 17, 6, 6);
  for (const [x, y] of [
    [34, 24], [43, 23],
  ] as const)
    tray.box(x, y, 7, 3, 2, 2, CORAL.colour);
  return trimmed(tray);
}

type FlowerFinish = ArtFinish & { petal: Rgb; heart: Rgb };
const flowerFinish = (id: string, en: string, th: string, petal: string, heart: string): FlowerFinish => ({
  id, name: { en, th }, swatch: rgb(petal), petal: rgb(petal), heart: rgb(heart),
});
const ORCHIDS: readonly FlowerFinish[] = [
  flowerFinish("pink", "pink", "ชมพู", "#f58fc0", "#c22f7d"),
  flowerFinish("white", "white", "ขาว", "#fff7f2", "#f2b13c"),
  flowerFinish("violet", "violet", "ม่วง", "#a274dd", "#5b2f9e"),
  flowerFinish("yellow", "yellow", "เหลือง", "#ffd257", "#d0553a"),
];
/** A plain white pot, so that nothing takes the eye from the flowers. */
const ORCHID_POT: PotFinish = {
  ...POTS[1]!,
  pattern: (_colour, _share, up, height) => (up >= height - 2 ? PAPER : rgb("#eadfd2")),
};
/** Moth orchid: broad leaves at the foot, one stem that rises, bows over and carries open five-petal flowers. */
function orchid({ petal, heart }: FlowerFinish): ArtGrid {
  const plant = new ArtGrid(34, 42, 20),
    cx = 17,
    cz = 9,
    stem = rgb("#6f9a45");
  pot(plant, cx, cz, 5.4, 10, ORCHID_POT, "tall");
  for (const [angle, reach] of [
    [0.35, 10], [2.8, 10], [1.57, 8],
  ] as const) {
    archingLeaf(plant, { from: [cx, 9, cz], angle, reach, rise: 5, droop: 7, half: 3, belly: 0.55, paint: ribbed(GREEN) });
  }
  const arc: readonly (readonly [x: number, y: number])[] = [
    [cx - 1, 9], [cx - 4, 22], [cx - 2, 32], [cx + 4, 35], [cx + 9, 30], [cx + 10, 24],
  ];
  arc.slice(1).forEach(([x, y], i) => plant.bar(arc[i]![0], arc[i]![1], cz - 2, x, y, cz - 2, 2, stem));
  for (const [x, y] of [
    [cx - 4, 33], [cx + 4, 35], [cx + 10, 28], [cx - 7, 24],
  ] as const)
    flower(plant, x, y, cz + 1, "open", { petal, heart });
  // The last bud at the end of the bow.
  return trimmed(plant.softBox(cx + 9, 20, cz - 2, 3, 4, 3, 1, petal));
}

/** Bonsai: a bent trunk in a low glazed tray and three flat green clouds. */
function bonsai(colour: Rgb): ArtGrid {
  const tree = new ArtGrid(34, 32, 18),
    bark = wood(rgb("#8a5c45"), 3, "y"),
    z = 8;
  for (const x of [7, 24]) tree.box(x, 0, 4, 3, 1, 10, tone(colour, 0.66));
  tree
    .roundTop(5, 1, 2, 24, 5, 14, 2, (_x, y) => (y === 5 ? tone(colour, 1.2) : colour))
    .roundTop(7, 5, 4, 20, 1, 10, 2, FRESH_GREEN[1]);
  tree
    .bar(20, 5, z, 12, 11, z, 4, bark)
    .bar(12, 11, z, 19, 18, z, 3, bark)
    .bar(19, 18, z, 16, 24, z, 3, bark)
    .bar(13, 12, z, 7, 14, z, 2, bark)
    .bar(18, 17, z, 27, 18, z, 2, bark);
  leafClump(tree, 7, 16, z, 6.6, 2.6, 6, GREEN);
  leafClump(tree, 27, 20, z, 6.6, 2.6, 6, GREEN);
  leafClump(tree, 16, 27, z, 9, 3.6, 7, GREEN);
  return trimmed(tree);
}

/** Echeveria: six broad petals with coloured tips, six lighter ones between them and a heart. */
function rosette(grid: ArtGrid, cx: number, y: number, cz: number, radius: number, palette: LeafTones, tip: Rgb): void {
  const side = Math.ceil(radius * 2) + 1;
  grid.shape(Math.floor(cx - radius), y, Math.floor(cz - radius), side, 1, side, null, (x, _y, z) => {
    const dx = x + 0.5 - cx,
      dz = z + 0.5 - cz,
      away = Math.hypot(dx, dz) / radius,
      petal = Math.abs(Math.cos(Math.atan2(dz, dx) * 3));
    if (away > 0.74 + petal * 0.28) return null;
    if (away > 0.62) return petal < 0.4 ? palette[0] : away > 0.84 ? tip : palette[1];
    return away < 0.22 ? palette[3] : petal > 0.72 ? palette[1] : palette[2];
  });
}
/** Three stone roses of three colours in one flat bowl. */
function succulentBowl(look: PotFinish): ArtGrid {
  const bowl = new ArtGrid(34, 15, 34), c = 17;
  bowl.cylinder(c, 0, c, 9, 2, tone(look.colour, 0.84));
  pot(bowl, c, c, 15, 6, look, "barrel", 2);
  bowl.cylinder(c, 6, c, 13.4, 1, rgb("#f0e0c4"));
  rosette(bowl, 11, 7, 12, 7, BLUE_GREEN, rgb("#ff9cb8"));
  rosette(bowl, 23, 7, 17, 6.4, FRESH_GREEN, rgb("#f0705a"));
  rosette(bowl, 13, 7, 24, 5.4, [rgb("#7a4f86"), rgb("#93639c"), rgb("#b385b8"), rgb("#d9b3d6")], rgb("#f3c1dc"));
  return trimmed(bowl);
}

/** A garden in a closed bottle: earth, moss, a fern and a red mushroom behind glass, and a cork on top. */
function terrarium(frame: Rgb): ArtGrid {
  const w = 28,
    d = 20,
    jar = new ArtGrid(w, 32, d),
    glass = rgb("#c4ecec"),
    cork = rgb("#c98f58"),
    shoulder = 22;
  jar.roundTop(0, 0, 0, w, 2, d, 5, frame).roundTop(0, 2, 0, w, shoulder - 2, d, 5, (x, y, z) => {
    if (y < 6) return rgb("#6b4434");
    if (y < 9) return FRESH_GREEN[y === 8 ? 3 : 1];
    // The little garden shows on the front, and again on the back and both sides.
    const isSide = x < 2 || x > w - 3,
      along = isSide ? z + 4 : z < d / 2 ? w - 1 - x : x;
    return bottleGarden(along, y - 9) ?? (x > 1 && x < 5 && y > 12 && y < 19 ? GLASS_SHINE : glass);
  });
  jar
    .roundTop(3, shoulder, 2, w - 6, 1, d - 4, 5, GLASS_SHINE)
    .cylinder(w / 2, shoulder + 1, d / 2, 8, 2, glass)
    .cylinder(w / 2, shoulder + 3, d / 2, 8.6, 1, frame)
    .cylinder(w / 2, shoulder + 4, d / 2, 7, 3, (_x, y) => (y === shoulder + 6 ? tone(cork, 1.2) : cork));
  return trimmed(jar);
}
/** What one sees through the bottle, by place across the front and height above the moss. */
function bottleGarden(x: number, up: number): Rgb | null {
  const cap = Math.abs(x - 18.5),
    fern = Math.abs(x - 8),
    row = up % 3;
  if (cap < 1.6 && up < 5) return PAPER;
  if (up >= 5 && up < 11 && cap < [5, 5, 5, 4, 4, 2.6][up - 5]!)
    return up > 6 && up < 9 && Math.abs(x - 16.5) < 1.2 ? PAPER : rgb("#e4413c");
  if (up > 12 - fern || fern > 4) return null;
  return fern < 1 ? GREEN[0] : row === 2 ? null : GREEN[2];
}

/** Lucky bamboo: three thick canes in clear steps with dark joints, a tuft of leaves on each, a narrow red ribbon around them. */
function luckyBamboo(vase: Rgb): ArtGrid {
  const plant = new ArtGrid(40, 66, 32), c = 20, cz = 16, cane = rgb("#8ccc45"), joint = rgb("#2f7a35");
  oval(plant, c, 0, cz, 10, 5, 2, tone(vase, 0.8));
  oval(plant, c, 2, cz, 12, 6, 8, rounded(vase, 24));
  oval(plant, c, 9, cz, 10.5, 4.5, 1, rgb("#efe3d0"));
  for (const [dx, dz, height] of [[-7, 0, 29], [0, 0, 41], [7, 0, 18]] as const) {
    const top = 9 + height;
    plant.roundTop(c + dx - 2, 9, cz + dz - 2, 5, height, 5, 1, (_x, y, _z, u) => (
      (top - y) % 8 === 7 || (top - y) % 8 === 0 ? joint : tone(cane, u === 1 ? 1.4 : u > 3 ? 0.8 : 1)));
    for (const angle of [0.1, 3.1, 4.6]) {
      archingLeaf(plant, {
        from: [c + dx, top - 2, cz + dz], angle, reach: 7, rise: 8, droop: 4, half: 2, belly: 0.5, paint: ribbed(GREEN),
      });
    }
  }
  // The ribbon is narrow: the canes stay in sight above and below it.
  oval(plant, c + 0.5, 17, cz + 0.5, 10.5, 4, 3, rgb("#e0322f"));
  return trimmed(plant.softBox(c - 2, 16, cz + 3, 5, 5, 2, 1, BRASS));
}

/** Two cuttings in large glasses of blue water: white roots hang in the water, fresh leaves stand above the rim. */
function cuttings(colour: Rgb): ArtGrid {
  const rack = new ArtGrid(44, 50, 24), cz = 12, water = rgb("#4fb4e6"), root = rgb("#fffaf0"), glass = rgb("#dff4fa");
  rack.roundTop(4, 0, 4, 36, 3, 16, 2, wood(colour, 6));
  for (const [i, x] of [13.5, 30.5].entries()) {
    oval(rack, x, 3, cz, 7.5, 6, 1, glass);
    oval(rack, x, 4, cz, 7.5, 6, 17, (_x, y, _z, u) => (y > 17 || u < 1 || u > 13 ? glass : u === 2 ? tone(water, 1.5) : water));
    oval(rack, x, 18, cz, 6.5, 5, 3, null);
    oval(rack, x, 17, cz, 6.5, 5, 1, tone(water, 1.2));
    decal(rack, Math.floor(x) - 4, 5, i ? ROOTS : ROOTS_LEFT, { r: root, s: GREEN[1] });
    rack.box(Math.floor(x) - 1, 17, cz - 1, 2, 12, 2, GREEN[1]);
    for (const [turn, y] of [[0.2, 26], [2.9, 26], [4.4, 29], [0.9, 30], [2.3, 30]] as const) {
      archingLeaf(rack, {
        from: [x - 0.5, y, cz - 0.5], angle: turn + i * 0.3, reach: 9, rise: 7, droop: 4, half: 3, belly: 0.6,
        paint: ribbed(i ? FRESH_GREEN : GREEN),
      });
    }
  }
  return trimmed(rack);
}
const ROOTS = [
  "....ss...", "....ss...", "...rssr..", "..rrrrrr.", "..r.rr.r.", ".rr.r.rr.", ".r..r..r.", ".r.rr..r.", "...r.....",
] as const;
const ROOTS_LEFT = [
  "....ss...", "....ss...", "..rrssr..", "..rrrrrr.", ".rr.rr.rr", ".r..rr..r", ".r.rr.r..", "...r..rr.", "...r...r.",
] as const;

// ---------- shelves of plants

/** Plant stairs: every step stands further forward than the one above, so each plant gets its light. */
function plantShelf(colour: Rgb): ArtGrid {
  const w = 62, depth = 12, shelf = new ArtGrid(w, 64, depth * 3), steps = [40, 23, 6], dark = tone(colour, 0.84);
  steps.forEach((y, i) => {
    const z = i * depth;
    shelf.box(0, y, z, w, 2, depth, wood(colour, 6)).box(1, y - 2, z + depth - 1, w - 2, 2, 1, dark);
    for (const x of [2, w - 5]) shelf.box(x, 0, z + 1, 3, y, 3, wood(dark, 5, "y"));
    if (i < 2) shelf.box(2, 6 + i * 2, z + 1, w - 4, 3, 1, dark);
  });
  const place = (thing: ArtGrid, centre: number, step: number) =>
    shelf.add(thing, Math.round(centre - thing.nx / 2), steps[step]! + 2, Math.round(step * depth + (depth - thing.nz) / 2));
  place(small.snake(POTS[1]!), 11, 0); place(small.happy(POTS[2]!), 30, 0); place(small.lavender(TERRACOTTA_POT), 50, 0);
  place(small.tulips(POTS[4]!), 12, 1); place(small.cactus(POTS[3]!), 31, 1); place(small.daisies(POTS[2]!), 51, 1);
  place(small.happy(POTS[5]!), 10, 2); place(small.snake(POTS[1]!), 29, 2);
  return shelf.add(canOnShelf(), 46, steps[2]! + 2, depth * 2 + 3);
}
/** The small copper can that waters them. */
const canOnShelf = () => new ArtGrid(12, 10, 7).cylinder(4, 0, 3.5, 3.4, 6, rgb("#d98a4f")).cylinder(4, 5, 3.5, 2.2, 1, INK)
  .bar(7, 2, 3, 11, 7, 3, 1, rgb("#d98a4f")).bar(1, 6, 3, 4, 8, 3, 1, rgb("#b56a38")).bar(4, 8, 3, 7, 6, 3, 1, rgb("#b56a38"));

const CARROT = ["wwwwwwwww", "wwwgwgwww", "wwwwgwwww", "wwrrrrrww", "wwwrrrwww", "wwwwrwwww", "wwwwwwwww"] as const;
/** Seed tray for the table: a black tray with eight square cells, in each a sprout with two round leaves; a name stick. */
function seedTray(): ArtGrid {
  const cell = 11, columns = 4, rows = 2, w = columns * cell + 1, d = rows * cell + 1, high = 7, plastic = rgb("#33303f");
  const tray = new ArtGrid(w, 26, d).box(0, 0, 0, w, high, d, (_x, y) => tone(plastic, y === high - 1 ? 1.3 : 1));
  for (let i = 0; i < columns * rows; i += 1) {
    const x = (i % columns) * cell + 1, z = Math.floor(i / columns) * cell + 1, height = high + 2 + (i % 3) * 2;
    tray.box(x, high - 2, z, cell - 1, 2, cell - 1, null).box(x, high - 3, z, cell - 1, 1, cell - 1, rgb("#6b4430"));
    if (i === columns * rows - 1) continue;
    tray.box(x + 4, high - 2, z + 4, 2, height - high + 2, 2, FRESH_GREEN[1])
      .box(x + 4, height, z + 4, 2, 1, 2, GREEN[1])
      .roundTop(x, height + 1, z + 2, 4, 1, 5, 2, FRESH_GREEN[3])
      .roundTop(x + 6, height + 1, z + 2, 4, 1, 5, 2, FRESH_GREEN[3]);
  }
  // The stick in the last cell shows what was sown.
  tray.box(w - 7, high - 2, d - 6, 2, 5, 1, HONEY.colour);
  drawFront(tray, w - 11, high + 3, d - 6, CARROT, { w: PAPER, g: GREEN[1], r: rgb("#ff7a2e") });
  return trimmed(tray);
}

const inSmallPots = (
  model: string,
  name: LocalText,
  size: ArtModelDef["size"],
  search: readonly string[],
  build: (look: PotFinish) => ArtGrid,
): ArtModelDef[] =>
  inFinishes(POTS, (look) => ({
    model,
    name,
    category: "plants",
    search: ["desk plant", "pot", "ต้นไม้ตั้งโต๊ะ", "กระถางเล็ก", ...search],
    size,
    small: true,
    build: () => build(look),
  }));

const FRAMES: readonly (ArtFinish & { colour: Rgb })[] = [
  {
    id: "brass", name: { en: "brass", th: "ทองเหลือง" }, swatch: BRASS, colour: BRASS,
  }, { id: "black", name: { en: "black", th: "ดำ" }, swatch: INK, colour: INK },
  {
    id: "white", name: { en: "white", th: "ขาว" }, swatch: PAPER, colour: rgb("#f3eee6"),
  }, { id: "copper", name: { en: "copper", th: "ทองแดง" }, swatch: rgb("#d98a4f"), colour: rgb("#d98a4f") },
];

export const SMALL_PLANT_MODELS: readonly ArtModelDef[] = [
  ...inSmallPots("small-monstera", { en: "Small monstera", th: "มอนสเตอร่าต้นเล็ก" }, [26, 25, 20], ["leaf"], small.monstera),
  ...inSmallPots(
    "small-snake-plant",
    { en: "Small snake plant", th: "ลิ้นมังกรแคระ" }, [12, 28, 10], ["sansevieria"],
    small.snake,
  ),
  ...inSmallPots("small-fern", { en: "Small fern", th: "เฟิร์นต้นเล็ก" }, [22, 21, 24], ["leaf"], small.fern),
  ...inSmallPots(
    "small-pilea",
    { en: "Pancake plant", th: "ต้นแพนเค้กใบกลม" }, [26, 24, 26], ["pilea", "round leaves"],
    small.pilea,
  ),
  ...inSmallPots(
    "small-violet",
    { en: "African violet", th: "แอฟริกันไวโอเล็ต ดอกม่วง" }, [20, 16, 22], ["flower", "purple", "ดอกไม้"],
    small.violet,
  ),
  ...inSmallPots(
    "small-daisies",
    { en: "Potted daisies", th: "เดซี่ในกระถาง" }, [20, 22, 18], ["flower", "white", "ดอกไม้"],
    small.daisies,
  ),
  ...inSmallPots("small-tulips", { en: "Potted tulips", th: "ทิวลิปในกระถาง" }, [20, 28, 10], ["flower", "ดอกไม้"], small.tulips),
  ...inSmallPots(
    "small-lavender",
    { en: "Potted lavender", th: "ลาเวนเดอร์ในกระถาง" }, [24, 29, 10], ["flower", "purple", "ดอกไม้"],
    small.lavender,
  ),
  ...inSmallPots(
    "small-basil",
    { en: "Potted basil", th: "โหระพาในกระถาง" }, [24, 28, 22], ["herb", "kitchen", "สมุนไพร"],
    small.basil,
  ),
  ...inSmallPots(
    "small-cactus",
    { en: "Small cactus", th: "กระบองเพชรต้นเล็ก" }, [16, 25, 10], ["desert", "แคคตัส"],
    small.cactus,
  ),
  ...inSmallPots(
    "small-happy-cactus",
    { en: "Happy cactus", th: "กระบองเพชรหน้ายิ้ม" }, [12, 21, 12], ["cute", "smile", "face", "แคคตัส", "น่ารัก"],
    small.happy,
  ),
  ...inSmallPots(
    "succulent-bowl",
    { en: "Bowl of succulents", th: "ไม้อวบน้ำรวมกระถาง" }, [30, 8, 30], ["rosette", "กุหลาบหิน"],
    succulentBowl,
  ),
  ...inFinishes(WOODS, ({ colour }) => ({
    model: "cactus-trio",
    name: { en: "Three cacti on a tray", th: "กระบองเพชรสามต้นบนถาด" },
    category: "plants",
    search: ["desert", "แคคตัส"],
    size: [48, 26, 15],
    small: true,
    build: () => cactusTrio(colour),
  })),
  ...inFinishes(ORCHIDS, (look) => ({
    model: "orchid",
    name: { en: "Orchid", th: "กล้วยไม้" },
    category: "plants",
    search: ["flower", "phalaenopsis", "ดอกไม้"],
    size: [28, 37, 16],
    small: true,
    build: () => orchid(look),
  })),
  ...inFinishes([TEAL, NAVY, CORAL, MUSTARD], ({ colour }) => ({
    model: "bonsai",
    name: { en: "Bonsai", th: "บอนไซ" },
    category: "plants",
    search: ["japanese", "tree", "ญี่ปุ่น", "ไม้ดัด"],
    size: [34, 30, 16],
    small: true,
    build: () => bonsai(colour),
  })),
  ...inFinishes(FRAMES, ({ colour }) => ({
    model: "terrarium",
    name: { en: "Terrarium", th: "สวนขวดแก้ว" },
    category: "plants",
    search: ["glass", "bottle garden", "moss", "mushroom", "มอส", "สวนในขวด"],
    size: [28, 29, 20],
    small: true,
    build: () => terrarium(colour),
  })),
  ...inFinishes([TEAL, CORAL, NAVY, MUSTARD], ({ colour }) => ({
    model: "lucky-bamboo",
    name: { en: "Lucky bamboo", th: "ไผ่กวนอิม" },
    category: "plants",
    search: ["luck", "ribbon", "มงคล", "ไผ่"],
    size: [28, 54, 12],
    small: true,
    build: () => luckyBamboo(colour),
  })),
  ...inFinishes(WOODS, ({ colour }) => ({
    model: "plant-cuttings",
    name: { en: "Cuttings in water", th: "กิ่งชำในขวดน้ำ" },
    category: "plants",
    search: ["propagation", "glass", "bottle", "ปักชำ"],
    size: [36, 34, 20],
    small: true,
    build: () => cuttings(colour),
  })),
  single({
    model: "seedling-tray",
    name: { en: "Tray of seedlings", th: "ถาดต้นกล้า" },
    category: "plants",
    search: ["seeds", "garden", "เพาะเมล็ด"],
    size: [45, 20, 23],
    small: true,
    build: seedTray,
  }),
  ...inFinishes(WOODS, ({ colour }) => ({
    model: "plant-shelf",
    name: { en: "Shelf full of plants", th: "ชั้นวางต้นไม้" },
    category: "plants",
    search: ["ladder shelf", "pots", "ชั้นบันได", "กระถาง"],
    size: [62, 64, 36],
    solid: true,
    build: () => plantShelf(colour),
  })),
];
export const smallPlants = small;
