import type { PetLook } from "../petLook.js";

const SNOW = 0xffffff, CREAM = 0xfff1d6, ORANGE = 0xf58a24, NIGHT = 0x2a2c4a, COMB = 0xe0303c, YELLOW = 0xffc52f;

/** Everything with feathers. */
export const BIRDS: Readonly<Record<string, PetLook>> = {
  "animal-chick": {
    plan: "bird", coat: { main: 0xffd23f, belly: 0xffe98a }, body: [11, 8, 10], legs: { h: 2 }, arms: { kind: "wing", c: 0xf6b92a, size: 6 }, tail: { kind: "stub", c: 0xf6b92a },
    head: { size: [13, 11, 11], eyes: { at: [2, 4] }, beak: { kind: "cone", y: 2, c: ORANGE }, crowns: [{ kind: "tuft", c: 0xf6b92a, c2: 0xf6b92a }] },
  },
  "quaternius-monster-chicken": {
    plan: "bird", coat: { main: 0xfffaf0, belly: 0xffe9c8 }, body: [13, 10, 13], legs: { h: 3, c: YELLOW }, arms: { kind: "wing", c: 0xfff3dc, tip: 0xf0cf9a, size: 9 }, tail: { kind: "plume", c: 0xfffaf0, c2: 0xf6dcb0 },
    head: { size: [11, 10, 10], up: 1, eyes: { at: [2, 4] }, beak: { kind: "cone", y: 2, c: YELLOW, wattle: COMB }, crowns: [{ kind: "comb", c: COMB, c2: 0xc02030 }] },
  },
  "gobkit-pet-bird-rooster": {
    plan: "bird", coat: { main: 0xb8402a, belly: 0x7a2430 }, body: [11, 9, 12], legs: { h: 4, c: YELLOW }, arms: { kind: "wing", c: 0x1f8a6a, tip: 0x1f4f8a, size: 8 }, tail: { kind: "plume", c: 0x1f8a6a, c2: 0x243f8f },
    head: { size: [11, 10, 10], up: 2, coat: { main: 0xf2a42a, marks: [{ at: [0, 1, 0], r: [1.2, 0.8, 1.6], c: 0xe07a24 }] }, eyes: { at: [2, 4] }, beak: { kind: "cone", y: 2, c: 0xffdf7a, wattle: COMB }, crowns: [{ kind: "comb", c: COMB, c2: 0xc02030 }] },
  },
  "animal-penguin": {
    plan: "bird", coat: { main: NIGHT, marks: [{ at: [0, -0.1, 1], r: [0.8, 1, 0.9], c: SNOW }] }, body: [12, 10, 10], legs: { h: 1.4, w: 2.4 }, arms: { kind: "flipper", c: NIGHT }, tail: { kind: "stub", c: NIGHT },
    head: { size: [13, 11, 11], coat: { main: NIGHT, marks: [{ at: [0.6, -0.1, 0.8], r: [0.64, 0.66, 1.2], c: SNOW }, { at: [0, -0.6, 1], r: [0.6, 0.5, 0.6], c: SNOW }] }, eyes: { at: [2, 4] }, beak: { kind: "cone", y: 2, c: ORANGE } },
  },
  "quaternius-monster-penguin": {
    plan: "bird", coat: { main: 0x3f94e0, marks: [{ at: [0, -0.1, 1], r: [0.8, 1, 0.9], c: 0xeafaff }] }, body: [13, 10, 11], legs: { h: 1.4, w: 2.4, c: 0xffb03a }, arms: { kind: "flipper", c: 0x2f74c0 }, tail: { kind: "stub", c: 0x2f74c0 },
    head: { size: [14, 11, 11], coat: { main: 0x3f94e0, marks: [{ at: [0, -0.4, 1], r: [0.86, 0.66, 0.6], c: 0xeafaff }] }, eyes: { at: [2, 4], colour: 0x1f2f6a }, beak: { kind: "cone", y: 2, c: 0xffb03a }, crowns: [{ kind: "crystals", c: 0xd6f8ff, c2: 0x8fd8f4 }] },
  },
  "gobkit-pet-bird-penguin": {
    plan: "bird", coat: { main: 0x2f3560, marks: [{ at: [0, -0.2, 1], r: [0.78, 0.9, 0.9], c: SNOW }] }, body: [12, 10, 10], legs: { h: 1.4, w: 2.4, c: 0xff9fa8 }, arms: { kind: "flipper", c: 0x2f3560 }, tail: { kind: "stub", c: 0x2f3560 },
    head: { size: [13, 11, 11], coat: { main: 0x2f3560 }, eyes: { at: [2, 4], style: "glow", colour: 0xd8303c }, beak: { kind: "cone", y: 1, c: 0xe85a2a }, crowns: [{ kind: "eyebrows", c: 0xffd83a }, { kind: "tuft", c: NIGHT, c2: NIGHT }], cheeks: false },
  },
  "gobkit-pet-animal-duck": {
    plan: "bird", coat: { main: 0xb58452, belly: 0xf0dcb8, marks: [{ at: [0, 0.4, 1], r: [2, 1, 0.5], c: 0x8a4a2c }] }, body: [12, 8, 13], legs: { h: 2 }, arms: { kind: "wing", c: 0xd9b07c, tip: 0x3f6fd0, size: 9 }, tail: { kind: "stub", c: SNOW },
    head: { size: [13, 11, 11], up: 1, coat: { main: 0x1f9a5f, marks: [{ at: [0, -1, 0], r: [3, 0.3, 3], c: SNOW }] }, eyes: { at: [2, 5] }, beak: { kind: "flat", y: 2, c: YELLOW }, cheeks: false },
  },
  "gobkit-pet-animal006-goose": {
    plan: "bird", coat: { main: SNOW, belly: 0xdfe8f8 }, body: [12, 8, 14], legs: { h: 3 }, arms: { kind: "wing", c: 0xf3f6ff, tip: 0xb8c8ea, size: 10 }, tail: { kind: "feathers", c: SNOW, c2: 0xb8c8ea },
    head: { size: [11, 9, 10], up: 6, eyes: { at: [2, 4] }, beak: { kind: "flat", y: 1, c: ORANGE } },
  },
  "gobkit-pet-animalb-owl": {
    plan: "bird", coat: { main: 0x9a5f34, marks: [{ at: [0, -0.1, 1], r: [0.76, 1, 0.8], c: 0xf3d29a }] }, body: [12, 9, 10], legs: { h: 1.4, w: 2.4, c: YELLOW }, arms: { kind: "wing", c: 0x7a4626, tip: 0x5a3220, size: 8 }, tail: { kind: "stub", c: 0x7a4626 },
    head: { size: [15, 12, 11], coat: { main: 0x9a5f34, marks: [{ at: [0.52, 0, 1], r: [0.56, 0.66, 1.3], c: 0xf3d29a }] }, eyes: { at: [1, 4], style: "owl", colour: 0xffb81f }, beak: { kind: "cone", y: 2, c: 0x4a3440 }, ears: { kind: "tuft", c: 0x7a4626, size: 4 }, cheeks: false },
  },
  "animal-parrot": {
    plan: "bird", coat: { main: 0x3fb84a, belly: 0xb6e04a }, body: [10, 9, 10], legs: { h: 2, c: 0x5a5470 }, arms: { kind: "wing", c: 0x2f9a40, tip: 0x2f62d8, size: 9 }, tail: { kind: "feathers", c: 0x2f9a40, c2: COMB },
    head: { size: [13, 11, 11], coat: { main: 0x3fb84a, marks: [{ at: [0, 1, 0.8], r: [0.6, 0.5, 0.7], c: YELLOW }] }, eyes: { at: [2, 5] }, beak: { kind: "hook", y: 2, c: 0xffb03a, tip: 0xe07a24 }, crowns: [{ kind: "crest", c: YELLOW, c2: COMB }] },
  },
  "gobkit-pet-bird-macaw": {
    plan: "bird", coat: { main: 0xe0343a }, body: [10, 9, 10], legs: { h: 2, c: 0x5a5470 }, arms: { kind: "wing", c: YELLOW, tip: 0x2456d8, size: 9 }, tail: { kind: "feathers", c: 0xe0343a, c2: 0x2456d8 },
    head: { size: [13, 11, 11], coat: { main: 0xe0343a, marks: [{ at: [0.62, 0, 0.8], r: [0.52, 0.56, 0.9], c: SNOW }] }, eyes: { at: [2, 5] }, beak: { kind: "hook", y: 2, c: CREAM, tip: 0x33273a }, cheeks: false },
  },
  "gobkit-pet-bird-eagle": {
    plan: "bird", coat: { main: 0x6a4028, marks: [{ at: [0, -0.2, 1], r: [0.6, 0.8, 0.5], c: 0x875636 }] }, body: [12, 9, 11], legs: { h: 3, w: 2.4, c: YELLOW }, arms: { kind: "wing", c: 0x55321f, tip: 0x3f2418, size: 10 }, tail: { kind: "feathers", c: SNOW, c2: SNOW },
    head: { size: [13, 11, 11], coat: { main: SNOW }, eyes: { at: [2, 5], colour: 0x7a4410 }, beak: { kind: "hook", y: 2, c: YELLOW }, crowns: [{ kind: "tuft", c: SNOW, c2: 0xdfe4f4 }], cheeks: false },
  },
  "gobkit-pet-bird-flamingo": {
    plan: "bird", coat: { main: 0xff7a9c, belly: 0xffa8b8 }, body: [9, 6, 10], legs: { h: 7, w: 1, c: 0xc83a66 }, arms: { kind: "wing", c: 0xf2587f, tip: 0xc83a66, size: 5 }, tail: { kind: "stub", c: 0xf2587f },
    head: { size: [10, 8, 9], up: 6, eyes: { at: [2, 3], style: "small" }, beak: { kind: "bent", y: 1, c: 0xffe0c8, tip: 0x33273a } },
  },
  "gobkit-pet-bird-kiwi": {
    plan: "bird", coat: { main: 0x8a5a34, wool: true }, body: [13, 11, 13], legs: { h: 3, w: 2.4, c: 0xe0a868 },
    head: { size: [11, 10, 10], coat: { main: 0xa87448 }, eyes: { at: [2, 4], style: "bead" }, beak: { kind: "needle", y: 1, c: 0xf6dcae } },
  },
  "gobkit-pet-bird-peacock": {
    plan: "bird", coat: { main: 0x2458d0 }, body: [9, 8, 9], legs: { h: 3, c: 0x8a7a8a }, arms: { kind: "wing", c: 0x1f8fa0, tip: 0x1a5f8a, size: 6 }, tail: { kind: "eyes", c: 0x1fa070, c2: 0x187f5f },
    head: { size: [11, 10, 10], up: 2, coat: { main: 0x2f6ae8, marks: [{ at: [0.6, 0, 0.9], r: [0.46, 0.6, 0.6], c: SNOW }] }, eyes: { at: [2, 4] }, beak: { kind: "cone", y: 1, c: 0xffdf7a }, crowns: [{ kind: "feelers", c: 0x1f8fa0, c2: 0x4fe0c0 }], cheeks: false },
  },
  "gobkit-pet-bird-pelican": {
    plan: "bird", coat: { main: 0xfffaf2, belly: 0xffe3cf }, body: [12, 9, 13], legs: { h: 3 }, arms: { kind: "wing", c: 0xfff3e6, tip: 0x3f3f66, size: 10 }, tail: { kind: "stub", c: 0xfffaf2 },
    head: { size: [11, 10, 10], up: 3, eyes: { at: [2, 5] }, beak: { kind: "pouch", y: 2, c: 0xffc04a, tip: 0xf0702a }, crowns: [{ kind: "tuft", c: 0xffe9b0, c2: 0xffe9b0 }] },
  },
  "gobkit-pet-bird-toucan": {
    plan: "bird", coat: { main: 0x2a2440, marks: [{ at: [0, 0.4, 1], r: [0.8, 0.8, 0.7], c: 0xfff0b0 }] }, body: [11, 9, 10], legs: { h: 2, c: 0x4f86d8 }, arms: { kind: "wing", c: 0x3a3258, tip: 0x1c1830, size: 8 }, tail: { kind: "feathers", c: 0x2a2440, c2: COMB },
    head: { size: [12, 11, 10], coat: { main: 0x2a2440, marks: [{ at: [0.6, 0.05, 1], r: [0.5, 0.6, 0.9], c: 0x3fd0c8 }, { at: [0, -0.8, 1], r: [0.9, 0.5, 0.7], c: 0xfff0b0 }] }, eyes: { at: [2, 5], style: "small" }, beak: { kind: "huge", y: 2, c: 0xff9a24, tip: 0xc02a34 }, cheeks: false },
  },
  "gobkit-pet-bird-hummingbird": {
    plan: "flyer", hover: 7, coat: { main: 0x1fae72, belly: 0xf3f6e0 }, body: [8, 7, 10], arms: { kind: "clear", c: 0x7fe8c0, tip: 0x2f86c8, size: 9 }, tail: { kind: "feathers", c: 0x1f8a8a, c2: 0x2456b8 },
    head: { size: [12, 11, 10], coat: { main: 0x1fae72, marks: [{ at: [0, -0.8, 0.9], r: [0.9, 0.5, 0.8], c: 0xe8306a }] }, eyes: { at: [2, 4] }, beak: { kind: "needle", y: 2, c: 0x4a3a52 }, cheeks: false },
  },
};
