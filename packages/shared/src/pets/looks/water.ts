import type { PetLook } from "../petLook.js";

const SNOW = 0xffffff, NIGHT = 0x1d1f45, YELLOW = 0xffd02f;

/** Who lives in the sea and on the beach. */
export const WATER: Readonly<Record<string, PetLook>> = {
  "animal-fish": {
    plan: "fish", coat: { main: 0xff7a1f }, arms: { kind: "fin", c: 0xff9a3f, tip: 0x3a2030 }, tail: { kind: "fish", c: 0xff7a1f, c2: 0x3a2030 }, back: { kind: "sailfin", c: 0xff9a3f, c2: 0x3a2030 },
    head: { size: [12, 13, 16], coat: { main: 0xff7a1f, marks: [{ at: [0, 0, 0.32], r: [9, 9, 0.17], c: SNOW }, { at: [0, 0, -0.5], r: [9, 9, 0.16], c: SNOW }] }, eyes: { at: [2, 5], back: 1 }, muzzle: { size: [4, 2, 0.6], y: 3, c: 0xffa860, mouth: 0x8a2a24 } },
  },
  "gobkit-pet-animal006-bluetang": {
    plan: "fish", coat: { main: 0x2458e0 }, arms: { kind: "fin", c: YELLOW, tip: 0xe8a01f }, tail: { kind: "fish", c: YELLOW, c2: YELLOW }, back: { kind: "sailfin", c: NIGHT, c2: 0x2458e0 },
    head: { size: [12, 13, 16], round: 2.4, coat: { main: 0x3f7cff, marks: [{ at: [0, 0.62, 1], r: [0.3, 0.3, 0.8], c: YELLOW }, { at: [0, 0.05, -0.45], r: [9, 0.3, 0.3], c: 0x3f7cff }, { at: [0, 0.25, -0.45], r: [9, 0.75, 0.7], c: NIGHT }] }, eyes: { at: [2, 4], back: 1, style: "tall" }, muzzle: { size: [4, 2, 1], y: 2, c: 0x8fb8ff, mouth: NIGHT } },
  },
  "gobkit-pet-animal-anglerfish": {
    plan: "fish", coat: { main: 0x5a4496 }, arms: { kind: "fin", c: 0x7a62c0, tip: 0x3f2f70 }, tail: { kind: "fish", c: 0x5a4496, c2: 0x7a62c0 },
    head: { size: [15, 12, 15], coat: { main: 0x5a4496, belly: 0x7a62c0, marks: [[0.5, 0.5, -0.4], [0.3, 0, -0.9], [0, 0.6, -0.8]].map(([x, y, z]) => ({ at: [x!, y!, z!] as const, r: [0.12, 0.16, 0.2] as const, c: 0x8ff8e8 })) }, eyes: { at: [2, 7], back: 2, style: "glow", colour: 0x8ff8e8 }, muzzle: { size: [12, 5, 2], y: 0, c: 0x3a2a60 }, crowns: [{ kind: "lamp", c: 0xfff27a, c2: 0x7a62c0 }, { kind: "fangs", c: SNOW }], cheeks: false },
  },
  "gobkit-pet-animal-shark": {
    plan: "fish", coat: { main: 0x4f86c0 }, arms: { kind: "fin", c: 0x4f86c0, tip: 0x37659a, size: 7 }, tail: { kind: "shark", c: 0x4f86c0, c2: 0x37659a }, back: { kind: "fin", c: 0x4f86c0, c2: 0x37659a },
    head: { size: [14, 11, 19], coat: { main: 0x4f86c0, belly: SNOW }, eyes: { at: [3, 6], back: 3 }, muzzle: { size: [8, 3, 0.8], y: 1, c: 0x7a2c44 }, crowns: [{ kind: "fangs", c: SNOW }], cheeks: false },
  },
  "gobkit-pet-animalb-whale": {
    plan: "fish", coat: { main: 0x3a78d0 }, arms: { kind: "fin", c: 0x2f62b0, tip: 0x244c90, size: 6 }, tail: { kind: "fluke", c: 0x3a78d0, c2: 0x244c90 },
    head: { size: [17, 13, 19], coat: { main: 0x3a78d0, belly: 0xeaf6ff }, eyes: { at: [4, 5], back: 3 }, muzzle: { size: [5, 1, 0.4], y: 3, c: 0xeaf6ff, mouth: 0x244c90 }, crowns: [{ kind: "spout", c: 0xbfeaff, c2: SNOW }] },
  },
  "gobkit-pet-animalb-fugu": {
    plan: "fish", coat: { main: 0xf6c23a }, arms: { kind: "fin", c: 0xffdf7a, tip: 0xe08a24, size: 5 }, tail: { kind: "fish", c: 0xf6c23a, c2: 0xe08a24 },
    head: { size: [15, 14, 15], round: 2.2, coat: { main: 0xf6c23a, belly: SNOW, marks: [{ at: [0.4, 0.9, 0], r: [0.2, 0.4, 0.2], c: 0xc07a1f }, { at: [0.5, 0.7, -0.5], r: [0.2, 0.4, 0.2], c: 0xc07a1f }] }, eyes: { at: [3, 6], back: 2 }, muzzle: { size: [5, 3, 1.4], y: 4, c: 0xffa8a0, mouth: 0x8a2a34 }, crowns: [{ kind: "spikes", c: 0xfff0c0 }] },
  },
  "gobkit-pet-animal-jellyfish": {
    plan: "blob", hover: 2, coat: { main: 0xf07ac8 }, hem: { kind: "strings", h: 9, c: 0xffc4ea, c2: 0xc058c8 },
    head: { size: [21, 11, 19], round: 2.2, coat: { main: 0xf07ac8, marks: [{ at: [0, -1, 0], r: [9, 0.4, 9], c: 0xffc4ea }, { at: [0.5, 0.7, 0.2], r: [0.16, 0.26, 0.2], c: 0xffc4ea }, { at: [0, 0.95, -0.5], r: [0.2, 0.3, 0.2], c: 0xffc4ea }] }, eyes: { at: [2, 4] }, muzzle: { size: [4, 1, 0.4], y: 2, c: 0xf07ac8, mouth: 0x8a2a78 } },
  },
  "gobkit-pet-animalb-seal": {
    plan: "crawler", coat: { main: 0x9fbce8, belly: 0xeaf3ff, marks: [[0.4, 0.9, -0.2], [0.8, 0.5, -0.5], [0.3, 0.9, -0.8]].map(([x, y, z]) => ({ at: [x!, y!, z!], r: [0.26, 0.36, 0.2], c: 0x5a7cc0 })) }, body: [12, 8, 16], arms: { kind: "flipper", c: 0x7fa0d8 }, tail: { kind: "fluke", c: 0x9fbce8, c2: 0x6f90c8 },
    head: { size: [14, 11, 11], coat: { main: 0x9fbce8, marks: [{ at: [0.3, 0.9, 0], r: [0.24, 0.34, 0.4], c: 0x5a7cc0 }] }, eyes: { at: [2, 4], style: "tall" }, muzzle: { size: [8, 4, 2], y: 0, c: SNOW, nose: { c: 0x2b1d33, w: 2, h: 2 }, mouth: 0x5a6a9a } },
  },
  "animal-crab": {
    plan: "crawler", coat: { main: 0xf0542a }, legs: { h: 3, c: 0xf0542a }, arms: { kind: "claw", c: 0xf0542a, tip: 0xc83a1c, size: 4 },
    head: { size: [17, 8, 12], coat: { main: 0xf0542a, belly: 0xffc48a, marks: [{ at: [0.5, 0.8, -0.2], r: [0.2, 0.4, 0.24], c: 0xff8a5a }] }, eyes: { at: [1, 8], style: "frog" }, muzzle: { size: [5, 2, 0.4], y: 2, c: 0xffc48a, mouth: 0x8a2a1c }, crowns: [{ kind: "stalks", c: 0xf0542a, c2: 0xf0542a }], cheeks: false },
  },
  "quaternius-monster-crab": {
    plan: "crawler", coat: { main: 0x6a3fc0 }, legs: { h: 3, c: 0x5a35a8 }, arms: { kind: "claw", c: 0x9a70f0, tip: 0x4a2a90, size: 5 },
    head: { size: [18, 9, 12], coat: { main: 0x6a3fc0, belly: 0xd8c0ff }, eyes: { at: [3, 3], colour: 0x22143f }, muzzle: { size: [6, 1, 0.4], y: 1, c: 0xd8c0ff, mouth: 0x3a1f70 }, crowns: [{ kind: "crest", c: 0xffc93f, c2: 0xffe890 }] },
  },
};
