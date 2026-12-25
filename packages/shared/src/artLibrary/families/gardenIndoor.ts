import { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtModelDef, type LocalText } from "../artModelTypes.js";
import { HONEY, INK, PAPER, WALNUT, rgb, tone, wood } from "../materials.js";
import {
  DEEP_GREEN, FRESH_GREEN, GOLDEN_ANGLE, GREEN, OLIVE_GREEN, POTS, 
  archingLeaf, boxPot, flower, hangFruit, leafClump, pot, ribbed, toothed, trimmed, type LeafTones, type PotFinish,
} from "./gardenParts.js";

// Large plants that stand on the floor of a room. Every one comes in all the pots of gardenParts.ts.

const BLOOM_PINK = rgb("#ff86b0"), BLOOM_YELLOW = rgb("#ffd75e");

/** A heart-shaped leaf lying almost flat, with the deep slits of a monstera. */
export function splitLeaf(
  grid: ArtGrid,
  cx: number,
  cy: number,
  cz: number,
  angle: number,
  size: number,
  palette: LeafTones,
): void {
  const dx = Math.cos(angle),
    dz = Math.sin(angle),
    slitEvery = Math.max(4, size * 0.56);
  for (let along = -size * 0.6; along <= size; along += 0.5)
    for (let across = -size; across <= size; across += 0.5) {
      const q = (along + size * 0.6) / (size * 1.6),
        side = Math.abs(across),
        half = size * 0.96 * Math.sin(Math.PI * (q * 0.74 + 0.22)) ** 0.7;
      const besideStem = q < 0.16 && side < 1.6,
        slit = side > half * 0.36 && (along + side * 0.45 + 20) % slitEvery < 1.8 && q < 0.9;
      if (side > half || besideStem || slit) continue;
      grid.set(
        Math.floor(cx + dx * along - dz * across),
        Math.round(cy - Math.max(0, along) * 0.3),
        Math.floor(cz + dz * along + dx * across),
        side < 0.6 ? palette[3] : palette[across < 0 ? 2 : 1],
      );
    }
}

function monstera(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(60, 60, 60), c = 30;
  pot(plant, c, c, 8.5, 14, look);
  const leaves: readonly [angle: number, out: number, y: number, size: number][] = [
    [0.7, 14, 24, 9.5], [2.45, 14, 26, 9.5], [3.9, 13, 36, 9], [5.5, 13, 38, 9], [1.57, 8, 37, 10], [4.7, 5, 50, 9],
  ];
  leaves.forEach(([angle, out, y, size], i) => {
    const x = c + Math.cos(angle) * out, z = c + Math.sin(angle) * out;
    plant.bar(c, 12, c, c + (x - c) * 0.6, y - 1, c + (z - c) * 0.6, 2, FRESH_GREEN[0]);
    splitLeaf(plant, x, y, z, angle, size, i % 2 ? FRESH_GREEN : GREEN);
  });
  return trimmed(plant);
}

/** Upright sword leaves with a yellow edge and dark cross bands. */
function snakePlant(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(26, 50, 26),
    c = 13,
    edge = rgb("#e6e283");
  pot(plant, c, c, 7.5, 13, look, "belly");
  const leaves: readonly [x: number, z: number, height: number, lean: number, facesFront: boolean][] = [
    [12, 9, 32, 0, true], [8, 11, 25, -1, false], [17, 11, 27, 1, false], [9, 14, 19, -2, true], [16, 15, 22, 2, true],
    [12, 17, 15, 0, true], [13, 13, 29, 1, false],
  ];
  leaves.forEach(([x, z, height, lean, facesFront], i) => {
    for (let y = 0; y < height; y += 1) {
      const q = y / height,
        half = y === height - 1 ? 0 : q > 0.85 ? 1 : q > 0.2 ? 2 : 1,
        shift = Math.round(lean * q * 2);
      const band = (y + i * 3) % 8 < 3 ? DEEP_GREEN[1] : GREEN[2];
      if (facesFront)
        plant.box(x - half + shift, 12 + y, z, half * 2 + 1, 1, 1, (px) =>
          half && Math.abs(px - x - shift) === half ? edge : band,
        );
      else
        plant.box(x + shift, 12 + y, z - half, 1, 1, half * 2 + 1, (_x, _y, pz) =>
          half && Math.abs(pz - z) === half ? edge : band,
        );
    }
  });
  return trimmed(plant);
}

function weepingFig(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(42, 72, 42),
    c = 21;
  pot(plant, c, c, 8.5, 14, look);
  // Two stems wound around each other.
  for (let y = 12; y < 42; y += 1)
    for (const side of [0, Math.PI]) {
      const turn = side + y * 0.28;
      plant.box(
        Math.round(c - 1 + Math.cos(turn) * 1.7),
        y,
        Math.round(c - 1 + Math.sin(turn) * 1.7),
        2,
        1,
        2,
        side ? WALNUT.colour : tone(HONEY.colour, 0.92),
      );
    }
  for (const [x, y, z, size] of [
    [21, 50, 20, 13], [11, 47, 24, 8.4], [31, 48, 24, 8.4], [21, 44, 31, 8.4], [14, 60, 18, 8.4], [28, 61, 18, 8.4],
    [21, 66, 21, 9],
  ] as const) {
    leafClump(plant, x, y, z, size, size * 0.46, size, GREEN);
  }
  // The habit that gives the tree its name: thin twigs with pointed leaves hang down over the rim.
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2 + 0.26,
      x = Math.round(c + Math.cos(angle) * 14),
      z = Math.round(c + Math.sin(angle) * 14),
      length = 10 + (i % 3) * 4;
    plant.box(x - 1, 46 - length + 4, z - 1, 3, length, 2, GREEN[1 + (i % 2)]!).box(x, 46 - length, z, 1, 4, 1, GREEN[3]);
  }
  return trimmed(plant);
}

function fern(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(44, 36, 44),
    c = 22;
  pot(plant, c, c, 8, 12, look, "belly");
  for (let i = 0; i < 13; i += 1) {
    const isInner = i > 8,
      angle = isInner ? i * 1.57 + 0.4 : (i / 9) * Math.PI * 2 + 0.2;
    archingLeaf(plant, {
      from: [c - 0.5, 11, c - 0.5],
      angle,
      reach: isInner ? 10 : 18,
      rise: isInner ? 26 : 19,
      droop: isInner ? 14 : 20,
      half: 3.6,
      belly: 0.4,
      paint: toothed(i % 2 ? GREEN : FRESH_GREEN, 3),
    });
  }
  return trimmed(plant);
}

/** Thick leaf standing off a stem: a fiddle for the fig, an oval for the rubber plant. */
function standingLeaf(
  grid: ArtGrid,
  x: number,
  y: number,
  z: number,
  angle: number,
  size: number,
  palette: LeafTones,
  waist: boolean,
): void {
  archingLeaf(grid, {
    from: [x, y, z],
    angle,
    reach: size * 1.1,
    rise: size * 0.75,
    droop: size * 0.7,
    half: size * 0.44,
    belly: 0.62,
    fold: 0.25,
    paint: (along, across, _cubeAlong, cubeAcross) =>
      waist && along < 0.38 && Math.abs(across) > 0.72 ? null : palette[cubeAcross === 0 ? 3 : across < 0 ? 2 : 1],
  });
}

function leafyStem(
  look: PotFinish,
  height: number,
  leaves: number,
  size: number,
  palette: LeafTones,
  young: LeafTones,
  waist: boolean,
): ArtGrid {
  const plant = new ArtGrid(44, height, 44),
    c = 22,
    top = height - 6;
  pot(plant, c, c, 8, 14, look, waist ? "classic" : "barrel");
  plant.bar(c, 12, c, c + 1, top - 4, c, 3, WALNUT.colour);
  for (let i = 0; i < leaves; i += 1) {
    const q = i / (leaves - 1);
    standingLeaf(
      plant,
      c,
      24 + q * (top - 28),
      c,
      0.8 + i * GOLDEN_ANGLE,
      size * (1.1 - q * 0.35),
      q > 0.75 ? young : palette,
      waist,
    );
  }
  return trimmed(plant);
}
const fiddleLeafFig = (look: PotFinish) => leafyStem(look, 70, 9, 15, GREEN, FRESH_GREEN, true);
const RUBBER_LEAF: LeafTones = [rgb("#173a31"), rgb("#1f5040"), rgb("#2f6c52"), rgb("#7fb58c")];
/** Rubber plant: a few very large, smooth, dark leaves with a pale rib, and one pointed red bud at the very top. */
function rubberPlant(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(56, 72, 56), c = 28, leaves = 8, top = 46;
  pot(plant, c, c, 9, 14, look, "barrel");
  plant.bar(c, 12, c, c, top, c, 3, WALNUT.colour);
  for (let i = 0; i < leaves; i += 1) {
    const q = i / (leaves - 1);
    archingLeaf(plant, {
      from: [c, 20 + q * (top - 22), c], angle: 0.75 + i * GOLDEN_ANGLE, reach: 19 - q * 5, rise: 13, droop: 13,
      half: 7 - q * 1.5, belly: 0.55, fold: 0.2, rung: 2,
      paint: (along, across, _cubeAlong, cubeAcross) => RUBBER_LEAF[along < 0.1 ? 0 : cubeAcross === 0 ? 3 : across < 0 ? 2 : 1],
    });
  }
  const bud = rgb("#e0322f");
  [2.6, 2.6, 2.2, 1.5, 1].forEach((radius, i) => plant.cylinder(c, top + i * 3, c, radius, 3, tone(bud, i > 2 ? 1.25 : 1)));
  return trimmed(plant);
}

/** Ribbed column of a cactus, rounded at the top, with pale spines on the ribs. */
function cactusColumn(grid: ArtGrid, cx: number, y0: number, cz: number, radius: number, height: number): void {
  const spine = rgb("#f3f0b8");
  const paint = (x: number, y: number, z: number): Rgb => {
    const rib = (((x - Math.floor(cx)) % 3) + 3) % 3 === 0 || (((z - Math.floor(cz)) % 3) + 3) % 3 === 0;
    return rib ? (y % 4 === 1 ? spine : GREEN[2]) : y > y0 + height - 4 ? GREEN[2] : DEEP_GREEN[1];
  };
  grid.cylinder(cx, y0, cz, radius, height - 2, paint).cylinder(cx, y0 + height - 2, cz, radius - 1, 1, paint)
    .cylinder(cx, y0 + height - 1, cz, Math.max(1, radius - 2.2), 1, paint);
}
const cactusFlower = (grid: ArtGrid, x: number, y: number, z: number, colour: Rgb) =>
  grid
    .box(x - 2, y, z, 5, 1, 1, colour)
    .box(x, y, z - 2, 1, 1, 5, colour)
    .box(x - 1, y, z - 1, 3, 2, 3, tone(colour, 1.12))
    .set(x, y + 2, z, BLOOM_YELLOW)
    .set(x, y + 1, z, BLOOM_YELLOW);

function bigCactus(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(32, 60, 22), cx = 16, cz = 11;
  pot(plant, cx, cz, 8.5, 13, look);
  cactusColumn(plant, cx, 11, cz, 5.2, 45);
  // Arms: a short knee outwards, then up.
  plant.softBox(22, 28, 8, 8, 6, 6, 2, GREEN[1]).softBox(1, 22, 8, 11, 6, 6, 2, GREEN[1]);
  cactusColumn(plant, 27, 30, cz, 3.2, 15);
  cactusColumn(plant, 4, 24, cz, 3.2, 14);
  cactusFlower(plant, 16, 56, 11, BLOOM_PINK);
  cactusFlower(plant, 4, 37, 11, BLOOM_PINK);
  return trimmed(cactusFlower(plant, 27, 44, 11, rgb("#ffb25e")));
}

function birdOfParadise(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(52, 74, 46),
    cx = 26,
    cz = 23;
  pot(plant, cx, cz, 9, 15, look, "tall");
  const leaves: readonly [angle: number, rise: number, reach: number][] = [
    [0.2, 34, 15], [2.9, 36, 15], [1.5, 24, 13], [4.6, 46, 9], [5.5, 40, 13], [3.7, 48, 10],
  ];
  leaves.forEach(([angle, rise, reach], i) => {
    const palette = i % 3 === 1 ? FRESH_GREEN : GREEN,
      sx = cx + Math.cos(angle) * reach * 0.35,
      sz = cz + Math.sin(angle) * reach * 0.35,
      y = 14 + rise * 0.5;
    plant.bar(cx, 13, cz, sx, y, sz, 1, FRESH_GREEN[1]);
    archingLeaf(plant, {
      from: [sx, y, sz],
      angle,
      reach,
      rise: rise * 0.62,
      droop: rise * 0.2,
      half: 5,
      belly: 0.4,
      paint: ribbed(palette),
    });
  });
  strelitzia(plant, 41, 46, 32, 1);
  strelitzia(plant, 11, 40, 34, -1);
  return trimmed(plant);
}
/** The orange and blue flower that looks like a crested bird; `way` is the side its beak points to. */
function strelitzia(grid: ArtGrid, x: number, y: number, z: number, way: 1 | -1): void {
  const orange = rgb("#ff9a2e"),
    blue = rgb("#4a56d8"),
    beak = rgb("#d9486e");
  grid.bar(26, 14, 24, x - way * 5, y, z, 2, FRESH_GREEN[1]);
  grid.bar(x - way * 5, y, z, x + way * 7, y + 2, z, 3, beak);
  // Three broad flames of the crest, then the blue tongue between them.
  for (const [dx, h, bright] of [
    [-4, 9, 1], [0, 12, 1.2], [4, 8, 1],
  ] as const)
    grid.bar(x + way * dx, y + 3, z, x + way * (dx - 2), y + h, z, 3, tone(orange, bright));
  grid.bar(x + way * 2, y + 3, z + 2, x + way * 7, y + 8, z + 2, 2, blue);
}

function oliveTree(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(44, 74, 40),
    cx = 22,
    cz = 20,
    wooden = rgb("#a08468");
  pot(plant, cx, cz, 9, 15, look, "belly");
  plant
    .bar(cx, 13, cz, cx - 2, 28, cz, 4, wooden)
    .bar(cx - 2, 28, cz, cx + 1, 40, cz, 3, wooden)
    .bar(cx - 1, 32, cz, cx - 11, 46, cz + 2, 2, wooden)
    .bar(cx, 36, cz, cx + 11, 50, cz - 3, 2, wooden)
    .bar(cx + 1, 40, cz, cx, 58, cz, 2, wooden);
  const pads: readonly [x: number, y: number, z: number, size: number][] = [
    [10, 48, 22, 8], [33, 52, 17, 9], [22, 46, 27, 7], [21, 58, 13, 9], [15, 60, 24, 8], [28, 64, 24, 8], [21, 68, 18, 7],
  ];
  for (const [x, y, z, size] of pads)
    leafClump(plant, x, y, z, size, size * 0.42, size * 0.92, OLIVE_GREEN, { tongues: 9, depth: 2.4 });
  // Olives, purple and green, where the light falls and all around the front.
  const ripe = rgb("#7a4a9c"),
    green = rgb("#4f8a2e");
  for (const [angle, y, colour] of [
    [0.5, 52, ripe], [1.0, 45, green], [1.35, 57, ripe], [1.7, 48, ripe], [2.1, 56, green], [2.6, 50, ripe], [0.1, 58, green],
    [1.5, 38, ripe], [3.0, 58, ripe], [4.5, 55, ripe],
  ] as const)
    hangFruit(plant, 20, 20, angle, y, 3, colour);
  return trimmed(plant);
}

/** Bamboo in a long planter: thick jointed canes of different heights, each with a few pointed leaves. */
function bambooPot(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(48, 78, 34),
    cane = rgb("#b5d264"),
    joint = rgb("#5f8a3e"),
    segment = 11;
  boxPot(plant, 8, 9, 32, 16, 16, look);
  const canes: readonly [x: number, z: number, height: number][] = [
    [11, 14, 44], [18, 17, 58], [25, 13, 50], [32, 17, 40],
  ];
  canes.forEach(([x, z, height], i) => {
    plant.box(x, 14, z, 4, height, 4, (px, y) => {
      const place = (y + i * 4) % segment;
      return place < 2 ? joint : px < x + 2 ? tone(cane, 1.2) : cane;
    });
    for (let k = 0; k < 4; k += 1) {
      archingLeaf(plant, {
        from: [x + 1.5, 14 + height * (0.6 + k * 0.13), z + 1.5],
        angle: k * 2.2 + i * 1.3,
        reach: 12,
        rise: 6,
        droop: 11,
        half: 2.4,
        rung: 2,
        paint: ribbed(k % 2 ? GREEN : FRESH_GREEN),
      });
    }
  });
  return trimmed(plant);
}

function peaceLily(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(38, 42, 38),
    c = 19;
  pot(plant, c, c, 7.5, 12, look, "barrel");
  for (let i = 0; i < 13; i += 1) {
    archingLeaf(plant, {
      from: [c - 0.5, 11, c - 0.5],
      angle: i * GOLDEN_ANGLE,
      reach: 13 + (i % 3) * 1.5,
      rise: 18 + (i % 4) * 2,
      droop: 17,
      half: 2.7,
      belly: 0.55,
      paint: ribbed(DEEP_GREEN, i % 2),
    });
  }
  const flowers: readonly [x: number, y: number, z: number][] = [
    [12, 32, 22], [21, 38, 18], [27, 33, 24],
  ];
  for (const [x, y, z] of flowers) {
    plant.bar(c, 12, c, x, y - 2, z, 1, FRESH_GREEN[1]);
    // The white hood, pointed at the top, behind the yellow spike.
    [2, 4, 6, 6, 6, 4, 4, 2].forEach((wide, row) =>
      plant.box(x + 1 - wide / 2, y - 3 + row, z, wide, 1, 2, row < 2 ? rgb("#d3eab8") : PAPER),
    );
    plant.box(x, y - 2, z + 2, 2, 5, 1, BLOOM_YELLOW);
  }
  return trimmed(plant);
}

function moneyTree(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(56, 70, 56),
    c = 28,
    stem = rgb("#b98a5c");
  pot(plant, c, c, 8.5, 14, look, "classic");
  // Three stems plaited into one, the way these trees are sold.
  for (let y = 12; y < 42; y += 3)
    for (const strand of [0, 1, 2]) {
      const turn = strand * 2.094 + y * 0.26;
      plant.box(
        Math.round(c - 1 + Math.cos(turn) * 2.1),
        y,
        Math.round(c - 1 + Math.sin(turn) * 2.1),
        3,
        3,
        3,
        tone(stem, [0.84, 1, 1.12][strand]!),
      );
    }
  const hands: readonly [angle: number, out: number, y: number][] = [
    [0.6, 11, 46], [2.6, 11, 48], [4.6, 11, 51], [1.6, 4, 57],
  ];
  hands.forEach(([angle, out, y], i) => {
    const x = c + Math.cos(angle) * out,
      z = c + Math.sin(angle) * out;
    plant.bar(c, 40, c, x, y, z, 1, FRESH_GREEN[0]);
    for (let finger = 0; finger < 4; finger += 1) {
      archingLeaf(plant, {
        from: [x, y, z],
        angle: angle + (finger - 1.5) * (i === 3 ? 1.57 : 1.2),
        reach: 10,
        rise: 4,
        droop: 9,
        half: 2.6,
        belly: 0.62,
        paint: ribbed(i % 2 ? GREEN : FRESH_GREEN),
      });
    }
  });
  return trimmed(plant);
}

/** Areca palm: yellow canes and long feather leaves that arch out to all sides. */
function arecaPalm(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(76, 78, 76),
    c = 38,
    cane = rgb("#dcd566");
  pot(plant, c, c, 8.5, 14, look, "belly");
  const fronds: readonly [angle: number, base: number, reach: number, rise: number][] = [
    [0.3, 24, 26, 24], [1.2, 20, 22, 20], [2.0, 22, 23, 22], [2.85, 26, 26, 24], [3.9, 30, 22, 28], [4.7, 34, 18, 32],
    [5.5, 30, 22, 28],
  ];
  fronds.forEach(([angle, base, reach, rise], i) => {
    const x = c + Math.cos(angle) * 4,
      z = c + Math.sin(angle) * 4;
    plant.bar(x, 12, z, x, base, z, 3, (_x, y) => (y % 7 === 0 ? tone(cane, 0.76) : cane));
    archingLeaf(plant, {
      from: [x, base, z],
      angle,
      reach,
      rise,
      droop: rise * 0.95,
      half: 6.4,
      belly: 0.5,
      rung: 2,
      paint: toothed(i % 2 ? GREEN : FRESH_GREEN, 4),
    });
  });
  return trimmed(plant);
}

/** Calathea: big dark leaves, each with a broad pink feather painted along its middle. */
function calathea(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(52, 46, 52),
    c = 26,
    pink = rgb("#f49ab8"),
    stem = rgb("#b0587c");
  pot(plant, c, c, 7.5, 12, look, "classic");
  for (let i = 0; i < 9; i += 1) {
    const isInner = i > 5,
      angle = isInner ? i * 2.1 : (i / 6) * Math.PI * 2 + 0.5;
    archingLeaf(plant, {
      from: [c - 0.5, 11, c - 0.5],
      angle,
      reach: isInner ? 9 : 18,
      rise: isInner ? 32 : 24,
      droop: isInner ? 11 : 19,
      half: 6,
      belly: 0.62,
      paint: (along, across, _cubeAlong, cubeAcross) => {
        if (along < 0.3) return cubeAcross === 0 ? stem : null;
        const feather = 0.5 * Math.sin(Math.PI * Math.min(1, (along - 0.3) / 0.62));
        return Math.abs(across) < feather ? (across < 0 ? tone(pink, 1.15) : pink) : DEEP_GREEN[across < 0 ? 2 : 1];
      },
    });
  }
  return trimmed(plant);
}

const CROTON_GREEN: LeafTones = [DEEP_GREEN[0], DEEP_GREEN[2], GREEN[2], rgb("#ffd75e")];
const CROTON_GOLD: LeafTones = [rgb("#c98a26"), rgb("#f0a832"), rgb("#ffcf4a"), rgb("#e4503c")];
const CROTON_FIRE: LeafTones = [rgb("#9c2f35"), rgb("#d6433a"), rgb("#f06a45"), rgb("#ffcf4a")];
/** Croton: green leaves below, golden ones in the middle, red ones on top. Found beside most Thai houses. */
function croton(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(44, 56, 44),
    c = 22,
    count = 15;
  pot(plant, c, c, 8, 13, look, "barrel");
  plant.bar(c, 11, c, c, 38, c, 3, WALNUT.colour);
  for (let i = 0; i < count; i += 1) {
    const q = i / (count - 1),
      palette = q < 0.36 ? CROTON_GREEN : q < 0.68 ? CROTON_GOLD : CROTON_FIRE;
    archingLeaf(plant, {
      from: [c - 0.5, 18 + q * 21, c - 0.5],
      angle: i * GOLDEN_ANGLE,
      reach: 17 - q * 7,
      rise: 11 + q * 4,
      droop: 13 - q * 6,
      half: 3.8,
      belly: 0.6,
      paint: ribbed(palette),
    });
  }
  return trimmed(plant);
}

/** Dracaena: bare canes of different heights, each with a tuft of striped ribbon leaves. */
function dracaena(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(50, 76, 50),
    c = 25,
    canes: readonly [x: number, z: number, height: number][] = [
      [17, 27, 15], [32, 27, 27], [24, 19, 46],
    ];
  pot(plant, c, c, 8.5, 14, look, "tall");
  for (const [x, z, height] of canes) {
    plant.cylinder(x + 0.5, 12, z + 0.5, 1.9, height, (_x, y) => (y % 5 === 0 ? tone(HONEY.colour, 0.8) : HONEY.colour));
    for (let i = 0; i < 6; i += 1)
      archingLeaf(plant, {
        from: [x, 11 + height, z],
        angle: i * 1.257 + height,
        reach: i > 4 ? 5 : 14,
        rise: i > 4 ? 15 : 10,
        droop: i > 4 ? 4 : 15,
        half: 3,
        rung: 2,
        paint: ribbed(i % 2 ? GREEN : FRESH_GREEN),
      });
  }
  return trimmed(plant);
}

function anthurium(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(34, 38, 34),
    c = 17;
  pot(plant, c, c, 7.5, 12, look, "belly");
  for (let i = 0; i < 10; i += 1) {
    archingLeaf(plant, {
      from: [c - 0.5, 11, c - 0.5],
      angle: i * GOLDEN_ANGLE,
      reach: 13,
      rise: 15 + (i % 3) * 3,
      droop: 15,
      half: 3.4,
      belly: 0.62,
      paint: (along, across, a, b) =>
        along < 0.32 && Math.abs(across) > 0.4 ? null : ribbed(DEEP_GREEN, i % 2)(along, across, a, b),
    });
  }
  const hearts: readonly [x: number, y: number, z: number][] = [
    [9, 26, 22], [17, 34, 17], [25, 29, 21], [16, 25, 27],
  ];
  for (const [x, y, z] of hearts) {
    plant.bar(c, 12, c, x, y - 1, z, 1, FRESH_GREEN[1]);
    plant
      .roundTop(x - 3, y, z - 2, 7, 1, 5, 2, rgb("#e8415a"))
      .box(x - 1, y, z + 3, 3, 1, 1, rgb("#e8415a"))
      .box(x - 2, y, z - 1, 2, 1, 1, rgb("#ff8f98"));
    plant.box(x, y + 1, z - 1, 1, 3, 1, BLOOM_YELLOW);
  }
  return trimmed(plant);
}

export type PamPas = { id: string; name: LocalText; swatch: Rgb; plume: LeafTones; vase: Rgb };
const PAMPAS: readonly PamPas[] = [
  {
    id: "natural",
    name: { en: "natural", th: "สีธรรมชาติ" },
    swatch: rgb("#ecd3a2"),
    plume: [rgb("#c89f68"), rgb("#dcb980"), rgb("#ecd3a2"), rgb("#fff6dc")],
    vase: rgb("#4f8f88"),
  },
  {
    id: "blush",
    name: { en: "blush", th: "ชมพูอ่อน" },
    swatch: rgb("#f2b9b4"),
    plume: [rgb("#cd8287"), rgb("#e39f9d"), rgb("#f2b9b4"), rgb("#fddcd2")],
    vase: rgb("#f1e6d6"),
  },
  {
    id: "rust",
    name: { en: "rust", th: "สีสนิม" },
    swatch: rgb("#d9824c"),
    plume: [rgb("#a4552f"), rgb("#c36c3b"), rgb("#d9824c"), rgb("#f2ae72")],
    vase: rgb("#3f4a7a"),
  },
];
/** A feather: thin at the stalk, full in the middle, with single hairs that stand out and a tip that hangs over. */
function featherPlume(grid: ArtGrid, x: number, y: number, z: number, lean: number, tones: LeafTones): void {
  const length = 24;
  for (let up = 0; up < length; up += 2) {
    const q = up / (length - 1), full = Math.sin(Math.PI * Math.min(1, q * 0.86 + 0.1)) * 3.6, hair = (up / 2) % 2;
    const middle = Math.round(x + lean * q * q), half = Math.round(full) + hair, drop = q > 0.85 ? 1 : 0;
    grid.box(middle - half, y + up - drop, z - 1 - (hair ? 0 : 1), half * 2 + 1, 2, hair ? 3 : 4, (px) => (
      px < middle - 1 ? tones[3] : px > middle + 1 ? tones[1] : tones[2]
    ));
  }
}
function driedPampas({ plume, vase }: PamPas): ArtGrid {
  const plant = new ArtGrid(48, 76, 32),
    cx = 24,
    cz = 16;
  const widths = [6, 7.4, 8.4, 8.4, 7.6, 6.4, 5, 4, 3.6, 4.6];
  widths.forEach((radius, i) =>
    plant.cylinder(cx, i * 3, cz, radius, 3, i === 3 || i === 4 ? tone(vase, 0.8) : i === 9 ? tone(vase, 1.2) : vase),
  );
  plant.cylinder(cx, 29, cz, 3, 1, INK);
  const stems: readonly [x: number, y: number, z: number, lean: number][] = [
    [11, 38, 15, -5], [24, 47, 12, 2], [37, 40, 14, 5], [18, 36, 20, -2], [30, 34, 21, 3],
  ];
  for (const [x, y, z, lean] of stems) {
    plant.bar(cx, 28, cz, x, y, z, 1, plume[0]);
    featherPlume(plant, x, y, z, lean, plume);
  }
  return trimmed(plant);
}

// ---------- grouped pieces

/** Vines that hang over a rim: `drops` gives angle and length of every vine. Leaf sits below leaf, left and right in turn. */
export function trailing(
  grid: ArtGrid,
  cx: number,
  cz: number,
  radius: number,
  y: number,
  drops: readonly (readonly [angle: number, length: number])[],
  palette: LeafTones,
): void {
  const leafEvery = 6;
  for (const [angle, length] of drops) {
    const x = Math.round(cx + Math.cos(angle) * (radius + 1)),
      z = Math.round(cz + Math.sin(angle) * (radius + 1));
    grid
      .bar(cx + Math.cos(angle) * (radius - 2), y + 1, cz + Math.sin(angle) * (radius - 2), x, y, z, 2, palette[1])
      .box(x, y - length, z, 1, length, 1, palette[1]);
    for (let k = 0; k * leafEvery < length; k += 1) {
      const middle = x + (k % 2 ? 1 : -1),
        low = y - k * leafEvery - 5;
      // A small heart: wide above, one cube at its point.
      grid
        .box(middle - 2, low + 2, z, 5, 3, 2, (px) => (px < middle ? palette[3] : palette[2]))
        .box(middle - 1, low + 1, z, 3, 1, 2, palette[2])
        .box(middle, low, z, 1, 1, 2, palette[1]);
    }
  }
}

/** Pothos on a stand: heart-shaped leaves heaped over the pot, and vines of different lengths in front of it. */
function pothosOnStand(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(40, 62, 40),
    c = 20,
    top = 30,
    cream = rgb("#f2f2b0");
  for (const [x, z] of [
    [9, 9], [28, 9], [9, 28], [28, 28],
  ] as const) {
    plant.bar(x + 1, 0, z + 1, c + (x < c ? -5 : 5), top - 3, c + (z < c ? -5 : 5), 3, wood(HONEY.colour, 9, "y"));
  }
  plant.roundTop(10, top - 3, 10, 20, 3, 20, 4, wood(HONEY.colour, 6));
  pot(plant, c, c, 8.5, 13, look, "belly", top);
  leafClump(plant, c, top + 14, c, 9, 3, 9, GREEN);
  const leaves: readonly [x: number, z: number, y: number][] = [
    [20, 12, 5], [12, 15, 3], [28, 15, 3], [11, 23, 1], [29, 23, 1], [20, 18, 6], [16, 26, 3], [25, 27, 2],
  ];
  leaves.forEach(([x, z, y], i) =>
    flower(plant, x, top + 13 + y, z, "heartLeaf", { petal: i % 3 === 1 ? FRESH_GREEN[2] : GREEN[2], heart: cream }),
  );
  trailing(
    plant,
    c,
    c,
    9,
    top + 12,
    [
      [0.75, 27], [2.4, 20], [4.2, 26], [5.4, 18],
    ],
    [GREEN[0], GREEN[1], GREEN[2], FRESH_GREEN[3]],
  );
  return trimmed(plant);
}
const inPots = (
  model: string,
  name: LocalText,
  size: ArtModelDef["size"],
  search: readonly string[],
  build: (look: PotFinish) => ArtGrid,
  blocks: readonly [number, number] = [18, 18],
): ArtModelDef[] =>
  inFinishes(POTS, (look) => ({
    model,
    name,
    category: "plants",
    search: ["plant", "pot", "ต้นไม้", "กระถาง", ...search],
    size,
    solid: true,
    blocks,
    build: () => build(look),
  }));

export const INDOOR_PLANT_MODELS: readonly ArtModelDef[] = [
  ...inPots("monstera", { en: "Monstera", th: "มอนสเตอร่า" }, [40, 51, 38], ["swiss cheese plant", "leaf", "ใบฉลุ"], monstera),
  ...inPots("snake-plant", { en: "Snake plant", th: "ลิ้นมังกร" }, [18, 44, 14], ["sansevieria"], snakePlant, [14, 14]),
  ...inPots("weeping-fig", { en: "Weeping fig", th: "ไทรย้อยใบแหลม" }, [36, 70, 36], ["ficus", "tree", "ไทร"], weepingFig),
  ...inPots("fern", { en: "Boston fern", th: "เฟิร์นบอสตัน" }, [36, 27, 36], ["leaf", "เฟิร์น"], fern, [16, 16]),
  ...inPots("fiddle-leaf-fig", { en: "Fiddle-leaf fig", th: "ไทรใบสัก" }, [34, 63, 32], ["ficus", "tree", "ไทร"], fiddleLeafFig),
  ...inPots("rubber-plant", { en: "Rubber plant", th: "ยางอินเดีย" }, [36, 61, 34], ["ficus", "red", "ยางแดง"], rubberPlant),
  ...inPots(
    "big-cactus",
    { en: "Big cactus", th: "กระบองเพชรต้นใหญ่" }, [30, 59, 16], ["desert", "flower", "แคคตัส"],
    bigCactus,
    [18, 16],
  ),
  ...inPots(
    "bird-of-paradise",
    { en: "Bird of paradise", th: "ปักษาสวรรค์" }, [48, 61, 34], ["strelitzia", "flower", "ดอกไม้"],
    birdOfParadise,
    [20, 20],
  ),
  ...inPots("olive-tree", { en: "Olive tree", th: "ต้นมะกอกโอลีฟ" }, [40, 71, 34], ["tree", "มะกอก"], oliveTree, [20, 20]),
  ...inPots(
    "bamboo-planter",
    { en: "Bamboo in a planter", th: "ไผ่ในกระถาง" }, [42, 74, 28], ["screen", "ไม้ไผ่"],
    bambooPot,
    [32, 16],
  ),
  ...inPots("peace-lily", { en: "Peace lily", th: "เดหลี" }, [30, 42, 32], ["flower", "white", "ดอกไม้"], peaceLily, [16, 16]),
  ...inPots("money-tree", { en: "Money tree", th: "ต้นศุภโชค" }, [40, 58, 38], ["lucky", "pachira", "มงคล"], moneyTree),
  ...inPots("areca-palm", { en: "Areca palm", th: "หมากเหลือง" }, [58, 44, 48], ["palm", "ปาล์ม"], arecaPalm),
  ...inPots("calathea", { en: "Calathea", th: "คล้าใบลาย" }, [32, 36, 38], ["stripes", "pink", "คล้า"], calathea, [16, 16]),
  ...inPots("croton", { en: "Croton", th: "โกสน" }, [34, 48, 32], ["colourful", "red", "yellow", "ใบสีสด"], croton, [16, 16]),
  ...inPots("dracaena", { en: "Dracaena", th: "วาสนา" }, [40, 70, 38], ["corn plant", "lucky", "มงคล"], dracaena),
  ...inPots("anthurium", { en: "Anthurium", th: "หน้าวัว" }, [26, 38, 28], ["flower", "red", "ดอกไม้"], anthurium, [16, 16]),
  ...inPots(
    "pothos-stand",
    {
      en: "Trailing pothos on a stand",
      th: "พลูด่างห้อยบนขาตั้ง",
    },
    [26, 50, 22], ["ivy", "vine", "พลู", "ไม้เลื้อย"],
    pothosOnStand,
    [22, 22],
  ),
  ...inFinishes(PAMPAS, (look) => ({
    model: "dried-pampas",
    name: { en: "Dried pampas grass", th: "หญ้าแพมพัสแห้งในแจกัน" },
    category: "plants",
    search: ["vase", "boho", "ดอกไม้แห้ง", "แจกัน"],
    size: [42, 70, 16],
    solid: true,
    blocks: [16, 16],
    build: () => driedPampas(look),
  })),
];
