import type { Mark, PetLook } from "../petLook.js";

const CREAM = 0xfff1d6, SNOW = 0xffffff, DARK = 0x33273a, HORN = 0xf6e3b8, PINK_NOSE = 0xffb0ae, NOSTRIL = 0xa84a5a;
/** Big patches of a cow, different on both sides. */
const patches = (c: number): Mark[] => [{ at: [0.8, 0.6, 0.5], r: [0.8, 0.8, 0.34], c, one: true }, { at: [-0.7, 0.7, -0.3], r: [0.9, 0.9, 0.36], c, one: true }, { at: [0.6, 0.3, -0.8], r: [0.7, 0.6, 0.3], c, one: true }];
const pig = (c: number, dark: number) => ({ ears: { kind: "fold", c, inner: dark, size: 4 }, muzzle: { size: [7, 5, 2], y: 1, c: dark, nostrils: 0x8f2f49 } }) as const;

/** Animals of the farm. */
export const FARM: Readonly<Record<string, PetLook>> = {
  "animal-cow": {
    plan: "fourLegs", coat: { main: 0xfff6e8, marks: patches(0xb0602c) }, body: [12, 8, 13], legs: { h: 3, foot: 0x6a4030 }, tail: { kind: "tuft", c: 0xfff6e8, c2: 0xb0602c },
    head: { size: [14, 12, 10], coat: { main: 0xb0602c, marks: [{ at: [0, 0, 0.9], r: [0.3, 1.6, 0.8], c: 0xfff6e8 }] }, eyes: { at: [3, 6] }, muzzle: { size: [10, 5, 2], y: 0, c: PINK_NOSE, nostrils: NOSTRIL }, ears: { kind: "side", c: 0xb0602c, size: 5 }, horns: { kind: "bull", c: HORN } },
  },
  "gobkit-pet-farm-holsteincow": {
    plan: "fourLegs", coat: { main: SNOW, marks: patches(DARK), belly: 0xffc4c4 }, body: [12, 8, 13], legs: { h: 3, foot: DARK }, tail: { kind: "tuft", c: SNOW, c2: DARK },
    head: { size: [14, 12, 10], coat: { main: SNOW, marks: [{ at: [0.75, 0.4, 0.6], r: [0.62, 0.8, 1], c: DARK, one: true }] }, eyes: { at: [3, 6], rim: false }, muzzle: { size: [10, 5, 2], y: 0, c: PINK_NOSE, nostrils: NOSTRIL }, ears: { kind: "side", c: DARK, size: 5 }, crowns: [{ kind: "tuft", c: DARK, c2: DARK }] },
  },
  "gobkit-pet-farm-calf": {
    plan: "fourLegs", coat: { main: 0xe0a060, belly: CREAM }, body: [9, 7, 10], legs: { h: 4, w: 2.6, foot: 0x7a4a30 }, tail: { kind: "tuft", c: 0xe0a060, c2: 0x9a6234 },
    head: { size: [14, 11, 10], coat: { main: 0xe0a060, marks: [{ at: [0, 0.8, 0.9], r: [0.28, 0.6, 0.8], c: SNOW }] }, eyes: { at: [2, 5], style: "tall" }, muzzle: { size: [8, 4, 2], y: 0, c: 0xffcfc0, nostrils: NOSTRIL }, ears: { kind: "side", c: 0xe0a060, size: 6 }, crowns: [{ kind: "tuft", c: 0x9a6234, c2: 0x9a6234 }] },
  },
  "gobkit-pet-farm-bull": {
    plan: "fourLegs", coat: { main: 0x6b3230, belly: 0x54262a }, body: [13, 9, 13], legs: { h: 3, w: 3.6, foot: DARK }, tail: { kind: "tuft", c: 0x6b3230, c2: DARK }, back: { kind: "hump", c: 0x54262a },
    head: { size: [14, 11, 10], eyes: { at: [3, 5] }, muzzle: { size: [9, 5, 3], y: 0, c: 0xd99c84, nostrils: 0x5a2a2a, mouth: 0xffd34f }, ears: { kind: "side", c: 0x54262a, size: 4 }, horns: { kind: "wide", c: HORN, tip: DARK }, crowns: [{ kind: "tuft", c: DARK, c2: DARK }] },
  },
  "gobkit-pet-farm-highlandcow": {
    plan: "fourLegs", coat: { main: 0xd9742a, wool: true }, body: [12, 8, 12], legs: { h: 3, w: 3.4, foot: 0x7a3f24 }, tail: { kind: "tuft", c: 0xd9742a, c2: 0xb0561c },
    head: { size: [14, 11, 10], coat: { main: 0xd9742a }, eyes: { at: [2, 4] }, muzzle: { size: [8, 4, 2], y: 0, c: 0xf6b8a0, nostrils: NOSTRIL }, ears: { kind: "side", c: 0xb0561c, size: 5 }, horns: { kind: "wide", c: HORN, tip: 0x9a7a5a }, crowns: [{ kind: "fringe", c: 0xe88a3c, c2: 0xc26422 }] },
  },
  "gobkit-pet-farm-sheep": {
    plan: "fourLegs", coat: { main: 0xfff8ec, wool: true }, body: [13, 9, 13], legs: { h: 3, w: 2.6, c: 0x5a4452, foot: DARK }, tail: { kind: "puff", c: 0xfff8ec },
    head: { size: [12, 11, 9], coat: { main: 0x5a4452 }, eyes: { at: [2, 5], colour: 0x1c1224 }, muzzle: { size: [5, 3, 1.4], y: 1, c: 0x755a6a, nostrils: DARK }, ears: { kind: "side", c: 0x5a4452, inner: 0x9a7484, size: 5 }, crowns: [{ kind: "wool", c: 0xfff8ec, c2: 0xf0e2cc }] },
  },
  "gobkit-pet-farm-blacksheep": {
    plan: "fourLegs", coat: { main: 0x57426e, wool: true }, body: [13, 9, 13], legs: { h: 3, w: 2.6, c: 0xe9c79c, foot: DARK }, tail: { kind: "puff", c: 0x57426e },
    head: { size: [12, 11, 9], coat: { main: 0xe9c79c }, eyes: { at: [2, 5] }, muzzle: { size: [5, 3, 1.4], y: 1, c: 0xf8dfbc, nostrils: 0x8a5a4a }, ears: { kind: "side", c: 0xe9c79c, size: 5 }, crowns: [{ kind: "wool", c: 0x57426e, c2: 0x443356 }] },
  },
  "gobkit-pet-farm-lamb": {
    plan: "fourLegs", coat: { main: 0xfffdf6, wool: true }, body: [9, 7, 9], legs: { h: 3, w: 2.4, c: 0xffd9c8, foot: 0xe8a090 }, tail: { kind: "puff", c: 0xf2b8a6 },
    head: { size: [13, 11, 9], coat: { main: 0xffd9c8 }, eyes: { at: [2, 4], style: "tall" }, muzzle: { size: [4, 3, 1], y: 1, c: 0xffe9de, nose: { c: 0xff7f92, w: 2, h: 1 } }, ears: { kind: "side", c: 0xffd9c8, size: 5 }, crowns: [{ kind: "wool", c: 0xfffdf6, c2: 0xf3ead8 }] },
  },
  "gobkit-pet-animalb-goat": {
    plan: "fourLegs", coat: { main: 0xf6e8cc, marks: [{ at: [0, 0.7, -0.3], r: [3, 0.9, 0.7], c: 0xb47844 }] }, body: [9, 8, 12], legs: { h: 4, w: 2.6, foot: 0x6a4a3a }, tail: { kind: "stub", c: 0xf6e8cc },
    head: { size: [12, 11, 10], coat: { main: 0xf6e8cc, marks: [{ at: [0.8, 0.4, 0.5], r: [0.6, 1.2, 0.8], c: 0xb47844 }] }, eyes: { at: [2, 5], colour: 0x6a4410 }, muzzle: { size: [6, 4, 2], y: 0, c: 0xfff6e2, nose: { c: 0xd98a80, w: 2, h: 1 }, mouth: 0x8a5a4a, beard: 0xfff6e2 }, ears: { kind: "side", c: 0xb47844, size: 5 }, horns: { kind: "goat", c: 0x9a7a62 } },
  },
  "animal-pig": {
    plan: "fourLegs", coat: { main: 0xff9fae }, body: [11, 8, 12], legs: { h: 3, foot: 0xa34a5e }, tail: { kind: "curl", c: 0xc83f66 },
    head: { size: [15, 12, 11], eyes: { at: [3, 5] }, ...pig(0xff9fae, 0xf26f88) },
  },
  "gobkit-pet-farm-pig": {
    plan: "fourLegs", coat: { main: 0xf58a94, belly: 0x9a6238, marks: [{ at: [0.8, 0.1, -0.5], r: [0.5, 0.4, 0.3], c: 0x9a6238, one: true }] }, body: [13, 9, 13], legs: { h: 3, w: 3.4, c: 0x9a6238, foot: 0x6d4226 }, tail: { kind: "curl", c: 0xb03a56 },
    head: { size: [15, 12, 11], coat: { main: 0xf58a94, marks: [{ at: [0.7, 0.8, 0.8], r: [0.45, 0.4, 0.6], c: 0x9a6238, one: true }] }, eyes: { at: [3, 5] }, ...pig(0xf58a94, 0xd9606e) },
  },
  "gobkit-pet-farm-piglet": {
    plan: "fourLegs", coat: { main: 0xffc6c4 }, body: [8, 6, 9], legs: { h: 2, w: 2.6, foot: 0xe88f96 }, tail: { kind: "curl", c: 0xe05a78 },
    head: { size: [14, 11, 10], eyes: { at: [2, 5], style: "tall" }, ears: { kind: "fold", c: 0xffb4b8, inner: 0xf07f92, size: 4 }, muzzle: { size: [5, 4, 1.6], y: 1, c: 0xff9aa2, nostrils: 0xb84a62 } },
  },
  "gobkit-pet-farm-spottedpig": {
    plan: "fourLegs", coat: { main: 0xffb4b0, marks: [{ at: [0.7, 0.6, 0.5], r: [0.4, 0.5, 0.24], c: DARK, one: true }, { at: [-0.6, 0.7, -0.1], r: [0.5, 0.5, 0.26], c: DARK, one: true }, { at: [0.5, 0.8, -0.5], r: [0.5, 0.5, 0.24], c: DARK, one: true }, { at: [-0.9, 0, -0.8], r: [0.4, 0.4, 0.2], c: DARK, one: true }] }, body: [12, 8, 12], legs: { h: 3, foot: DARK }, tail: { kind: "curl", c: 0xc84a68 },
    head: { size: [15, 12, 11], coat: { main: 0xffb4b0, marks: [{ at: [-0.62, 0.3, 0.8], r: [0.42, 0.6, 0.8], c: DARK, one: true }] }, eyes: { at: [3, 5], rim: false }, ears: { kind: "fold", c: DARK, inner: 0x5a4660, size: 4 }, muzzle: { size: [7, 5, 2], y: 1, c: 0xf08a90, nostrils: 0x8f2f49 } },
  },
  // A river hog: rust red, a white line along its back, a dark mask and white tufts on the ears.
  "animal-hog": {
    plan: "fourLegs", coat: { main: 0xd8602a, marks: [{ at: [0, 1, 0], r: [0.24, 0.5, 9], c: SNOW }, { at: [0, 0.6, -1], r: [0.2, 0.8, 0.5], c: SNOW }] }, body: [12, 8, 13], legs: { h: 3, c: 0x5a2a30, foot: DARK }, tail: { kind: "curl", c: 0x5a2a30 },
    head: { size: [14, 11, 11], coat: { main: 0xd8602a, marks: [{ at: [0, 1, 0], r: [0.16, 0.7, 9], c: SNOW }, { at: [0.5, 0, 1], r: [0.62, 0.42, 0.9], c: 0x5a2a30 }] }, eyes: { at: [3, 5] }, ears: { kind: "fold", c: 0xb04a22, inner: 0xffd9c0, size: 5 }, muzzle: { size: [7, 5, 4], y: 0, c: 0xd8602a, disc: 0xf59a9a, nostrils: 0x7a2a3a } },
  },
  "gobkit-pet-animalb-boar": {
    plan: "fourLegs", coat: { main: 0xb8804e, belly: 0x8a5a3c, marks: [{ at: [0, 1, 0], r: [0.3, 0.6, 9], c: 0x4a2a2c }, { at: [0, 0.7, -1], r: [0.24, 0.8, 0.5], c: 0x4a2a2c }] }, body: [12, 9, 13], legs: { h: 3, c: 0x7a4a34, foot: DARK }, tail: { kind: "tuft", c: 0x7a4a34, c2: 0x4a2a2c }, back: { kind: "ridge", c: 0x4a2a2c, c2: 0x6a3c34 },
    head: { size: [14, 11, 11], coat: { main: 0xb8804e }, eyes: { at: [3, 6] }, ears: { kind: "point", c: 0x7a4a34, inner: 0xd99a80, size: 4 }, muzzle: { size: [6, 5, 5.4], y: 0, c: 0xcf9a68, disc: 0xf0a898, nostrils: 0x5a2a2c, tusks: SNOW }, crowns: [{ kind: "bristles", c: 0x4a2a2c, c2: 0x6a3c34 }] },
  },
};
