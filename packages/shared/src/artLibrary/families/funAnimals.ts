import { ArtGrid } from "../../voxelArt/artGrid.js";
import type { Rgb } from "../../voxelArt/artColour.js";
import { HONEY, INK, LEAVES, METAL, WALNUT, rgb, tone, wood } from "../materials.js";
import { CHERRY, SNOW, STRAW, WATER, swatch, type Swatch } from "./funParts.js";

// Cats, dogs, a parrot and small forest animals. All are made of round parts, as deep as they are wide, so that each of
// them can be recognised from all four sides. Faces are painted on the round head: big eyes, a pale muzzle, a clear nose.

/** The light that people have too: soft rims, no hard steps on round bodies. */
const ANIMAL_LIGHT = 0.97;
export const animalGrid = (nx: number, ny: number, nz: number) => new ArtGrid(nx, ny, nz, ANIMAL_LIGHT);
export const NOSE = rgb("#ff8fa3"),
  PUPIL = rgb("#2d2140"),
  BLUSH = rgb("#ffb3b8");

export type Place = readonly [x: number, y: number, z: number];
export type Radii = readonly [rx: number, ry: number, rz: number];
/** Colour of a round part, asked with the distance from its middle. */
export type Skin = (dx: number, dy: number, dz: number) => Rgb;
type Mood = "awake" | "asleep";
/** `lid` is the line of a closed eye: light on dark fur. */
type EyeShape = { apart: number; up: number; size?: number; iris?: Rgb | undefined; lid?: Rgb | undefined };

/**
 * Eyes are upright and flat, one cube deep. What fills the gap to the round head behind them has the colour of the head:
 * painted on the round head they would be bent and look angry.
 */
function flatEyes(
  grid: ArtGrid,
  [x, y, z]: Place,
  [rx, ry, rz]: Radii,
  skin: Skin,
  { apart, up, w, h }: { apart: number; up: number; w: number; h: number },
  look: (fromOuter: number, v: number) => Rgb | undefined,
): void {
  // In front of the lower edge, where the head stands out most, so that no part of the eye sinks into it.
  const surface = (dx: number, dy: number) => z + rz * Math.sqrt(Math.max(0, 1 - (dx / rx) ** 2 - (dy / ry) ** 2)),
    front = Math.round(surface(apart - w / 2, Math.max(0, up - h / 2))),
    back = Math.floor(surface(apart + w / 2, up)) - 1;
  for (const side of [-1, 1])
    grid.box(
      Math.round(x + side * apart - w / 2),
      Math.round(y + up - h / 2),
      back,
      w,
      h,
      front - back,
      (px, _y, _z, u, v, t) => {
        const behind = skin(px + 0.5 - x, up, rz * 0.6);
        return t < front - back - 1 ? behind : (look(side < 0 ? u : w - 1 - u, v) ?? behind);
      },
    );
}
/** Open eyes have a small spark at the top of their outer side: that looks kind. */
function openEyes(grid: ArtGrid, at: Place, radii: Radii, skin: Skin, { apart, up, iris, size = 1 }: EyeShape): void {
  const w = Math.round(3 * size),
    h = Math.round(4 * size);
  flatEyes(grid, at, radii, skin, { apart, up, w, h }, (outer, v) => {
    if (w > 4 ? outer > 0 && outer < 3 && v > h - 4 && v < h - 1 : outer === 0 && v === h - 1) return SNOW;
    return iris && (outer < 1 || outer >= w - 1) ? iris : PUPIL;
  });
}
/** Closed eyes are two bows that hang down in the middle. */
function closedEyes(grid: ArtGrid, at: Place, radii: Radii, skin: Skin, { apart, up, lid = PUPIL }: EyeShape): void {
  flatEyes(grid, at, radii, skin, { apart, up, w: 5, h: 2 }, (outer, v) =>
    v === 0 || outer === 0 || outer === 4 ? lid : undefined,
  );
}

/** A round part whose colour follows from the distance to its middle. */
export function round(grid: ArtGrid, [x, y, z]: Place, [rx, ry, rz]: Radii, skin: Skin | Rgb): ArtGrid {
  return grid.ball(
    x,
    y,
    z,
    rx,
    ry,
    rz,
    typeof skin === "number" ? skin : (px, py, pz) => skin(px + 0.5 - x, py + 0.5 - y, pz + 0.5 - z),
  );
}
export function head(grid: ArtGrid, at: Place, radii: Radii, skin: Skin, mood: Mood, eye: EyeShape): ArtGrid {
  round(grid, at, radii, skin);
  (mood === "awake" ? openEyes : closedEyes)(grid, at, radii, skin, eye);
  return grid;
}
/** Two pointed ears with a pink inside. They stand at the back of the head, where they rise above it. */
function pointedEars(grid: ArtGrid, [x, y, z]: Place, apart: number, size: number, colour: Rgb, inside = NOSE): void {
  for (const side of [-1, 1]) {
    const left = Math.round(x + side * apart - size / 2);
    grid.shape(
      left,
      Math.round(y),
      Math.round(z),
      size,
      size + 2,
      4,
      (u, v) => Math.abs(u + 0.5 - size / 2) < (size / 2) * (1.15 - v / (size + 2)),
      (_x, _y, _z, u, v, t) => (t === 3 && v < size - 1 && Math.abs(u + 0.5 - size / 2) < size / 4 ? inside : colour),
    );
  }
}
/** Round parts in a row from one place to another: legs, tails. The last ones take the colour of the tip. */
function limb(grid: ArtGrid, places: readonly Place[], radius: number, colour: Rgb, tipColour = colour): void {
  places.slice(1).forEach((to, i) => {
    const from = places[i]!,
      steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / radius);
    for (let s = 0; s <= steps; s += 1) {
      const at = [0, 1, 2].map((axis) => from[axis]! + ((to[axis]! - from[axis]!) * s) / steps) as unknown as Place;
      round(grid, at, [radius, radius, radius], i === places.length - 2 && s > steps * 0.4 ? tipColour : colour);
    }
  });
}

// ---- cats

/** `nose` also colours the inside of the ears; without it both are pink. `line` is for closed eyes and mouth. */
export type Coat = Swatch & {
  dark: Rgb;
  belly: Rgb;
  marks: "stripes" | "patches" | "points" | "bib" | "plain";
  nose?: Rgb;
  line?: Rgb;
};
export const coat = (base: Swatch, dark: string, belly: string, marks: Coat["marks"]): Coat => ({
  ...base,
  dark: rgb(dark),
  belly: rgb(belly),
  marks,
});
export const CAT_COATS: readonly Coat[] = [
  coat(swatch("ginger", "ginger", "ส้ม", "#f5a653"), "#d2702c", "#fff1dc", "stripes"),
  coat(swatch("grey", "grey tabby", "เทาลาย", "#aab2c8"), "#737c9c", "#f4f5fa", "stripes"),
  coat(swatch("tuxedo", "black and white", "ดำขาว", "#574d6b"), "#463d59", "#fbf7ee", "bib"),
  coat(swatch("siamese", "Siamese", "วิเชียรมาศ", "#f5e6cd"), "#7c5a4f", "#fff6e6", "points"),
  coat(swatch("calico", "calico", "สามสี", "#fff4e4"), "#5e4a5a", "#fffaf0", "patches"),
];
const CALICO_ORANGE = rgb("#f0a04e");

const isDark = (c: Coat) => c.id === "tuxedo" || c.id === "collie" || c.id === "brown";
const irisOf = (c: Coat) => (c.marks === "points" ? rgb("#58b7ff") : c.id === "tuxedo" ? rgb("#ffd257") : undefined);
const lidOf = (c: Coat) => c.line ?? (isDark(c) ? c.belly : undefined);

/** Fur of a body: three or four broad stripes over the back, or two large patches. */
const bodySkin =
  (c: Coat, along: "x" | "z" = "z"): Skin =>
  (dx, dy, dz) => {
    const place = along === "x" ? dx : dz;
    if (c.marks === "stripes") return dy > 0 && Math.abs(((place + 40) % 6) - 1.5) < 1.5 ? c.dark : c.colour;
    if (c.marks === "patches") return dx > 1.5 && dy > -2 ? CALICO_ORANGE : dx < -4 && dy > 1 ? c.dark : c.colour;
    return c.colour;
  };
const headSkin =
  (c: Coat): Skin =>
  (dx, dy, dz) => {
    const side = Math.abs(dx);
    if (c.marks === "stripes") return dy > 2.6 && (side < 1.1 || Math.abs(side - 4) < 1.1) ? c.dark : c.colour;
    if (c.marks === "points") return dz > 1 && Math.hypot(dx / 1.2, dy + 1) < 5 ? c.dark : c.colour;
    if (c.marks === "patches") return dx > 1 && dy > 0.5 ? CALICO_ORANGE : dx < -2 && dy > 2 ? c.dark : c.colour;
    return c.marks === "bib" && side < 1.6 && dy > -1 && dz > 2 ? c.belly : c.colour;
  };
const endOf = (c: Coat): Rgb => (c.marks === "plain" ? tone(c.colour, 0.86) : c.dark);
const pawOf = (c: Coat): Rgb => (c.marks === "points" ? c.dark : c.belly);

const CAT_HEAD: Radii = [9, 6.4, 7.4];
/** A cat's head around `at`, looking forward: pointed ears, big eyes, pale muzzle, pink nose, a smile. */
export function catHead(grid: ArtGrid, at: Place, c: Coat, mood: Mood): ArtGrid {
  const [x, y, z] = at,
    front = z + CAT_HEAD[2],
    muzzle = c.marks === "points" ? tone(c.dark, 1.25) : c.belly;
  pointedEars(
    grid,
    [x, y + 3, z - 4],
    5.4,
    6,
    c.marks === "patches" ? CALICO_ORANGE : c.marks === "points" ? c.dark : tone(c.colour, 0.92),
    c.nose,
  );
  head(grid, at, CAT_HEAD, headSkin(c), mood, { apart: 4.6, up: 1.4, iris: irisOf(c), lid: lidOf(c) });
  round(grid, [x, y - 2.4, front - 1.2], [4.4, 2.6, 2.8], muzzle);
  return grid
    .box(x - 1, y - 2, front, 2, 2, 2, c.nose ?? NOSE)
    .box(x - 2, y - 4, front, 1, 1, 1, c.line ?? PUPIL)
    .box(x + 1, y - 4, front, 1, 1, 1, c.line ?? PUPIL);
}

export const CAT_SITTING_SIZE = [24, 29, 23] as const;
export function catSitting(c: Coat, mood: Mood = "awake"): ArtGrid {
  const grid = animalGrid(...CAT_SITTING_SIZE),
    cx = 11;
  // The tail lies around the right side with its tip turned up.
  limb(
    grid,
    [[15, 2, 5], [20, 2, 9], [21, 3, 14], [20, 7, 15]],
    2.2,
    c.colour,
    endOf(c),
  );
  round(grid, [cx, 6.5, 9], [7.4, 8.4, 7.4], bodySkin(c));
  round(grid, [cx, 7, 13.4], [4.4, 6, 3.6], pawOf({ ...c, marks: "plain" }));
  for (const side of [-1, 1]) round(grid, [cx + side * 3, 1.6, 17], [2.4, 2, 2.6], pawOf(c));
  return catHead(grid, [cx, 18, 12], c, mood);
}

export const CAT_SLEEPING_SIZE = [28, 18, 26] as const;
/** Curled up like a bun, the head on the front, the tail around it. */
export function catSleeping(c: Coat): ArtGrid {
  const grid = animalGrid(...CAT_SLEEPING_SIZE);
  round(grid, [15, 4, 11], [12, 7, 10], bodySkin(c, "x"));
  limb(
    grid,
    [[25, 2, 13], [23, 2, 19], [18, 2, 22], [13, 2, 22.6]],
    2.4,
    c.colour,
    endOf(c),
  );
  return catHead(grid, [9, 7, 16], c, "asleep");
}

export const CAT_STRETCHING_SIZE = [40, 30, 24] as const;
/** Chest low, back high: the best moment after a nap. */
export function catStretching(c: Coat): ArtGrid {
  const grid = animalGrid(...CAT_STRETCHING_SIZE),
    mid = 9,
    skin = bodySkin(c, "x");
  limb(
    grid,
    [[33, 15, mid], [37, 21, mid], [36, 28, mid]],
    2,
    c.colour,
    endOf(c),
  );
  for (const side of [-1, 1]) {
    limb(
      grid,
      [[31, 10, mid + side * 4], [32, 2, mid + side * 4]],
      2.4,
      c.colour,
      pawOf(c),
    );
    limb(
      grid,
      [[14, 3, mid + side * 5], [3, 2, mid + side * 5]],
      2.2,
      c.colour,
      pawOf(c),
    );
  }
  for (let i = 0; i <= 6; i += 1)
    round(grid, [14 + i * 2.7, 6 + i * i * 0.2, mid], [6, 5.4, 6], (dx, dy, dz) => skin(dx + i * 2.7, dy, dz));
  return catHead(grid, [11, 9, 13], c, "asleep");
}

// ---- dogs

export const DOG_COATS: readonly Coat[] = [
  coat(swatch("golden", "golden", "สีทอง", "#f0b45c"), "#c47a34", "#ffecc8", "plain"),
  coat(swatch("shiba", "red and cream", "น้ำตาลแดง", "#e8904a"), "#c2662c", "#fff0da", "bib"),
  coat(swatch("collie", "black and white", "ดำขาว", "#5f5678"), "#3f3853", "#fbf7ee", "bib"),
  coat(swatch("brown", "chocolate", "ช็อกโกแลต", "#a86d48"), "#6f412c", "#e3b48a", "plain"),
  coat(swatch("cream", "cream", "ครีม", "#f9ebd2"), "#d3ae7c", "#fffaf0", "plain"),
];
const DOG_HEAD: Radii = [8, 6.6, 7.4];
/** A dog's head around `at`: ears that hang down (pointed ones for the red dog), a long muzzle, a big nose, a tongue. */
function dogHead(grid: ArtGrid, at: Place, c: Coat, mood: Mood): ArtGrid {
  const [x, y, z] = at,
    front = z + DOG_HEAD[2];
  if (hasPointedEars(c)) pointedEars(grid, [x, y + 3, z - 4], 4.8, 6, c.dark);
  head(
    grid,
    at,
    DOG_HEAD,
    (dx, dy, dz) => (c.marks === "bib" && Math.abs(dx) < 1.6 && dy > 0 && dz > 0 ? c.belly : c.colour),
    mood,
    {
      apart: 4.6,
      up: 1,
      lid: lidOf(c),
    },
  );
  if (!hasPointedEars(c)) for (const side of [-1, 1]) round(grid, [x + side * 8, y - 0.5, z - 1], [2.6, 6, 4], c.dark);
  round(grid, [x, y - 2.4, front], [4.4, 3, 4], c.belly);
  if (mood === "awake") grid.box(x - 1, y - 7, front + 1, 3, 3, 3, rgb("#ff6f88"));
  return grid.softBox(x - 2, y - 1, front + 1, 4, 3, 3, 1, PUPIL).box(x - 1, y - 3, front + 3, 2, 2, 1, tone(PUPIL, 1.6));
}

/** Hanging ears end below the top of the head, pointed ones stand above it. */
const hasPointedEars = (c: Coat): boolean => c.id === "shiba";
export const dogSittingSize = (c: Coat) => [26, hasPointedEars(c) ? 31 : 27, 28] as const;
export function dogSitting(c: Coat): ArtGrid {
  const grid = animalGrid(...dogSittingSize(c)),
    cx = 13;
  limb(
    grid,
    [[19, 3, 4], [23, 6, 5], [24, 11, 6]],
    2,
    c.colour,
    c.belly,
  );
  round(grid, [cx, 7, 9], [8, 9, 8], c.colour);
  round(grid, [cx, 9, 13.4], [5, 6, 4], c.belly);
  for (const side of [-1, 1]) {
    round(grid, [cx + side * 7, 2.6, 12], [3, 3, 5], c.colour);
    limb(
      grid,
      [[cx + side * 3.4, 8, 16], [cx + side * 3.4, 2, 17]],
      2.2,
      c.colour,
      c.belly,
    );
  }
  return dogHead(grid, [cx, 20, 11], c, "awake");
}

export const dogSleepingSize = (c: Coat) => [40, hasPointedEars(c) ? 18 : 15, 27] as const;
/** Flat on its belly, the chin on its paws. */
export function dogSleeping(c: Coat): ArtGrid {
  const grid = animalGrid(...dogSleepingSize(c));
  round(grid, [25, 4.4, 10], [13, 7, 8.4], c.colour);
  round(grid, [31, 3, 14], [6, 5, 5], c.colour);
  limb(
    grid,
    [[37, 2, 9], [38, 2, 16], [35, 2, 20]],
    2,
    c.colour,
    c.belly,
  );
  for (const x of [5, 15])
    limb(
      grid,
      [[x, 2, 15], [x, 2, 23.6]],
      2.4,
      c.colour,
      c.belly,
    );
  return dogHead(grid, [10, 8.6, 12], c, "asleep");
}

export const dogStandingSize = (c: Coat) => [40, hasPointedEars(c) ? 33 : 29, 26] as const;
export function dogStanding(c: Coat): ArtGrid {
  const grid = animalGrid(...dogStandingSize(c)),
    mid = 9;
  limb(
    grid,
    [[5, 16, mid], [2.4, 21, mid], [2.4, 27, mid]],
    2,
    c.colour,
    c.belly,
  );
  for (const x of [7, 23])
    for (const side of [-1, 1])
      limb(
        grid,
        [[x, 9, mid + side * 3.6], [x, 2, mid + side * 3.6]],
        2.4,
        c.colour,
        c.belly,
      );
  round(grid, [15, 14, mid], [12, 6.6, 6.8], c.colour);
  round(grid, [23, 14, mid + 2], [6, 6, 6], c.marks === "bib" ? c.belly : c.colour);
  return dogHead(grid, [29, 22, mid + 1], c, "awake");
}

// ---- parrot

export const PARROTS = [
  { ...swatch("scarlet", "scarlet", "แดง", "#ec5348"), wing: rgb("#3f78d8"), band: rgb("#ffd04a") },
  { ...swatch("blue", "blue and gold", "ฟ้าทอง", "#3f9be0"), wing: rgb("#2c5db0"), band: rgb("#ffc94a") },
  { ...swatch("green", "green", "เขียว", "#5cc05a"), wing: rgb("#2f8450"), band: rgb("#ff7f5c") },
  { ...swatch("white", "white cockatoo", "กระตั้วขาว", "#fbf7f0"), wing: rgb("#cfc8dc"), band: rgb("#ffd75e") },
] as const;
export const PARROT_SIZE = [32, 57, 20] as const;
/** It sits sideways on its perch: a hooked beak, a white cheek, a wing in three colours, a long tail. */
export function parrot(p: (typeof PARROTS)[number]): ArtGrid {
  const grid = animalGrid(...PARROT_SIZE),
    perch = 30,
    c = 16,
    mid = 10;
  grid
    .cylinder(c, 0, mid, 9, 2, WALNUT.colour)
    .cylinder(c, 2, mid, 7, 1, STRAW)
    .box(c - 1, 2, mid - 1, 3, perch - 2, 3, wood(WALNUT.colour, 9, "y"))
    .box(2, perch, mid - 1, 28, 3, 3, HONEY.colour);
  // Two cups hang at the ends of the perch: water and seeds.
  for (const [x, colour, inside] of [[3.5, METAL, WATER], [28.5, CHERRY, STRAW]] as const)
    grid.cylinder(x, perch - 3, mid + 0.5, 3.4, 5, colour).cylinder(x, perch + 1, mid + 0.5, 2.2, 1, inside);
  // Tail in two colours behind the perch, then body, breast and head, from the lower left to the upper right.
  limb(
    grid,
    [[11, perch + 6, mid], [6, perch - 10, mid - 3]],
    2.6,
    p.colour,
    p.wing,
  );
  round(grid, [14, perch + 10, mid], [7, 8, 6], p.colour);
  round(grid, [19, perch + 15, mid], [5.6, 6.4, 5.4], p.id === "blue" ? p.band : p.colour);
  for (const side of [-1, 1])
    round(grid, [12, perch + 9, mid + side * 5], [5, 7.6, 2.4], (_dx, dy) =>
      dy > 2.6 ? tone(p.colour, 0.9) : dy > -1.6 ? p.band : p.wing,
    );
  round(grid, [20, perch + 21, mid], [6.4, 5.6, 6], (dx, dy, dz) => {
    const eye = Math.hypot(dx - 1.4, dy - 0.6) < 1.5,
      cheek = Math.hypot(dx - 2, dy + 0.2) < 3.8;
    return Math.abs(dz) < 2.4 ? p.colour : eye ? PUPIL : cheek ? SNOW : p.colour;
  });
  const beak = p.id === "white" ? tone(INK, 1.3) : rgb("#ffe0a8");
  grid.softBox(25, perch + 18, mid - 2, 5, 6, 5, 1, beak).box(28, perch + 15, mid - 1, 2, 4, 3, INK);
  if (p.id === "white") grid.bar(18, perch + 25, mid, 14, perch + 29, mid, 3, p.band);
  return grid.box(13, perch + 2, mid + 2, 3, 3, 2, tone(INK, 1.3)).box(18, perch + 2, mid + 2, 3, 3, 2, tone(INK, 1.3));
}

// ---- forest animals: both are shown from the side, where everybody knows their outline

/**
 * Skin of a head that looks to the left, with an eye on both sides. The eyes lie flat on the round head, low enough that the
 * far one never peeps over it; `forward` is how far they are from the middle of the head.
 */
export const profileSkin =
  (skin: Skin, forward: number): Skin =>
  (dx, dy, dz) => {
    const along = dx + forward,
      down = Math.abs(dz) - dy * 0.75;
    if (Math.abs(along) > 1.6 || down < 1.2 || down > 5) return skin(dx, dy, dz);
    return along < -0.5 && down < 2.4 ? SNOW : PUPIL;
  };

/** Rows of spines from the rim to the top: how steeply they stand, and how many there are in one round. */
const SPINE_ROWS = [[0.05, 12], [0.55, 10], [1.05, 6]] as const;
/** Long spines that lean backward out of the coat, so that the outline is jagged from all four sides. */
function spines(grid: ArtGrid, [x, y, z]: Place, [rx, ry, rz]: Radii, colour: Rgb, tip: Rgb): void {
  SPINE_ROWS.forEach(([steep, count], row) => {
    for (let i = 0; i < count; i += 1) {
      const turn = ((i + (row % 2) / 2) / count) * Math.PI * 2,
        out = [Math.cos(turn) * Math.cos(steep), Math.sin(steep), Math.sin(turn) * Math.cos(steep)] as const;
      // The face looks out at the left end.
      if (out[0] < -0.75) continue;
      const at = (far: number) =>
        [x + out[0] * rx * far + (far - 0.7) * 5, y + out[1] * ry * far, z + out[2] * rz * far] as const;
      grid.bar(...at(0.7), ...at(1.15), 3, colour).bar(...at(1.2), ...at(1.36), 2, tip);
    }
  });
}

export const HEDGEHOG_SIZE = [42, 18, 25] as const;
/** It walks to the left, where it has found an apple: a pointed pale face under a dark coat full of spines. */
export function hedgehog(): ArtGrid {
  const grid = animalGrid(...HEDGEHOG_SIZE),
    coatColour = rgb("#5f3f36"),
    face = rgb("#ffdcae"),
    mid = 12;
  for (const x of [19, 31]) for (const side of [-1, 1]) round(grid, [x, 1, mid + side * 5], [2.6, 1.8, 2.4], rgb("#c98f6a"));
  round(grid, [27, 8, mid], [10, 7, 7.6], coatColour);
  spines(grid, [27, 8, mid], [10, 7, 7.6], coatColour, rgb("#d9a874"));
  round(grid, [18, 6.6, mid], [6, 5.4, 6], profileSkin(() => face, 1.5));
  round(grid, [13, 5, mid], [4, 3, 3.4], face);
  grid.softBox(8, 5, mid - 2, 4, 4, 4, 1, PUPIL);

  const apple = [4.4, 4, mid + 2] as const;
  round(grid, apple, [4.2, 4, 4], (dx, dy, dz) => (dx < -0.6 && dx > -3 && dy > 1 && dz > 0 ? tone(CHERRY, 1.5) : CHERRY));
  return grid.box(4, 7, mid + 1, 1, 4, 1, WALNUT.colour).box(0, 9, mid + 1, 4, 2, 2, LEAVES[1]!);
}

export const SQUIRREL_SIZE = [37, 32, 16] as const;
/** The middle line of its tail: up behind the back, then over to the outside. The last number is the radius there. */
const TAIL_LINE: readonly (readonly [x: number, y: number, radius: number])[] = [
  [21, 3, 3], [26, 6, 4.4], [28, 13, 5], [26.4, 21, 5], [28, 27, 4.6], [32.6, 27, 3.6],
];
/** How far a place lies from the middle line of the tail. */
function fromTailLine(x: number, y: number): number {
  return Math.min(
    ...TAIL_LINE.slice(1).map(([bx, by], i) => {
      const [ax, ay] = TAIL_LINE[i]!,
        share = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2),
        q = Math.max(0, Math.min(1, share));
      return Math.hypot(x - ax - (bx - ax) * q, y - ay - (by - ay) * q);
    }),
  );
}
function bushyTail(grid: ArtGrid, middle: number, fur: Rgb, stripe: Rgb): void {
  TAIL_LINE.slice(1).forEach(([toX, toY, toR], i) => {
    const [x, y, r] = TAIL_LINE[i]!;
    for (let q = 0; q <= 1; q += 0.25) {
      const at = [x + (toX - x) * q, y + (toY - y) * q, middle] as const,
        radius = r + (toR - r) * q;
      round(grid, at, [radius, radius, radius * 0.8], (dx, dy) => (fromTailLine(at[0] + dx, at[1] + dy) < 1.6 ? stripe : fur));
    }
  });
}
/** A brown squirrel sits up with a big acorn in its paws. The bushy tail is as tall as the animal. */
export function squirrel(): ArtGrid {
  const grid = animalGrid(...SQUIRREL_SIZE),
    fur = rgb("#ad7446"),
    dark = rgb("#754727"),
    cream = rgb("#fff0d8"),
    cap = rgb("#553220"),
    mid = 8;
  bushyTail(grid, mid, fur, dark);
  round(grid, [18, 6, mid], [6, 6, 5.4], fur);
  round(grid, [16, 11, mid], [5.4, 7, 4.8], (dx) => (dx < -0.6 ? cream : fur));
  for (const side of [-1, 1]) {
    round(grid, [14, 1.4, mid + side * 3], [4.6, 1.8, 2.2], dark);
    round(grid, [17, 26.6, mid + side * 3.2], [2.6, 3.4, 2], (dx, _dy, dz) =>
      dz * side > 0.4 && Math.abs(dx) < 1.2 ? NOSE : fur,
    );
  }
  round(grid, [13.4, 21, mid], [6.4, 5.6, 5.8], profileSkin((dx, dy) => (dx < -1 && dy < -0.4 ? cream : fur), 1));
  round(grid, [8, 18.6, mid], [3.4, 2.8, 3.4], cream);
  grid.box(4, 18, mid - 1, 2, 2, 3, PUPIL);

  // The acorn stands out before the pale belly: a light nut under a dark cap.
  round(grid, [4.8, 7.4, mid + 1], [4.4, 5, 4], rgb("#ffcf74"));
  round(grid, [4.8, 12, mid - 0.6], [4.8, 1.8, 3], cap);
  for (const side of [-1, 1]) grid.bar(16, 12, mid + side * 4, 10, 8, mid + side * 4, 3, fur);
  return grid;
}
