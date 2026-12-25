import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, CREAM, HONEY, INK, MUSTARD, NAVY, PAPER, TEAL, WALNUT, WHITEWOOD, noise, rgb, tone, wood } from "../materials.js";
import { mug } from "../smallThings.js";
import { FRESH_GREEN, GREEN, POTS, archingLeaf, dab, leafClump, ribbed, trimmed } from "./gardenParts.js";
import { smallPlants } from "./gardenSmall.js";

// Small buildings of the garden: gazebo, greenhouse, the Thai sala and the spirit house.

const GLOW = rgb("#ffe39a"), GOLD = rgb("#f0bd45"), GOLD_DEEP = rgb("#c98a2b"), RED = rgb("#c8383c");
const STONE = rgb("#d3cadb"), STONE_SHADE = rgb("#b5abc0");
type RoofFinish = ArtFinish & { colour: Rgb };

/** Rounded roof tiles, `wide` by `high`: `along` runs along the eave, `row` counts down the slope. */
export function tile(colour: Rgb, along: number, row: number, wide = 6, high = 4): Rgb {
  const line = Math.floor(row / high),
    shift = line % 2 ? wide / 2 : 0,
    u = (along + shift + 600) % wide,
    v = row - line * high;
  if (v === high - 1) return tone(colour, u < 1 || u > wide - 2 ? 0.66 : 0.8);
  return noise(Math.floor((along + shift + 600) / wide), line, 8) > 0.84
    ? tone(colour, 1.08)
    : u < 1
      ? tone(colour, 0.9)
      : colour;
}

const GAZEBO = { size: 112, radius: 48, floor: 6, eave: 58 } as const;
/** Distance from the middle of an eight-sided plan. */
const octagon = (dx: number, dz: number) => {
  const x = Math.abs(dx), z = Math.abs(dz);
  return Math.max(x, z, (x + z) * 0.7071);
};
/** One eight-sided slab. Its slanting sides go in steps of `step` cubes, which keeps a large roof cheap to draw. */
function octagonSlab(grid: ArtGrid, y: number, h: number, radius: number, paint: ArtPaint, step = 4): void {
  const c = grid.nx / 2, half = Math.ceil(radius / step) * step;
  for (let z = -half; z < half; z += step) {
    // Widest place on this row that is still inside.
    let reach = half;
    while (reach > 0 && octagon(reach - step / 2, z + step / 2) >= radius) reach -= step;
    if (reach > 0) grid.box(c - reach, y, c + z, reach * 2, h, step, paint);
  }
}
/** Roof colour of the gazebo: shingles that follow each of the eight sides, with a dark line where two sides meet. */
const gazeboShingle =
  (colour: Rgb, c: number, covered: number): ArtPaint =>
  (x, _y, z) => {
    const dx = x + 0.5 - c,
      dz = z + 0.5 - c,
      ax = Math.abs(dx),
      az = Math.abs(dz),
      large = Math.max(ax, az),
      little = Math.min(ax, az);
    // The next layer lies on top of this part, so nobody sees it.
    if (large < covered && ax + az < covered * 1.4) return colour;
    if (Math.abs(little - large * 0.4142) < 1.3) return tone(colour, 0.76);
    const slanting = little > large * 0.4142,
      along = slanting ? (ax - az) * 0.7 : ax > az ? dz : dx;
    return tile(colour, Math.round(along) + 200, Math.floor(80 - octagon(dx, dz)), 10, 5);
  };
/** Garden gazebo with eight sides: white posts, a railing, a shingled roof, a round table and climbing roses. */
function gazebo(colour: Rgb): ArtGrid {
  const { size: n, radius, floor, eave } = GAZEBO,
    house = new ArtGrid(n, 104, n),
    c = n / 2,
    white = WHITEWOOD.colour,
    corner = radius;
  octagonSlab(house, 0, 3, radius + 4, STONE_SHADE);
  octagonSlab(house, 3, 3, radius, wood(HONEY.colour, 7));
  // Steps at the front.
  house.box(c - 13, 0, c + radius, 26, 4, 5, STONE).box(c - 13, 0, c + radius + 4, 26, 2, 4, tone(STONE, 1.06));
  const corners = Array.from({ length: 8 }, (_, i) => {
    const angle = Math.PI / 8 + (i * Math.PI) / 4;
    return [c + Math.cos(angle) * corner, c + Math.sin(angle) * corner] as const;
  });
  corners.forEach(([x, z], i) => {
    const [nx, nz] = corners[(i + 1) % 8]!,
      isEntrance = i === 1;
    house.box(x - 2, floor, z - 2, 5, eave - floor, 5, (_x, y) => (y < 10 || y === 28 || y > 53 ? tone(white, 0.86) : white));
    if (isEntrance) return;
    railing(house, [x, z], [nx, nz], white);
  });
  house
    .cylinder(c, floor, c, 4, 14, white)
    .cylinder(c, 20, c, 13, 3, wood(WALNUT.colour, 6))
    .add(mug(CORAL.colour), c + 2, 23, c + 5)
    .add(mug(TEAL.colour), c - 9, 23, c + 4);
  octagonSlab(house, eave - 1, 3, radius + 2, tone(white, 0.94));
  const layers = 9;
  for (let i = 0; i < layers; i += 1) {
    octagonSlab(house, eave + 2 + i * 3, 3, radius + 7 - i * 5.2, gazeboShingle(colour, c, radius - 4 - i * 5.2), i > 5 ? 2 : 4);
  }
  // A small lantern on top.
  const top = eave + 2 + layers * 3;
  house
    .cylinder(c, top, c, 7, 6, (x, _y, z) => ((x + z) % 5 < 2 ? white : GLOW))
    .cylinder(c, top + 6, c, 9, 2, tone(colour, 0.84))
    .cylinder(c, top + 8, c, 6, 2, colour)
    .cylinder(c, top + 10, c, 3, 2, tone(colour, 1.1))
    .box(c - 1, top + 12, c - 1, 2, 3, 2, GOLD);
  const climbing: readonly (readonly [x: number, y: number, z: number, r: number])[] = [
    [14, 9, 78, 6], [12, 20, 79, 5], [13, 32, 79, 5], [12, 44, 80, 5], [11, 56, 79, 7], [16, 62, 86, 7], [26, 60, 94, 6],
  ];
  for (const [x, y, z, r] of climbing) leafClump(house, x, y, z, r, r * 0.8, r, GREEN);
  for (const [x, y, z, r] of climbing) {
    dab(house, x + 2, y + 1, z + r - 2, 1.5, rgb("#ff92bb"));
    dab(house, x - 2, y + r * 0.5, z + 2, 1.5, rgb("#ffb8d2"));
  }
  return trimmed(house);
}
/** Handrail with balusters from one post to the next. */
function railing(grid: ArtGrid, [x, z]: readonly [number, number], [nx, nz]: readonly [number, number], colour: Rgb): void {
  const posts = 6;
  // Slanting rails go in steps of four cubes, like the edge of the floor below them.
  const pieces = Math.max(1, Math.round(Math.max(Math.abs(nx - x), Math.abs(nz - z)) / 4));
  for (let k = 0; k <= pieces; k += 1) {
    const px = Math.round(x + ((nx - x) * k) / pieces),
      pz = Math.round(z + ((nz - z) * k) / pieces);
    grid.box(px - 2, 22, pz - 2, 4, 3, 4, colour).box(px - 2, 9, pz - 2, 4, 2, 4, tone(colour, 0.9));
  }
  for (let k = 1; k < posts; k += 1)
    grid.box(x + ((nx - x) * k) / posts - 1, 11, z + ((nz - z) * k) / posts - 1, 2, 11, 2, tone(colour, 0.94));
}

const GREENHOUSE = { w: 100, d: 72, eave: 40, middle: 50 } as const;
const PANE = rgb("#c4ecea"),
  PANE_SHINE = rgb("#f2fffd");
/** Roof: rafters and a ridge, some panes left in at the edges. */
function greenhouseRoof(house: ArtGrid, colour: Rgb): void {
  const { w, d, eave, middle } = GREENHOUSE;
  for (let i = 0; i < 16; i += 1) {
    const y = eave + i,
      left = i * 3,
      right = w - 3 - left;
    for (const x of [left, right]) {
      for (let z = 0; z < d; z += 23) house.box(x, y, Math.min(z, d - 3), 3, 2, 3, colour);
      if (i % 5 === 0) house.box(x, y, 0, 3, 2, d, colour);
      else if (i < 5) {
        house
          .box(x, y, 3, 3, 1, 14, (px, _y, z) => ((px + z) % 9 < 2 ? PANE_SHINE : PANE))
          .box(x, y, 54, 3, 1, 14, (px, _y, z) => ((px + z) % 9 < 2 ? PANE_SHINE : PANE));
      }
    }
    house
      .box(left, y, 0, w - left * 2, 1, 2, (x) => (x % 12 === 0 ? colour : (x + y) % 24 < 2 ? PANE_SHINE : PANE))
      .box(left, y, d - 2, w - left * 2, 1, 2, (x) => (x % 12 === 0 ? colour : (x + y) % 24 < 2 ? PANE_SHINE : PANE));
  }
  house
    .box(middle - 2, eave + 15, 0, 4, 3, d, tone(colour, 0.94))
    .box(middle - 1, eave + 18, d - 3, 2, 5, 2, colour)
    .box(middle - 1, eave + 18, 1, 2, 5, 2, colour);
}

/** Two long tables with pots, and a palm at the back wall. */
function greenhousePlants(house: ArtGrid): void {
  const { w, d, middle } = GREENHOUSE;
  for (const x of [5, w - 23]) {
    house
      .box(x, 15, 6, 18, 2, d - 14, wood(HONEY.colour, 6, "z"))
      .box(x + 1, 1, 7, 3, 14, 3, WALNUT.colour)
      .box(x + 14, 1, d - 12, 3, 14, 3, WALNUT.colour)
      .box(x + 14, 1, 7, 3, 14, 3, WALNUT.colour)
      .box(x + 1, 1, d - 12, 3, 14, 3, WALNUT.colour);
  }
  const pots = [
    smallPlants.cactus(POTS[1]!),
    smallPlants.happy(POTS[2]!),
    smallPlants.snake(POTS[4]!),
    smallPlants.happy(POTS[5]!),
  ];
  pots.forEach((plant, i) => house.add(plant, i % 2 ? w - 20 : 7, 17, 10 + i * 13));
  for (const [x, z] of [
    [13, 23], [87, 37],
  ] as const)
    leafClump(house, x, 21, z, 7, 4, 6, FRESH_GREEN);
  for (let i = 0; i < 4; i += 1) {
    archingLeaf(house, {
      from: [middle, 16, 16],
      angle: i * 1.571 + 0.5,
      reach: 14,
      rise: 20,
      droop: 18,
      half: 3,
      rung: 3,
      paint: ribbed(i % 2 ? GREEN : FRESH_GREEN),
    });
  }
  house.cylinder(middle, 1, 16, 7, 14, (_x, y) => (y > 11 ? tone(TEAL.colour, 1.15) : TEAL.colour));
}

/** Glass house with an open roof frame: one looks down on the benches full of plants. */
function greenhouse(colour: Rgb): ArtGrid {
  const { w, d, eave, middle } = GREENHOUSE,
    house = new ArtGrid(w, 66, d);
  const pane: ArtPaint = (x, y, z, _u, _v, t) => {
    const place = z > d - 5 || z < 5 ? x : t + 11,
      bar = place % 12 === 0;
    if (y < 10) {
      return y === 9
        ? tone(rgb("#c8705a"), 1.2)
        : (place + (y % 4 < 2 ? 0 : 4)) % 8 === 0 || y % 4 === 0
          ? tone(rgb("#c8705a"), 0.82)
          : rgb("#c8705a");
    }
    if (bar || y > eave - 3 || y === 25) return colour;
    const leafTop = 13 + Math.round(noise(Math.floor(place / 5), 3) * 14 - Math.abs((place % 5) - 2) * 1.6),
      slant = (place + y) % 24;
    if (y < leafTop) return GREEN[noise(place >> 1, y >> 1) > 0.6 ? 2 : noise(place >> 1, y >> 1) > 0.25 ? 1 : 0]!;
    return slant < 2 || slant === 4 ? PANE_SHINE : PANE;
  };
  house
    .box(0, 0, 0, w, 1, d, rgb("#d8c7ae"))
    .box(0, 0, 0, w, eave, 3, pane)
    .box(0, 0, d - 3, w, eave, 3, pane)
    .box(0, 0, 3, 3, eave, d - 6, pane)
    .box(w - 3, 0, 3, 3, eave, d - 6, pane);
  // Open double door with a doormat of light on the floor.
  house
    .box(middle - 12, 1, d - 3, 24, 36, 3, null)
    .box(middle - 13, 0, d - 4, 2, 38, 4, colour)
    .box(middle + 11, 0, d - 4, 2, 38, 4, colour)
    .box(middle - 13, 36, d - 4, 26, 3, 4, colour);
  house.box(3, 1, 3, w - 6, 1, d - 6, (x, _y, z) => (x % 9 === 0 || z % 9 === 0 ? rgb("#c9b496") : rgb("#e2d2b6")));
  greenhouseRoof(house, colour);
  greenhousePlants(house);
  return house;
}

const SALA = { w: 112, d: 96, floor: 12, eave: 60 } as const;
const TEAK = rgb("#a8633c");
/** Open Thai pavilion: raised teak floor with triangle cushions, red posts with gold bands, stacked gables with gold finials. */
function sala(roof: Rgb, border: Rgb): ArtGrid {
  const { w, d, floor, eave } = SALA,
    house = new ArtGrid(w, 124, d),
    middle = w / 2;
  for (const x of [14, middle - 4, w - 22])
    for (const z of [14, d - 22]) {
      house.box(x, 0, z, 8, 3, 8, STONE_SHADE).box(x + 1, 3, z + 1, 6, floor - 5, 6, tone(TEAK, 0.8));
    }
  house.box(8, floor - 4, 8, w - 16, 2, d - 16, tone(TEAK, 0.76)).box(6, floor - 2, 6, w - 12, 2, d - 12, wood(TEAK, 6));
  for (let step = 0; step < 3; step += 1)
    house.box(middle - 13, 0, d - 6 + step * 2, 26, floor - 3 - step * 3, 2, tone(TEAK, 1.1 - step * 0.06));
  salaPosts(house);
  salaCushions(house);
  // Beam below the roof, painted with gold flowers.
  const beam = (along: number, y: number) => (y === eave - 5 || y === eave - 1 ? GOLD : along % 8 < 2 ? GOLD_DEEP : RED);
  for (const z of [10, d - 14]) house.box(9, eave - 5, z, w - 18, 5, 4, (x, y) => beam(x, y));
  for (const x of [9, w - 13]) house.box(x, eave - 5, 14, 4, 5, d - 28, (_x, y, z) => beam(z, y));
  skirtRoof(house, eave, roof, border);
  // Two gabled roofs in each other: the lower one looks out in front and at the back.
  gableRoof(house, { width: 72, from: 10, to: d - 10, y: eave + 8, roof, border });
  gableRoof(house, { width: 56, from: 20, to: d - 20, y: eave + 20, roof, border });
  return trimmed(house);
}
function salaPosts(house: ArtGrid): void {
  const { w, d, floor, eave } = SALA,
    left = [10, 34],
    posts = [...left, ...left.map((x) => w - x - 5)];
  const paint: ArtPaint = (x, y, z) => {
    if (y < floor + 4 || (y > 44 && y < 48) || y === 51) return GOLD;
    return y === floor + 4 || y === 48 ? GOLD_DEEP : (x + z) % 3 === 0 ? tone(RED, 0.86) : RED;
  };
  for (const x of posts) for (const z of [10, d - 15]) house.box(x, floor, z, 5, eave - floor, 5, paint);
  // Low railing on all sides, open in the middle of the front.
  const rails: readonly (readonly [x: number, z: number, w: number, d: number])[] = [
    [15, 11, 19, 3], [w - 34, 11, 19, 3], [39, 11, w - 78, 3], [11, 15, 3, d - 30], [w - 14, 15, 3, d - 30], [15, d - 14, 19, 3],
    [w - 34, d - 14, 19, 3],
  ];
  for (const [x, z, rw, rd] of rails) {
    house
      .box(x, floor + 11, z, rw, 3, rd, tone(TEAK, 1.15))
      .box(x, floor + 2, z, rw, 9, rd, (px, y, pz) => ((px + pz + (y >> 2) * 3) % 6 < 3 ? tone(TEAK, 0.86) : tone(TEAK, 1.02)));
  }
}
/** Rug, low tea table and two triangle cushions; they lie near the front so that one sees them below the roof. */
function salaCushions(house: ArtGrid): void {
  const { w, d, floor } = SALA,
    middle = w / 2,
    z = d - 34;
  house.box(middle - 16, floor, z - 6, 32, 1, 30, (x, _y, pz) =>
    x === middle - 16 || x === middle + 15 || pz === z - 6 || pz === z + 23 ? GOLD : (x + pz) % 6 === 0 ? tone(RED, 1.2) : RED,
  );
  house
    .box(middle - 8, floor + 1, z + 6, 16, 5, 11, wood(TEAK, 5))
    .add(mug(CREAM.colour), middle - 7, floor + 6, z + 10)
    .add(mug(CREAM.colour), middle + 2, floor + 6, z + 10)
    .box(middle - 1, floor + 6, z + 8, 3, 3, 3, rgb("#ffb3d1"));
}
/** The low roof that runs around the pavilion. */
function skirtRoof(house: ArtGrid, y0: number, roof: Rgb, border: Rgb): void {
  const { w, d } = SALA, slope = 2, rise = 9, thick = 4;
  const paint: ArtPaint = (x, _y, z) => {
    const [ex, ez] = [Math.min(x, w - 1 - x), Math.min(z, d - 1 - z)], edge = Math.min(ex, ez), along = ex < ez ? z : x;
    return edge < 2 ? GOLD : edge < 7 ? tile(border, along, edge, 5) : tile(roof, along, edge, 5);
  };
  for (let i = 0; i < rise; i += 1) {
    const inset = i * slope, y = y0 + i;
    for (const z of [inset, d - inset - thick]) house.box(inset, y, z, w - inset * 2, 2, thick, paint);
    for (const x of [inset, w - inset - thick]) house.box(x, y, inset, thick, 2, d - inset * 2, paint);
  }
}
type Gable = { width: number; from: number; to: number; y: number; roof: Rgb; border: Rgb };
/** Steep roof whose carved gable looks to the front and the back, with gold barge boards and the curved finial. */
function gableRoof(house: ArtGrid, { width, from, to, y: y0, roof, border }: Gable): void {
  const middle = SALA.w / 2,
    half = width / 2,
    rise = Math.floor(half / 2),
    long = to - from;
  const paint: ArtPaint = (x, _y, z) => {
    const end = Math.min(z - from, to - 1 - z),
      eave = half - Math.abs(x + 0.5 - middle);
    return end < 2 ? GOLD : end < 7 || eave < 5 ? tile(border, z, Math.floor(eave), 5) : tile(roof, z, Math.floor(eave), 5);
  };
  for (let i = 0; i < rise; i += 1)
    for (const side of [-1, 1]) {
      house.box(side < 0 ? middle - half + i * 2 : middle + half - i * 2 - 3, y0 + i, from, 3, 2, long, paint);
    }
  // Gable: red with a gold sun and leaves around it.
  for (let i = 0; i < rise; i += 1)
    for (const z of [from + 3, to - 5])
      house.box(middle - half + i * 2 + 2, y0 + i, z, width - i * 4 - 4, 1, 2, (x, y) => {
        const u = Math.abs(x + 0.5 - middle),
          v = y - y0,
          sun = Math.hypot(u, (v - rise * 0.36) * 1.3);
        return sun < 3 ? rgb("#ffe08a") : v < 1 || (sun > 5 && sun < 6.6) || (sun > 8 && (u + v * 2) % 7 < 2) ? GOLD : RED;
      });
  const top = y0 + rise;
  house.box(middle - 2, top, from, 4, 2, long, GOLD);
  for (const [z, way] of [
    [from, -1], [to - 3, 1],
  ] as const) {
    house
      .box(middle - 1, top + 1, z, 2, 6, 3, GOLD)
      .box(middle - 1, top + 6, z + way * 2, 2, 5, 3, GOLD)
      .box(middle - 1, top + 10, z + way, 2, 5, 2, tone(GOLD, 1.15));
    for (const x of [middle - half, middle + half - 3]) {
      house.box(x, y0, z, 3, 5, 3, GOLD).box(x < middle ? x - 1 : x + 2, y0 + 3, z, 2, 5, 3, tone(GOLD, 1.15));
    }
  }
}

/** Tiled roofs in three tiers with gold corners, and the golden spire. */
function shrineRoofs(shrine: ArtGrid, body: Rgb, roof: Rgb): void {
  const c = shrine.nx / 2;
  const tiers: readonly [x: number, z: number, w: number, d: number, y: number, rise: number][] = [
    [7, 5, 30, 29, 50, 5], [10, 9, 24, 21, 55, 6], [13, 12, 18, 15, 61, 8],
  ];
  tiers.forEach(([x, z, w, d, y, rise], tier) => {
    for (let i = 0; i < rise; i += 1) {
      const ring = Math.min(i, Math.floor(w / 2) - 1);
      shrine.box(x + ring, y + i, z + ring, w - ring * 2, 1, d - ring * 2, (px, _y, pz) => {
        const edge = Math.min(px - x - ring, x + w - 1 - ring - px, pz - z - ring, z + d - 1 - ring - pz);
        return i === 0 && edge < 1
          ? GOLD
          : edge < 1 && (px + pz + i) % 3 === 0
            ? tone(roof, 0.76)
            : i < 2
              ? tone(roof, 0.9)
              : roof;
      });
    }
    for (const px of [x - 1, x + w - 1])
      for (const pz of [z - 1, z + d - 1]) shrine.box(px, y, pz, 2, 4 - (tier >> 1), 2, tone(GOLD, 1.15));
  });
  shrine
    .box(c - 3, 69, 16, 6, 3, 6, GOLD)
    .box(c - 2, 72, 17, 4, 4, 4, body)
    .box(c - 2, 76, 17, 4, 2, 4, GOLD)
    .box(c - 1, 78, 18, 2, 9, 2, GOLD)
    .box(c - 1, 87, 18, 1, 4, 1, tone(GOLD, 1.2));
}

/** Garlands, incense, candles, drinks and two elephants. */
function shrineOfferings(shrine: ArtGrid): void {
  const c = shrine.nx / 2;
  // Marigold garlands over the railing and around the pillar.
  const marigold: ArtPaint = (x, y, z) => ((x + y + z) % 3 === 0 ? rgb("#ffd34d") : rgb("#ff9f2e"));
  for (const [from, to] of [
    [6, 16], [27, 37],
  ] as const)
    for (let x = from; x <= to; x += 1) {
      const q = (x - from) / (to - from);
      shrine.box(x, Math.round(35 - Math.sin(q * Math.PI) * 5), 39, 1, 2, 2, marigold);
    }
  for (const x of [16, 27])
    shrine.box(x - 1, 26, 39, 2, 9, 2, marigold).box(x - 1, 23, 39, 2, 3, 2, (_x, y) => (y === 23 ? RED : PAPER));
  shrine.cylinder(c, 17, c, 5.8, 2, marigold);
  // Offerings: incense in a gold bowl, candles, a glass of red soda, a glass of water, bananas, and two elephants on the steps.
  shrine.cylinder(c, 33, 34, 2.4, 2, GOLD);
  for (const x of [20, 22, 23]) shrine.box(x, 35, 34, 1, 6, 1, rgb("#c96f45")).set(x, 41, 34, rgb("#ff7a3c"), ART_EFFECT.glow);
  for (const x of [15, 28]) shrine.box(x, 33, 34, 2, 4, 2, PAPER).box(x, 37, 34, 1, 2, 1, GLOW, ART_EFFECT.glow);
  shrine
    .box(11, 33, 33, 2, 4, 2, (_x, y) => (y > 35 ? PAPER : rgb("#ee3f4c")))
    .box(31, 33, 33, 2, 4, 2, rgb("#c4ecf6"))
    .box(32, 33, 29, 4, 2, 3, rgb("#ffd34d"));
  elephant(shrine, 8, 5, 30);
  elephant(shrine, 30, 5, 30);
  for (const [x, y, z] of [
    [21, 45, 34], [22, 49, 33], [21, 53, 34],
  ] as const)
    shrine.set(x, y, z, PAPER, ART_EFFECT.steam);
}

/** San phra phum: the little shrine for the guardian of the land, on its pillar, with garlands, incense and offerings. */
function spiritHouse(body: Rgb, roof: Rgb): ArtGrid {
  const n = 44,
    shrine = new ArtGrid(n, 96, n),
    c = n / 2,
    marble: ArtPaint = (x, y, z) => (noise(x >> 2, y >> 1, z >> 2) > 0.78 ? tone(PAPER, 0.93) : PAPER);
  shrine.roundTop(5, 0, 5, 34, 3, 34, 2, STONE_SHADE).roundTop(7, 3, 7, 30, 2, 30, 2, marble);
  // Lotus-shaped pillar.
  shrine
    .cylinder(c, 5, c, 8, 3, body, 0, 5)
    .cylinder(c, 8, c, 4.6, 16, (_x, y) => (y === 14 || y === 15 ? GOLD : tone(body, 1.05)))
    .cylinder(c, 24, c, 5, 5, (x, _y, z) => ((x + z) % 4 < 2 ? GOLD : body), 0, 10);
  shrine
    .roundTop(4, 29, 4, 36, 3, 36, 2, (x, y, z) => (y === 30 && (x + z) % 4 < 2 ? GOLD : body))
    .box(6, 32, 6, 32, 1, 32, marble);
  for (const [x, z, w2, d2] of [
    [5, 5, 34, 1], [5, 38, 34, 1], [5, 6, 1, 32], [38, 6, 1, 32],
  ] as const) {
    shrine.box(x, 32, z, w2, 5, d2, (px, y, pz) => (y === 36 ? GOLD : (px + pz) % 4 < 2 ? body : null));
  }
  shrine.box(17, 32, 38, 10, 5, 1, null);
  // The house itself: gold frames, a dark doorway with a small gold figure, tiled roofs in three tiers.
  shrine
    .box(11, 33, 9, 22, 3, 20, GOLD)
    .box(13, 36, 11, 18, 15, 16, (x, y, z) => (y === 36 || y === 50 ? GOLD : (x + z) % 6 === 0 ? tone(body, 0.86) : body));
  shrine
    .box(18, 37, 26, 8, 12, 1, (x, y) => (y > 46 && (x === 18 || x === 25) ? GOLD : rgb("#5c2430")))
    .box(20, 37, 27, 4, 2, 2, GOLD_DEEP)
    .box(21, 39, 27, 2, 5, 2, GOLD)
    .box(21, 44, 27, 2, 2, 1, tone(GOLD, 1.2));
  for (const x of [12, 30]) for (const z of [10, 27]) shrine.box(x, 36, z, 2, 15, 2, GOLD);
  shrineRoofs(shrine, body, roof);
  shrineOfferings(shrine);
  return trimmed(shrine);
}
/** Small carved elephant looking forward. */
function elephant(grid: ArtGrid, x: number, y: number, z: number): void {
  const grey = rgb("#b4a9bd");
  grid
    .box(x, y, z, 2, 3, 2, grey)
    .box(x + 4, y, z, 2, 3, 2, grey)
    .box(x, y, z + 4, 2, 3, 2, grey)
    .box(x + 4, y, z + 4, 2, 3, 2, grey)
    .box(x, y + 3, z, 6, 4, 6, (_x, py) => (py === y + 6 ? RED : py === y + 5 ? GOLD : grey));
  grid
    .box(x + 1, y + 4, z + 6, 4, 4, 3, grey)
    .box(x - 1, y + 4, z + 6, 2, 4, 1, tone(grey, 1.12))
    .box(x + 5, y + 4, z + 6, 2, 4, 1, tone(grey, 1.12))
    .box(x + 2, y + 1, z + 9, 2, 5, 1, grey)
    .set(x + 1, y + 6, z + 8, INK)
    .set(x + 4, y + 6, z + 8, INK);
}

const ROOFS: readonly RoofFinish[] = [
  {
    id: "coral", name: { en: "coral roof", th: "หลังคาส้มปะการัง" }, swatch: CORAL.colour, colour: CORAL.colour,
  }, { id: "teal", name: { en: "teal roof", th: "หลังคาเขียวน้ำทะเล" }, swatch: TEAL.colour, colour: TEAL.colour },
  {
    id: "navy", name: { en: "navy roof", th: "หลังคากรมท่า" }, swatch: NAVY.colour, colour: NAVY.colour,
  }, { id: "mustard", name: { en: "mustard roof", th: "หลังคาเหลืองมัสตาร์ด" }, swatch: MUSTARD.colour, colour: MUSTARD.colour },
];
const GREEN_TILE = rgb("#3b8f63"), ORANGE_TILE = rgb("#e8803c"), BLUE_TILE = rgb("#4a6cc0"), RED_TILE = rgb("#c94a3e");

export const GARDEN_BUILDING_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(ROOFS, ({ colour }) => ({
    model: "gazebo",
    name: { en: "Gazebo", th: "ศาลาแปดเหลี่ยม" },
    category: "garden",
    search: ["pavilion", "roof", "ศาลา", "ที่พัก"],
    size: [112, 102, 112],
    solid: true,
    blocks: [100, 100],
    build: () => gazebo(colour),
  })),
  ...inFinishes([{ ...WHITEWOOD }, { ...TEAL, swatch: rgb("#4f8f80"), colour: rgb("#4f8f80") }, { ...HONEY }], ({ colour }) => ({
    model: "greenhouse",
    name: { en: "Greenhouse", th: "เรือนกระจก" },
    category: "garden",
    search: ["glass", "plants", "โรงเรือน", "ต้นไม้"],
    size: [100, 63, 72],
    solid: true,
    build: () => trimmed(greenhouse(colour)),
  })),
  ...inFinishes(
    [
      {
        id: "orange",
        name: { en: "orange and green tiles", th: "กระเบื้องส้มขอบเขียว" },
        swatch: ORANGE_TILE,
        roof: ORANGE_TILE,
        border: GREEN_TILE,
      },
      {
        id: "green",
        name: { en: "green and orange tiles", th: "กระเบื้องเขียวขอบส้ม" },
        swatch: GREEN_TILE,
        roof: GREEN_TILE,
        border: ORANGE_TILE,
      },
      {
        id: "blue",
        name: { en: "blue and red tiles", th: "กระเบื้องน้ำเงินขอบแดง" },
        swatch: BLUE_TILE,
        roof: BLUE_TILE,
        border: RED_TILE,
      },
    ],
    ({ roof, border }) => ({
      model: "sala",
      name: { en: "Thai pavilion", th: "ศาลาไทย" },
      category: "garden",
      search: ["sala", "thai", "temple roof", "ศาลา", "ทรงไทย"],
      size: [112, 109, 96],
      solid: true,
      blocks: [104, 88],
      build: () => sala(roof, border),
    }),
  ),
  ...inFinishes(
    [
      {
        id: "white",
        name: { en: "white and red", th: "ขาวแดง" },
        swatch: PAPER,
        body: rgb("#fbf1e2"),
        roof: RED_TILE,
      },
      { id: "gold", name: { en: "gold and green", th: "ทองเขียว" }, swatch: GOLD, body: rgb("#ffdf8c"), roof: GREEN_TILE },
      {
        id: "pink",
        name: { en: "pink and blue", th: "ชมพูน้ำเงิน" },
        swatch: rgb("#f6b3bf"),
        body: rgb("#f9c6cd"),
        roof: BLUE_TILE,
      },
    ],
    ({ body, roof }) => ({
      model: "spirit-house",
      name: { en: "Spirit house", th: "ศาลพระภูมิ" },
      category: "garden",
      search: ["shrine", "thai", "offering", "ศาล", "ของไหว้", "พวงมาลัย"],
      size: [36, 91, 38],
      solid: true,
      light: { radiusM: 1.4, colour: rgb("#ffcf7a") },
      build: () => spiritHouse(body, roof),
    }),
  ),
];
