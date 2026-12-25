import type { PetLook } from "../petLook.js";

const SNOW = 0xffffff, DARK = 0x33223a, YELLOW = 0xffc52f;
const bands = (c: number, count = 3) => ({ c, count, share: 0.46 });

/** Bees and bats of the animal kind. */
export const BUGS: Readonly<Record<string, PetLook>> = {
  "animal-bee": {
    plan: "flyer", coat: { main: YELLOW, stripes: bands(DARK) }, body: [12, 10, 13], legs: { h: 2, c: DARK }, arms: { kind: "clear", c: 0xeaf8ff, tip: 0xa8d8f4, size: 9 }, tail: { kind: "sting", c: DARK, c2: DARK },
    head: { size: [14, 11, 10], coat: { main: YELLOW }, eyes: { at: [2, 4] }, muzzle: { size: [3, 1, 0.3], y: 2, c: YELLOW, mouth: 0x8a3a1f }, crowns: [{ kind: "feelers", c: DARK, c2: DARK }] },
  },
  "gobkit-pet-animalb-bee": {
    plan: "flyer", coat: { main: 0xf7a81f, stripes: bands(0x5a2a1c, 3) }, body: [11, 10, 14], legs: { h: 2, c: 0x5a2a1c }, arms: { kind: "clear", c: 0xe2f6ff, tip: 0x9ccdf0, size: 9 }, tail: { kind: "sting", c: DARK, c2: DARK },
    head: { size: [13, 10, 10], coat: { main: 0xffd24a, marks: [{ at: [0, 1, 0.1], r: [0.84, 0.56, 1.2], c: 0x5a2a1c }] }, eyes: { at: [2, 3], style: "tall" }, muzzle: { size: [3, 1, 0.3], y: 1, c: 0xffd24a, mouth: 0x6a2418 }, crowns: [{ kind: "feelers", c: DARK, c2: 0x5a2a1c }] },
  },
  "gobkit-pet-animal-bat": {
    plan: "flyer", coat: { main: 0x8f5530, belly: 0xf0a860 }, body: [9, 8, 8], legs: { h: 1.4, c: DARK }, arms: { kind: "bat", c: 0xb8703c, tip: 0x47262a, size: 13 },
    head: { size: [14, 11, 11], coat: { main: 0x8f5530, marks: [{ at: [0, -1, 0.4], r: [0.9, 0.7, 1], c: 0xf0a860 }] }, eyes: { at: [2, 5] }, muzzle: { size: [5, 3, 2], y: 1, c: 0xf0a860, nose: { c: DARK, w: 2, h: 1 }, mouth: 0x6a2a24 }, ears: { kind: "point", c: 0x8f5530, inner: 0xf0a090, size: 7 } },
  },
};
export const BUG_MONSTERS: Readonly<Record<string, PetLook>> = {
  "quaternius-monster-bee": {
    plan: "flyer", coat: { main: 0xf0508a, stripes: bands(0x3f1f58) }, body: [12, 11, 13], legs: { h: 2, c: 0x3f1f58 }, arms: { kind: "clear", c: 0xe8d8ff, tip: 0xb490f0, size: 9 }, tail: { kind: "sting", c: YELLOW, c2: YELLOW },
    head: { size: [14, 10, 10], coat: { main: 0xf0508a, marks: [{ at: [0, 1, 0.1], r: [0.8, 0.5, 1.2], c: 0x3f1f58 }] }, eyes: { at: [2, 3], colour: 0x2a0f3a }, muzzle: { size: [4, 1, 0.3], y: 1, c: 0xf0508a, mouth: 0x5a1038 }, crowns: [{ kind: "feelers", c: 0x3f1f58, c2: YELLOW }, { kind: "fangs", c: SNOW }], cheeks: 0xffb04a },
  },
  "quaternius-monster-bat": {
    plan: "flyer", coat: { main: 0x7a4ad0, belly: 0xc8a0ff }, body: [9, 8, 8], legs: { h: 1.4, c: 0x4a2490 }, arms: { kind: "bat", c: 0xa878f0, tip: 0x4a2490, size: 13 },
    head: { size: [15, 12, 12], coat: { main: 0x7a4ad0, marks: [{ at: [0, -0.5, 1], r: [0.5, 0.5, 0.5], c: 0xc8a0ff }] }, eyes: { at: [2, 4], colour: 0x20104a }, muzzle: { size: [4, 2, 0.6], y: 1, c: 0xc8a0ff, mouth: 0x4a1f80 }, ears: { kind: "point", c: 0x7a4ad0, inner: 0xff8fc0, size: 7 }, crowns: [{ kind: "tuft", c: 0x4a2490, c2: 0x4a2490 }, { kind: "fangs", c: SNOW }] },
  },
};
