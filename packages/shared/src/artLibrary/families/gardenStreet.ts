import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import {
  CORAL,
  CREAM,
  HONEY,
  INK,
  METAL,
  MUSTARD,
  NAVY,
  PAPER,
  PLUM,
  ROSE,
  RUBBER,
  TEAL,
  WALNUT,
  WHITEWOOD,
  noise,
  rgb,
  tone,
  wood,
} from "../materials.js";
import { FRESH_GREEN, GREEN, dab, leafClump, trimmed } from "./gardenParts.js";
import { paintLetters } from "./gardenLetters.js";
import { drawFront } from "./kitchenParts.js";

// The street in front of the office: lamps, bicycles, stalls, the food truck and a parked tuk-tuk.

const LIGHT = rgb("#ffe9a8"),
  LIGHT_DEEP = rgb("#ffcf6b"),
  GLASS = rgb("#a8dcea"),
  SHINE = rgb("#e3f8fb"),
  LEATHER = rgb("#9c5f3d");
const GOLD = rgb("#f0bd45"), RED_LAMP = rgb("#ff6b5e"), HUB = rgb("#dfe4f2");
const GLOW = ART_EFFECT.glow;
const isStripe = (place: number, size: number) => Math.floor(place / size) % 2 === 0;

// ---------- shared parts

/** Window glass with two slanting streaks of light. */
const glass: ArtPaint = (x, y, z) => { const slant = (x + y + z + 300) % 22; return slant < 3 || slant === 5 ? SHINE : GLASS; };

/** Wheel standing in the x-y plane, seen from the side. Spokes are painted, so they cost nothing. */
function sideWheel(grid: ArtGrid, cx: number, cy: number, z: number, radius: number, wide: number, hub: Rgb = HUB): void {
  const n = Math.ceil(radius) * 2;
  grid.shape(cx - n / 2, cy - n / 2, z, n, n, wide, (u, v) => Math.hypot(u + 0.5 - n / 2, v + 0.5 - n / 2) < radius, (x, y) => {
    const away = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    return away < radius * 0.22 ? INK : away < radius * 0.62 ? hub : away < radius * 0.7 ? tone(hub, 0.8) : RUBBER;
  });
}
/** Thin wheel of a bicycle: open between tyre and hub. */
function spokedWheel(grid: ArtGrid, cx: number, cy: number, z: number, radius: number): void {
  const n = Math.ceil(radius) * 2;
  grid.shape(
    cx - n / 2,
    cy - n / 2,
    z,
    n,
    n,
    3,
    (u, v) => {
      const away = Math.hypot(u + 0.5 - n / 2, v + 0.5 - n / 2);
      return away < radius && away > radius - 2.8;
    },
    (x, y) => (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < radius - 1.8 ? METAL : RUBBER),
  );
  grid
    .box(cx - radius + 2, cy - 1, z + 1, radius * 2 - 4, 1, 1, METAL)
    .box(cx - 1, cy - radius + 2, z + 1, 1, radius * 2 - 4, 1, METAL)
    .box(cx - 2, cy - 2, z, 4, 4, 3, INK);
}

type Awning = { x: number; y: number; z: number; w: number; d: number; colour: Rgb; stripe?: number };
/** Sloping striped awning; it falls toward the viewer and ends in round scallops. */
function awning(grid: ArtGrid, { x, y, z, w, d, colour, stripe = 7 }: Awning): void {
  const paint: ArtPaint = (px) => (isStripe(px - x, stripe) ? colour : PAPER), step = 3;
  for (let t = 0; t < d; t += step) grid.box(x, y - Math.floor(t / step), z + t, w, 2, Math.min(step, d - t), paint);
  const low = y - Math.floor((d - 1) / step);
  grid.shape(x, low - 4, z + d - 1, w, 5, 1, (u, v) => {
    const inStripe = u % stripe;
    return v > 1 || (v === 1 ? inStripe > 0 && inStripe < stripe - 1 : inStripe > 1 && inStripe < stripe - 2);
  }, paint);
}

/** Bunch of cut flowers in a bucket. */
function flowerBucket(grid: ArtGrid, x: number, y: number, z: number, bucket: Rgb, petal: Rgb, heart: Rgb): void {
  grid.roundTop(x - 4, y, z - 4, 8, 7, 8, 2, (_x, py) => (py === y + 5 ? tone(bucket, 1.2) : bucket));
  leafClump(grid, x, y + 9, z, 6, 3, 5, GREEN);
  for (const [dx, dy, dz] of [
    [-4, 11, -2], [3, 12, -3], [0, 13, 1], [-4, 10, 3], [4, 10, 3],
  ] as const) {
    grid.box(x + dx - 1, y + dy, z + dz - 1, 3, 3, 3, (px, py, pz) =>
      px === x + dx && pz === z + dz && py === y + dy + 2 ? heart : petal,
    );
  }
}

// ---------- lamps and small street furniture

/** Street lamp with two lanterns, flower baskets and a small banner. */
function streetLamp(colour: Rgb): ArtGrid {
  const w = 52,
    lamp = new ArtGrid(w, 98, 20),
    c = w / 2,
    cz = 10,
    light = tone(colour, 1.25);
  lamp
    .cylinder(c, 0, cz, 7, 3, colour)
    .cylinder(c, 3, cz, 5, 5, light)
    .cylinder(c, 8, cz, 3.6, 3, colour)
    .cylinder(c, 11, cz, 2.2, 72, (_x, y) => (y % 22 < 3 ? light : colour))
    .cylinder(c, 83, cz, 3.2, 3, light)
    .box(c - 1, 86, cz - 1, 2, 5, 2, GOLD);
  for (const way of [-1, 1]) {
    const x = c + way * 17;
    lamp.bar(c, 74, cz, c + way * 9, 80, cz, 2, colour).bar(c + way * 9, 80, cz, x, 78, cz, 2, colour);
    lamp
      .box(x - 1, 76, cz - 1, 2, 3, 2, light)
      .roundTop(x - 6, 73, cz - 6, 12, 3, 12, 3, colour)
      .roundTop(x - 5, 63, cz - 5, 10, 10, 10, 2, (px, y) => (px === x - 1 || y === 63 ? LIGHT_DEEP : LIGHT), GLOW)
      .roundTop(x - 4, 61, cz - 4, 8, 2, 8, 2, colour);
  }
  lamp
    .box(c + 2, 30, cz - 1, 13, 2, 2, light)
    .box(c + 3, 14, cz, 11, 16, 1, (x, y) =>
      y < 17 && Math.abs(x - c - 8) > y - 13
        ? null
        : y > 27
          ? tone(CORAL.colour, 0.84)
          : Math.hypot(x - c - 8, y - 23) < 3
            ? PAPER
            : CORAL.colour,
    );
  leafClump(lamp, c, 47, cz, 7, 4, 7, GREEN);
  for (const [dx, dz] of [
    [-4, 5], [0, 6], [4, 4], [-6, 1], [6, 0], [-3, -5], [3, -5],
  ] as const) {
    dab(lamp, c + dx, 48 + (dx % 2), cz + dz, 1, dx % 4 ? rgb("#ff92bb") : PAPER);
  }
  return trimmed(lamp);
}

function fireHydrant(colour: Rgb): ArtGrid {
  const hydrant = new ArtGrid(26, 32, 22),
    cx = 13,
    cz = 10,
    light = tone(colour, 1.16),
    dark = tone(colour, 0.8);
  hydrant
    .cylinder(cx, 0, cz, 8, 3, dark)
    .cylinder(cx, 3, cz, 5.6, 17, (x, y) => (y === 6 || y === 17 ? dark : x < cx - 3 ? light : colour))
    .cylinder(cx, 20, cz, 7, 2, light)
    .cylinder(cx, 22, cz, 5.6, 3, colour)
    .cylinder(cx, 25, cz, 4, 2, colour)
    .box(cx - 2, 27, cz - 2, 4, 3, 4, GOLD);
  for (const x of [2, 19]) hydrant.box(x, 10, cz - 3, 5, 6, 6, (px) => (px === (x === 2 ? 2 : 23) ? GOLD : colour));
  hydrant
    .box(cx - 3, 9, cz + 4, 7, 7, 5, colour)
    .box(cx - 4, 8, cz + 8, 9, 9, 2, (x, y) => (Math.hypot(x - cx, y - 12) < 2 ? INK : GOLD));
  // Four bolts on the foot and a chain that hangs from the cap.
  for (const x of [cx - 6, cx + 4]) for (const z of [cz - 5, cz + 4]) hydrant.box(x, 3, z, 2, 1, 2, METAL);
  return trimmed(hydrant.box(cx + 4, 14, cz + 6, 1, 6, 1, METAL));
}

/** Doors of three sizes, each with a pale handle. */
function lockerDoors(locker: ArtGrid, colour: Rgb, front: number): void {
  const light = tone(colour, 1.2);
  const doors: readonly (readonly [x: number, y: number, w: number, h: number, tint: number])[] = [
    [3, 5, 16, 22, 1.12], [3, 29, 16, 11, 1], [3, 42, 16, 11, 1.12], [21, 5, 12, 11, 1], [21, 18, 12, 11, 1.12],
    [21, 31, 12, 22, 1], [53, 5, 16, 11, 1.12], [53, 18, 16, 11, 1], [53, 31, 16, 9, 1.12], [53, 42, 16, 11, 1],
  ];
  doors.forEach(([x, y, dw, dh, tint], i) =>
    locker.box(x, y, front, dw, dh, 1, (px, py) =>
      px === x + dw - 3 && py > y + dh / 2 - 2 && py < y + dh / 2 + 2
        ? PAPER
        : py === y + dh - 1
          ? tone(light, 1.1)
          : i % 3 === 1 && py === y + 2 && px < x + 6
            ? MUSTARD.colour
            : tone(colour, tint),
    ),
  );
}

/** Panel with screen, keypad and slot. */
function lockerPanel(locker: ArtGrid, front: number): void {
  locker
    .box(35, 5, front, 16, 48, 2, CREAM.colour)
    .box(37, 36, front + 1, 12, 13, 2, INK)
    .box(
      38,
      37,
      front + 2,
      10,
      11,
      1,
      (x, y) =>
        y > 45
          ? TEAL.colour
          : y === 43 || (y === 41 && x < 46)
            ? PAPER
            : (x - 38 - (y - 37)) ** 2 < 2 && y < 41
              ? rgb("#7ce0a8")
              : rgb("#315f86"),
      GLOW,
    );
  locker
    .box(38, 24, front + 1, 10, 9, 2, (x, y) => ((x - 38) % 3 === 2 || (y - 24) % 3 === 2 ? tone(CREAM.colour, 0.8) : INK))
    .box(38, 17, front + 1, 10, 3, 2, (x, y) => (y === 18 && x > 38 && x < 47 ? INK : METAL))
    .box(47, 50, front + 2, 2, 2, 1, rgb("#7ce0a8"), ART_EFFECT.blink);
}

/** Parcel lockers with coloured doors, a screen, one open door with a box in it and parcels on top. */
function parcelLocker(colour: Rgb): ArtGrid {
  const w = 72,
    locker = new ArtGrid(w, 68, 26),
    frame = tone(colour, 0.76),
    light = tone(colour, 1.2),
    front = 20;
  locker
    .box(0, 0, 1, w, 3, 20, INK)
    .box(1, 3, 1, w - 2, 53, 19, (x, y) => (y < 6 || x % 18 === 1 ? tone(colour, 0.9) : colour))
    .box(0, 55, 0, w, 3, 23, frame)
    .box(1, 58, 1, w - 2, 1, 20, light);
  lockerDoors(locker, colour, front);
  lockerPanel(locker, front);
  // Sides with a light band and air slots; the back shows a flying parcel.
  for (const x of [1, w - 2]) {
    locker.box(x, 6, 2, 1, 48, 17, (_x, y, z) =>
      y > 40 && y < 50 && y % 3 === 0 && z > 5 && z < 16
        ? tone(colour, 0.6)
        : y > 12 && y < 17
          ? CREAM.colour
          : y > 18 && y < 20
            ? MUSTARD.colour
            : null,
    );
  }
  locker.box(
    2,
    6,
    1,
    w - 4,
    48,
    1,
    (x, y) => lockerMural(x - 36, y - 30) ?? (y > 12 && y < 17 ? CREAM.colour : y > 18 && y < 20 ? MUSTARD.colour : null),
  );
  // The open door.
  locker
    .box(3, 5, 6, 16, 22, 15, null)
    .box(3, 5, 5, 16, 22, 1, frame)
    .box(3, 5, 6, 16, 1, 14, tone(colour, 0.6))
    .box(2, 5, front, 1, 22, 6, light);
  parcel(locker, 5, 6, 9, 12, 9, 10);
  parcel(locker, 6, 59, 5, 14, 8, 12);
  parcel(locker, 22, 59, 8, 9, 5, 8);
  return trimmed(locker);
}
/** Parcel with two wings, painted on the back of the lockers; (u, v) count from its middle. */
function lockerMural(u: number, v: number): Rgb | null {
  const card = rgb("#d6a468"),
    side = Math.abs(u);
  if (side < 9 && v > -7 && v < 9) {
    return side < 2
      ? rgb("#f0d6a4")
      : v === 8 || side === 8
        ? tone(card, 0.82)
        : (side === 4 || side === 5) && v > 0 && v < 3
          ? INK
          : card;
  }
  const feather = side - 9,
    low = -1 + Math.floor(feather / 4) * 3;
  return feather >= 0 && feather < 13 && v >= low && v < 9 + feather * 0.3
    ? feather % 4 === 3
      ? tone(PAPER, 0.84)
      : PAPER
    : null;
}
/** Cardboard box with tape and a label. */
function parcel(grid: ArtGrid, x: number, y: number, z: number, w: number, h: number, d: number): void {
  const card = rgb("#d6a468"), middle = x + (w >> 1);
  grid.box(x, y, z, w, h, d, (px, py, pz) => (Math.abs(px - middle) < 1.5 ? rgb("#f0d6a4")
    : pz === z + d - 1 && px > middle + 1 && py > y + 1 && py < y + h - 2 ? PAPER
    : card));
}

/** A white bicycle on blue, as on every parking sign. */
const BICYCLE_SIGN = [
  "bbbbbbbbbbbbbbbbbbbbb",
  "bbbbbwwwbbbbbbwwwbbbb",
  "bbbbbbwbbbbbbbwbbbbbb",
  "bbbbbbwwwwwwwwwbbbbbb",
  "bbbbbwbwbbbbbwbwbbbbb",
  "bbwwwwbbwbbbwbbwwwwbb",
  "bwbbwbwbbwbwbbwbwbbwb",
  "bwbbwwwwwwwbbbwbbwbwb",
  "bwbbbbwbbbbbbbwbbbbwb",
  "bbwbbwbbbbbbbbbwbbwbb",
  "bbbwwbbbbbbbbbbbwwbbb",
  "bbbbbbbbbbbbbbbbbbbbb",
] as const;
/** Bicycle rack: three round hoops of thick tube on a rail, beside them a blue sign with a bicycle. */
function bikeRack(): ArtGrid {
  const rack = new ArtGrid(84, 52, 18), steel = TEAL.colour, hoop = 9;
  rack.box(0, 0, 6, 58, 3, 7, tone(steel, 0.7));
  for (const middle of [10, 29, 48]) {
    rack.shape(middle - hoop, 3, 8, hoop * 2, 27, 3, (u, v) => {
      const far = Math.hypot(u + 0.5 - hoop, Math.max(0, v - 14) * 0.75);
      return far < hoop && far > hoop - 3;
    }, (_x, _y, _z, u, v) => tone(steel, v > 20 || u < 1 ? 1.25 : 1));
  }
  const board = 60;
  rack.box(board + 10, 0, 7, 3, 32, 3, METAL).roundTop(board + 7, 0, 4, 9, 2, 9, 2, tone(METAL, 0.7));
  rack.box(board, 30, 8, 23, 18, 2, PAPER);
  drawFront(rack, board + 1, 31, 10, BICYCLE_SIGN, { b: rgb("#1f5fb0"), w: PAPER });
  drawFront(rack, board + 1, 31, 7, BICYCLE_SIGN.map((row) => [...row].reverse().join("")), { b: rgb("#1f5fb0"), w: PAPER });
  return trimmed(rack);
}

/** City bicycle: basket with bread and flowers, a bell, a rack at the back and a kickstand. */
function bicycle(colour: Rgb): ArtGrid {
  const bike = new ArtGrid(66, 46, 18),
    z = 9,
    light = tone(colour, 1.18),
    back = 13,
    front = 51,
    axle = 11;
  spokedWheel(bike, back, axle, z - 2, 11);
  spokedWheel(bike, front, axle, z - 2, 11);
  const tube = (x0: number, y0: number, x1: number, y1: number, thick = 3, paint: Rgb = colour) =>
    bike.bar(x0, y0, z, x1, y1, z, thick, paint);
  tube(back, axle, 28, 9, 2);
  tube(back, axle, 24, 25, 2);
  tube(28, 8, 23, 30);
  tube(28, 9, 45, 26);
  tube(24, 24, 44, 29, 3, light);
  tube(front, axle, 45, 34, 3, light);
  // Chain guard, pedals, saddle on two springs.
  bike
    .box(12, 8, z + 1, 18, 5, 1, (x, y) => (y === 12 ? light : x % 6 === 0 ? tone(colour, 0.8) : colour))
    .cylinder(28.5, 4, z, 0.8, 1, INK)
    .box(24, 4, z + 2, 6, 2, 4, INK)
    .box(28, 12, z - 5, 6, 2, 4, INK);
  bike
    .box(22, 30, z - 1, 2, 4, 2, METAL)
    .softBox(16, 34, z - 4, 13, 4, 8, 2, (_x, y) => (y > 36 ? tone(LEATHER, 1.14) : LEATHER));
  // Mudguards, rear rack with a rolled blanket, red lamp.
  bike
    .box(2, 21, z - 2, 14, 2, 4, light)
    .box(0, 17, z - 2, 3, 4, 4, light)
    .box(43, 21, z - 2, 16, 2, 4, light)
    .box(1, 24, z - 4, 17, 2, 8, METAL)
    .softBox(3, 26, z - 5, 9, 6, 10, 2, (_x, _y, pz) => (pz === 6 || pz === 11 ? LEATHER : MUSTARD.colour))
    .box(0, 24, z - 1, 1, 3, 2, RED_LAMP, GLOW);
  // Handlebar with grips and bell; basket with a baguette and tulips.
  bike
    .box(42, 36, 1, 3, 2, 16, METAL)
    .box(39, 36, 0, 5, 3, 4, LEATHER)
    .box(39, 36, 14, 5, 3, 4, LEATHER)
    .box(43, 34, z - 1, 3, 3, 3, colour)
    .box(43, 38, 12, 2, 2, 2, GOLD);
  bike
    .box(48, 25, z - 7, 14, 10, 14, (x, y, pz) => (y === 34 || (x + y + pz) % 4 < 2 ? HONEY.colour : tone(HONEY.colour, 0.78)))
    .box(50, 27, z - 5, 10, 8, 10, null)
    .box(50, 26, z - 5, 10, 6, 10, PAPER);
  bike.box(61, 28, z - 2, 2, 4, 4, LIGHT, GLOW);
  bike.bar(52, 30, 6, 57, 42, 5, 3, (_x, y) => (y % 4 === 0 ? rgb("#f6cf8a") : rgb("#d9954a")));
  for (const [x, y, pz, petal] of [
    [54, 36, 13, CORAL.colour], [58, 37, 11, rgb("#ffd75e")], [51, 35, 12, rgb("#ff92bb")],
  ] as const) {
    bike.box(x, 31, pz, 1, y - 31, 1, FRESH_GREEN[1]).box(x - 1, y, pz - 1, 3, 3, 3, petal);
  }
  return trimmed(bike.bar(24, 7, z - 2, 20, 0, z - 6, 2, METAL));
}

// ---------- stalls and vehicles

/** Flower cart: striped roof, three steps of buckets and two big wheels. */
function flowerCart(colour: Rgb): ArtGrid {
  const w = 74,
    cart = new ArtGrid(w, 78, 46),
    board: ArtPaint = wood(HONEY.colour, 6);
  cart.box(5, 12, 8, 60, 10, 28, (x, y, z) => (y > 19 ? tone(colour, 1.16) : (x + z) % 8 === 0 ? tone(colour, 0.82) : colour));
  // Steps for the buckets, the highest one at the back.
  cart.box(5, 22, 8, 60, 9, 9, board).box(5, 22, 17, 60, 4, 9, board).box(5, 22, 26, 60, 1, 10, board);
  for (const z of [5, 36]) sideWheel(cart, 20, 10, z, 10, 3, HONEY.colour);
  cart
    .box(50, 0, 12, 4, 12, 4, WALNUT.colour)
    .box(50, 0, 30, 4, 12, 4, WALNUT.colour)
    .bar(64, 18, 12, 72, 22, 12, 3, WALNUT.colour)
    .bar(64, 18, 32, 72, 22, 32, 3, WALNUT.colour)
    .box(70, 22, 11, 3, 3, 23, tone(WALNUT.colour, 1.2));
  for (const x of [6, 61]) cart.box(x, 22, 8, 3, 50, 3, PAPER).box(x, 22, 23, 3, 48, 3, PAPER);
  awning(cart, { x: 2, y: 76, z: 4, w: 66, d: 23, colour, stripe: 6 });
  const petals: readonly (readonly [petal: Rgb, heart: Rgb])[] = [
    [CORAL.colour, rgb("#ffd75e")], [rgb("#ffd75e"), rgb("#8a5a2e")], [rgb("#ff92bb"), PAPER], [PAPER, rgb("#ffd75e")],
    [rgb("#a884ea"), rgb("#ffe99a")],
  ];
  const buckets = [METAL, TEAL.colour, CREAM.colour, MUSTARD.colour];
  for (const [row, y, z] of [
    [0, 31, 13], [1, 26, 22], [2, 23, 31],
  ] as const)
    for (let i = 0; i < 4; i += 1) {
      const [petal, heart] = petals[(i * 2 + row) % petals.length]!;
      flowerBucket(cart, 14 + i * 14 + (row % 2) * 2, y, z, buckets[(i + row) % 4]!, petal, heart);
    }
  // Price board at the front.
  return trimmed(
    cart
      .box(30, 12, 36, 18, 10, 2, WALNUT.colour)
      .box(32, 14, 37, 14, 6, 1, (x, y) => ((y === 18 && x < 43) || (y === 15 && x % 3 !== 0) ? PAPER : INK)),
  );
}

/** Round news and coffee kiosk with a dome roof, magazines and an open counter. */
function kiosk(colour: Rgb): ArtGrid {
  const w = 72,
    d = 58,
    stall = new ArtGrid(w, 92, d),
    light = tone(colour, 1.16),
    dark = tone(colour, 0.78),
    front = 42;
  stall
    .box(3, 0, 5, 66, 4, 40, INK)
    .box(4, 4, 6, 64, 25, 38, (x, y, z) => (y === 27 || y === 6 ? light : (z > 42 ? x : z) % 10 === 4 ? dark : colour));
  for (const x of [4, 63]) stall.box(x, 29, 6, 5, 30, 5, dark).box(x, 29, 39, 5, 30, 5, dark);
  stall.box(9, 29, 6, 54, 30, 2, tone(CREAM.colour, 0.94)).box(4, 29, 11, 2, 30, 28, glass).box(66, 29, 11, 2, 30, 28, glass);
  // Shelves at the back with jars, cups and a coffee machine; a warm lamp over the counter.
  for (const y of [38, 48]) {
    stall.box(9, y, 8, 54, 2, 7, HONEY.colour);
    for (let i = 0; i < 9; i += 1) {
      stall.box(11 + i * 6, y + 2, 9, 4, 4 + ((i * 3 + y) % 4), 4, (_x, py) =>
        py === y + 4 ? PAPER : [CORAL, TEAL, MUSTARD, PLUM, ROSE][(i + y) % 5]!.colour,
      );
    }
  }
  stall
    .box(10, 28, 38, 52, 4, 11, wood(HONEY.colour, 6))
    .softBox(13, 32, 34, 15, 12, 10, 2, (x, y) => (y > 41 ? METAL : y < 36 && x > 15 && x < 25 ? INK : CORAL.colour))
    .box(16, 32, 45, 3, 3, 3, PAPER)
    .box(22, 32, 45, 3, 3, 3, PAPER);
  stall
    .roundTop(42, 32, 38, 14, 1, 9, 3, PAPER)
    .softBox(43, 33, 40, 5, 4, 5, 1, rgb("#d9954a"))
    .softBox(49, 33, 40, 5, 4, 5, 1, rgb("#f3a5bd"));
  // Magazines hang below the counter.
  for (let i = 0; i < 5; i += 1) {
    stall.box(12 + i * 10, 10, 44, 8, 12, 1, (x, y) => {
      const u = x - 12 - i * 10,
        v = y - 10,
        cover = [MUSTARD, ROSE, TEAL, CORAL, NAVY][i]!.colour;
      return v > 8 && u > 0 && u < 7 ? PAPER : Math.hypot(u - 3.5, v - 4) < 2.6 ? tone(cover, 1.3) : cover;
    });
  }
  // The back has a door with a round window, a sign with a cup and a crate of milk.
  stall.box(24, 5, 5, 22, 50, 1, (x, y) => {
    const away = Math.hypot(x + 0.5 - 35, y + 0.5 - 42);
    return away < 5 ? GLASS : away < 7 || x === 24 || x === 45 || y === 54 ? dark : x === 28 && y > 26 && y < 31 ? GOLD : light;
  });
  stall
    .box(50, 36, 5, 12, 14, 1, (x, y) => (cupSign(x - 50, y - 36) ? PAPER : CORAL.colour))
    .box(8, 0, 0, 13, 9, 5, (x, y) => (y % 3 === 2 || x % 4 === 0 ? tone(HONEY.colour, 0.8) : HONEY.colour));
  // Roof: a wide eave with scallops, then rounded steps and a gold knob.
  stall.box(0, 58, 2, w, 4, 48, (x, y) => (y === 61 ? light : isStripe(x, 6) ? colour : PAPER));
  for (const [inset, y] of [
    [3, 62], [7, 65], [12, 68], [18, 71], [25, 74],
  ] as const) {
    stall.roundTop(inset, y, 2 + inset * 0.7, w - inset * 2, 3, Math.round(48 - inset * 1.4), 4, (x) =>
      x % 12 === 0 ? dark : y % 2 ? colour : light,
    );
  }
  stall
    .cylinder(w / 2, 77, 26, 5, 3, GOLD)
    .ball(w / 2, 82, 26, 3, 3, 3, GOLD)
    .box(12, 60, front + 8, 48, 13, 2, INK)
    .box(13, 61, front + 9, 46, 11, 2, PAPER);
  paintLetters(stall, "CAFE", 20, 63, front + 10, CORAL.colour, 2);
  for (const x of [18, 36, 53]) stall.box(x, 54, 34, 3, 4, 3, LIGHT, GLOW);
  return trimmed(stall);
}

const cupSign = (u: number, v: number) =>
  (u > 2 && u < 8 && v > 3 && v < 9) ||
  (u === 9 && v > 4 && v < 8) ||
  (u > 1 && u < 10 && v === 2) ||
  ((u === 4 || u === 6) && v > 9 && v < 12);

/** Bus stop: glass back and side, a long seat, a lit map of the line and a green roof with flowers on it. */
function busShelter(colour: Rgb): ArtGrid {
  const w = 112,
    d = 38,
    stop = new ArtGrid(w, 84, d),
    dark = tone(colour, 0.78);
  for (const x of [4, 42, 80]) stop.box(x, 0, 4, 4, 70, 4, dark);
  for (const [x, wide] of [
    [8, 34], [46, 34],
  ] as const)
    stop.box(x, 8, 5, wide, 60, 2, glass).box(x, 38, 5, wide, 2, 3, colour);
  stop.box(5, 8, 8, 2, 56, 20, glass).box(4, 6, 8, 4, 2, 20, dark).box(4, 0, 26, 4, 70, 3, dark);
  // Timber seat; somebody forgot an umbrella on it.
  const seatTop = 14;
  stop.box(11, 11, 10, 38, 3, 13, wood(HONEY.colour, 40)).box(14, 0, 13, 4, 11, 8, dark).box(42, 0, 13, 4, 11, 8, dark);
  stop
    .bar(30, seatTop, 20, 40, seatTop, 13, 3, (x) => (x % 4 === 0 ? tone(CORAL.colour, 0.84) : CORAL.colour))
    .box(27, seatTop, 20, 3, 3, 3, WALNUT.colour);
  // Light box with the route map.
  stop
    .box(54, 12, 7, 24, 34, 3, INK)
    .box(56, 14, 10, 20, 28, 1, (x, y) => routeMap(x - 56, y - 14), GLOW)
    .box(56, 43, 10, 20, 2, 1, colour);
  stop
    .box(0, 68, 0, 88, 3, 29, (_x, y) => (y === 70 ? tone(colour, 1.16) : colour))
    .box(2, 71, 2, 84, 2, 25, (x, _y, z) => (noise(x >> 1, z >> 1) > 0.6 ? FRESH_GREEN[2] : FRESH_GREEN[1]));
  for (const [x, z, r] of [
    [12, 12, 7], [27, 19, 6], [44, 9, 6], [60, 18, 7], [77, 11, 6],
  ] as const) {
    leafClump(stop, x, 73, z, r, 4, r, GREEN);
    dab(stop, x + 1, 76, z, 1.5, PAPER);
    dab(stop, x - 3, 75, z + 2, 1.5, rgb("#ff92bb"));
  }
  stop.box(10, 66, 14, 66, 2, 4, LIGHT, GLOW);
  // The sign on its own pole, the timetable below it and a bin.
  stop.box(98, 0, 15, 3, 66, 3, INK).cylinder(99.5, 0, 16.5, 5, 2, INK);
  stop
    .roundTop(90, 58, 14, 20, 20, 5, 2, (x, y, z) => (z === 18 && busSign(x - 90, y - 58) ? PAPER : colour))
    .box(92, 42, 14, 15, 13, 5, (x, y, z) => (z === 18 && y % 3 === 0 && x > 93 && x < 105 ? INK : PAPER));
  return trimmed(stop.cylinder(96, 0, 30, 6, 18, (x, y) => (y > 14 ? INK : x % 3 === 0 ? tone(colour, 0.84) : colour)));
}
/** The line on the map: stops as dots on a bent line, with a park and a river. */
function routeMap(u: number, v: number): Rgb {
  const onLine = (v === 8 && u > 2 && u < 12) || (u === 11 && v > 7 && v < 20) || (v === 20 && u > 10 && u < 18);
  if (v > 24) return CORAL.colour;
  if (onLine) return (u + v) % 4 === 0 ? PAPER : CORAL.colour;
  if (Math.abs(v - 14 - Math.round(Math.sin(u / 3) * 2)) < 1.5) return rgb("#8fd0ee");
  return u < 8 && v > 16 && v < 23 ? FRESH_GREEN[2] : u % 6 === 5 || v % 7 === 5 ? rgb("#fff9ea") : rgb("#f0e2c6");
}
/** Front of a bus as a sign: body, window, two lamps, two wheels. */
function busSign(u: number, v: number): boolean {
  const body = u > 3 && u < 16 && v > 4 && v < 17,
    window = u > 5 && u < 14 && v > 9 && v < 15,
    lamp = (u === 5 || u === 6 || u === 13 || u === 14) && v === 7;
  return (body && !window && !lamp) || ((u === 5 || u === 6 || u === 13 || u === 14) && v > 2 && v <= 4);
}

/** Depth of the truck without its counter, and length of its box behind the cab. */
const TRUCK = { side: 44, body: 88 } as const;
/** Cab with a sloping windscreen, door, lamps, bumper and mirror. */
function truckCab(truck: ArtGrid, colour: Rgb): void {
  const { side, body } = TRUCK,
    light = tone(colour, 1.16),
    dark = tone(colour, 0.78);
  truck
    .box(body + 1, 8, 3, 30, 26, side - 4, (_x, y) => (y < 13 ? dark : y > 28 && y < 32 ? PAPER : colour))
    .box(body + 1, 34, 3, 22, 24, side - 4, colour)
    .box(body + 1, 58, 4, 19, 3, side - 6, light);
  for (let k = 0; k < 8; k += 1) {
    truck.box(body + 23, 34 + k * 3, 4, 7 - k, 3, side - 6, (_x, _y, z) =>
      z < 7 || z > side - 6 ? colour : (z + k * 3) % 18 < 3 ? SHINE : GLASS,
    );
  }
  truck
    .box(body + 5, 36, side - 1, 15, 17, 1, glass)
    .box(body + 4, 14, side - 1, 17, 40, 1, (x, y) =>
      x === body + 4 || x === body + 20 || y === 14 ? dark : y === 30 && x > body + 14 && x < body + 19 ? METAL : null,
    )
    .box(body + 5, 36, 2, 15, 17, 1, glass);
  truck
    .box(body + 31, 16, 7, 1, 5, 6, LIGHT, GLOW)
    .box(body + 31, 16, side - 13, 1, 5, 6, LIGHT, GLOW)
    .box(body + 31, 8, 3, 3, 5, side - 4, METAL)
    .box(body + 31, 16, 16, 1, 8, 13, (_x, y) => (y % 2 ? INK : METAL))
    .box(body + 22, 38, side - 1, 3, 7, 4, INK);
}

/** The hatch: a hole into the lit kitchen with a counter in front. */
function truckHatch(truck: ArtGrid): void {
  const { side } = TRUCK;
  truck
    .box(12, 34, 12, 60, 28, side - 10, null)
    .box(12, 34, 11, 60, 28, 1, (x, y) =>
      y === 47 || y === 48 ? HONEY.colour : x % 6 === 0 || y % 6 === 0 ? tone(CREAM.colour, 0.84) : PAPER,
    )
    .box(12, 60, 14, 60, 2, 6, LIGHT, GLOW)
    .box(12, 34, 12, 60, 1, side - 13, METAL);
  for (let i = 0; i < 7; i += 1) truck.box(15 + i * 8, 49, 12, 4, 5 + (i % 3), 4, [CORAL, TEAL, MUSTARD, PLUM][i % 4]!.colour);
  truck
    .box(16, 35, 20, 24, 5, 14, INK)
    .box(18, 40, 22, 20, 1, 10, (x, _y, z) => (((x >> 2) + (z >> 2)) % 2 ? rgb("#d9954a") : rgb("#4a4458")));
  truck
    .box(10, 31, side, 64, 3, 9, wood(HONEY.colour, 6))
    .box(16, 20, side, 3, 11, 5, WALNUT.colour)
    .box(64, 20, side, 3, 11, 5, WALNUT.colour);
  for (const [x, sauce] of [
    [14, rgb("#e4413c")], [19, rgb("#ffc845")],
  ] as const) {
    truck.box(x, 34, side + 3, 3, 6, 3, sauce).box(x + 1, 40, side + 4, 1, 2, 1, sauce);
  }
  for (const x of [30, 42])
    truck.box(x, 34, side + 1, 9, 2, 6, PAPER).box(x + 1, 36, side + 2, 7, 2, 4, (px) => (px % 3 ? rgb("#f3c98b") : GREEN[2]));
}

/** Food truck with an open side: griddle, sauces, a menu, string lights and a big dumpling on the roof. */
function foodTruck(colour: Rgb): ArtGrid {
  const w = 124,
    d = 62,
    truck = new ArtGrid(w, 92, d),
    light = tone(colour, 1.16),
    dark = tone(colour, 0.78),
    { side, body } = TRUCK;
  for (const x of [22, 98]) for (const z of [3, side - 6]) sideWheel(truck, x, 11, z, 11, 8);
  // Box of the truck: cream above, colour below, rounded at the back.
  const paint: ArtPaint = (x, y, z) =>
    y < 13
      ? dark
      : y < 32
        ? y > 28
          ? PAPER
          : colour
        : y > 66
          ? light
          : (x + z) % 22 === 0
            ? tone(CREAM.colour, 0.93)
            : CREAM.colour;
  truck
    .roundTop(1, 8, 2, body, 62, side - 2, 4, paint)
    .roundTop(0, 70, 1, body + 2, 3, side, 4, tone(light, 1.05))
    .box(6, 73, 6, body - 12, 1, side - 10, tone(CREAM.colour, 0.96));
  // Far side: a long wave with a steaming bowl. Rear: two doors with handles, lamps and a number plate.
  truck.box(10, 34, 1, body - 20, 28, 1, (x, y) => truckMural(x - 10, y - 34, colour));
  truck.box(0, 15, 8, 1, 50, side - 14, (_x, y, z) =>
    z === 26 || y === 64 || z === 8 || z === side - 7
      ? dark
      : y > 40 && y < 58 && Math.abs(z - 26) > 4 && z > 11 && z < side - 10
        ? GLASS
        : y > 28 && y < 34 && (z === 24 || z === 28)
          ? METAL
          : y < 32
            ? colour
            : CREAM.colour,
  );
  truck
    .box(0, 10, 5, 1, 4, 5, RED_LAMP, GLOW)
    .box(0, 10, side - 8, 1, 4, 5, RED_LAMP, GLOW)
    .box(0, 9, 19, 1, 5, 12, PAPER);
  truckCab(truck, colour);
  truckHatch(truck);
  // Napkins, menu board, awning and lights.
  truck
    .box(60, 34, side + 2, 6, 5, 5, TEAL.colour)
    .box(61, 39, side + 3, 4, 2, 3, PAPER)
    .box(76, 34, side, 11, 26, 1, WALNUT.colour)
    .box(77, 35, side + 1, 9, 24, 1, (x, y) =>
      y > 55 ? CORAL.colour : y % 5 === 1 && x < 83 ? PAPER : y % 5 === 1 && x === 84 ? GOLD : INK,
    );
  awning(truck, { x: 9, y: 69, z: side, w: 66, d: 15, colour, stripe: 6 });
  paintLetters(truck, "YUM", body + 7, 21, side, PAPER, 1);
  for (let x = 8; x < body; x += 11) truck.box(x, 67, side, 2, 3, 2, x % 2 ? LIGHT : RED_LAMP, GLOW);
  dumpling(truck, 32, 74, 24);
  // Chimney at the back of the roof.
  return trimmed(truck.box(66, 74, 14, 9, 8, 9, METAL).box(65, 82, 13, 11, 2, 11, INK));
}
/** Picture on the far side of the truck: noodles in a bowl over a wave in the colour of the truck. */
function truckMural(u: number, v: number, colour: Rgb): Rgb | null {
  const middle = 34, across = u - middle, bowl = v < 13 && v > 1 && Math.hypot(across, (v - 13) * 1.35) < 15;
  if (bowl) return v === 12 ? tone(CORAL.colour, 1.2) : v === 6 || v === 7 ? ((u >> 1) % 2 ? PAPER : CORAL.colour) : CORAL.colour;
  if (v >= 13 && v < 17 && Math.abs(across) < 12 - (v - 13) * 2) return u % 3 === 0 ? tone(GOLD, 0.8) : rgb("#ffe08a");
  if (v >= 18 && v < 26 && [-6, 0, 6].some((x) => across === x + Math.round(Math.sin(v / 1.6)))) return tone(colour, 1.3);
  return v < 7 + Math.sin(u / 5) * 3 ? tone(colour, 1.18) : null;
}
/** Smiling dumpling, the sign of the truck. */
function dumpling(grid: ArtGrid, cx: number, y: number, cz: number): void {
  const dough = rgb("#fff0d6");
  grid
    .cylinder(cx, y, cz, 15, 3, (x, _y, z) => ((x + z) % 4 < 2 ? HONEY.colour : tone(HONEY.colour, 0.84)))
    .softBox(cx - 13, y + 2, cz - 11, 26, 13, 22, 7, dough)
    .softBox(cx - 6, y + 13, cz - 5, 12, 4, 10, 2, (x) => (x % 3 === 0 ? tone(dough, 0.86) : dough));
  for (const x of [cx - 7, cx + 4]) grid.box(x, y + 7, cz + 10, 3, 4, 1, INK).box(x, y + 10, cz + 10, 1, 1, 1, PAPER);
  grid
    .box(cx - 2, y + 6, cz + 10, 4, 1, 1, INK)
    .box(cx - 11, y + 5, cz + 9, 3, 2, 2, rgb("#ff9fb2"))
    .box(cx + 8, y + 5, cz + 9, 3, 2, 2, rgb("#ff9fb2"));
}

/** Three-wheeled tuk-tuk, parked: roof with fringe and lights, a wide seat for passengers and garlands at the front. */
function tukTuk(colour: Rgb, second: Rgb): ArtGrid {
  const w = 88,
    d = 48,
    tuk = new ArtGrid(w, 66, d),
    light = tone(colour, 1.18),
    dark = tone(colour, 0.78),
    near = d - 5;
  for (const z of [2, d - 9]) sideWheel(tuk, 17, 9, z, 9, 7, GOLD);
  sideWheel(tuk, 72, 9, d / 2 - 3, 9, 6, GOLD);
  // Body: a tub behind with open sides, low floor, a nose with one round lamp.
  tuk
    .box(3, 12, 5, 32, 16, d - 10, (x, y) => (y === 27 ? GOLD : y === 18 || y === 19 ? second : x === 3 ? dark : colour))
    .box(35, 9, 5, 24, 4, d - 10, dark)
    .box(35, 13, 6, 24, 1, d - 12, (x) => (x % 3 === 0 ? tone(METAL, 0.8) : METAL));
  tuk
    .box(58, 9, 9, 8, 28, d - 18, (_x, y) => (y === 36 ? GOLD : y > 17 && y < 20 ? second : colour))
    .box(66, 19, 13, 8, 15, d - 26, (_x, y) => (y > 31 ? light : colour))
    .box(74, 21, 17, 4, 10, d - 34, light)
    .box(64, 17, 14, 17, 3, d - 28, second);
  tuk
    .shape(78, 21, d / 2 - 5, 2, 10, 10, (_u, v, t) => Math.hypot(v - 4.5, t - 4.5) < 5, METAL)
    .shape(80, 22, d / 2 - 4, 1, 8, 8, (_u, v, t) => Math.hypot(v - 3.5, t - 3.5) < 4, LIGHT, GLOW);
  // Seats: a padded bench with buttons behind, a small one for the driver.
  tuk
    .softBox(12, 24, 8, 21, 6, d - 16, 2, (x, y, z) =>
      y > 28 && (z - 8) % 8 === 4 && x % 6 === 0 ? GOLD : z % 8 === 0 ? tone(second, 0.84) : second,
    )
    .softBox(6, 26, 8, 7, 22, d - 16, 2, (_x, y, z) => (z % 8 === 0 ? tone(second, 0.84) : y > 45 ? tone(second, 1.15) : second));
  tuk.softBox(42, 20, 16, 13, 6, d - 32, 2, second).box(44, 13, 18, 9, 7, d - 36, dark);
  // Handlebar, windscreen in a gold frame.
  tuk
    .bar(62, 36, d / 2, 57, 41, d / 2, 2, INK)
    .box(56, 40, 13, 3, 2, d - 26, METAL)
    .box(55, 40, 11, 4, 3, 4, INK)
    .box(55, 40, d - 15, 4, 3, 4, INK);
  tuk.box(63, 37, 8, 2, 20, d - 16, (_x, y, z) =>
    y < 39 || y > 54 || z < 10 || z > d - 11 ? GOLD : (y + z) % 18 < 3 ? SHINE : GLASS,
  );
  // Roof on four posts, cloth in two colours, gold fringe and coloured lights.
  for (const x of [5, 62]) for (const z of [6, d - 9]) tuk.box(x, 28, z, 3, 30, 3, METAL);
  tuk
    .box(1, 57, 3, 70, 3, d - 6, (x, y, z) => (y === 57 && (x + z) % 3 < 2 ? GOLD : light))
    .box(3, 60, 5, 65, 2, d - 10, (_x, _y, z) => (isStripe(z - 5, 8) ? colour : second))
    .box(8, 62, 11, 55, 2, d - 22, (_x, _y, z) => (isStripe(z - 5, 8) ? light : tone(second, 1.12)));
  for (const z of [3, d - 4]) tuk.shape(1, 54, z, 70, 3, 1, (u) => u % 4 < 3, GOLD);
  for (let x = 8; x < 68; x += 12) {
    tuk
      .box(x, 55, near, 3, 3, 2, x % 24 < 12 ? RED_LAMP : rgb("#7ce0a8"), GLOW)
      .box(x, 55, 3, 3, 3, 2, x % 24 < 12 ? RED_LAMP : rgb("#7ce0a8"), GLOW);
  }
  tuk
    .box(66, 57, 14, 7, 6, d - 28, (x, y, z) =>
      x === 72 && y > 57 && y < 62 && z > 15 && z < d - 16 ? (z % 3 ? INK : PAPER) : PAPER,
    )
    .box(2, 14, 8, 1, 4, 5, RED_LAMP, GLOW)
    .box(2, 14, d - 13, 1, 4, 5, RED_LAMP, GLOW)
    .box(1, 14, d / 2 - 6, 2, 6, 12, PAPER);
  // Flower garland on the mirror side.
  const marigold: ArtPaint = (_x, y) => (y < 45 ? CORAL.colour : y % 2 ? rgb("#ffd34d") : rgb("#ff9f2e"));
  return trimmed(tuk.box(65, 43, d / 2 - 1, 2, 11, 3, marigold));
}

type ColourFinish = ArtFinish & { colour: Rgb };
const LAMP_LOOKS: readonly ColourFinish[] = [
  { id: "black", name: { en: "black iron", th: "เหล็กดำ" }, swatch: rgb("#4a4458"), colour: rgb("#4a4458") },
  { id: "green", name: { en: "green iron", th: "เหล็กเขียว" }, swatch: rgb("#3f7a68"), colour: rgb("#3f7a68") },
  { id: "white", name: { en: "white iron", th: "เหล็กขาว" }, swatch: WHITEWOOD.colour, colour: tone(WHITEWOOD.colour, 0.94) },
];
const BRIGHT: readonly ColourFinish[] = [CORAL, TEAL, MUSTARD, NAVY, ROSE];
const VEHICLE_WORDS = ["vehicle", "street", "รถ", "ถนน"];

export const GARDEN_STREET_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(LAMP_LOOKS, ({ colour }) => ({
    model: "street-lamp",
    name: { en: "Street lamp", th: "เสาไฟถนน" },
    category: "outdoor",
    search: ["light", "lantern", "flowers", "ไฟ", "ถนน"],
    size: [46, 91, 14],
    solid: true,
    blocks: [12, 12],
    light: { radiusM: 4, colour: rgb("#ffdf9a") },
    build: () => streetLamp(colour),
  })),
  ...inFinishes([CORAL, MUSTARD, TEAL], ({ colour }) => ({
    model: "fire-hydrant",
    name: { en: "Fire hydrant", th: "หัวจ่ายน้ำดับเพลิง" },
    category: "outdoor",
    search: ["water", "street", "ดับเพลิง", "ถนน"],
    size: [22, 30, 18],
    solid: true,
    build: () => fireHydrant(colour),
  })),
  ...inFinishes([TEAL, CORAL, NAVY, PLUM], ({ colour }) => ({
    model: "parcel-locker",
    name: { en: "Parcel locker", th: "ตู้รับพัสดุ" },
    category: "outdoor",
    search: ["package", "delivery", "post", "พัสดุ", "ส่งของ"],
    size: [72, 67, 26],
    solid: true,
    build: () => parcelLocker(colour),
  })),
  ...inFinishes(BRIGHT, ({ colour }) => ({
    model: "bicycle",
    name: { en: "Bicycle", th: "จักรยาน" },
    category: "outdoor",
    search: ["bike", "cycle", ...VEHICLE_WORDS],
    size: [66, 45, 18],
    solid: true,
    build: () => bicycle(colour),
  })),
  single({
    model: "bike-rack",
    name: { en: "Bicycle rack", th: "ที่จอดจักรยาน" },
    category: "outdoor",
    search: ["bike", "parking", "จักรยาน", "ที่จอด"],
    size: [84, 48, 10],
    solid: true,
    build: bikeRack,
  }),
  ...inFinishes([TEAL, ROSE, MUSTARD, PLUM], ({ colour }) => ({
    model: "flower-cart",
    name: { en: "Flower cart", th: "รถเข็นขายดอกไม้" },
    category: "outdoor",
    search: ["flowers", "shop", "stall", "ดอกไม้", "ร้าน"],
    size: [74, 78, 38],
    solid: true,
    build: () => flowerCart(colour),
  })),
  ...inFinishes([TEAL, CORAL, NAVY], ({ colour }) => ({
    model: "kiosk",
    name: { en: "Coffee kiosk", th: "ซุ้มขายกาแฟ" },
    category: "outdoor",
    search: ["shop", "coffee", "stall", "news", "กาแฟ", "ร้านค้า"],
    size: [72, 85, 58],
    solid: true,
    light: { radiusM: 2, colour: rgb("#ffdf9a") },
    build: () => kiosk(colour),
  })),
  ...inFinishes([TEAL, NAVY, MUSTARD], ({ colour }) => ({
    model: "bus-stop",
    name: { en: "Bus stop", th: "ป้ายรถเมล์" },
    category: "outdoor",
    search: ["bus", "shelter", "transport", "รถเมล์", "ศาลารอรถ"],
    size: [112, 78, 38],
    solid: true,
    light: { radiusM: 2.4, colour: rgb("#ffe9b8") },
    build: () => busShelter(colour),
  })),
  ...inFinishes([TEAL, CORAL, MUSTARD, ROSE], ({ colour }) => ({
    model: "food-truck",
    name: { en: "Food truck", th: "รถขายอาหาร" },
    category: "outdoor",
    search: ["food", "shop", "snack", "อาหาร", ...VEHICLE_WORDS],
    size: [124, 91, 60],
    solid: true,
    light: { radiusM: 2.4, colour: rgb("#ffdf9a") },
    build: () => foodTruck(colour),
  })),
  ...inFinishes(
    [
      { ...TEAL, second: MUSTARD.colour }, { ...CORAL, second: NAVY.colour }, { ...NAVY, second: CORAL.colour },
      { ...PLUM, second: ROSE.colour },
    ],
    ({ colour, second }) => ({
      model: "tuk-tuk",
      name: { en: "Tuk-tuk", th: "รถตุ๊กตุ๊ก" },
      category: "outdoor",
      search: ["taxi", "thai", "ตุ๊กตุ๊ก", ...VEHICLE_WORDS],
      size: [86, 64, 44],
      solid: true,
      light: { radiusM: 1.6, colour: rgb("#ffdf9a") },
      build: () => tukTuk(colour, second),
    }),
  ),
];
