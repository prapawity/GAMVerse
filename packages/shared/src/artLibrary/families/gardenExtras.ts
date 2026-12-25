import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL, CREAM, HONEY, INK, METAL, MUSTARD, NAVY, OAK, PAPER, PLUM, ROSE, RUBBER, TEAL, WALNUT, WHITEWOOD, noise, rgb, tone, wood,
} from "../materials.js";
import { mug } from "../smallThings.js";
import { songbird } from "./gardenFurniture.js";
import { trailing } from "./gardenIndoor.js";
import {
  FRESH_GREEN,
  GREEN,
  ORANGE_LEAF,
  POTS,
  archingLeaf,
  bark,
  leafClump,
  paintAt,
  paintFlower,
  pot,
  ribbed,
  trimmed,
  type PotFinish,
} from "./gardenParts.js";
import { drawFront, drawTop, oval } from "./kitchenParts.js";

// Small surprises for the garden and the street: a koi pond, a scooter, a gnome, a scarecrow and more.

const { glow: GLOW, blink: BLINK } = ART_EFFECT;
const STRAW = rgb("#efc866"), SKIN = rgb("#f6c39b"), PINK = rgb("#ff92bb"), YELLOW = rgb("#ffd75e"), PUMPKIN = rgb("#f0893a");
const WATER = rgb("#58b7d6"), WATER_LIGHT = rgb("#8fdcec"), WATER_DEEP = rgb("#3f97c0");
const ROCK = rgb("#b9b0c6"), SAND = rgb("#f3dba6"), LIGHT = rgb("#ffe9a8"), RED_LAMP = rgb("#ff6b5e");

// ---------- plants and water

/** Basket on a wall bracket with long trailing leaves. */
function hangingBasket(look: PotFinish): ArtGrid {
  const plant = new ArtGrid(28, 46, 24),
    c = 14,
    cz = 12,
    rim = 32;
  // Bracket: plate on the wall, arm and a small brace.
  plant
    .box(c - 2, 32, 0, 4, 13, 2, INK)
    .box(c - 1, 42, 0, 2, 2, 14, INK)
    .bar(c, 34, 1, c, 42, 8, 2, INK);
  pot(plant, c, cz, 7, 10, look, "belly", rim - 10);
  for (const [dx, dz] of [
    [-6, 0], [5, 0], [0, 6],
  ] as const)
    plant.bar(c + dx, rim - 1, cz + dz, c, 41, cz, 1, tone(CREAM.colour, 0.9));
  leafClump(plant, c, rim + 2, cz, 9, 4, 8, GREEN);
  for (const [x, z] of [
    [c - 5, cz + 1], [c + 4, cz - 2], [c + 1, cz + 5],
  ] as const)
    paintFlower(plant, x, z, "small", { petal: PINK, heart: YELLOW });
  // The trails leave the front of the pot free, so that one sees its colour.
  trailing(
    plant,
    c,
    cz,
    8,
    rim - 1,
    [
      [0.1, 18], [3.05, 25],
    ],
    GREEN,
  );
  return trimmed(plant);
}

/** Glazed Thai water jar with a lotus and small fish. */
function lotusJar(colour: Rgb): ArtGrid {
  const jar = new ArtGrid(36, 50, 36),
    c = 18,
    light = tone(colour, 1.16),
    rim = 22;
  const glaze: ArtPaint = (x, y, z) => {
    const turn = Math.atan2(z + 0.5 - c, x + 0.5 - c),
      wave = 11 + Math.round(Math.sin(turn * 8) * 1.6);
    return y === wave || y === wave + 1 ? MUSTARD.colour : y > rim - 4 ? light : y < 3 ? tone(colour, 0.74) : colour;
  };
  jar
    .cylinder(c, 0, c, 9, 5, glaze, 0, 12)
    .cylinder(c, 5, c, 14, 11, glaze)
    .cylinder(c, 16, c, 13, 3, glaze)
    .cylinder(c, 19, c, 15, 3, glaze);
  jar
    .cylinder(c, rim - 2, c, 12, 2, null)
    .cylinder(c, rim - 3, c, 12, 1, (x, _y, z) => ((x * 2 + z) % 11 < 2 ? WATER_LIGHT : WATER));
  for (const [x, z, r] of [
    [12, 13, 4.6], [24, 15, 4.2], [14, 24, 4.4],
  ] as const) {
    jar.cylinder(x, rim - 2, z, r, 1, (px, _y, pz) =>
      pz > z && Math.abs(px + 0.5 - x) < (pz - z) * 0.5 ? null : px < x ? GREEN[2] : GREEN[1],
    );
  }
  jar.box(22, rim - 3, 23, 4, 1, 2, rgb("#ff8a4c")).box(26, rim - 3, 24, 1, 1, 1, PAPER);
  // One open flower, one bud and a leaf that stands above the water.
  jar.box(17, rim - 2, 17, 2, 14, 2, GREEN[0]);
  lotusFlower(jar, 18, rim + 11, 18);
  jar
    .box(26, rim - 2, 10, 2, 10, 2, GREEN[0])
    .softBox(25, rim + 8, 9, 4, 7, 4, 1, (_x, y) => (y > rim + 12 ? PINK : rgb("#ffb8d2")));
  jar
    .box(8, rim - 2, 19, 2, 8, 2, GREEN[0])
    .cylinder(9, rim + 6, 20, 5, 2, (x, _y, z) => ((x + z) % 5 === 0 ? FRESH_GREEN[2] : GREEN[2]));
  return trimmed(jar);
}
/** Open lotus: a wide lower ring of petals, a narrow upper one and a yellow heart. */
function lotusFlower(grid: ArtGrid, cx: number, y: number, cz: number): void {
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.4, x = cx + Math.cos(angle) * 5, z = cz + Math.sin(angle) * 5;
    grid.box(x - 1.5, y, z - 1.5, 3, 4, 3, (_x, py) => (py > y + 2 ? PINK : rgb("#ffc6da")));
  }
  grid.cylinder(cx, y - 1, cz, 4, 3, rgb("#ffd9e6")).cylinder(cx, y + 2, cz, 2, 3, YELLOW);
}

const POND = { w: 104, d: 76 } as const;
/** Pond with three koi, lily pads and a ring of stones. */
function koiPond(): ArtGrid {
  const { w, d } = POND, pond = new ArtGrid(w, 20, d), cx = w / 2, cz = d / 2;
  const shore = (x: number, z: number) =>
    Math.hypot((x + 0.5 - cx) / (cx - 6), (z + 0.5 - cz) / (cz - 6)) + Math.sin(Math.atan2(z - cz, x - cx) * 3 + 1) * 0.06;
  pond.shape(0, 0, 0, w, 2, d, (x, _y, z) => shore(x, z) < 1, (x, _y, z) => {
    const away = shore(x, z), wave = (x + Math.round(Math.sin(z / 5) * 3)) % 19;
    return away > 0.9 ? WATER_LIGHT : wave < 4 && z % 9 === 0 ? rgb("#d9f6fb") : away < 0.55 ? WATER_DEEP : WATER;
  });
  koi(pond, 34, 30, [rgb("#ff7f4a"), PAPER]);
  koi(pond, 58, 44, [PAPER, rgb("#f0553d")]);
  koi(pond, 40, 52, [YELLOW, rgb("#ffab3d")]);
  pondStones(pond, shore);
  for (const [x, z, r] of [[70, 26, 6], [78, 33, 4.6], [64, 20, 4], [26, 44, 5]] as const) {
    pond.cylinder(x, 2, z, r, 1, (px, _y, pz) => (px > x && Math.abs(pz + 0.5 - z) < (px - x) * 0.5 ? null
      : Math.hypot(px - x, pz - z) > r - 1.6 ? GREEN[1]
      : GREEN[2]));
  }
  lotusFlower(pond, 72, 4, 25);
  // Reeds in the corner at the back.
  for (const [x, z, h] of [[18, 16, 17], [22, 13, 14], [14, 20, 12], [26, 15, 11]] as const) {
    pond.box(x, 0, z, 2, h, 2, FRESH_GREEN[1]).box(x, h - 5, z, 2, 5, 2, rgb("#8a5a36"));
  }
  return trimmed(pond);
}
/** Koi seen from above, painted into the surface of the water. */
function koi(grid: ArtGrid, x: number, z: number, [main, spot]: readonly [Rgb, Rgb]): void {
  grid.shape(x, 1, z, 17, 1, 9, null, (px, _y, pz) => {
    const u = px - x,
      v = Math.abs(pz - z - 4),
      body = v <= (u < 3 ? 1.5 : u < 10 ? 2.4 : u < 13 ? 1 : (u - 11) * 0.9),
      fin = (u === 5 || u === 6) && v < 5;
    if (!body && !fin) return null;
    if (u === 1 && v === 1) return INK;
    return fin && !body ? tone(main, 0.92) : (u > 3 && u < 7) || u === 10 || u === 9 ? spot : main;
  });
}
function pondStones(pond: ArtGrid, shore: (x: number, z: number) => number): void {
  const { w, d } = POND,
    stones = 22,
    tones = [ROCK, tone(ROCK, 1.12), rgb("#cbbfb4"), tone(ROCK, 0.88)];
  for (let i = 0; i < stones; i += 1) {
    const angle = (i / stones) * Math.PI * 2,
      dx = Math.cos(angle),
      dz = Math.sin(angle),
      size = 9 + ((i * 5) % 4);
    // Walk outward until the water ends.
    let away = 10;
    while (away < w && shore(w / 2 + dx * away, d / 2 + dz * away) < 0.98) away += 1;
    const x = Math.round(w / 2 + dx * away - size / 2),
      z = Math.round(d / 2 + dz * away - size / 2),
      high = 4 + (i % 3);
    pond.softBox(x, 0, z, size, high, size - 1, 2, (_x, y, pz) =>
      y === high - 1 && i % 4 === 0 && pz % 5 < 3 ? FRESH_GREEN[2] : tones[i % tones.length]!,
    );
  }
}

/** Pumpkin patch: three pumpkins of different size between big leaves. */
function pumpkinPatch(): ArtGrid {
  const patch = new ArtGrid(56, 26, 42);
  patch.roundTop(3, 0, 3, 50, 2, 36, 6, (x, _y, z) =>
    z % 9 < 2 ? rgb("#6d4836") : noise(x, z) > 0.85 ? rgb("#8a6048") : rgb("#7b523e"),
  );
  for (const [x, z, r] of [
    [17, 17, 10], [38, 21, 8], [25, 31, 5.5],
  ] as const)
    pumpkin(patch, x, 1, z, r);
  for (const [x, z, angle] of [
    [29, 11, 0.4], [29, 11, 5.4], [8, 30, 2.4], [9, 31, 0.8], [44, 32, 0.9], [46, 9, 5.8], [31, 26, 1.4],
  ] as const) {
    archingLeaf(patch, { from: [x, 3, z], angle, reach: 10, rise: 5, droop: 5, half: 4.4, rung: 2, paint: ribbed(GREEN) });
  }
  patch.bar(17, 3, 27, 30, 2, 36, 2, GREEN[1]).bar(30, 2, 36, 44, 2, 34, 2, GREEN[1]);
  patch.box(33, 3, 9, 4, 3, 4, YELLOW).box(34, 6, 10, 2, 1, 2, rgb("#ff9f2e"));
  return trimmed(patch);
}
function pumpkin(grid: ArtGrid, cx: number, y: number, cz: number, radius: number): void {
  const high = radius * 1.4;
  grid.softBox(
    cx - radius,
    y,
    cz - radius * 0.9,
    radius * 2,
    Math.round(high),
    radius * 1.8,
    Math.round(radius * 0.55),
    (x, _y, z) => {
      const rib = (((Math.atan2(z + 0.5 - cz, x + 0.5 - cx) + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 1;
      return rib < 0.2 ? tone(PUMPKIN, 0.74) : rib > 0.45 && rib < 0.75 ? tone(PUMPKIN, 1.16) : PUMPKIN;
    },
  );
  grid.box(cx - 1, y + high - 1, cz - 1, 3, 4, 3, GREEN[0]).box(cx + 1, y + high + 2, cz - 1, 3, 2, 2, GREEN[1]);
}

// ---------- little characters

/** Garden gnome with a white beard, a pointed hat and a lantern. */
function gnome(hat: Rgb): ArtGrid {
  const figure = new ArtGrid(26, 44, 20),
    c = 12,
    cz = 9,
    coat = hat === CORAL.colour ? TEAL.colour : CORAL.colour,
    beard = rgb("#fff8ee");
  figure.roundTop(1, 0, 2, 24, 2, 17, 5, (x, _y, z) => (noise(x >> 1, z >> 1) > 0.5 ? FRESH_GREEN[2] : FRESH_GREEN[1]));
  for (const x of [c - 6, c + 1]) figure.softBox(x, 2, cz - 3, 6, 4, 10, 1, WALNUT.colour);
  figure
    .softBox(c - 7, 5, cz - 5, 15, 13, 11, 3, (_x, y) => (y === 9 || y === 10 ? INK : y < 8 ? NAVY.colour : coat))
    .box(c - 1, 9, cz + 6, 3, 2, 1, YELLOW);
  figure.softBox(c - 6, 16, cz - 5, 13, 10, 11, 3, SKIN);
  // Beard, moustache, nose and eyes.
  figure
    .softBox(c - 6, 10, cz + 4, 13, 11, 4, 2, beard)
    .box(c - 4, 9, cz + 5, 9, 2, 2, beard)
    .box(c - 5, 19, cz + 7, 5, 2, 2, PAPER)
    .box(c + 1, 19, cz + 7, 5, 2, 2, PAPER)
    .softBox(c - 1, 20, cz + 6, 3, 3, 4, 1, rgb("#ee9a7c"));
  for (const x of [c - 4, c + 3]) figure.box(x, 21, cz + 6, 2, 3, 1, INK);
  // Pointed hat in three big steps; its tip leans to one side.
  for (const [r, y, high, dx] of [
    [8, 25, 6, 0], [6, 31, 5, 0], [4, 36, 4, 1], [2.2, 40, 3, 3],
  ] as const) {
    figure.cylinder(c + 0.5 + dx, y, cz + 0.5, r, high, (x, py) =>
      py < 27 ? tone(hat, 0.76) : x < c - 1 + dx ? tone(hat, 1.2) : hat,
    );
  }
  // Lantern in one hand, mushroom beside the foot.
  figure
    .box(c + 7, 12, cz, 5, 3, 4, coat)
    .box(c + 9, 5, cz + 2, 5, 6, 5, LIGHT, GLOW)
    .box(c + 9, 11, cz + 2, 5, 1, 5, INK)
    .box(c + 9, 4, cz + 2, 5, 1, 5, INK);

  return trimmed(figure);
}

/** Friendly scarecrow with a crow on its arm. */
function scarecrow(shirt: Rgb): ArtGrid {
  const figure = new ArtGrid(62, 70, 22),
    c = 31,
    cz = 11,
    sack = rgb("#e6c48d"),
    dark = tone(shirt, 0.82);
  figure
    .box(c - 2, 0, cz - 2, 4, 40, 4, bark(WALNUT.colour))
    .cylinder(c, 0, cz, 6, 2, FRESH_GREEN[1])
    .box(5, 34, cz - 1, 52, 3, 3, bark(WALNUT.colour));
  // Checked shirt with a patch, straw at sleeves and hem, trousers held by a rope.
  const checked: ArtPaint = (x, y) => (x % 6 === 0 || y % 6 === 0 ? dark : x % 6 < 3 === y % 6 < 3 ? tone(shirt, 1.1) : shirt);
  figure
    .softBox(c - 9, 21, cz - 5, 18, 19, 10, 2, checked)
    .box(c + 2, 26, cz + 5, 5, 5, 1, (x, y) => ((x + y) % 2 ? MUSTARD.colour : tone(MUSTARD.colour, 0.84)));
  for (const x of [11, c + 8]) figure.softBox(x, 31, cz - 4, 12, 8, 8, 2, checked);
  for (const x of [7, c + 20]) figure.box(x, 32, cz - 3, 5, 5, 6, (_x, y) => (y % 2 ? STRAW : tone(STRAW, 0.84)));
  figure
    .box(c - 8, 13, cz - 4, 7, 9, 8, NAVY.colour)
    .box(c + 1, 13, cz - 4, 7, 9, 8, NAVY.colour)
    .box(c - 9, 21, cz - 5, 18, 2, 10, CREAM.colour);
  for (const x of [c - 7, c + 2]) figure.box(x, 10, cz - 3, 5, 3, 6, (px) => (px % 2 ? STRAW : tone(STRAW, 0.84)));
  // Sack head with a stitched smile, straw hat with a flower.
  figure.softBox(c - 7, 41, cz - 6, 14, 15, 12, 3, sack).box(c - 5, 39, cz - 4, 10, 3, 8, CORAL.colour);
  for (const x of [c - 5, c + 3]) figure.box(x, 47, cz + 6, 2, 3, 1, INK);
  figure.box(c - 4, 44, cz + 6, 8, 1, 1, (x) => (x % 2 ? INK : null)).box(c - 1, 45, cz + 6, 2, 2, 2, PUMPKIN);
  figure
    .cylinder(c, 55, cz, 9.4, 2, (x, _y, z) => ((x + z) % 3 === 0 ? tone(STRAW, 0.86) : STRAW))
    .cylinder(c, 57, cz, 6, 7, (_x, y) => (y < 59 ? CORAL.colour : y % 2 ? STRAW : tone(STRAW, 0.9)));
  figure.box(c + 1, 57, cz + 5, 4, 3, 2, PAPER).box(c + 2, 58, cz + 7, 2, 1, 1, YELLOW);
  songbird(figure, 47, 37, cz, rgb("#4a4266"), -1);
  return trimmed(figure);
}

/** Straw beehive on a small bench: five thick coils, a dark door and two big bees. */
function beehive(): ArtGrid {
  const hive = new ArtGrid(48, 48, 34),
    c = 24,
    cz = 16,
    coil = 5;
  hive.roundTop(5, 11, 3, 38, 4, 26, 2, wood(HONEY.colour, 30));
  for (const x of [8, 36]) for (const z of [6, 23]) hive.box(x, 0, z, 4, 11, 4, WALNUT.colour);
  [12.4, 13, 11.6, 9, 5].forEach((radius, i) =>
    hive.cylinder(c, 15 + i * coil, cz, radius, coil, (_x, y) =>
      (y - 15) % coil === 0 ? tone(STRAW, 0.74) : (y - 15) % coil === coil - 1 ? tone(STRAW, 1.14) : STRAW,
    ),
  );
  hive.shape(
    c - 5,
    15,
    cz + 10,
    10,
    9,
    5,
    (u, v) => v < 5 || Math.hypot(u - 4.5, v - 4.5) < 5,
    (_x, _y, z) => (z > cz + 13 ? INK : tone(STRAW, 0.74)),
  );
  bee(hive, 0, 30, 24, 1);
  return trimmed(bee(hive, 38, 26, 28, -1));
}
/** A bee nine cubes long: yellow and black bands, a black head, two white wings. */
const bee = (grid: ArtGrid, x: number, y: number, z: number, way: 1 | -1) =>
  grid
    .softBox(x, y, z, 10, 5, 5, 1, (_x, _y, _z, u) => {
      const back = way > 0 ? u : 9 - u;
      return back > 7 || back === 2 || back === 3 || back === 6 ? INK : YELLOW;
    })
    .box(x + 3, y + 5, z - 1, 4, 2, 3, PAPER);

// ---------- play

/** Swing set for two under a wooden beam. */
function swingSet(colour: Rgb): ArtGrid {
  const w = 78,
    d = 44,
    set = new ArtGrid(w, 72, d),
    middle = d / 2,
    beam = 64;
  for (const x of [1, w - 5]) {
    set
      .bar(x + 2, 0, 5, x + 2, beam, middle, 4, wood(HONEY.colour, 5, "y"))
      .bar(x + 2, 0, d - 5, x + 2, beam, middle, 4, wood(HONEY.colour, 5, "y"));
    set.box(x, 24, 11, 4, 3, d - 22, tone(HONEY.colour, 0.84));
  }
  set.box(0, beam, middle - 2, w, 5, 5, wood(HONEY.colour, 30));
  // One seat of wood, one old tyre, each where the game puts a person: a quarter from either end.
  const [plank, tyre] = [Math.round(w / 4), Math.round((w * 3) / 4)];
  for (const x of [plank - 9, plank + 7]) set.box(x, 14, middle - 1, 2, 50, 2, tone(METAL, 0.86));
  set.roundTop(plank - 10, 11, middle - 6, 20, 3, 12, 2, colour);
  set
    .cylinder(tyre, 10, middle, 10, 4, RUBBER)
    .cylinder(tyre, 10, middle, 4, 4, null)
    .cylinder(tyre, 13, middle, 8, 1, (x, y, z) => (set.at(x, y, z) ? tone(RUBBER, 1.3) : null));
  for (const x of [tyre - 9, tyre + 7]) set.box(x, 14, middle - 1, 2, 50, 2, CREAM.colour);
  for (const x of [plank - 9, plank + 7, tyre - 9, tyre + 7]) set.box(x - 1, beam - 1, middle - 2, 4, 2, 5, INK);
  return trimmed(set);
}

/** Sandbox with a castle, a bucket and a spade. */
function sandbox(colour: Rgb): ArtGrid {
  const w = 64,
    d = 52,
    box = new ArtGrid(w, 28, d),
    plank = wood(HONEY.colour, 30);
  box.box(3, 0, 3, w - 6, 5, d - 6, (x, _y, z) => (noise(x >> 1, z >> 1) > 0.82 ? tone(SAND, 0.92) : SAND));
  for (const z of [0, d - 5]) {
    box.box(0, 0, z, w, 8, 5, (x, y, pz) =>
      y === 7 ? tone(colour, 1.14) : x % 21 === 0 ? tone(colour, 0.8) : pz % 2 || y % 4 ? colour : tone(colour, 0.94),
    );
  }
  for (const x of [0, w - 5]) box.box(x, 0, 5, 5, 8, d - 10, plank);
  // Castle with four towers.
  const wet = tone(SAND, 0.9);
  box.box(13, 5, 10, 22, 8, 18, (x, y, z) =>
    y === 12 && (x + z) % 4 < 2 ? tone(SAND, 1.06) : y === 8 && z === 27 && x % 5 === 2 ? tone(SAND, 0.62) : wet,
  );
  for (const [x, z] of [
    [13, 10], [35, 10], [13, 28], [35, 28],
  ] as const) {
    box
      .cylinder(x, 5, z, 4, 11, (_x, y) => (y === 9 || y === 10 ? tone(SAND, 0.8) : SAND))
      .cylinder(x, 16, z, 3, 2, SAND)
      .cylinder(x, 18, z, 1.4, 2, SAND);
  }
  box
    .box(21, 5, 27, 6, 6, 2, (x, y) => (y > 9 && (x === 21 || x === 26) ? null : tone(SAND, 0.6)))
    .box(35, 20, 27, 1, 7, 1, WALNUT.colour)
    .box(36, 23, 27, 5, 4, 1, CORAL.colour);
  // Bucket, spade and a starfish.
  box.cylinder(50, 5, 18, 4, 8, (_x, y) => (y > 10 ? PAPER : CORAL.colour), 0, 5).cylinder(50, 12, 18, 4, 1, SAND);
  box
    .bar(46, 5, 38, 55, 14, 34, 2, YELLOW)
    .box(41, 5, 36, 6, 2, 6, TEAL.colour)
    .box(24, 5, 39, 7, 1, 2, PINK)
    .box(26, 5, 37, 3, 1, 6, PINK);
  return trimmed(box);
}

/** Checked blanket with a basket, sandwiches and lemonade. */
function picnicBlanket(colour: Rgb): ArtGrid {
  const w = 72,
    d = 56,
    picnic = new ArtGrid(w, 21, d);
  picnic.box(0, 0, 0, w, 1, d, (x, _y, z) => {
    if (x < 1 || z < 1 || x > w - 2 || z > d - 2) return (x + z) % 3 === 0 ? null : PAPER;
    const [a, b] = [Math.floor(x / 6) % 2, Math.floor(z / 6) % 2];
    return a && b ? colour : a || b ? tone(colour, 1.34) : PAPER;
  });
  wickerBasket(picnic, 10, 1, 8);
  // Plates with sandwiches and melon.
  picnic
    .roundTop(42, 1, 12, 13, 1, 12, 4, PAPER)
    .box(44, 2, 15, 8, 5, 5, (_x, y) => (y === 3 ? GREEN[2] : y === 4 ? CORAL.colour : rgb("#f0c88c")));
  picnic.roundTop(30, 1, 33, 13, 1, 12, 4, PAPER);
  for (const x of [32, 37])
    picnic.box(x, 2, 36, 3, 6, 6, (_x, y, z) => (y < 3 ? GREEN[1] : y === 3 ? PAPER : (y + z) % 4 === 0 ? INK : rgb("#f25f5c")));
  picnic
    .add(mug(TEAL.colour), 54, 1, 30)
    .box(50, 1, 40, 5, 10, 5, (_x, y) => (y > 8 ? PAPER : YELLOW))
    .box(52, 11, 42, 1, 3, 1, CORAL.colour);
  // A cap and an open book in the corner.
  return picnic.box(9, 1, 38, 12, 2, 9, (x, y, z) =>
    y === 1 ? NAVY.colour : x === 14 || x === 15 ? tone(PAPER, 0.86) : z % 2 && x % 6 > 0 ? tone(PAPER, 0.88) : PAPER,
  );
}
function wickerBasket(grid: ArtGrid, x: number, y: number, z: number): void {
  const straw = rgb("#c98d4f");
  grid.roundTop(x, y, z, 22, 10, 15, 2, (px, py, pz) =>
    py === y + 9 ? tone(straw, 1.2) : (px + pz + (py >> 1) * 2) % 4 < 2 ? straw : tone(straw, 0.8),
  );
  grid
    .box(x + 2, y + 10, z + 2, 9, 2, 11, straw)
    .box(x + 11, y + 10, z + 1, 10, 1, 13, (px, _y, pz) => (((px >> 1) + (pz >> 1)) % 2 ? PAPER : CORAL.colour));
  // Handle across the middle, a loaf that looks out.
  grid
    .box(x + 10, y + 10, z, 2, 9, 2, straw)
    .box(x + 10, y + 10, z + 13, 2, 9, 2, straw)
    .box(x + 10, y + 18, z, 2, 2, 15, tone(straw, 1.2))
    .softBox(x + 13, y + 10, z + 4, 7, 5, 8, 2, rgb("#e2a55c"));
}

// ---------- street

/** Parked scooter with a helmet on the seat and a parcel box behind. */
function scooter(colour: Rgb): ArtGrid {
  const bike = new ArtGrid(62, 46, 24),
    z = 12,
    light = tone(colour, 1.18),
    dark = tone(colour, 0.78);
  for (const x of [12, 50]) {
    bike.shape(
      x - 8,
      0,
      z - 2,
      16,
      16,
      5,
      (u, v) => Math.hypot(u - 7.5, v - 7.5) < 8,
      (px, y) => (Math.hypot(px + 0.5 - x, y + 0.5 - 8) < 4 ? METAL : RUBBER),
    );
  }
  // Body: round tail over the back wheel, low foot board, front shield and mudguard.
  bike
    .softBox(3, 11, z - 6, 24, 12, 12, 4, (_x, y) => (y === 13 ? CREAM.colour : y > 19 ? light : colour))
    .box(24, 7, z - 6, 18, 4, 12, (x, y) => (y === 10 ? (x % 3 ? INK : RUBBER) : dark));
  bike
    .softBox(38, 8, z - 7, 6, 24, 14, 2, (x, y, pz) =>
      x === 38 ? CREAM.colour : Math.abs(pz - z) < 1.5 && y > 14 ? CREAM.colour : colour,
    )
    .softBox(43, 11, z - 4, 15, 6, 9, 2, light);
  bike
    .box(41, 31, z - 2, 4, 6, 4, dark)
    .softBox(41, 35, z - 4, 7, 6, 8, 2, colour)
    .box(47, 36, z - 2, 2, 4, 4, LIGHT, GLOW)
    .box(40, 37, 1, 3, 3, 22, METAL)
    .box(39, 37, 0, 4, 3, 5, INK)
    .box(39, 37, 19, 4, 3, 5, INK);
  for (const mirror of [3, 19]) bike.box(42, 40, mirror, 1, 4, 1, METAL).box(41, 43, mirror - 1, 2, 3, 4, METAL);
  bike.softBox(10, 23, z - 5, 20, 4, 10, 2, WALNUT.colour).box(2, 16, z - 3, 1, 3, 6, RED_LAMP, GLOW);
  // Helmet and box.
  bike.softBox(19, 26, z - 5, 10, 9, 10, 3, (x, y) => (y < 30 && x > 25 ? INK : y > 32 ? PAPER : MUSTARD.colour));
  bike.box(1, 24, z - 7, 14, 13, 14, (_x, y, pz) => (y === 33 ? CREAM.colour : pz === z + 6 && y > 26 && y < 31 ? PAPER : light));
  return trimmed(bike.bar(28, 6, z + 4, 25, 0, z + 9, 2, METAL));
}

const SHELF_HIGH = 17, LIBRARY_WIDE = 44, LIBRARY_DEEP = 22;
const BOOK_COLOURS = ["#d92b20", "#2f7fd0", "#f5ab00", "#2f9a4a", "#8a4bc0", "#f3efe2", "#1f9a93"].map(rgb);
/** The back of one shelf: thick books, four cubes wide with a dark gap, a light band on each. `across` counts from the left. */
function bookBacks(across: number, up: number, seed: number): Rgb {
  const book = Math.floor(across / 5), tall = 11 + ((book * 7 + seed * 3) % 3);
  if (across % 5 === 4 || up > tall) return rgb("#4a2a1c");
  const colour = BOOK_COLOURS[(book * 3 + seed * 2) % BOOK_COLOURS.length]!;
  return up === 8 || up === 7 ? tone(colour, 1.5) : across % 5 === 0 ? tone(colour, 1.2) : colour;
}
/** An open book seen from above, for the roof: what one sees first says what the cabinet holds. */
const OPEN_BOOK = [
  "..wwwwwww.wwwwwww..",
  ".wwwwwwwwgwwwwwwww.",
  "cwwllllwwgwwllllwwc",
  "cwwwwwwwwgwwwwwwwwc",
  "cwwllllwwgwwllllwwc",
  "cwwwwwwwwgwwwwwwwwc",
  "cwwllllwwgwwllllwwc",
  "cwwwwwwwwgwwwwwwwwc",
  "ccwwwwwwwgwwwwwwwcc",
  ".ccccccccccccccccc.",
] as const;
/** The same book, larger, for the back; `fromMiddle` counts from its fold, `up` from its lower edge. */
function bookOnBack(fromMiddle: number, up: number): Rgb {
  const away = Math.abs(fromMiddle);
  if (up < 3 || up > 21 || away > 13) return NAVY.colour;
  return away < 1 ? rgb("#b9ab94") : away > 3 && away < 11 && up > 5 && up < 19 && up % 4 < 2 ? rgb("#6d5a4a") : PAPER;
}
/** Street library: an open cabinet on two short legs with three shelves of thick books, an open book on its roof. */
function streetLibrary(colour: Rgb): ArtGrid {
  const w = LIBRARY_WIDE, d = LIBRARY_DEEP, foot = 8, body = foot + SHELF_HIGH * 3 + 3;
  const cabinet = new ArtGrid(w + 14, body + 7, d + 4), x0 = 1, front = d, light = tone(colour, 1.2), dark = tone(colour, 0.75);
  for (const x of [x0 + 4, x0 + w - 9]) cabinet.box(x, 0, 6, 5, foot, 12, INK);
  cabinet.box(x0, foot, 2, w, body - foot, d - 2, colour);
  for (let row = 0; row < 3; row += 1) {
    const y = foot + 3 + row * SHELF_HIGH;
    cabinet.box(x0 + 3, y, front - 3, w - 6, SHELF_HIGH - 3, 3, null)
      .box(x0 + 3, y, front - 5, w - 6, SHELF_HIGH - 3, 2, (_x, _y, _z, u, v) => bookBacks(u, v, row))
      .box(x0 + 2, y - 2, front - 1, w - 4, 2, 2, HONEY.colour);
  }
  // A large open book on the closed back, too.
  cabinet.box(x0 + 6, foot + 14, 1, w - 12, 24, 1, (_x, _y, _z, u, v) => bookOnBack(u - (w - 12) / 2 + 0.5, v));
  // The glass door stands wide open on the right.
  cabinet.box(x0 + w, foot + 1, front, 12, body - foot - 2, 1, (_x, _y, _z, u, v) => (
    u < 2 || u > 9 || v < 3 || v > body - foot - 6 ? light : u - 2 === Math.floor(v / 5) % 8 ? PAPER : rgb("#bfe3ee")));
  cabinet.box(0, body, 0, w + 2, 4, d + 2, dark).box(0, body + 3, 0, w + 2, 1, d + 2, light);
  drawTop(cabinet, Math.round(w / 2) - 8, body + 3, 6, OPEN_BOOK, {
    w: PAPER, g: rgb("#b9ab94"), l: rgb("#6d5a4a"), c: NAVY.colour,
  });
  return trimmed(cabinet);
}

/** Someone who drops paper into a bin: the sign on every litter bin. */
const LITTER_SIGN = [
  "wwwwwwwwwwwww",
  "wwwggwwwwwwww",
  "wwwggwwwwwwww",
  "wwgggggwwwwww",
  "wwgggwwggwggw",
  "wwgggwwwwwggw",
  "wwgwgwwwwwwww",
  "wwgwgwwwggggw",
  "wwgwgwwwggggw",
  "wwgwgwwwwggww",
  "wwwwwwwwwwwww",
] as const;
/** Park bin: a round wooden body, a wide dark mouth from which paper and a banana skin look out, a small roof, a clear sign. */
function parkBin(colour: Rgb): ArtGrid {
  const bin = new ArtGrid(30, 48, 24), cx = 15, cz = 12, mouth = 26;
  const boards: ArtPaint = (_x, y, _z, u) => (y < 4 || y > mouth - 3 ? tone(colour, 0.9)
    : u % 5 === 4 ? tone(HONEY.colour, 0.66)
    : HONEY.colour);
  oval(bin, cx, 0, cz, 10, 7.5, 2, INK);
  oval(bin, cx, 2, cz, 12, 9, mouth - 2, boards);
  oval(bin, cx, mouth, cz, 13, 10, 3, colour);
  oval(bin, cx, mouth + 1, cz, 11, 8, 2, INK);
  // Rubbish in the dark mouth, then the roof on two posts.
  bin.softBox(5, mouth + 1, 12, 9, 7, 7, 2, (_x, _y, _z, u, v) => tone(PAPER, (u + v) % 4 === 0 ? 0.8 : 1))
    .softBox(16, mouth + 1, 13, 8, 5, 6, 2, (_x, y) => tone(rgb("#d9402f"), y > mouth + 4 ? 1.25 : 1));
  for (const x of [2, 26]) bin.box(x, mouth + 3, 10, 2, 12, 4, tone(colour, 0.8));
  oval(bin, cx, mouth + 14, cz - 2, 14, 9, 3, (_x, y) => tone(colour, y === mouth + 16 ? 1.15 : 0.85));
  drawFront(bin, cx - 7, 5, cz + 9, LITTER_SIGN, { w: PAPER, g: rgb("#1f6b3a") });
  return trimmed(bin);
}

/** Two traffic cones, a striped barrier and a blinking lamp. */
function roadBarrier(): ArtGrid {
  const w = 72,
    barrier = new ArtGrid(w, 36, 22),
    orange = rgb("#ff8a3c");
  for (const x of [17, 51]) {
    barrier
      .box(x, 0, 3, 4, 26, 3, PAPER)
      .box(x, 0, 12, 4, 3, 8, INK)
      .box(x, 0, 0, 4, 3, 8, INK)
      .bar(x + 2, 2, 17, x + 2, 20, 6, 3, PAPER);
  }
  for (const y of [11, 20]) barrier.box(12, y, 6, 48, 7, 2, (x, py) => (Math.floor((x + py) / 6) % 2 ? PAPER : orange));
  for (const x of [17, 51]) barrier.box(x - 1, 27, 3, 6, 2, 5, INK).softBox(x - 1, 29, 3, 6, 6, 5, 2, YELLOW, BLINK);
  for (const x of [6, w - 7]) {
    barrier.roundTop(x - 6, 0, 9, 12, 2, 12, 2, tone(orange, 0.8));
    [5, 4.4, 3.8, 3.2, 2.6, 2].forEach((radius, i) =>
      barrier.cylinder(x, 2 + i * 3, 15, radius, 3, i === 2 || i === 4 ? PAPER : orange),
    );
  }
  return trimmed(barrier);
}

/** Inside of the ring: both places of the bench, 15 cubes left and right of the trunk, lie on boards. */
const RING_INNER = 10, RING_OUTER = 28;
/** Round bench around a young tree. */
function treeBench(seatColour: Rgb): ArtGrid {
  const n = 76, bench = new ArtGrid(n, 100, n), c = n / 2, seat = 14, board = wood(seatColour, 6), cell = 3;
  bench.cylinder(c, 0, c, 10, 3, (x, _y, z) => (noise(x >> 1, z >> 1) > 0.5 ? rgb("#6d4836") : rgb("#7b523e")));
  // The ring goes in steps of three cubes, which keeps a round bench cheap to draw.
  for (let z = -30; z < 30; z += cell) for (let x = -30; x < 30; x += cell) {
    const away = Math.hypot(x + cell / 2, z + cell / 2);
    if (away > RING_OUTER || away < RING_INNER) continue;
    bench.box(c + x, seat - 3, c + z, cell, 3, cell, (px, y, pz) => (y < seat - 1 ? tone(seatColour, 0.78)
      : Math.floor(Math.hypot(px + 0.5 - c, pz + 0.5 - c)) % 5 === 4 ? tone(seatColour, 0.84)
      : paintAt(board, px, y, pz)));
  }
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + 0.39;
    bench.box(c + Math.cos(angle) * 23 - 2, 0, c + Math.sin(angle) * 23 - 2, 4, seat - 3, 4, INK);
  }
  bench.cylinder(c, 0, c, 6, 58, bark(WALNUT.colour), 0, 4);
  for (const [x, y, z, r] of [[c, 84, c, 18], [c - 14, 72, c - 3, 14], [c + 14, 74, c - 2, 14], [c, 70, c + 8, 13]] as const) {
    leafClump(bench, x, y, z, r, r * 0.66, r * 0.9, ORANGE_LEAF);
  }
  // Fallen leaves and a forgotten book on the seat.
  for (const [x, z] of [[18, 52], [32, 60]] as const) bench.box(x, seat, z, 4, 1, 3, ORANGE_LEAF[2]);
  return trimmed(bench.box(44, seat, 53, 7, 2, 9, TEAL.colour));
}

const BRIGHT = [CORAL, TEAL, MUSTARD, NAVY, ROSE] as const;
const JAR_LOOKS = [
  { id: "brown", name: { en: "brown glaze", th: "เคลือบน้ำตาล" }, swatch: rgb("#a5623f"), colour: rgb("#a5623f") },
  { id: "green", name: { en: "green glaze", th: "เคลือบเขียว" }, swatch: rgb("#4b8a72"), colour: rgb("#4b8a72") },
  { id: "blue", name: { en: "blue glaze", th: "เคลือบน้ำเงิน" }, swatch: rgb("#4569b0"), colour: rgb("#4569b0") },
];

export const GARDEN_EXTRA_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(POTS, (look) => ({
    model: "hanging-basket",
    name: { en: "Hanging plant on a bracket", th: "ต้นไม้แขวนผนัง" },
    category: "plants",
    search: ["trailing", "ivy", "basket", "ไม้เลื้อย", "กระเช้า"],
    size: [26, 45, 24],
    wall: 26,
    build: () => hangingBasket(look),
  })),
  ...inFinishes(JAR_LOOKS, ({ colour }) => ({
    model: "lotus-jar",
    name: { en: "Water jar with lotus", th: "โอ่งบัว" },
    category: "garden",
    search: ["pond", "thai", "fish", "บัว", "อ่างบัว", "โอ่ง"],
    size: [30, 38, 30],
    solid: true,
    build: () => lotusJar(colour),
  })),
  single({
    model: "koi-pond",
    name: { en: "Koi pond", th: "บ่อปลาคาร์ป" },
    category: "garden",
    search: ["water", "fish", "japanese", "ปลา", "สระน้ำ"],
    size: [104, 17, 74],
    solid: true,
    blocks: [94, 66],
    build: koiPond,
  }),
  single({
    model: "pumpkin-patch",
    name: { en: "Pumpkin patch", th: "แปลงฟักทอง" },
    category: "garden",
    search: ["vegetable", "autumn", "ผัก", "ฟักทอง"],
    size: [54, 19, 40],
    solid: true,
    build: pumpkinPatch,
  }),
  ...inFinishes([CORAL, TEAL, MUSTARD, PLUM], ({ colour }) => ({
    model: "garden-gnome",
    name: { en: "Garden gnome", th: "ตุ๊กตาคนแคระในสวน" },
    category: "garden",
    search: ["statue", "cute", "lantern", "คนแคระ", "ตุ๊กตา"],
    size: [26, 43, 18],
    solid: true,
    light: { radiusM: 1, colour: rgb("#ffdf9a") },
    build: () => gnome(colour),
  })),
  ...inFinishes([CORAL, TEAL, PLUM], ({ colour }) => ({
    model: "scarecrow",
    name: { en: "Scarecrow", th: "หุ่นไล่กา" },
    category: "garden",
    search: ["farm", "field", "straw", "ฟาร์ม", "ไร่นา"],
    size: [60, 64, 18],
    solid: true,
    blocks: [18, 12],
    build: () => scarecrow(colour),
  })),
  single({
    model: "beehive",
    name: { en: "Beehive", th: "รังผึ้ง" },
    category: "garden",
    search: ["honey", "bees", "farm", "น้ำผึ้ง", "ผึ้ง"],
    size: [48, 40, 32],
    solid: true,
    build: beehive,
  }),
  ...inFinishes([CORAL, TEAL, MUSTARD], ({ colour }) => ({
    model: "swing-set",
    name: { en: "Playground swings", th: "ชิงช้าสนามเด็กเล่น" },
    category: "outdoor",
    search: ["play", "kids", "seat", "ชิงช้า", "ของเล่นสนาม"],
    size: [78, 69, 38],
    solid: true,
    seat: 14,
    build: () => swingSet(colour),
  })),
  ...inFinishes([TEAL, CORAL, MUSTARD], ({ colour }) => ({
    model: "sandbox",
    name: { en: "Sandbox with castle", th: "บ่อทรายกับปราสาททราย" },
    category: "outdoor",
    search: ["play", "kids", "beach", "ทราย", "ปราสาท"],
    size: [64, 27, 52],
    solid: true,
    build: () => sandbox(colour),
  })),
  ...inFinishes([CORAL, TEAL, MUSTARD, NAVY, ROSE], ({ colour }) => ({
    model: "picnic-blanket",
    name: {
      en: "Picnic blanket with basket",
      th: "ผ้าปูปิกนิกกับตะกร้า",
    },
    category: "outdoor",
    search: ["food", "lunch", "park", "ปิกนิก", "เสื่อ"],
    size: [72, 21, 56],
    build: () => picnicBlanket(colour),
  })),
  ...inFinishes(BRIGHT, ({ colour }) => ({
    model: "scooter",
    name: { en: "Scooter", th: "รถสกู๊ตเตอร์" },
    category: "outdoor",
    search: ["motorbike", "vehicle", "delivery", "มอเตอร์ไซค์", "รถ"],
    size: [60, 46, 24],
    solid: true,
    build: () => scooter(colour),
  })),
  ...inFinishes([CORAL, TEAL, NAVY], ({ colour }) => ({
    model: "street-library",
    name: { en: "Street library", th: "ตู้หนังสือริมทาง" },
    category: "outdoor",
    search: ["book box", "books", "read", "ตู้หนังสือ", "หนังสือ"],
    size: [58, 66, 26],
    solid: true,
    build: () => streetLibrary(colour),
  })),
  ...inFinishes([TEAL, CORAL, NAVY], ({ colour }) => ({
    model: "park-bin",
    name: { en: "Park litter bin", th: "ถังขยะในสวน" },
    category: "outdoor",
    search: ["trash", "rubbish", "waste", "ถังขยะ"],
    size: [28, 43, 22],
    solid: true,
    build: () => parkBin(colour),
  })),
  single({
    model: "road-barrier",
    name: {
      en: "Barrier with traffic cones",
      th: "แผงกั้นและกรวยจราจร",
    },
    category: "outdoor",
    search: ["cone", "road", "work", "กรวย", "ถนน"],
    size: [72, 35, 22],
    solid: true,
    build: roadBarrier,
  }),
  ...inFinishes([HONEY, OAK, WALNUT, WHITEWOOD], ({ colour }) => ({
    model: "tree-bench",
    name: { en: "Round bench around a tree", th: "ม้านั่งรอบต้นไม้" },
    category: "outdoor",
    search: ["bench", "seat", "autumn", "ม้านั่ง", "ที่นั่ง", "ต้นไม้"],
    size: [56, 96, 54],
    solid: true,
    seat: 14,
    build: () => treeBench(colour),
  })),
];
