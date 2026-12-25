import type { PetLook } from "../petLook.js";

const SNOW = 0xffffff, CREAM = 0xfff1d6, ORANGE = 0xf58a24, NIGHT = 0x2a2c4a, COMB = 0xe0303c, YELLOW = 0xffc52f;

/** Everything with feathers. */
export const BIRDS: Readonly<Record<string, PetLook>> = {
  "animal-chick": {
    plan: "bird", coat: { main: 0xffd23f, belly: 0xffe98a, marks: [{ at: [0, 0.7, -0.9], r: [0.2, 0.7, 0.8], c: 0xd98a22 }] }, body: [11, 8, 10], legs: { h: 2 }, arms: { kind: "wing", c: 0xf6b92a, tip: 0xd98a22, size: 6 }, tail: { kind: "stub", c: 0xf6b92a, c2: 0xd98a22 },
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
    plan: "bird", coat: { main: NIGHT, marks: [{ at: [0, -0.1, 1], r: [0.8, 1, 0.9], c: SNOW }] }, body: [12, 10, 10], legs: { h: 2, w: 2.6 }, arms: { kind: "flipper", c: 0x4d5a9a, tip: 0xa3b8ec }, tail: { kind: "stub", c: NIGHT, c2: 0x5a6494 },
    head: { size: [13, 11, 11], coat: { main: NIGHT, marks: [{ at: [0.95, -0.3, -0.2], r: [0.34, 0.42, 0.5], c: 0xffb52e }, { at: [0.52, 0.06, 1], r: [0.62, 0.8, 0.9], c: SNOW }, { at: [0, -0.6, 1], r: [0.6, 0.5, 0.6], c: SNOW }] }, eyes: { at: [2, 4] }, beak: { kind: "cone", y: 2, c: ORANGE } },
  },
  "quaternius-monster-penguin": {
    plan: "bird", coat: { main: 0x3f94e0, marks: [{ at: [0, -0.1, 1], r: [0.8, 1, 0.9], c: 0xeafaff }] }, body: [13, 10, 11], legs: { h: 2, w: 2.6, c: 0xffb03a }, arms: { kind: "flipper", c: 0x2f74c0, tip: 0xb0ecff }, tail: { kind: "stub", c: 0x2f74c0, c2: 0xb0ecff },
    head: { size: [14, 11, 11], coat: { main: 0x3f94e0, marks: [{ at: [0, -0.4, 1], r: [0.86, 0.66, 0.6], c: 0xeafaff }] }, eyes: { at: [2, 4], colour: 0x1f2f6a }, beak: { kind: "cone", y: 2, c: 0xffb03a }, crowns: [{ kind: "crystals", c: 0xe2fbff, c2: 0x8fd8f4 }] },
  },
  "gobkit-pet-bird-penguin": {
    plan: "bird", coat: { main: 0x39406e, marks: [{ at: [0, -0.2, 1], r: [0.78, 0.9, 0.9], c: SNOW }] }, body: [12, 10, 10], legs: { h: 2, w: 2.6, c: 0xff8f9c }, arms: { kind: "flipper", c: 0x5563a4, tip: 0xb0c0f0 }, tail: { kind: "stub", c: 0x2c3159, c2: 0x6a76a8 },
    head: { size: [13, 11, 11], coat: { main: 0x39406e, marks: [{ at: [0.5, -0.16, 1], r: [0.56, 0.62, 0.9], c: SNOW }] }, eyes: { at: [2, 4] }, beak: { kind: "cone", y: 2, c: 0xf0642a }, crowns: [{ kind: "sweep", c: 0xffd83a }] },
  },
  "gobkit-pet-animal-duck": {
    plan: "bird", coat: { main: 0xb58452, belly: 0xf0dcb8, marks: [{ at: [0, 0.4, 1], r: [2, 1, 0.5], c: 0x8a4a2c }] }, body: [12, 8, 13], legs: { h: 2 }, arms: { kind: "wing", c: 0xd9b07c, tip: 0x3f6fd0, size: 9 }, tail: { kind: "stub", c: SNOW },
    head: { size: [13, 11, 11], up: 1, coat: { main: 0x1f9a5f, marks: [{ at: [0, -1, 0], r: [3, 0.3, 3], c: SNOW }] }, eyes: { at: [2, 5] }, beak: { kind: "flat", y: 2, c: YELLOW }, cheeks: false },
  },
  "gobkit-pet-animal006-goose": {
    plan: "bird", coat: { main: SNOW, belly: 0xdfe8f8 }, body: [11, 7, 14], legs: { h: 3 }, arms: { kind: "wing", c: 0xe9eefb, tip: 0x9fb2de, size: 9 }, tail: { kind: "feathers", c: SNOW, c2: 0xb8c8ea },
    head: { size: [8, 7, 8], up: 11, ahead: 1, neck: 1.5, eyes: { at: [1, 3], style: "bead" }, beak: { kind: "bill", y: 0, c: ORANGE, tip: 0xd86a1a }, cheeks: false },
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
    head: { size: [13, 11, 11], coat: { main: 0xe0343a, marks: [{ at: [0.6, 0.1, 1], r: [0.56, 0.72, 0.9], c: SNOW }] }, eyes: { at: [2, 5] }, beak: { kind: "hook", y: 2, c: CREAM, tip: 0x33273a }, cheeks: false },
  },
  "gobkit-pet-bird-eagle": {
    plan: "bird", coat: { main: 0x6a4028, marks: [{ at: [0, -0.2, 1], r: [0.6, 0.8, 0.5], c: 0x875636 }] }, body: [12, 9, 11], legs: { h: 3, w: 2.4, c: YELLOW }, arms: { kind: "wing", c: 0x7a4a2c, tip: 0x3f2418, size: 10 }, tail: { kind: "feathers", c: SNOW, c2: 0xe6ebf8 },
    head: { size: [13, 11, 11], coat: { main: SNOW, marks: [{ at: [0, -1, -0.6], r: [2, 0.34, 1], c: 0xd6dcf0 }] }, eyes: { at: [2, 4], colour: 0x4a2410, style: "tall" }, beak: { kind: "hook", y: 2, c: YELLOW }, crowns: [{ kind: "tuft", c: SNOW, c2: 0xdfe4f4 }], cheeks: false },
  },
  "gobkit-pet-bird-flamingo": {
    plan: "bird", coat: { main: 0xff7a9c, belly: 0xffa8b8 }, body: [9, 6, 10], legs: { h: 7, w: 1, c: 0xc83a66 }, arms: { kind: "wing", c: 0xf2587f, tip: 0xc83a66, size: 5 }, tail: { kind: "stub", c: 0xf2587f },
    head: { size: [10, 8, 9], up: 6, eyes: { at: [2, 3], style: "small" }, beak: { kind: "bent", y: 1, c: 0xffe0c8, tip: 0x33273a } },
  },
  "gobkit-pet-bird-kiwi": {
    plan: "bird", coat: { main: 0x7d4c2c, wool: true, marks: [[0.4, 0.5, -0.9], [0.75, 0, -0.6], [0, 0.1, -1], [0.9, 0.4, 0.2]].map(([x, y, z]) => ({ at: [x!, y!, z!], r: [0.1, 0.3, 0.3], c: 0xd9a468 })) }, body: [14, 11, 13], legs: { h: 3, w: 2.4, c: 0xe8b070 },
    head: { size: [11, 9, 10], coat: { main: 0xe0b078, marks: [{ at: [0, 1, -0.4], r: [0.9, 0.8, 1], c: 0x94603a }] }, eyes: { at: [2, 4] , style: "small" }, beak: { kind: "needle", y: 1, c: 0xfff3cc, tip: 0x5a3a2c } },
  },
  "gobkit-pet-bird-peacock": {
    plan: "bird", coat: { main: 0x2458d0 }, body: [9, 8, 9], legs: { h: 3, c: 0x8a7a8a }, arms: { kind: "wing", c: 0x1f8fa0, tip: 0x1a5f8a, size: 6 }, tail: { kind: "eyes", c: 0x1fa070, c2: 0x187f5f },
    head: { size: [11, 10, 10], up: 2, coat: { main: 0x2f6ae8, marks: [{ at: [0.6, 0, 0.9], r: [0.46, 0.6, 0.6], c: SNOW }] }, eyes: { at: [2, 4] }, beak: { kind: "cone", y: 1, c: 0xffdf7a }, crowns: [{ kind: "feelers", c: 0x1f8fa0, c2: 0x4fe0c0 }], cheeks: false },
  },
  "gobkit-pet-bird-pelican": {
    plan: "bird", coat: { main: 0xfffaf2, belly: 0xffe3cf }, body: [12, 8, 13], legs: { h: 3 }, arms: { kind: "wing", c: 0xfff3e6, tip: 0x3f3f66, size: 9 }, tail: { kind: "stub", c: 0xfffaf2, c2: 0x3f3f66 },
    head: { size: [10, 9, 9], up: 6, neck: 2, eyes: { at: [1, 5], style: "small" }, beak: { kind: "pouch", y: 1, c: 0xffd35a, tip: 0xf0862e }, crowns: [{ kind: "tuft", c: 0xffe9b0, c2: 0xffe9b0 }], cheeks: false },
  },
  "gobkit-pet-bird-toucan": {
    plan: "bird", coat: { main: 0x2a2440, marks: [{ at: [0, 0.4, 1], r: [0.8, 0.8, 0.7], c: 0xfff0b0 }, { at: [0, 0.3, -1], r: [0.5, 0.5, 0.5], c: 0xfff0b0 }] }, body: [11, 9, 10], legs: { h: 2, c: 0x4f86d8 }, arms: { kind: "wing", c: 0x4a4278, tip: 0x1c1830, size: 8 }, tail: { kind: "feathers", c: 0x2a2440, c2: COMB },
    head: { size: [12, 11, 10], coat: { main: 0x2a2440, marks: [{ at: [0.6, 0.05, 1], r: [0.5, 0.6, 0.9], c: 0x3fd0c8 }, { at: [0, -0.8, 1], r: [0.9, 0.5, 0.7], c: 0xfff0b0 }] }, eyes: { at: [2, 5], style: "small" }, beak: { kind: "huge", y: 2, c: 0xff9a24, tip: 0xc02a34 }, cheeks: false },
  },
  "gobkit-pet-bird-hummingbird": {
    plan: "flyer", hover: 6, coat: { main: 0x1fae72, marks: [{ at: [0, -0.2, 1], r: [0.8, 1, 1.1], c: 0xfdf6dc }] }, body: [8, 9, 9], arms: { kind: "feather", c: 0x35c890, tip: 0x2f6fc8, size: 10 }, tail: { kind: "feathers", c: 0x1f8a8a, c2: 0x2456b8 },
    head: { size: [12, 10, 10], coat: { main: 0x1fae72, marks: [{ at: [0, -0.92, 1], r: [0.5, 0.34, 0.6], c: 0xf0386a }] }, eyes: { at: [2, 4] }, beak: { kind: "needle", y: 1, c: 0x5a4668, tip: 0x33273a } },
  },
};
