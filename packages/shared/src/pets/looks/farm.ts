import type { Mark, PetLook } from "../petLook.js";

const CREAM = 0xfff1d6, SNOW = 0xffffff, DARK = 0x33273a, HORN = 0xf6e3b8, PINK_NOSE = 0xffb0ae, NOSTRIL = 0xa84a5a;
/** Big patches of a cow, different on both sides. */
const patches = (c: number): Mark[] => [{ at: [0.8, 0.6, 0.5], r: [0.8, 0.8, 0.34], c, one: true }, { at: [-0.7, 0.7, -0.3], r: [0.9, 0.9, 0.36], c, one: true }, { at: [0.6, 0.3, -0.8], r: [0.7, 0.6, 0.3], c, one: true }];
const pig = (c: number, dark: number) => ({ ears: { kind: "fold", c, inner: dark, size: 5 }, muzzle: { size: [7, 5, 2], y: 1, c: dark, nostrils: 0x8f2f49 } }) as const;

/** Animals of the farm. */
export const FARM: Readonly<Record<string, PetLook>> = {
  "animal-cow": {
    plan: "fourLegs", coat: { main: 0xfff6e8, marks: patches(0xb0602c) }, body: [12, 8, 13], legs: { h: 3, foot: 0x6a4030 }, tail: { kind: "tuft", c: 0xfff6e8, c2: 0xb0602c },
    head: { size: [14, 12, 10], coat: { main: 0xb0602c, marks: [{ at: [0, 0, 0.9], r: [0.3, 1.6, 0.8], c: 0xfff6e8 }] }, eyes: { at: [3, 6] }, muzzle: { size: [10, 5, 2], y: 0, c: PINK_NOSE, nostrils: NOSTRIL }, ears: { kind: "side", c: 0xb0602c, size: 5 }, horns: { kind: "bull", c: HORN } },
  },
  "gobkit-pet-farm-holsteincow": {
    plan: "fourLegs", coat: { main: SNOW, marks: patches(DARK), belly: 0xffc4c4 }, body: [12, 8, 13], legs: { h: 3, foot: DARK }, tail: { kind: "tuft", c: SNOW, c2: DARK },
    head: { size: [14, 12, 10], coat: { main: SNOW, marks: [{ at: [0.75, 0.4, 0.6], r: [0.62, 0.8, 1], c: DARK, one: true }] }, eyes: { at: [3, 6] }, muzzle: { size: [10, 5, 2], y: 0, c: PINK_NOSE, nostrils: NOSTRIL }, ears: { kind: "side", c: DARK, size: 5 }, crowns: [{ kind: "tuft", c: DARK, c2: DARK }] },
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
    plan: "fourLegs", coat: { main: 0xfffdf6, wool: true }, body: [9, 7, 9], legs: { h: 3, w: 2.4, c: 0xffd9c8, foot: 0xe8a090 }, tail: { kind: "puff", c: 0xfffdf6 },
    head: { size: [13, 11, 9], coat: { main: 0xffd9c8 }, eyes: { at: [2, 4], style: "tall" }, muzzle: { size: [4, 3, 1], y: 1, c: 0xffe9de, nose: { c: 0xff7f92, w: 2, h: 1 } }, ears: { kind: "side", c: 0xffd9c8, size: 5 }, crowns: [{ kind: "wool", c: 0xfffdf6, c2: 0xf3ead8 }] },
  },
  "gobkit-pet-animalb-goat": {
    plan: "fourLegs", coat: { main: 0xf6e8cc, marks: [{ at: [0, 0.7, -0.3], r: [3, 0.9, 0.7], c: 0xb47844 }] }, body: [9, 8, 12], legs: { h: 4, w: 2.6, foot: 0x6a4a3a }, tail: { kind: "stub", c: 0xf6e8cc },
    head: { size: [12, 11, 10], coat: { main: 0xf6e8cc, marks: [{ at: [0.8, 0.4, 0.5], r: [0.6, 1.2, 0.8], c: 0xb47844 }] }, eyes: { at: [2, 5], colour: 0x6a4410 }, muzzle: { size: [6, 4, 2], y: 0, c: 0xfff6e2, nose: { c: 0xd98a80, w: 2, h: 1 }, mouth: 0x8a5a4a, beard: 0xfff6e2 }, ears: { kind: "side", c: 0xb47844, size: 5 }, horns: { kind: "goat", c: 0x9a7a62 } },
  },
  "animal-pig": {
    plan: "fourLegs", coat: { main: 0xff9fae }, body: [11, 8, 12], legs: { h: 3, foot: 0xa34a5e }, tail: { kind: "curl", c: 0xf26f88 },
    head: { size: [15, 12, 11], eyes: { at: [3, 5] }, ...pig(0xff9fae, 0xf26f88) },
  },
  "gobkit-pet-farm-pig": {
    plan: "fourLegs", coat: { main: 0xf58a94, belly: 0x9a6238, marks: [{ at: [0.8, 0.1, -0.5], r: [0.5, 0.4, 0.3], c: 0x9a6238, one: true }] }, body: [13, 9, 13], legs: { h: 3, w: 3.4, c: 0x9a6238, foot: 0x6d4226 }, tail: { kind: "curl", c: 0xd9606e },
    head: { size: [15, 12, 11], coat: { main: 0xf58a94, marks: [{ at: [0.7, 0.8, 0.8], r: [0.45, 0.4, 0.6], c: 0x9a6238, one: true }] }, eyes: { at: [3, 5] }, ...pig(0xf58a94, 0xd9606e) },
  },
  "gobkit-pet-farm-piglet": {
    plan: "fourLegs", coat: { main: 0xffc6c4 }, body: [8, 6, 9], legs: { h: 2, w: 2.6, foot: 0xe88f96 }, tail: { kind: "curl", c: 0xff9aa2 },
    head: { size: [14, 11, 10], eyes: { at: [2, 5], style: "tall" }, ears: { kind: "fold", c: 0xffc6c4, inner: 0xff9aa2, size: 5 }, muzzle: { size: [5, 4, 1.6], y: 1, c: 0xff9aa2, nostrils: 0xb84a62 } },
  },
  "gobkit-pet-farm-spottedpig": {
    plan: "fourLegs", coat: { main: 0xffb4b0, marks: [{ at: [0.7, 0.6, 0.5], r: [0.4, 0.5, 0.24], c: DARK, one: true }, { at: [-0.6, 0.7, -0.1], r: [0.5, 0.5, 0.26], c: DARK, one: true }, { at: [0.5, 0.8, -0.5], r: [0.5, 0.5, 0.24], c: DARK, one: true }, { at: [-0.9, 0, -0.8], r: [0.4, 0.4, 0.2], c: DARK, one: true }] }, body: [12, 8, 12], legs: { h: 3, foot: DARK }, tail: { kind: "curl", c: 0xf08a90 },
    head: { size: [15, 12, 11], coat: { main: 0xffb4b0, marks: [{ at: [-0.62, 0.3, 0.8], r: [0.42, 0.6, 0.8], c: DARK, one: true }] }, eyes: { at: [3, 5] }, ears: { kind: "fold", c: DARK, inner: 0x5a4660, size: 5 }, muzzle: { size: [7, 5, 2], y: 1, c: 0xf08a90, nostrils: 0x8f2f49 } },
  },
  "animal-hog": {
    plan: "fourLegs", coat: { main: 0xa8522e, belly: 0xd98a58 }, body: [12, 8, 13], legs: { h: 3, foot: 0x5a2a24 }, tail: { kind: "tuft", c: 0xa8522e, c2: 0x5a2a24 },
    head: { size: [14, 11, 11], eyes: { at: [3, 5] }, ears: { kind: "side", c: 0xa8522e, size: 5 }, muzzle: { size: [8, 5, 4], y: 0, c: 0xe39a72, nostrils: 0x6a2a24, tusks: CREAM }, crowns: [{ kind: "ridge", c: 0x5a2a24, c2: 0x7a3a28 }, { kind: "tuft", c: 0x5a2a24, c2: 0x5a2a24 }] },
  },
  "gobkit-pet-animalb-boar": {
    plan: "fourLegs", coat: { main: 0x6a4a44, belly: 0x4a3238 }, body: [12, 9, 13], legs: { h: 3, foot: DARK }, tail: { kind: "stub", c: 0x4a3238 }, back: { kind: "ridge", c: 0x3a2630, c2: 0x54383a },
    head: { size: [14, 11, 11], coat: { main: 0x6a4a44, marks: [{ at: [0, 1, 0], r: [0.5, 0.6, 1.4], c: 0x3a2630 }] }, eyes: { at: [3, 5] }, ears: { kind: "point", c: 0x6a4a44, inner: 0x3a2630, size: 5 }, muzzle: { size: [7, 5, 4], y: 0, c: 0xb87c6c, nose: { c: 0x3a2630, w: 5, h: 2 }, tusks: SNOW } },
  },
};
