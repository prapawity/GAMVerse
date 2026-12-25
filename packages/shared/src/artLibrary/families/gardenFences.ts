import { ART_EFFECT, ArtGrid, type ArtPaint } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { inFinishes, single, type ArtFinish, type ArtModelDef } from "../artModelTypes.js";
import { CORAL, HONEY, INK, MUSTARD, OAK, PAPER, TEAL, WALNUT, WHITEWOOD, noise, rgb, tone, wood } from "../materials.js";
import { DEEP_GREEN, FRESH_GREEN, GREEN, dab, leafClump, paintFlower, trimmed } from "./gardenParts.js";
import { mushroomCap, petal, type Petal } from "./gardenBushes.js";

// Fences, walls and arches. Pieces join on their middle line: a straight piece runs from edge to edge,
// a corner leaves its middle to the right and toward the viewer.

const LENGTH = 64, SQUARE = 48, HALF = SQUARE / 2;
/** A corner blocks only the middle of its square, so that nobody bumps into the empty outer side. */
const CORNER_BLOCKS = [32, 32] as const;
const YELLOW = rgb("#ffd75e");

/** Puts one arm to the right and the same arm toward the viewer into a square piece. `arm` starts at the middle. */
function cornerOf(arm: ArtGrid, post: (grid: ArtGrid, x: number, z: number) => void): ArtGrid {
  const corner = new ArtGrid(SQUARE, arm.ny, SQUARE), off = HALF - Math.floor(arm.nz / 2);
  corner.add(arm.turned(3), off, 0, HALF).add(arm, HALF, 0, off);
  post(corner, HALF, HALF);
  return corner;
}

// ---------- white picket fence

const PICKET_STEP = 8, PICKET_DEPTH = 6;
function pickets(grid: ArtGrid, from: number, to: number, colour: Rgb): void {
  const shade = tone(colour, 0.88);
  grid.box(from, 6, 1, to - from, 3, 2, shade).box(from, 15, 1, to - from, 3, 2, shade);
  for (let x = from + 1; x + 6 <= to; x += PICKET_STEP) {
    const paint: ArtPaint = (px, y) => ((y === 7 || y === 16) && (px === x + 1 || px === x + 4) ? tone(colour, 0.7)
      : y < 2 ? tone(colour, 0.84)
      : px === x ? tone(colour, 1.15)
      : colour);
    grid.box(x, 0, 3, 6, 21, 2, paint).box(x + 1, 21, 3, 4, 2, 2, paint).box(x + 2, 23, 3, 2, 2, 2, paint);
  }
}
function picketPost(grid: ArtGrid, x: number, z: number, colour: Rgb): void {
  grid.box(x - 4, 0, z - 4, 8, 27, 8, (px, y) => (y === 23 ? tone(colour, 0.8) : px === x - 4 ? tone(colour, 1.12) : colour))
    .box(x - 5, 27, z - 5, 10, 2, 10, tone(colour, 1.1)).softBox(x - 3, 29, z - 3, 6, 5, 6, 2, colour);
}
const picketStraight = (colour: Rgb) => {
  const fence = new ArtGrid(LENGTH, 25, PICKET_DEPTH);
  pickets(fence, 0, LENGTH, colour);
  return fence;
};
const picketCorner = (colour: Rgb) => {
  const arm = new ArtGrid(HALF, 34, PICKET_DEPTH);
  pickets(arm, 0, HALF, colour);
  return cornerOf(arm, (grid, x, z) => picketPost(grid, x, z, colour));
};

const GATE_DEPTH = 52, WING_STEPS = 5;
/** An open gate: both wings are swung back at an angle. `board` draws one of the boards a wing is made of. */
function openGate(
  colour: Rgb,
  height: number,
  post: (grid: ArtGrid, x: number, z: number) => void,
  board: (grid: ArtGrid, x: number, z: number, k: number) => void,
): ArtGrid {
  const gate = new ArtGrid(LENGTH, height, GATE_DEPTH),
    middle = GATE_DEPTH / 2;
  for (let k = WING_STEPS - 1; k >= 0; k -= 1)
    for (const left of [true, false]) {
      const inward = 9 + k * 3;
      board(gate, left ? inward : LENGTH - inward - 5, middle - 5 - k * 4, k);
    }
  post(gate, 5, middle);
  post(gate, LENGTH - 5, middle);
  for (const x of [9, LENGTH - 11]) for (const y of [8, 17]) gate.box(x, y, middle - 3, 2, 2, 3, tone(colour, 0.5));
  return gate;
}
/** One picket of a gate wing with its piece of the two rails; the wing is higher in the middle of the gate. */
const picketBoard = (colour: Rgb) => (grid: ArtGrid, x: number, z: number, k: number) => {
  const top = 18 + k,
    shade = tone(colour, 0.88);
  grid
    .box(x, 6, z - 2, 5, 3, 2, shade)
    .box(x, 15, z - 2, 5, 3, 2, shade)
    .box(x, 1, z, 5, top, 2, (px) => (px === x ? tone(colour, 1.14) : colour))
    .box(x + 1, top + 1, z, 3, 2, 2, colour);
};
const plankBoard = (colour: Rgb) => (grid: ArtGrid, x: number, z: number, k: number) => {
  const dark = tone(colour, 0.8);
  grid
    .box(x, 2, z, 5, 20, 2, (px, y) => (px === x ? tone(colour, 1.12) : y % 8 === 3 ? tone(colour, 0.93) : colour))
    .box(x, 5, z + 2, 5, 3, 1, dark)
    .box(x, 16, z + 2, 5, 3, 1, dark)
    .box(x, 7 + k * 2, z + 2, 5, 3, 1, dark);
};

// ---------- wooden rail fence

function rails(grid: ArtGrid, from: number, to: number, colour: Rgb): void {
  for (const y of [7, 17]) {
    grid.box(from, y, 2, to - from, 4, 2, (x, py) =>
      py === y + 3 ? tone(colour, 1.12) : noise(x >> 3, y, 5) > 0.74 ? tone(colour, 0.88) : colour,
    );
  }
}
function railPost(grid: ArtGrid, x: number, z: number, colour: Rgb): void {
  const dark = tone(colour, 0.84);
  grid
    .box(x - 3, 0, z - 3, 6, 26, 6, (px, y) =>
      y < 2 ? tone(colour, 0.7) : y % 9 === 4 && px === x ? tone(colour, 0.7) : px === x - 3 ? colour : dark,
    )
    .box(x - 4, 26, z - 4, 8, 2, 8, tone(colour, 1.1))
    .box(x - 2, 28, z - 2, 4, 1, 4, colour);
}
/** Rails between posts, with bindweed climbing over one of them. */
function railStraight(colour: Rgb): ArtGrid {
  const fence = new ArtGrid(LENGTH, 32, 10), z = 5;
  const band = new ArtGrid(LENGTH, 32, 6);
  rails(band, 0, LENGTH, colour);
  fence.add(band, 0, 0, 2);
  for (const x of [16, 48]) railPost(fence, x, z, colour);
  for (const x of [15, 47]) for (const y of [9, 19]) fence.set(x, y, 7, INK).set(x + 2, y, 7, INK);
  bindweed(fence, 48, z);
  return trimmed(fence);
}
/** Leaves and white funnels wound around a post. */
function bindweed(grid: ArtGrid, x: number, z: number): void {
  for (const [dx, y, dz] of [
    [-2, 4, 3], [2, 14, 3], [-1, 24, 1],
  ] as const)
    leafClump(grid, x + dx, y, z + dz, 5.4, 4.6, 4, GREEN);
  for (const [dx, y] of [
    [-3, 6], [4, 15], [-2, 24],
  ] as const) {
    let front = grid.nz - 1;
    while (front > 0 && !grid.at(x + dx, y, front)) front -= 1;
    dab(grid, x + dx, y, front, 1.5, PAPER);
    grid.set(x + dx, y, front, YELLOW);
  }
}
const railCorner = (colour: Rgb) => {
  const arm = new ArtGrid(HALF, 29, 6);
  rails(arm, 0, HALF, colour);
  return cornerOf(arm, (grid, x, z) => railPost(grid, x, z, colour));
};
// ---------- woven bamboo fence

/** Upright bamboo tubes tied with black cord, the way temple and garden fences are made. */
/** Thick canes with clear joints, a dark gap between them and two dark ropes across. */
function tubes(grid: ArtGrid, from: number, to: number, height: number): void {
  const cane = rgb("#e6cf78"),
    green = rgb("#b5c862"),
    pitch = 8,
    joint = 10;
  for (let x = from; x < to; x += pitch) {
    const i = Math.floor(x / pitch),
      h = height - (i % 3) * 2,
      colour = i % 4 === 2 ? green : cane;
    grid.box(x, 0, 2, pitch, h - 2, 2, tone(cane, 0.5)).box(x, 0, 1, pitch - 1, h, 4, (_x, y, _z, u) => {
      const place = (y + i * 4) % joint;
      return y === h - 1
        ? tone(colour, u > 1 && u < 5 ? 0.6 : 1.2)
        : place === 0
          ? tone(colour, 0.6)
          : u < 2
            ? tone(colour, 1.18)
            : u > 4
              ? tone(colour, 0.82)
              : colour;
    });
  }
  for (const y of [7, 19]) for (const z of [0, 5]) grid.box(from, y, z, to - from, 3, 1, WALNUT.colour);
}
const bambooStraight = () => {
  const fence = new ArtGrid(LENGTH, 30, 6);
  tubes(fence, 0, LENGTH, 30);
  return fence;
};
const bambooCorner = () => {
  const arm = new ArtGrid(HALF, 32, 6);
  tubes(arm, 0, HALF, 30);
  return cornerOf(arm, (grid, x, z) => {
    grid.cylinder(x, 0, z, 3.4, 32, (_x, y) => (y === 31 ? rgb("#8a7a3c") : y % 11 === 5 ? rgb("#a8964c") : rgb("#dcc777")));
  });
};

// ---------- stone wall

const STONES = ["#cfc6d3", "#b9aec2", "#d9cdbf", "#c2b6b0", "#aaa0b5"].map(rgb), MORTAR = rgb("#857b90");
/** Rounded field stones in rows: `along` runs along the wall, `up` counts from the ground. */
export function fieldStone(along: number, up: number, seed = 0): Rgb {
  const row = Math.floor(up / 6),
    shifted = along + row * 5 + 300,
    wide = 9 + (row % 3) * 2,
    u = shifted % wide,
    v = up % 6,
    block = Math.floor(shifted / wide);
  const corner = (u === 0 || u === wide - 2) && (v === 0 || v === 4);
  if (u === wide - 1 || v === 5 || corner) return MORTAR;
  const colour = STONES[Math.floor(noise(block, row, seed) * STONES.length)]!;
  return v === 4 || u === 0 ? tone(colour, 1.14) : v === 0 ? tone(colour, 0.88) : colour;
}
const WALL_DEPTH = 14, WALL_HEIGHT = 26;
function stoneRun(grid: ArtGrid, from: number, to: number): void {
  grid.box(from, 0, 1, to - from, WALL_HEIGHT - 4, WALL_DEPTH - 2, (x, y) => fieldStone(x, y));
  // Cap stones, a little wider than the wall.
  grid.box(from, WALL_HEIGHT - 4, 0, to - from, 4, WALL_DEPTH, (x, y, z) => (x % 16 === 15 ? MORTAR
    : y === WALL_HEIGHT - 1 && z < WALL_DEPTH - 1 ? tone(STONES[(x >> 4) % 3]!, 1.1)
    : STONES[(x >> 4) % 3]!));
}
/** Quiet patches of moss, light in the middle. */
function mossOn(grid: ArtGrid, spots: readonly (readonly [x: number, y: number, z: number, r: number])[]): void {
  for (const [cx, cy, cz, r] of spots) grid.shape(cx - r * 2, cy - r, cz - r, r * 4, r * 2, r * 2, null, (x, y, z) => {
    if (!grid.at(x, y, z)) return null;
    const away = Math.hypot((x - cx) / 1.7, y - cy, z - cz) / r + (noise(x >> 2, y >> 2, z >> 2) - 0.5) * 0.5;
    return away > 0.8 ? null : away < 0.45 ? FRESH_GREEN[2] : FRESH_GREEN[1];
  });
}
function stoneStraight(): ArtGrid {
  const wall = new ArtGrid(LENGTH, 32, WALL_DEPTH + 4),
    run = new ArtGrid(LENGTH, WALL_HEIGHT, WALL_DEPTH);
  stoneRun(run, 0, LENGTH);
  mossOn(run, [
    [12, WALL_HEIGHT, 8, 5], [48, WALL_HEIGHT, 4, 4], [40, 2, 13, 5], [9, 5, 0, 5],
  ]);
  wall.add(run, 0, 0, 2);
  // Ivy that comes over the top and falls down on the front.
  for (const [x, y, z, r] of [
    [26, 27, 9, 5], [32, 26, 12, 5], [22, 22, 15, 4], [30, 19, 15, 4], [35, 13, 15, 3.4], [25, 14, 15, 3.4],
  ] as const) {
    leafClump(wall, x, y, z, r, r * 0.8, Math.min(r, 3.4), DEEP_GREEN);
  }
  return wall;
}
function stoneCorner(): ArtGrid {
  const arm = new ArtGrid(HALF, 36, WALL_DEPTH);
  stoneRun(arm, 0, HALF);
  return cornerOf(arm, (grid, x, z) => stonePillar(grid, x, z));
}
/** Square pillar with a flat cap and a stone ball. */
function stonePillar(grid: ArtGrid, x: number, z: number): void {
  grid.box(x - 8, 0, z - 8, 16, 26, 16, (px, y, pz) => fieldStone(px + pz + 3, y, 4))
    .box(x - 9, 26, z - 9, 18, 3, 18, (px, y) => (y === 28 ? tone(STONES[2]!, 1.12) : px === x ? MORTAR : STONES[2]!))
    .softBox(x - 4, 29, z - 4, 8, 7, 8, 3, STONES[0]!);
}
function stoneEnd(): ArtGrid {
  const end = new ArtGrid(SQUARE, 36, 18), run = new ArtGrid(SQUARE, WALL_HEIGHT, WALL_DEPTH), pillar = SQUARE - 9;
  stoneRun(run, 0, pillar - 4);
  end.add(run, 0, 0, 2);
  stonePillar(end, pillar, 9);
  mossOn(end, [[12, WALL_HEIGHT, 8, 4], [pillar + 5, 3, 16, 4]]);
  return trimmed(end);
}

// ---------- arches

/** A white lattice arch that one walks through, covered with climbing roses. */
function roseArch({ petal: colour, heart }: Petal): ArtGrid {
  const w = 72,
    d = 28,
    arch = new ArtGrid(w, 84, d),
    white = WHITEWOOD.colour,
    middle = w / 2,
    springs = 46,
    outer = 33;
  for (const x of [3, w - 7]) {
    for (const z of [2, d - 5])
      arch.box(x, 0, z, 4, springs, 3, (px, y) => (y < 2 ? tone(white, 0.8) : px === x ? tone(white, 1.1) : tone(white, 0.94)));
    for (let y = 14; y < springs; y += 14) arch.box(x + 1, y, 5, 2, 3, d - 10, white);
  }
  for (const [z, deep] of [
    [2, 3], [d - 5, 3],
  ] as const) {
    arch.shape(
      0,
      springs,
      z,
      w,
      38,
      deep,
      (u, v) => {
        const away = Math.hypot(u + 0.5 - middle, v);
        return away < outer && away > outer - 4;
      },
      white,
    );
  }
  for (let i = 0; i <= 6; i += 1) {
    const angle = (i / 6) * Math.PI;
    arch.box(
      middle + Math.cos(angle) * (outer - 2) - 1.5,
      springs + Math.sin(angle) * (outer - 2) - 1,
      4,
      3,
      2,
      d - 8,
      tone(white, 0.94),
    );
  }
  const climb: readonly (readonly [x: number, y: number, z: number, r: number])[] = [
    [8, 9, 14, 9], [8, 29, 14, 9], [9, 50, 14, 9], [22, 70, 14, 10], [50, 70, 14, 10], [63, 50, 14, 9], [64, 29, 14, 9],
    [64, 9, 14, 9],
  ];
  for (const [x, y, z, r] of climb) leafClump(arch, x, y, z, r, r * 0.86, r + 2, GREEN);
  for (const [x, y, z, r] of climb)
    for (const [dx, dy] of [
      [-0.4, 0.3], [0.45, -0.35],
    ] as const)
      for (const side of [1, -1]) {
        rosebud(arch, Math.round(x + dx * r), Math.round(y + dy * r), z, side, colour, heart);
      }
  // From above one looks down on the bow, so its leaves carry open roses too.
  for (const [x, z] of [
    [17, 9], [24, 17], [29, 8], [45, 10], [51, 18], [56, 9], [8, 15], [64, 15],
  ] as const) {
    paintFlower(arch, x, z, "rose", { petal: colour, heart });
  }
  return trimmed(arch);
}
/** Finds the leaves from the front (1) or the back (-1) and paints one open rose there. */
function rosebud(grid: ArtGrid, x: number, y: number, middle: number, side: number, colour: Rgb, heart: Rgb): void {
  for (let z = side > 0 ? grid.nz - 1 : 0; side > 0 ? z > middle - 4 : z < middle + 4; z -= side) {
    if (!grid.at(x, y, z)) continue;
    dab(grid, x, y, z, 2.6, colour);
    dab(grid, x, y, z, 1, tone(colour, 0.74));
    grid.set(x, y, z, heart);
    return;
  }
}

/** Pergola: heavy beams on six posts, open to the sky, with wisteria hanging between them. */
function pergola(colour: Rgb): ArtGrid {
  const w = 104,
    d = 72,
    top = 66,
    pergolaGrid = new ArtGrid(w, 78, d),
    dark = tone(colour, 0.86);
  for (const x of [8, 50, 92])
    for (const z of [6, d - 10]) {
      pergolaGrid
        .box(x - 1, 0, z - 1, 6, 3, 6, rgb("#c2b6b0"))
        .box(x, 3, z, 4, top - 3, 4, wood(dark, 5, "y"))
        .bar(x + 2, top - 10, z + 2, x + (x > 60 ? -7 : 11), top - 1, z + 2, 3, dark);
    }
  for (const z of [6, d - 10]) pergolaGrid.box(2, top, z, w - 4, 4, 4, wood(colour, 9));
  for (let x = 4; x < w - 4; x += 13)
    pergolaGrid.box(x, top + 4, 0, 3, 4, d, (px, y) => (y === top + 7 ? tone(colour, 1.12) : px === x ? colour : dark));
  // The vine lies flat along the slats and the beam.
  for (const [x, z, rx, rz] of [
    [16, 9, 13, 6], [7, 25, 6, 12], [44, 7, 9, 5], [88, 63, 13, 6], [97, 47, 6, 12], [62, 66, 9, 5],
  ] as const) {
    leafClump(pergolaGrid, x, top + 7, z, rx, 2.4, rz, GREEN);
  }
  for (const [x, z, long] of [
    [10, 14, 24], [21, 12, 18], [6, 34, 20], [44, 11, 20], [81, 68, 20], [93, 68, 26], [62, 69, 21], [97, 56, 18],
  ] as const) {
    wisteria(pergolaGrid, x, top + 6, z, long);
  }
  return trimmed(pergolaGrid);
}
/** One hanging cluster of wisteria: broad on top, one cube wide at its end, light on the left and dark on the right. */
function wisteria(grid: ArtGrid, x: number, y: number, z: number, long: number): void {
  const [light, middle, dark] = [rgb("#cdb6f7"), rgb("#9b7ce0"), rgb("#7050bd")];
  let top = y;
  for (const [half, share] of [
    [3, 0.36], [2, 0.3], [1, 0.22], [0, 0.12],
  ] as const) {
    const high = Math.round(long * share);
    top -= high;
    grid.box(x - half, top, z - half, half * 2 + 1, high, half * 2 + 1, (px) =>
      px < x - half * 0.3 ? light : px > x + half * 0.4 ? dark : middle,
    );
  }
}

// ---------- signs and post

/**
 * One picture for each arrow: a leaf, a flower, a heart. The same signpost stands in many places, so it cannot name one of them,
 * and lines that look like words but cannot be read send people looking for glasses.
 */
const SIGN_PICTURES = [
  ["...##", ".####", "#####", "####.", "#.#.."],
  [".#.#.", "#####", ".#.#.", "#####", ".#.#."],
  [".#.#.", "#####", "#####", ".###.", "..#.."],
] as const;
const SIGN_PICTURE_CUBES = 5;

/** Signpost with three arrows, a hanging lamp and grass at its foot. */
function signpost(): ArtGrid {
  const post = new ArtGrid(50, 62, 14),
    x = 23;
  post
    .box(x, 0, 4, 5, 58, 5, wood(WALNUT.colour, 3, "y"))
    .box(x - 1, 58, 3, 7, 2, 7, tone(WALNUT.colour, 1.15))
    .box(x + 1, 60, 5, 3, 2, 3, WALNUT.colour);
  const boards: readonly [y: number, way: 1 | -1, colour: Rgb, length: number][] = [
    [46, 1, TEAL.colour, 36], [35, -1, CORAL.colour, 34], [24, 1, MUSTARD.colour, 30],
  ];
  for (const [at, [y, way, colour, length]] of boards.entries()) {
    const left = way > 0 ? x - 7 : x + 12 - length;
    // On the half that reaches out, clear of the nails and of the tip.
    const picture = SIGN_PICTURES[at]!, pictureFrom = way > 0 ? length - 14 : 9;
    for (let u = 0; u < length; u += 1) {
      // The last cubes narrow to an arrow head.
      const fromTip = way > 0 ? length - 1 - u : u,
        cut = Math.max(0, 4 - fromTip);
      post.box(left + u, y + cut, 9, 1, 9 - cut * 2, 3, (_x, py, z) =>
        z === 11 && picture[y + 1 + SIGN_PICTURE_CUBES - py]?.[u - pictureFrom] === "#"
          ? PAPER
          : py === y + 8 - cut
            ? tone(colour, 1.15)
            : colour,
      );
    }
    post.set(x + 1, y + 7, 12, INK).set(x + 3, y + 7, 12, INK);
  }
  leafClump(post, x - 2, 2, 8, 6, 4, 4, FRESH_GREEN);
  leafClump(post, x + 7, 1, 7, 4, 3, 4, GREEN);
  return trimmed(post);
}
/** Letter box on a post: a round-topped front with a dark slot, a letter that looks out, and the flag up on its side. */
function mailbox(colour: Rgb): ArtGrid {
  const box = new ArtGrid(32, 52, 22),
    c = 13,
    wide = 20,
    dark = tone(colour, 0.74);
  box.box(c - 2, 0, 9, 5, 26, 5, wood(WALNUT.colour, 30, "y")).box(c - 6, 24, 4, 13, 3, 14, WALNUT.colour);
  const arch = (grow: number) => (u: number, v: number) => v < 12 || Math.hypot(u + 0.5 - wide / 2, v - 11) < wide / 2 + grow;
  box
    .shape(c - 10, 27, 2, wide, 22, 16, arch(0), (_x, y) => (y === 27 ? dark : colour))
    .shape(c - 10, 27, 18, wide, 22, 2, arch(0), (_x, _y, _z, u, v) =>
      v < 2 || u < 2 || u > wide - 3 || Math.hypot(u + 0.5 - wide / 2, Math.max(0, v - 11)) > wide / 2 - 2
        ? dark
        : tone(colour, 1.16),
    );
  box
    .box(c - 6, 38, 19, 13, 4, 1, INK)
    .box(c - 4, 34, 19, 9, 7, 2, PAPER)
    .box(c + 2, 36, 20, 2, 2, 1, CORAL.colour);
  box.box(c + 10, 32, 9, 2, 16, 3, PAPER).box(c + 10, 42, 9, 8, 7, 3, MUSTARD.colour);
  leafClump(box, c - 4, 2, 14, 6, 4, 5, GREEN);
  return trimmed(box);
}

// ---------- small garden lights

const LIGHT = rgb("#ffe9a8"), LIGHT_DEEP = rgb("#ffc95e");
/** Old iron lantern on a post with a basket of flowers on its arm. */
function lanternPost(): ArtGrid {
  const post = new ArtGrid(42, 80, 18),
    x = 14,
    z = 9;
  post
    .cylinder(x, 0, z, 6, 3, INK)
    .cylinder(x, 3, z, 4, 3, tone(INK, 1.3))
    .cylinder(x, 6, z, 2, 46, INK)
    .cylinder(x, 50, z, 4, 2, INK);
  lanternHead(post, x, 52, z);
  post
    .box(x, 44, z - 1, 18, 2, 2, INK)
    .bar(x + 1, 36, z, x + 9, 43, z, 2, INK)
    .box(31, 38, z - 1, 2, 6, 2, INK);
  post.cylinder(32, 28, z, 5, 5, rgb("#c98d4f"), 0, 6.4);
  leafClump(post, 32, 35, z, 8, 4, 7, GREEN);
  for (const [dx, dz, look] of [
    [-3, -1, 0], [2, 2, 1], [3, -4, 0],
  ] as const) {
    paintFlower(post, 32 + dx, z + dz, "small", { petal: rgb(look ? "#fff9f0" : "#ff7fae"), heart: YELLOW });
  }
  return trimmed(post);
}
/** Big glass box in a dark frame below a small pointed roof. */
function lanternHead(grid: ArtGrid, x: number, y: number, z: number): void {
  const half = 6,
    high = 14;
  grid
    .box(x - half, y, z - half, half * 2, 2, half * 2, INK)
    .box(x - half + 1, y + 2, z - half + 1, half * 2 - 2, high, half * 2 - 2, LIGHT, ART_EFFECT.glow);
  for (const dx of [-half, half - 2]) for (const dz of [-half, half - 2]) grid.box(x + dx, y + 2, z + dz, 2, high, 2, INK);
  grid
    .box(x - half - 1, y + high + 2, z - half - 1, half * 2 + 2, 2, half * 2 + 2, INK)
    .box(x - 4, y + high + 4, z - 4, 8, 2, 8, tone(INK, 1.3))
    .box(x - 2, y + high + 6, z - 2, 4, 3, 4, MUSTARD.colour);
}
/** Low path light shaped like a toadstool: the whole stem shines below the dotted cap. */
function pathLight(cap: Rgb): ArtGrid {
  const lamp = new ArtGrid(24, 24, 22),
    c = 11,
    high = 21,
    radius = 9.4;
  mushroomCap(lamp, c, c, high, radius, cap);
  lamp
    .cylinder(c, 2, c, radius * 0.34, high - 7, LIGHT, ART_EFFECT.glow)
    .cylinder(c, 5, c, radius * 0.34, 3, LIGHT_DEEP, ART_EFFECT.glow)
    .cylinder(c, 0, c, 6, 2, INK);
  return trimmed(lamp);
}
/** Japanese stone lantern: broad foot, thin column, a box with large lit windows and a wide roof with turned-up corners. */
function stoneLantern(): ArtGrid {
  const lantern = new ArtGrid(30, 64, 30),
    c = 15,
    grey = STONES[1]!,
    light = tone(STONES[0]!, 1.08),
    dark = tone(grey, 0.8);
  const block = (half: number, y: number, high: number, colour: Rgb, round = 3) =>
    lantern.roundTop(c - half, y, c - half, half * 2, high, half * 2, round, colour);
  block(12, 0, 5, grey, 5);
  block(8, 5, 2, light);
  block(4, 7, 14, grey, 2);
  block(4, 13, 2, dark, 2);
  block(9, 21, 4, light);
  block(8, 25, 16, grey, 0);
  for (const [x, z, w, d] of [
    [c - 6, c + 7, 12, 1], [c - 6, c - 8, 12, 1], [c - 8, c - 6, 1, 12], [c + 7, c - 6, 1, 12],
  ] as const) {
    lantern.box(
      x,
      27,
      z,
      w,
      12,
      d,
      (_x, y, _z, u, _v, t) => (y === 33 || Math.abs((w > 1 ? u : t) - 5.5) < 1 ? dark : LIGHT),
      ART_EFFECT.glow,
    );
  }
  block(11, 41, 3, dark, 2);
  block(9, 44, 2, grey);
  block(6, 46, 3, light);
  block(3, 49, 4, grey, 2);
  for (const dx of [-12, 9]) for (const dz of [-12, 9]) lantern.box(c + dx, 42, c + dz, 3, 4, 3, light);
  leafClump(lantern, 6, 4, 24, 6, 4, 4, FRESH_GREEN);
  return trimmed(lantern);
}

/** Two poles with bulbs on two hanging wires between them; pieces placed side by side make a long chain. */
function stringLights(colours: readonly Rgb[]): ArtGrid {
  const w = 100,
    lights = new ArtGrid(w, 72, 14),
    z = 7;
  for (const x of [6, w - 7]) {
    lights
      .cylinder(x + 0.5, 0, z, 5.6, 5, (px, y) =>
        y === 4 ? rgb("#5a3b2e") : (px + y) % 4 ? TEAL.colour : tone(TEAL.colour, 0.86),
      )
      .cylinder(x + 0.5, 4, z, 1.8, 65, wood(HONEY.colour, 4, "y"))
      .cylinder(x + 0.5, 69, z, 2.6, 2, tone(HONEY.colour, 1.2));
    leafClump(lights, x, 6, z, 4.6, 3, 4.6, GREEN);
  }
  for (const [y0, sag, dz, shift] of [
    [66, 17, -2, 0], [59, 13, 2, 6],
  ] as const)
    for (let x = 7; x < w - 7; x += 1) {
      const q = (x - 7) / (w - 14),
        y = Math.round(y0 - sag * 4 * q * (1 - q));
      lights.set(x, y, z + dz, INK);
      if ((x + shift) % 12 === 6) {
        lights
          .box(x - 1, y - 2, z + dz - 1, 3, 2, 3, INK)
          .softBox(x - 2, y - 7, z + dz - 2, 5, 5, 5, 2, colours[Math.floor(x / 12) % colours.length]!, ART_EFFECT.glow);
      }
    }
  return trimmed(lights);
}

const FENCE_WORDS = ["fence", "border", "join", "รั้ว"],
  WALL_WORDS = ["wall", "stone", "join", "กำแพง", "หิน"],
  LIGHT_WORDS = ["lamp", "light", "โคม", "ไฟ"];
const PAINTED: readonly (ArtFinish & { colour: Rgb })[] = [WHITEWOOD, { ...TEAL }, { ...CORAL }, OAK, WALNUT];
const RAIL_WOODS = [HONEY, OAK, WALNUT, WHITEWOOD] as const;
const ROSE_COLOURS = [
  petal("pink", "pink", "ชมพู", rgb("#ff92bb"), YELLOW), petal("red", "red", "แดง", rgb("#ee4760"), YELLOW),
  petal("white", "white", "ขาว", rgb("#fff9f0"), YELLOW), petal("yellow", "yellow", "เหลือง", rgb("#ffd257"), rgb("#e58a2e")),
] as const;
const WARM = { radiusM: 3, colour: rgb("#ffd98a") };

export const FENCE_MODELS: readonly ArtModelDef[] = [
  ...inFinishes(PAINTED, ({ colour }) => ({
    model: "fence-picket-straight",
    name: { en: "Picket fence, straight", th: "รั้วไม้ระแนง แนวตรง" },
    category: "garden",
    search: FENCE_WORDS,
    size: [64, 25, 6],
    solid: true,
    build: () => picketStraight(colour),
  })),
  ...inFinishes(PAINTED, ({ colour }) => ({
    model: "fence-picket-corner",
    name: { en: "Picket fence, corner", th: "รั้วไม้ระแนง หัวมุม" },
    category: "garden",
    search: FENCE_WORDS,
    size: [SQUARE, 34, SQUARE],
    blocks: CORNER_BLOCKS,
    solid: true,
    build: () => picketCorner(colour),
  })),
  ...inFinishes(PAINTED, ({ colour }) => ({
    model: "fence-picket-gate",
    name: { en: "Picket fence, open gate", th: "ประตูรั้วไม้ระแนงเปิดอยู่" },
    category: "garden",
    search: [...FENCE_WORDS, "gate", "ประตู"],
    size: [64, 34, 52],
    build: () => openGate(colour, 34, (grid, x, z) => picketPost(grid, x, z, colour), picketBoard(colour)),
  })),
  ...inFinishes(RAIL_WOODS, ({ colour }) => ({
    model: "fence-rail-straight",
    name: { en: "Wooden fence, straight", th: "รั้วไม้ แนวตรง" },
    category: "garden",
    search: FENCE_WORDS,
    size: [64, 29, 10],
    solid: true,
    build: () => railStraight(colour),
  })),
  ...inFinishes(RAIL_WOODS, ({ colour }) => ({
    model: "fence-rail-corner",
    name: { en: "Wooden fence, corner", th: "รั้วไม้ หัวมุม" },
    category: "garden",
    search: FENCE_WORDS,
    size: [SQUARE, 29, SQUARE],
    blocks: CORNER_BLOCKS,
    solid: true,
    build: () => railCorner(colour),
  })),
  ...inFinishes(RAIL_WOODS, ({ colour }) => ({
    model: "fence-rail-gate",
    name: { en: "Wooden fence, open gate", th: "ประตูรั้วไม้เปิดอยู่" },
    category: "garden",
    search: [...FENCE_WORDS, "gate", "ประตู"],
    size: [64, 29, 52],
    build: () => openGate(colour, 29, (grid, x, z) => railPost(grid, x, z, colour), plankBoard(colour)),
  })),
  single({
    model: "fence-bamboo-straight",
    name: { en: "Bamboo fence, straight", th: "รั้วไม้ไผ่ แนวตรง" },
    category: "garden",
    search: [...FENCE_WORDS, "bamboo", "ไผ่"],
    size: [64, 30, 6],
    solid: true,
    build: bambooStraight,
  }),
  single({
    model: "fence-bamboo-corner",
    name: { en: "Bamboo fence, corner", th: "รั้วไม้ไผ่ หัวมุม" },
    category: "garden",
    search: [...FENCE_WORDS, "bamboo", "ไผ่"],
    size: [SQUARE, 32, SQUARE],
    blocks: CORNER_BLOCKS,
    solid: true,
    build: bambooCorner,
  }),
  single({
    model: "stone-wall-straight",
    name: { en: "Stone wall with ivy", th: "กำแพงหินมีไม้เลื้อย" },
    category: "garden",
    search: WALL_WORDS,
    size: [64, 31, 18],
    solid: true,
    build: () => trimmed(stoneStraight()),
  }),
  single({
    model: "stone-wall-corner",
    name: { en: "Stone wall, corner", th: "กำแพงหิน หัวมุม" },
    category: "garden",
    search: WALL_WORDS,
    size: [SQUARE, 36, SQUARE],
    blocks: CORNER_BLOCKS,
    solid: true,
    build: stoneCorner,
  }),
  single({
    model: "stone-wall-end",
    name: { en: "Stone wall, end pillar", th: "กำแพงหิน เสาปลาย" },
    category: "garden",
    search: WALL_WORDS,
    size: [SQUARE, 36, 18],
    solid: true,
    build: stoneEnd,
  }),
  ...inFinishes(ROSE_COLOURS, (look) => ({
    model: "rose-arch",
    name: { en: "Rose arch", th: "ซุ้มกุหลาบเลื้อย" },
    category: "garden",
    search: ["arch", "gate", "roses", "wedding", "ซุ้มประตู", "กุหลาบ"],
    size: [72, 79, 24],
    build: () => roseArch(look),
  })),
  ...inFinishes([HONEY, WALNUT, WHITEWOOD], ({ colour }) => ({
    model: "pergola",
    name: { en: "Pergola with wisteria", th: "ซุ้มระแนงดอกวิสทีเรีย" },
    category: "garden",
    search: ["arbour", "beams", "purple", "ซุ้ม", "ศาลา"],
    size: [102, 76, 72],
    build: () => pergola(colour),
  })),
  single({
    model: "signpost",
    name: { en: "Signpost", th: "ป้ายบอกทาง" },
    category: "outdoor",
    search: ["sign", "direction", "arrow", "ป้าย"],
    size: [50, 62, 12],
    solid: true,
    blocks: [12, 10],
    build: signpost,
  }),
  ...inFinishes([CORAL, TEAL, MUSTARD, WHITEWOOD], ({ colour }) => ({
    model: "mailbox",
    name: { en: "Mailbox", th: "ตู้จดหมาย" },
    category: "outdoor",
    search: ["letter", "post", "จดหมาย"],
    size: [30, 49, 20],
    solid: true,
    blocks: [18, 14],
    build: () => mailbox(colour),
  })),
  single({
    model: "lantern-post",
    name: { en: "Lantern post with flowers", th: "เสาโคมไฟแขวนดอกไม้" },
    category: "outdoor",
    search: LIGHT_WORDS,
    size: [36, 75, 14],
    solid: true,
    blocks: [26, 12],
    light: { radiusM: 3.5, colour: WARM.colour },
    build: lanternPost,
  }),
  ...inFinishes([CORAL, TEAL, MUSTARD], ({ colour }) => ({
    model: "path-light",
    name: { en: "Mushroom path light", th: "โคมไฟทางเดินรูปเห็ด" },
    category: "outdoor",
    search: [...LIGHT_WORDS, "toadstool", "เห็ด"],
    size: [20, 21, 16],
    light: { radiusM: 1.8, colour: WARM.colour },
    build: () => pathLight(colour),
  })),
  single({
    model: "stone-lantern",
    name: { en: "Stone lantern", th: "โคมไฟหินญี่ปุ่น" },
    category: "garden",
    search: [...LIGHT_WORDS, "japanese", "zen", "ญี่ปุ่น", "หิน"],
    size: [30, 53, 26],
    solid: true,
    blocks: [24, 24],
    light: { radiusM: 2, colour: WARM.colour },
    build: stoneLantern,
  }),
  ...inFinishes(
    [
      { id: "warm", name: { en: "warm white", th: "ขาวนวล" }, swatch: LIGHT, colours: [LIGHT, rgb("#ffdf8a")] },
      {
        id: "party",
        name: { en: "party colours", th: "หลากสี" },
        swatch: rgb("#ff92bb"),
        colours: [rgb("#ff9ab8"), rgb("#ffe08a"), rgb("#9be0c6"), rgb("#a9c4ff")],
      },
    ],
    ({ colours }) => ({
      model: "string-lights",
      name: { en: "String lights on poles", th: "ไฟประดับระหว่างเสา" },
      category: "outdoor",
      search: [...LIGHT_WORDS, "party", "งานเลี้ยง"],
      size: [98, 71, 12],
      light: { radiusM: 3, colour: WARM.colour },
      build: () => stringLights(colours),
    }),
  ),
];
