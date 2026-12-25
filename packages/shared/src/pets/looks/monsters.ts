import { BUG_MONSTERS } from "./bugs.js";
import type { PetLook } from "../petLook.js";

const SNOW = 0xffffff, BONE = 0xfff0cf, DARK = 0x2f2138;

/** Friendly little monsters. */
export const MONSTERS: Readonly<Record<string, PetLook>> = {
  ...BUG_MONSTERS,
  "quaternius-monster-alien": {
    plan: "imp", coat: { main: 0x5a4ac0, marks: [{ at: [0, 0.2, 1], r: [0.4, 0.5, 0.4], c: 0xffd23f }] }, body: [9, 6, 7], legs: { h: 2, foot: 0x352a80 }, arms: { kind: "arm", c: 0x5a4ac0, tip: 0x86d84a, size: 4 },
    head: { size: [16, 12, 12], coat: { main: 0x86d84a, marks: [{ at: [0, 0.62, -1], r: [0.36, 0.24, 0.9], c: 0x5aa832 }, { at: [0, 0.1, -1], r: [0.24, 0.18, 0.6], c: 0x5aa832 }, { at: [0, -0.3, -1], r: [0.14, 0.14, 0.6], c: 0x5aa832 }] }, eyes: { at: [2, 3], style: "hollow", colour: 0x1c1430 }, muzzle: { size: [3, 1, 0.4], y: 1, c: 0x86d84a, mouth: 0x2f6a24 }, crowns: [{ kind: "feelers", c: 0x5fa838, c2: 0xffd23f }] },
  },
  "quaternius-monster-alien-tall": {
    plan: "imp", coat: { main: 0xd8487f, stripes: { c: 0xffb0c8, count: 3, share: 0.3, up: true } }, body: [8, 7, 7], legs: { h: 2, foot: 0x8a2a54 }, arms: { kind: "arm", c: 0xd8487f, tip: 0x4fc8d8, size: 5 },
    head: { size: [12, 14, 11], coat: { main: 0x4fc8d8, marks: [{ at: [0.4, 0.9, 0.3], r: [0.24, 0.24, 0.4], c: 0x2f9ab0 }, { at: [0, 0.6, 0.8], r: [0.2, 0.16, 0.4], c: 0x2f9ab0 }] }, eyes: { at: [1, 4], style: "tall", colour: 0x20164a }, muzzle: { size: [3, 1, 0.4], y: 2, c: 0x4fc8d8, mouth: 0x1f6070 }, crowns: [{ kind: "stalk", c: 0x4fc8d8, c2: 0xffd23f }] },
  },
  "quaternius-monster-cyclops": {
    plan: "imp", coat: { main: 0xf0903a, belly: 0xffd49a }, body: [11, 6, 9], legs: { h: 2, foot: 0xb8602a }, arms: { kind: "arm", c: 0xf0903a, size: 5 }, tail: { kind: "stub", c: 0xf0903a },
    head: { size: [15, 13, 12], coat: { main: 0xf0903a, marks: [[0.6, 0.62], [0.46, 0.2], [0.3, -0.2]].map(([w, y]) => ({ at: [0, y!, -1] as const, r: [w!, 0.12, 0.7] as const, c: 0xc86a28 })) }, eyes: { at: [0, 5], style: "one", colour: 0x2f9a6a }, muzzle: { size: [6, 2, 0.4], y: 2, c: 0xf0903a, mouth: 0x7a2c24 }, horns: { kind: "one", c: BONE }, ears: { kind: "side", c: 0xf0903a, size: 3 }, crowns: [{ kind: "fangs", c: SNOW }] },
  },
  "quaternius-monster-demon": {
    plan: "imp", coat: { main: 0xd8323c, belly: 0xff8a6a }, body: [9, 6, 8], legs: { h: 3, foot: DARK }, arms: { kind: "arm", c: 0xd8323c, size: 5 }, tail: { kind: "arrow", c: 0xd8323c, c2: DARK }, back: { kind: "batwings", c: 0x8f2040, c2: 0x5a1630 },
    head: { size: [15, 11, 11], eyes: { at: [2, 4], colour: 0x2a0f24 }, muzzle: { size: [5, 2, 0.4], y: 1, c: 0xd8323c, mouth: 0x5a1020 }, horns: { kind: "devil", c: BONE, tip: DARK }, ears: { kind: "side", c: 0xd8323c, inner: 0xff8a6a, size: 3 }, crowns: [{ kind: "fangs", c: SNOW }], cheeks: 0xffa03a },
  },
  "quaternius-monster-green-demon": {
    plan: "imp", coat: { main: 0x8a5a34, belly: 0x6d4428 }, body: [9, 6, 8], legs: { h: 3, c: 0x62b83a, foot: 0x3f8a2a }, arms: { kind: "arm", c: 0x62b83a, size: 5 }, tail: { kind: "arrow", c: 0x62b83a, c2: 0xffc93f },
    head: { size: [15, 11, 11], coat: { main: 0x62b83a }, eyes: { at: [2, 4], colour: 0x7a1f3a }, muzzle: { size: [5, 3, 1.4], y: 1, c: 0x86d85a, mouth: 0x2f5a1f }, horns: { kind: "devil", c: 0xffc93f, tip: 0xe08a24 }, ears: { kind: "side", c: 0x62b83a, inner: 0xffb0a0, size: 7 }, crowns: [{ kind: "tuft", c: 0x2f6a24, c2: 0x2f6a24 }] },
  },
  "quaternius-monster-yeti": {
    plan: "imp", coat: { main: 0xf4f9ff, wool: true }, body: [12, 7, 10], legs: { h: 2, w: 4, foot: 0x5f94d8 }, arms: { kind: "arm", c: 0xf4f9ff, tip: 0x5f94d8, size: 6 },
    head: { size: [16, 12, 12], coat: { main: 0xf4f9ff, wool: true, marks: [{ at: [0, -0.15, 1], r: [0.8, 0.7, 0.6], c: 0x6fa8ea }] }, eyes: { at: [2, 4] }, muzzle: { size: [6, 3, 1], y: 1, c: 0x94c4f8, mouth: 0x2f4a8a }, horns: { kind: "bull", c: 0xd9a868, tip: 0x8a5a3a }, crowns: [{ kind: "tuft", c: 0xf4f9ff, c2: 0xc9dcf6 }, { kind: "fangs", c: SNOW }] },
  },
  "quaternius-monster-cthulhu": {
    plan: "imp", coat: { main: 0x2fa07a, belly: 0xb8e8a0 }, body: [10, 6, 9], legs: { h: 2, foot: 0x1f7058 }, arms: { kind: "arm", c: 0x2fa07a, size: 5 }, back: { kind: "batwings", c: 0x8a5ad0, c2: 0x5f36a8 },
    head: { size: [15, 12, 12], coat: { main: 0x2fa07a, marks: [{ at: [0.4, 0.95, 0], r: [0.24, 0.3, 0.3], c: 0x1f7a5f }, { at: [0, 0.95, -0.5], r: [0.24, 0.3, 0.3], c: 0x1f7a5f }] }, eyes: { at: [2, 5], colour: 0x2a1040 }, crowns: [{ kind: "beardlets", c: 0x4fc498, c2: 0x2fa07a }] },
  },
  "quaternius-monster-cactus": {
    plan: "imp", coat: { main: 0xe07a3a, belly: 0xb8562a }, body: [12, 5, 11], legs: { h: 1.6, c: 0xb8562a }, arms: { kind: "branch", c: 0x3fa850, tip: 0x6fd07a, size: 5 },
    head: { size: [13, 14, 12], round: 3, coat: { main: 0x3fa850, marks: [[0.36, 0.7], [0.36, -0.9], [0.85, 0.2], [0.85, -0.5], [0, 0.4]].flatMap(([x, y]) => [{ at: [x!, y!, 1] as const, r: [0.09, 0.1, 1.4] as const, c: 0xfff6c8 }]) }, eyes: { at: [2, 5] }, muzzle: { size: [3, 1, 0.4], y: 3, c: 0x3fa850, mouth: 0x1f5a2a }, crowns: [{ kind: "flower", c: 0xff6f9f, c2: 0xffe066 }] },
  },
  "quaternius-monster-tree": {
    plan: "imp", coat: { main: 0xb0743f }, body: [9, 5, 9], legs: { h: 1.4, w: 4.4, foot: 0x6d4022 }, arms: { kind: "branch", c: 0xb0743f, tip: 0x5fb83f, size: 4 },
    head: { size: [11, 11, 10], coat: { main: 0xcf9258, marks: [{ at: [0.8, -0.4, 0.4], r: [0.08, 0.9, 0.8], c: 0x9a6034 }, { at: [0.3, 0, -1], r: [0.08, 0.9, 0.5], c: 0x9a6034 }] }, eyes: { at: [1, 3] }, muzzle: { size: [3, 1, 0.4], y: 1, c: 0xcf9258, mouth: 0x4a2418 }, crowns: [{ kind: "leaves", c: 0x4fae3a, c2: 0x2f7f2c }] },
  },
  "quaternius-monster-yellow-dragon": {
    plan: "dino", coat: { main: 0xffca2f, belly: 0xfff3b8 }, body: [11, 9, 11], legs: { h: 3, w: 4, foot: 0xe08a24 }, arms: { kind: "tiny", c: 0xffca2f, tip: 0xe08a24 }, tail: { kind: "arrow", c: 0xffca2f, c2: 0xe8502a }, back: { kind: "batwings", c: 0xff8a3a, c2: 0xe8502a },
    head: { size: [14, 11, 11], eyes: { at: [2, 5], colour: 0x2f5a3a }, muzzle: { size: [8, 4, 2], y: 0, c: 0xffe27a, nostrils: 0xc87a1f, mouth: 0xb85a1f }, horns: { kind: "goat", c: 0xe8502a }, crowns: [{ kind: "ridge", c: 0xe8502a, c2: 0xff8a3a }] },
  },
  // A panda first; only the golden horn tells that it is none.
  "quaternius-monster-panda": {
    plan: "fourLegs", coat: { main: 0xfff4e4, marks: [{ at: [0, 0, 0.5], r: [3, 3, 0.5], c: 0x4a2c70 }] }, body: [12, 8, 13], legs: { h: 3, w: 4, c: 0x4a2c70, foot: 0x34204f }, tail: { kind: "puff", c: 0x4a2c70 },
    head: { size: [16, 12, 11], coat: { main: 0xfff4e4, marks: [{ at: [0.5, -0.02, 1], r: [0.36, 0.52, 0.9], c: 0x4a2c70 }] }, eyes: { at: [2, 4], colour: 0x160c24, rim: false }, muzzle: { size: [5, 3, 1], y: 1, c: SNOW, nose: { c: DARK, w: 3, h: 1 }, mouth: 0x6a3a5a }, ears: { kind: "round", c: 0x4a2c70, inner: 0x34204f, size: 6 }, horns: { kind: "one", c: 0xffc93f } },
  },
  "quaternius-monster-pig": {
    plan: "fourLegs", coat: { main: 0xd878d8, belly: 0xf6b8ec }, body: [12, 8, 12], legs: { h: 3, foot: 0x7a2f80 }, tail: { kind: "curl", c: 0x9a3a9a }, arms: { kind: "feather", c: 0xfff6dc, tip: 0xf2c86a, size: 11 },
    head: { size: [14, 11, 11], eyes: { at: [3, 6] }, ears: { kind: "fold", c: 0xd878d8, inner: 0xa848a8, size: 4 }, muzzle: { size: [8, 6, 3], y: 0, c: 0xe88ad8, disc: 0xff9ac0, nostrils: 0x8a2a6a } },
  },
  "quaternius-monster-deer": {
    plan: "fourLegs", coat: { main: 0x3f5fa8, belly: 0x9fd8f0, marks: [[0.6, 0.8, 0.5], [0.7, 0.7, -0.1], [0.6, 0.8, -0.6]].map(([x, y, z]) => ({ at: [x!, y!, z!], r: [0.24, 0.2, 0.12], c: 0x8ff8e8 })) }, body: [9, 7, 12], legs: { h: 4, w: 2.4, foot: 0x243a78 }, tail: { kind: "puff", c: 0x9fd8f0 },
    head: { size: [13, 11, 10], eyes: { at: [2, 4], colour: 0x161a4a }, muzzle: { size: [5, 4, 2], y: 0, c: 0x9fd8f0, nose: { c: 0x243a78, w: 3, h: 2 } }, ears: { kind: "side", c: 0x3f5fa8, inner: 0x9fd8f0, size: 5 }, horns: { kind: "antlers", c: 0x8ff8e8 }, cheeks: 0x8ff8e8 },
  },
  "quaternius-monster-ghost": {
    plan: "blob", hover: 3, coat: { main: 0xf8f6ff }, hem: { kind: "drip", h: 4, c: 0xf8f6ff, c2: 0xa99cf0 }, arms: { kind: "fin", c: 0xf8f6ff, tip: 0xa99cf0, size: 5 },
    head: { size: [15, 14, 13], round: 2.6, coat: { main: 0xf8f6ff, marks: [{ at: [0, -0.8, -1], r: [0.8, 0.3, 0.9], c: 0xc9c2f2 }] }, eyes: { at: [2, 5], style: "tall", colour: 0x2a1c4a }, muzzle: { size: [3, 2, 0.3], y: 2, c: 0xf8f6ff, mouth: 0x6a4aa8 } },
  },
  "quaternius-monster-mushroom": {
    plan: "blob", coat: { main: 0xffeccb }, hem: { kind: "stem", h: 2, c: 0xffeccb, c2: 0xe0b888 },
    head: { size: [13, 11, 12], coat: { main: 0xffeccb }, eyes: { at: [2, 3] }, muzzle: { size: [3, 1, 0.3], y: 1, c: 0xffeccb, mouth: 0x9a4a3a }, crowns: [{ kind: "cap", c: 0xe0343a, c2: 0xffd8a8 }] },
  },
  "quaternius-monster-skull": {
    plan: "blob", hover: 4, coat: { main: 0xfff6dc }, hem: { kind: "jaw", h: 3, c: 0xeedfb4, c2: 0x5a3f68 },
    head: { size: [15, 12, 13], round: 2.6, coat: { main: 0xfff6dc, marks: [{ at: [0, -0.62, 1], r: [0.13, 0.2, 0.5], c: 0x4a3058 }] }, eyes: { at: [1, 3], style: "hollow", colour: 0x3a2150 }, crowns: [{ kind: "flame", c: 0x7a5af0, c2: 0x5fe8e0 }], cheeks: false },
  },
  // Four families of small helpers, two of each.
  "gobkit-pet-minion-a01": {
    plan: "imp", coat: { main: 0x3f9f3a, stripes: { c: 0x6fc84a, count: 5, share: 0.5 } }, body: [11, 5, 9], legs: { h: 2, c: 0xc8e85a, foot: 0x5a9a2a }, arms: { kind: "arm", c: 0xc8e85a, size: 4 },
    head: { size: [14, 11, 12], coat: { main: 0xd6ec6a }, eyes: { at: [2, 4], colour: 0x2a4a1a }, muzzle: { size: [3, 1, 0.3], y: 2, c: 0xd6ec6a, mouth: 0x4a6a1f }, crowns: [{ kind: "sprout", c: 0x4fb03a, c2: 0x7a9a2a }] },
  },
  "gobkit-pet-minion-a02": {
    plan: "imp", coat: { main: 0xd8402a, stripes: { c: 0xf28a2a, count: 5, share: 0.5 } }, body: [11, 5, 9], legs: { h: 2, c: 0xffc86a, foot: 0x9a4a24 }, arms: { kind: "arm", c: 0xffc86a, size: 4 },
    head: { size: [14, 11, 12], coat: { main: 0xffc86a }, eyes: { at: [2, 3] }, muzzle: { size: [3, 1, 0.3], y: 1, c: 0xffc86a, mouth: 0x8a3a1f }, crowns: [{ kind: "acorn", c: 0x9a5a2c, c2: 0x6d3b20 }] },
  },
  "gobkit-pet-minion-b01": {
    plan: "imp", coat: { main: 0x8f62e8, belly: 0xe0c8ff, wool: true }, body: [11, 6, 9], legs: { h: 2, foot: 0x5a35a8 }, arms: { kind: "arm", c: 0x8f62e8, size: 5 }, tail: { kind: "puff", c: 0xffc93f },
    head: { size: [16, 12, 12], coat: { main: 0x8f62e8, wool: true, marks: [{ at: [0, -0.5, 1], r: [0.7, 0.56, 0.5], c: 0xe0c8ff }] }, eyes: { at: [2, 5] }, muzzle: { size: [4, 2, 0.6], y: 2, c: 0xe0c8ff, mouth: 0x4a2488 }, horns: { kind: "bull", c: BONE, tip: 0xe8b878 } },
  },
  "gobkit-pet-minion-b02": {
    plan: "imp", coat: { main: 0x1fb0b8, belly: 0xc0f8f0 }, body: [10, 6, 9], legs: { h: 2, foot: 0x147a88 }, arms: { kind: "arm", c: 0x1fb0b8, size: 5 }, tail: { kind: "fish", c: 0x1fb0b8, c2: 0xff7a4a },
    head: { size: [16, 11, 12], coat: { main: 0x1fb0b8, marks: [{ at: [0, -0.5, 1], r: [0.7, 0.56, 0.5], c: 0xc0f8f0 }] }, eyes: { at: [3, 4] }, muzzle: { size: [6, 2, 0.6], y: 1, c: 0xc0f8f0, mouth: 0x0f5f70 }, ears: { kind: "fin", c: 0xff7a4a, tip: 0xffc06a, size: 6 }, crowns: [{ kind: "crest", c: 0xff7a4a, c2: 0xffc06a }] },
  },
  "gobkit-pet-minion-c01": {
    plan: "blob", coat: { main: 0xff6fa8 }, hem: { kind: "puddle", h: 2, c: 0xff6fa8, c2: 0xe04a88 },
    head: { size: [15, 12, 14], round: 2.4, coat: { main: 0xff6fa8, marks: [{ at: [-0.5, 0.7, 0.4], r: [0.26, 0.26, 0.4], c: 0xffc4dc, one: true }, { at: [0.45, 0.3, -1], r: [0.2, 0.2, 0.6], c: 0xffc4dc, one: true }, { at: [-0.3, -0.1, -1], r: [0.14, 0.14, 0.6], c: 0xffc4dc, one: true }] }, eyes: { at: [2, 3] }, muzzle: { size: [3, 1, 0.3], y: 2, c: 0xff6fa8, mouth: 0x9a1f54 }, crowns: [{ kind: "drop", c: 0xff6fa8, c2: 0xffc4dc }], cheeks: 0xe0306a },
  },
  "gobkit-pet-minion-c02": {
    plan: "blob", coat: { main: 0x3fb0f4 }, hem: { kind: "puddle", h: 2, c: 0x3fb0f4, c2: 0x2486cc },
    head: { size: [15, 12, 14], round: 2.4, coat: { main: 0x3fb0f4, marks: [{ at: [-0.5, 0.7, 0.4], r: [0.26, 0.26, 0.4], c: 0xc4ecff, one: true }] }, eyes: { at: [2, 3] }, muzzle: { size: [3, 1, 0.3], y: 2, c: 0x3fb0f4, mouth: 0x12507f }, crowns: [{ kind: "leaf", c: 0x5fc04a, c2: 0x3f8f34 }] },
  },
  // Boulders that woke up: uneven, with stone fists; one with moss and a flower, one with crystals growing out of it.
  "gobkit-pet-minion-d01": {
    plan: "blob", coat: { main: 0x9a8494 }, hem: { kind: "feet", h: 2, c: 0x8a7488, c2: 0x5f4c66 }, arms: { kind: "stone", c: 0x7f6a80, tip: 0xb8a2ac },
    head: { size: [18, 14, 16], coat: { main: 0x9a8494, marks: [{ at: [0.55, -0.72, 0.8], r: [0.3, 0.1, 0.6], c: 0x6d5870, one: true }, { at: [0.8, 0.35, 0.6], r: [0.08, 0.3, 0.6], c: 0x6d5870, one: true }, { at: [-0.3, -0.3, -1], r: [0.1, 0.5, 0.6], c: 0x6d5870, one: true }] }, eyes: { at: [2, 4], colour: 0x2f2138 }, muzzle: { size: [4, 1, 0.3], y: 2, c: 0x9a8494, mouth: 0x4a3650 }, crowns: [{ kind: "lumps", c: 0x8f798b, c2: 0xb09aa6 }, { kind: "moss", c: 0x5fa83a, c2: 0x8fcf4a }, { kind: "fern", c: 0x3f8f34, c2: 0xff7fa8 }] },
  },
  "gobkit-pet-minion-d02": {
    plan: "blob", coat: { main: 0xd08a4a }, hem: { kind: "feet", h: 2, c: 0xb87238, c2: 0x7a4426 }, arms: { kind: "stone", c: 0xb06a34, tip: 0xe8b070 },
    head: { size: [18, 14, 16], coat: { main: 0xd08a4a, marks: [{ at: [-0.7, 0.3, 0.7], r: [0.07, 0.4, 0.6], c: 0x9a50d8, one: true }, { at: [-0.55, -0.1, 0.8], r: [0.22, 0.09, 0.6], c: 0x9a50d8, one: true }, { at: [0.3, 0.1, -1], r: [0.09, 0.6, 0.6], c: 0x9a50d8, one: true }] }, eyes: { at: [2, 4], colour: 0x3a1f4a }, muzzle: { size: [4, 1, 0.3], y: 2, c: 0xd08a4a, mouth: 0x6a3820 }, crowns: [{ kind: "lumps", c: 0xc07c3e, c2: 0xe6aa66 }, { kind: "geode", c: 0xe6a0ff, c2: 0x9a48dc }] },
  },
};
