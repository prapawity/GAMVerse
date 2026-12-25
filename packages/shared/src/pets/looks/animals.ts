import { INK } from "../petFace.js";
import type { Mark, PetLook } from "../petLook.js";

const CREAM = 0xfff1d6, SNOW = 0xffffff, ROSE = 0xe8607a, LIP = 0x8a3b3b, GOLD = 0xf0b03f, DARK = 0x3a2838;
/** White cheeks that meet under the nose, as foxes and tigers have them. */
const cheeks = (c: number): Mark => ({ at: [0.8, -0.62, 0.7], r: [0.72, 0.5, 0.8], c });
/** A stripe over the forehead, from the nose to the neck. */
const blaze = (c: number, width = 0.26): Mark => ({ at: [0, 0.1, 0.9], r: [width, 1.4, 0.7], c });
/** Three dark strokes on the forehead and two on each cheek. */
const strokes = (c: number): Mark[] => [{ at: [0, 0.9, 0.3], r: [0.11, 0.55, 1], c }, { at: [0.4, 0.95, 0.3], r: [0.1, 0.45, 0.9], c }, { at: [1, -0.05, 0.1], r: [0.3, 0.1, 0.5], c }, { at: [1, -0.5, 0.1], r: [0.3, 0.1, 0.5], c }];

/** Animals of house, wood and savanna. */
export const ANIMALS: Readonly<Record<string, PetLook>> = {
  "animal-cat": {
    plan: "fourLegs", coat: { main: 0xf0953a, belly: CREAM, stripes: { c: 0xc9621f, count: 4, share: 0.4, reach: 1.1 } }, body: [9, 7, 12], legs: { h: 3, foot: CREAM }, tail: { kind: "long", c: 0xf0953a, c2: 0xc9621f },
    head: { size: [15, 12, 11], coat: { main: 0xf0953a, marks: [{ at: [0, -0.75, 0.9], r: [0.5, 0.5, 0.5], c: CREAM }, ...strokes(0xc9621f)] }, eyes: { at: [2, 4], colour: 0x2c5a34 }, muzzle: { size: [5, 3, 1], y: 1, c: CREAM, nose: { c: ROSE, w: 2, h: 1 }, mouth: LIP }, ears: { kind: "point", c: 0xf0953a, size: 5 } },
  },
  "animal-dog": {
    plan: "fourLegs", coat: { main: 0xc98142, belly: CREAM }, body: [10, 7, 12], legs: { h: 3, foot: CREAM }, tail: { kind: "long", c: 0xc98142, c2: CREAM },
    head: { size: [15, 12, 11], coat: { main: 0xc98142, marks: [blaze(CREAM)] }, eyes: { at: [2, 5] }, muzzle: { size: [6, 4, 3], y: 1, c: CREAM, nose: { c: INK, w: 4, h: 2 }, mouth: LIP }, ears: { kind: "flop", c: 0x7a4424, size: 7 } },
  },
  "gobkit-pet-animal-corgi": {
    plan: "fourLegs", coat: { main: 0xf0a040, belly: SNOW, marks: [{ at: [0, -0.2, 1], r: [0.8, 0.9, 0.4], c: SNOW }] }, body: [10, 7, 14], legs: { h: 2, foot: SNOW }, tail: { kind: "puff", c: 0xf0a040 },
    head: { size: [15, 11, 11], coat: { main: 0xf0a040, marks: [blaze(SNOW, 0.2), cheeks(SNOW)] }, eyes: { at: [2, 5] }, muzzle: { size: [6, 4, 3], y: 1, c: SNOW, nose: { c: INK, w: 2, h: 2 }, mouth: LIP }, ears: { kind: "point", c: 0xf0a040, size: 7 } },
  },
  "animal-fox": {
    plan: "fourLegs", coat: { main: 0xe8602a, belly: CREAM }, body: [9, 7, 12], legs: { h: 3, c: 0x5a2a30, foot: DARK }, tail: { kind: "bushy", c: 0xe8602a, c2: CREAM },
    head: { size: [15, 11, 11], coat: { main: 0xe8602a, marks: [cheeks(CREAM)] }, eyes: { at: [2, 5] }, muzzle: { size: [4, 3, 3], y: 1, c: CREAM, nose: { c: INK, w: 2, h: 2 }, mouth: LIP }, ears: { kind: "point", c: 0xe8602a, inner: 0x8f2f1c, tip: DARK, size: 7 } },
  },
  "gobkit-pet-animal006-fox": {
    plan: "fourLegs", coat: { main: 0xfbf9ff, belly: 0xd8e2ff }, body: [9, 7, 11], legs: { h: 2, foot: 0xa9bcf0 }, tail: { kind: "bushy", c: 0xfbf9ff, c2: 0xa9bcf0, size: 1.25 },
    head: { size: [15, 11, 11], coat: { main: 0xfbf9ff, marks: [{ at: [0.95, -0.5, 0], r: [0.4, 0.5, 0.8], c: 0xd8e2ff }] }, eyes: { at: [2, 4], colour: 0x5a3010 }, muzzle: { size: [4, 3, 3.4], y: 1, c: SNOW, nose: { c: INK, w: 2, h: 2 }, mouth: LIP }, ears: { kind: "point", c: 0xe4ebff, inner: 0xffa0b0, size: 5 } },
  },
  "animal-tiger": {
    plan: "fourLegs", coat: { main: 0xf58a24, belly: CREAM, stripes: { c: DARK, count: 5, share: 0.42, reach: 1.4 } }, body: [11, 8, 13], legs: { h: 3, foot: CREAM }, tail: { kind: "ringed", c: 0xf58a24, c2: DARK },
    head: { size: [15, 12, 11], coat: { main: 0xf58a24, marks: [cheeks(SNOW), ...strokes(DARK)] }, eyes: { at: [2, 5] }, muzzle: { size: [6, 4, 2], y: 1, c: SNOW, nose: { c: ROSE, w: 2, h: 2 }, mouth: LIP }, ears: { kind: "round", c: 0xf58a24, inner: SNOW, size: 5 } },
  },
  "animal-lion": {
    plan: "fourLegs", coat: { main: GOLD, belly: CREAM }, body: [10, 7, 12], legs: { h: 3 }, tail: { kind: "tuft", c: GOLD, c2: 0xa8481f },
    head: { size: [14, 12, 10], eyes: { at: [2, 5] }, muzzle: { size: [6, 4, 2], y: 1, c: CREAM, nose: { c: 0x7a3030, w: 3, h: 2 }, mouth: LIP }, ears: { kind: "round", c: GOLD, size: 5 }, crowns: [{ kind: "mane", c: 0xb4501f, c2: 0x8f3816 }] },
  },
  "gobkit-pet-animal006-lion": {
    plan: "fourLegs", coat: { main: 0xe08a3c, belly: 0xffd9a0 }, body: [11, 8, 12], legs: { h: 3 }, tail: { kind: "tuft", c: 0xe08a3c, c2: 0x3a2230 },
    head: { size: [14, 12, 10], eyes: { at: [2, 5], colour: 0x5a3010 }, muzzle: { size: [7, 4, 2], y: 1, c: 0xffd9a0, nose: { c: DARK, w: 3, h: 2 }, mouth: LIP }, ears: { kind: "round", c: 0xe08a3c, size: 4 }, crowns: [{ kind: "mane", c: 0x4a2a33, c2: 0x34202c }, { kind: "tuft", c: 0x4a2a33, c2: 0x34202c }] },
  },
  "animal-elephant": {
    plan: "fourLegs", coat: { main: 0x7f97d6, marks: [{ at: [0.5, 0.5, -1], r: [0.24, 0.3, 0.7], c: 0x5a6dae }, { at: [0, 0.9, -0.5], r: [0.2, 0.5, 0.3], c: 0x5a6dae }] }, body: [13, 9, 13], legs: { h: 3, w: 4, foot: CREAM }, tail: { kind: "tuft", c: 0x6679b4, c2: 0x3f4a80 },
    head: { size: [15, 13, 11], eyes: { at: [3, 6] }, muzzle: { size: [5, 5, 3], y: 1, c: 0x7f97d6, trunk: 0x7f97d6, tusks: CREAM }, ears: { kind: "fan", c: 0x6679b4, inner: 0xf2a7b8, size: 7 } },
  },
  "gobkit-pet-animal006-elephant": {
    plan: "fourLegs", coat: { main: 0xd58fb8 }, body: [12, 8, 11], legs: { h: 3, w: 4, foot: CREAM }, tail: { kind: "tuft", c: 0xb8709c, c2: 0x8a4a78 },
    head: { size: [15, 13, 11], up: 1, eyes: { at: [3, 6] }, muzzle: { size: [5, 5, 3], y: 1, c: 0xd58fb8, trunk: 0xd58fb8 }, ears: { kind: "fan", c: 0xb8709c, inner: 0xffd0dc, size: 8 }, crowns: [{ kind: "tuft", c: 0x8a4a78, c2: 0x8a4a78 }] },
  },
  "animal-giraffe": {
    plan: "fourLegs", coat: { main: 0xf6c452, belly: CREAM, marks: [[0.7, 0.5, 0.7], [0.9, 0.1, 0], [0.5, 0.9, 0], [0.9, 0.3, -0.75], [0.3, 0.9, -0.8]].map(([x, y, z]) => ({ at: [x!, y!, z!], r: [0.36, 0.42, 0.26], c: 0xb8662a })) }, body: [8, 5, 11], legs: { h: 4, w: 2.4, foot: 0x7a4424 }, tail: { kind: "tuft", c: 0xf6c452, c2: 0x7a4424 },
    head: { size: [10, 7, 7], up: 8, ahead: -1, neck: 2.2, eyes: { at: [1, 3], style: "small" }, muzzle: { size: [6, 3, 2.4], y: 0, c: CREAM, nostrils: 0x8a5a3a }, ears: { kind: "side", c: 0xf6c452, size: 3 }, horns: { kind: "stub", c: 0xf6c452, tip: 0x7a4424 } },
  },
  "gobkit-pet-animal006-zebra": {
    plan: "fourLegs", coat: { main: 0xfdf8ef, stripes: { c: DARK, count: 6, share: 0.46 } }, body: [9, 7, 12], legs: { h: 4, w: 2.4, foot: DARK }, tail: { kind: "tuft", c: 0xfdf8ef, c2: DARK },
    head: { size: [13, 12, 11], coat: { main: 0xfdf8ef, marks: [...strokes(DARK), { at: [1, 0.45, 0.1], r: [0.3, 0.1, 0.6], c: DARK }] }, eyes: { at: [2, 6] }, muzzle: { size: [8, 5, 3], y: 0, c: 0x5a4660, nostrils: DARK }, ears: { kind: "point", c: 0xfdf8ef, size: 5 }, crowns: [{ kind: "ridge", c: DARK, c2: 0xfdf8ef }] },
  },
  "gobkit-pet-animal-hippo": {
    plan: "fourLegs", coat: { main: 0x8f73c0, belly: 0xd9a8c8, marks: [{ at: [0.5, 0.45, -0.9], r: [0.2, 0.26, 0.6], c: 0x674a9c }, { at: [0, 0.85, -0.7], r: [0.16, 0.3, 0.4], c: 0x674a9c }] }, body: [13, 9, 13], legs: { h: 2, w: 4, foot: 0x6a4f9a }, tail: { kind: "stub", c: 0x8f73c0, c2: 0x5a3f8c },
    head: { size: [14, 11, 10], up: 1, eyes: { at: [3, 7] }, muzzle: { size: [15, 6, 4], y: -1, c: 0xd9b4ea, nostrils: 0x5a3f86 }, ears: { kind: "round", c: 0x8f73c0, size: 5 }, crowns: [{ kind: "fangs", c: SNOW }] },
  },
  "gobkit-pet-animal-rhino": {
    plan: "fourLegs", coat: { main: 0x6f9fb8, belly: 0xc3dcd9, marks: [{ at: [0, 0.9, -1], r: [0.2, 1.6, 0.4], c: 0x4a7288 }, { at: [0, 0.4, 0.42], r: [3, 3, 0.09], c: 0x5c8595 }, { at: [0, 0.4, -0.4], r: [3, 3, 0.09], c: 0x5c8595 }] }, body: [13, 9, 14], legs: { h: 3, w: 4, foot: 0x5c8595 }, tail: { kind: "stub", c: 0x6f9fb8, c2: 0x4a7288 },
    head: { size: [14, 11, 11], coat: { main: 0x6f9fb8, marks: [{ at: [0, 0, -1], r: [0.8, 0.14, 0.4], c: 0x4a7288 }] }, eyes: { at: [3, 5] }, muzzle: { size: [9, 5, 3], y: 0, c: 0x9cc3cc, nostrils: 0x3f6474 }, ears: { kind: "point", c: 0x6f9fb8, size: 4 }, horns: { kind: "nose", c: CREAM } },
  },
  "animal-panda": {
    plan: "fourLegs", coat: { main: 0xfdf8ef, marks: [{ at: [0, 0, 0.5], r: [3, 3, 0.5], c: DARK }] }, body: [12, 8, 13], legs: { h: 3, w: 4, c: DARK, foot: 0x2a1c2c }, tail: { kind: "puff", c: 0xfdf8ef },
    head: { size: [16, 13, 11], coat: { main: 0xfdf8ef, marks: [{ at: [0.46, 0.02, 1], r: [0.3, 0.42, 0.9], c: DARK }] }, eyes: { at: [2, 5], colour: 0x120a18, rim: false }, muzzle: { size: [5, 3, 1], y: 1, c: SNOW, nose: { c: INK, w: 3, h: 1 }, mouth: LIP }, ears: { kind: "round", c: DARK, inner: DARK, size: 6 } },
  },
  "animal-polar": {
    plan: "fourLegs", coat: { main: 0xf3f8ff, belly: 0xa9c8f2 }, body: [13, 9, 14], legs: { h: 3, w: 4, foot: 0x9dbdea }, tail: { kind: "puff", c: 0xa9c8f2 },
    head: { size: [15, 12, 11], eyes: { at: [2, 6] }, muzzle: { size: [7, 5, 3], y: 1, c: SNOW, nose: { c: INK, w: 4, h: 2 }, mouth: 0x44527a }, ears: { kind: "round", c: 0xf3f8ff, inner: 0x9dbdea, size: 5 } },
  },
  "animal-koala": {
    plan: "fourLegs", coat: { main: 0x8f9fd0, belly: 0xf1edf8, marks: [{ at: [0, -0.35, -1], r: [0.66, 0.6, 0.6], c: 0xf1edf8 }] }, body: [11, 8, 11], legs: { h: 2, w: 3.4, foot: 0x6a78ac }, tail: { kind: "stub", c: 0x8f9fd0, c2: 0x6a78ac },
    head: { size: [15, 12, 11], eyes: { at: [3, 5] }, muzzle: { size: [4, 6, 1.4], y: 2, c: 0x4a4064, nose: { c: 0x352c4c, w: 4, h: 4 } }, ears: { kind: "round", c: 0x8f9fd0, inner: 0xfbf4ff, size: 9 } },
  },
  "animal-monkey": {
    plan: "imp", coat: { main: 0x9a5830, marks: [{ at: [0, -0.1, 1], r: [0.6, 0.8, 0.5], c: 0xf6cf9c }] }, body: [9, 8, 7], legs: { h: 3, w: 3, foot: 0xf6cf9c }, arms: { kind: "arm", c: 0x9a5830, tip: 0xf6cf9c, size: 7 }, tail: { kind: "monkey", c: 0x9a5830 },
    head: { size: [14, 12, 11], coat: { main: 0x9a5830, marks: [{ at: [0.34, 0.12, 1], r: [0.42, 0.5, 0.6], c: 0xf6cf9c }, { at: [0, -0.6, 1], r: [0.66, 0.5, 0.6], c: 0xf6cf9c }] }, eyes: { at: [1, 5] }, muzzle: { size: [7, 4, 1.4], y: 0, c: 0xf6cf9c, nostrils: 0x9a5830, mouth: LIP }, ears: { kind: "side", c: 0xb8703c, inner: 0xf6cf9c, size: 4 }, crowns: [{ kind: "tuft", c: 0x7a4020, c2: 0x7a4020 }] },
  },
  "animal-deer": {
    plan: "fourLegs", coat: { main: 0xb86c38, belly: CREAM, marks: [[0.7, 0.8, 0.5], [0.7, 0.7, -0.1], [0.7, 0.8, -0.6], [0.95, 0.3, 0.2], [0.95, 0.3, -0.4]].map(([x, y, z]) => ({ at: [x!, y!, z!], r: [0.24, 0.2, 0.12], c: CREAM })) }, body: [9, 7, 12], legs: { h: 4, w: 2.4, foot: 0x5a3024 }, tail: { kind: "puff", c: CREAM },
    head: { size: [13, 11, 10], eyes: { at: [2, 4] }, muzzle: { size: [5, 4, 2], y: 0, c: CREAM, nose: { c: INK, w: 3, h: 2 } }, ears: { kind: "side", c: 0xb86c38, inner: 0xffd9c0, size: 5 }, horns: { kind: "antlers", c: 0xe6c896 } },
  },
  "gobkit-pet-animal006-doe": {
    plan: "fourLegs", coat: { main: 0xe39c58, belly: SNOW, marks: [[0.6, 0.85, 0.4], [0.7, 0.7, -0.2], [0.6, 0.85, -0.7]].map(([x, y, z]) => ({ at: [x!, y!, z!], r: [0.24, 0.2, 0.12], c: SNOW })) }, body: [8, 7, 10], legs: { h: 4, w: 2.4, foot: 0x7a4424 }, tail: { kind: "puff", c: SNOW },
    head: { size: [14, 12, 10], coat: { main: 0xe39c58, marks: [{ at: [0, 0.9, 0.5], r: [0.4, 0.4, 0.8], c: 0xc47a3a }] }, eyes: { at: [2, 5], style: "tall" }, muzzle: { size: [5, 4, 2], y: 0, c: SNOW, nose: { c: ROSE, w: 2, h: 2 } }, ears: { kind: "side", c: 0xe39c58, inner: 0xffc6c0, size: 6 }, crowns: [{ kind: "flower", c: 0xff5f86, c2: 0xffe066 }] },
  },
  "animal-bunny": {
    plan: "fourLegs", coat: { main: 0xfff6ea }, body: [9, 7, 9], legs: { h: 2 }, tail: { kind: "puff", c: 0xffc2d0 },
    head: { size: [14, 11, 10], eyes: { at: [2, 4], colour: 0x7a2440 }, muzzle: { size: [5, 3, 1], y: 1, c: SNOW, nose: { c: 0xff7a92, w: 2, h: 1 }, mouth: 0xb8485c }, ears: { kind: "long", c: 0xfff6ea, size: 9 } },
  },
  "gobkit-pet-animal006-hare": {
    plan: "fourLegs", coat: { main: 0xb98850, belly: CREAM }, body: [9, 7, 11], legs: { h: 3, foot: CREAM }, tail: { kind: "puff", c: CREAM },
    head: { size: [13, 11, 10], coat: { main: 0xb98850, marks: [cheeks(CREAM)] }, eyes: { at: [2, 4], colour: 0x5a3010 }, muzzle: { size: [5, 3, 1], y: 1, c: CREAM, nose: { c: 0x7a3a3a, w: 2, h: 1 }, mouth: LIP }, ears: { kind: "long", c: 0xb98850, inner: 0xf2c49a, tip: DARK, size: 9 } },
  },
  "animal-beaver": {
    plan: "fourLegs", coat: { main: 0x935a30, belly: 0xd39a5c }, body: [12, 8, 11], legs: { h: 2, foot: 0x4a2c26 }, tail: { kind: "flat", c: 0x5a3a34, c2: 0x452a28 },
    head: { size: [15, 12, 11], eyes: { at: [2, 6] }, muzzle: { size: [8, 4, 2], y: 2, c: 0xd39a5c, nose: { c: INK, w: 4, h: 2 } }, ears: { kind: "round", c: 0x935a30, inner: 0x5a3a34, size: 4 }, crowns: [{ kind: "buckteeth", c: SNOW }] },
  },
  // It stands up and looks around, as marmots do before their burrow.
  "gobkit-pet-animalb-marmot": {
    plan: "imp", coat: { main: 0xc98a48, marks: [{ at: [0, -0.1, 1], r: [0.62, 0.95, 0.6], c: 0xffdf9f }, { at: [0, 0.1, -1], r: [0.5, 0.9, 0.5], c: 0x7a4a30 }] }, body: [14, 10, 11], legs: { h: 1.6, w: 4, foot: 0x5a3424 }, arms: { kind: "paws", c: 0xb0743a, tip: 0x5a3424 }, tail: { kind: "stub", c: 0x7a4a30, c2: 0x5a3424 },
    head: { size: [13, 10, 11], coat: { main: 0xc98a48, marks: [{ at: [0, 1, -0.1], r: [0.9, 0.6, 1], c: 0x7a4a30 }] }, eyes: { at: [3, 4] }, muzzle: { size: [6, 4, 2], y: 1, c: 0xffdf9f, nose: { c: INK, w: 2, h: 1 } }, ears: { kind: "round", c: 0x7a4a30, inner: 0xe0a868, size: 4 }, crowns: [{ kind: "buckteeth", c: SNOW }] },
  },
  "gobkit-pet-animal006-squirrel": {
    plan: "imp", coat: { main: 0xc8662c, marks: [{ at: [0, -0.1, 1], r: [0.6, 0.9, 0.6], c: 0xffe2b8 }] }, body: [9, 8, 8], legs: { h: 1.6, w: 3.4, foot: 0x7a3820 }, arms: { kind: "nut", c: 0xc8662c, tip: 0x7a3820 }, tail: { kind: "squirrel", c: 0x98441f, c2: 0xf0a058 },
    head: { size: [13, 10, 10], coat: { main: 0xc8662c }, eyes: { at: [2, 4] }, muzzle: { size: [4, 3, 1.4], y: 1, c: 0xffdcae, nose: { c: INK, w: 2, h: 1 }, mouth: LIP }, ears: { kind: "tuft", c: 0xc8662c, tip: 0x4a2220, size: 5 } },
  },
  "gobkit-pet-animal006-hedgehog": {
    plan: "fourLegs", coat: { main: 0xf6d29c }, body: [11, 8, 11], legs: { h: 2, foot: 0xc98a5a }, back: { kind: "quills", c: 0x7a4c34, c2: 0xb98450 },
    head: { size: [12, 9, 9], coat: { main: 0xf6d29c, marks: [{ at: [0, 1, -0.2], r: [1.2, 0.7, 0.9], c: 0x7a4c34 }] }, eyes: { at: [2, 3], style: "small" }, muzzle: { size: [4, 3, 3], y: 1, c: 0xf6d29c, nose: { c: INK, w: 2, h: 2 } }, ears: { kind: "round", c: 0xf6d29c, size: 4 } },
  },
  "gobkit-pet-animalb-rat": {
    plan: "fourLegs", coat: { main: 0xa890cc, belly: 0xf0e4fa }, body: [9, 7, 11], legs: { h: 2, foot: 0xff9fb0 }, tail: { kind: "long", c: 0xff9fb0, c2: 0xe8788c },
    head: { size: [13, 10, 11], eyes: { at: [2, 4] }, muzzle: { size: [5, 3, 3], y: 1, c: 0xf0e4fa, nose: { c: 0xff6f86, w: 2, h: 2 }, mouth: LIP }, ears: { kind: "round", c: 0xa890cc, inner: 0xffb0c0, size: 9 } },
  },
  "gobkit-pet-animal-platypus": {
    plan: "fourLegs", coat: { main: 0x8a5236, belly: 0xd8a070, marks: [{ at: [0, 0.6, -0.9], r: [0.5, 0.36, 0.5], c: 0xc08050 }] }, body: [12, 7, 13], legs: { h: 2, foot: 0xf09a3a }, tail: { kind: "flat", c: 0x6a3a28, c2: 0x55301f },
    head: { size: [14, 10, 11], eyes: { at: [2, 4], style: "small" }, beak: { kind: "flat", y: 0, c: 0x6f8fe0 } },
  },
  "gobkit-pet-animal-red": {
    plan: "fourLegs", coat: { main: 0xc94a24, belly: 0x3f2430 }, body: [10, 7, 12], legs: { h: 3, c: 0x4a2830, foot: 0x34202c }, tail: { kind: "ringed", c: 0xc94a24, c2: 0xf6b070 },
    head: { size: [15, 11, 11], coat: { main: 0xc94a24, marks: [{ at: [0.7, 0.62, 1], r: [0.26, 0.24, 0.6], c: CREAM }, cheeks(CREAM), { at: [0, -0.6, 1], r: [0.4, 0.5, 0.5], c: CREAM }] }, eyes: { at: [2, 4] }, muzzle: { size: [4, 3, 2], y: 1, c: CREAM, nose: { c: INK, w: 2, h: 1 }, mouth: LIP }, ears: { kind: "round", c: CREAM, inner: 0xc94a24, size: 6 } },
  },
  "gobkit-pet-animalb-blue": {
    plan: "fourLegs", coat: { main: 0x2f86ea, belly: 0xa6e0ff, marks: [[0.4, 0.9, 0.2], [0.8, 0.6, -0.5], [0, 0.95, -0.7]].map(([x, y, z]) => ({ at: [x!, y!, z!], r: [0.3, 0.44, 0.3], c: 0x1e3a9a })) }, body: [12, 5, 11], legs: { h: 1.6, w: 3, kind: "frog", foot: 0x5fb8ff },
    head: { size: [16, 8, 10], coat: { main: 0x2f86ea, belly: 0xc4f0ff, marks: [{ at: [0, -0.36, 1], r: [0.84, 0.13, 0.5], c: 0x16205a }] }, eyes: { at: [2, 8], style: "frog" }, crowns: [{ kind: "stalks", c: 0x2f86ea, c2: 0x2f86ea }], cheeks: 0xff7f8f },
  },
  "animal-caterpillar": {
    plan: "crawler", coat: { main: 0x5fb83a, belly: 0xb4e25a }, body: [10, 8, 6], legs: { h: 1, foot: 0x3f7f34 }, tail: { kind: "sting", c: 0xff7aa8 },
    head: { size: [13, 12, 10], coat: { main: 0xffd24a }, eyes: { at: [2, 5] }, muzzle: { size: [4, 2, 0.6], y: 2, c: 0xffe38a, mouth: 0x8a4a1f }, crowns: [{ kind: "feelers", c: 0x3f7f34, c2: 0xff7aa8 }] },
  },
};
