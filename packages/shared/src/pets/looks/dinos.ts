import type { PetLook } from "../petLook.js";

const BONE = 0xfff0cf, SNOW = 0xffffff;

/** Small dinosaurs, on two legs and on four. */
export const DINOS: Readonly<Record<string, PetLook>> = {
  "gobkit-pet-dino-trex": {
    plan: "dino", coat: { main: 0x5fae3c, belly: 0xf2e58c, stripes: { c: 0x3f8a30, count: 4, share: 0.4, reach: 0.9 } }, body: [11, 10, 12], legs: { h: 4, w: 4 }, arms: { kind: "tiny", c: 0x5fae3c, tip: BONE }, tail: { kind: "thick", c: 0x5fae3c, c2: 0xf2e58c },
    head: { size: [16, 12, 13], coat: { main: 0x5fae3c, marks: [[0.4, 0.6], [0.34, 0.2], [0.24, -0.2]].map(([w, y]) => ({ at: [0, y!, -1] as const, r: [w!, 0.12, 0.8] as const, c: 0x2f7228 })) }, eyes: { at: [3, 6] }, muzzle: { size: [12, 5, 3], y: 0, c: 0x86cf58, nostrils: 0x2f6a24 }, crowns: [{ kind: "fangs", c: SNOW }] },
  },
  "gobkit-pet-dino-carnotaurus": {
    plan: "dino", coat: { main: 0xc8452a, belly: 0xffd09a, marks: [{ at: [0.8, 0.5, 0.3], r: [0.3, 0.4, 0.2], c: 0x8f2a24 }, { at: [0.8, 0.4, -0.4], r: [0.3, 0.4, 0.2], c: 0x8f2a24 }] }, body: [11, 9, 12], legs: { h: 4, w: 4 }, arms: { kind: "tiny", c: 0xc8452a, tip: BONE, size: 1.6 }, tail: { kind: "thick", c: 0xc8452a, c2: 0xffd09a }, back: { kind: "ridge", c: 0x8f2a24 },
    head: { size: [13, 11, 12], eyes: { at: [2, 5], colour: 0x5a1a10 }, muzzle: { size: [9, 5, 2], y: 0, c: 0xe0643f, nostrils: 0x6a1a1a }, horns: { kind: "devil", c: 0x5a2a30, tip: BONE }, crowns: [{ kind: "fangs", c: SNOW }] },
  },
  "gobkit-pet-dino-spinosaurus": {
    plan: "dino", coat: { main: 0x2f9a88, belly: 0xe6f0b0 }, body: [10, 9, 13], legs: { h: 4, w: 4 }, arms: { kind: "tiny", c: 0x2f9a88, tip: BONE }, tail: { kind: "thick", c: 0x2f9a88, c2: 0xe6f0b0 }, back: { kind: "sail", c: 0xff9a3f, c2: 0xd8502a },
    head: { size: [12, 10, 11], eyes: { at: [2, 5] }, muzzle: { size: [7, 4, 6], y: 0, c: 0x54b8a4, nostrils: 0x1a5f58 }, crowns: [{ kind: "crest", c: 0xff9a3f, c2: 0xd8502a }] },
  },
  "gobkit-pet-dino-oviraptor": {
    plan: "dino", coat: { main: 0xcf6a34, belly: 0xffe6b8, stripes: { c: 0x8f3c28, count: 4, share: 0.36, reach: 1 } }, body: [9, 7, 12], legs: { h: 5, w: 3, foot: 0x8f3c28 }, arms: { kind: "tiny", c: 0xcf6a34, tip: BONE, size: 3.4 }, tail: { kind: "thick", c: 0xcf6a34, c2: 0xffe6b8 },
    head: { size: [10, 8, 10], up: 4, ahead: 1, neck: 2, coat: { main: 0xcf6a34, belly: 0xffe6b8 }, eyes: { at: [1, 3] }, muzzle: { size: [5, 3, 1.6], y: 0, c: 0xf3a860, nostrils: 0x7a2f20 }, crowns: [{ kind: "bone", c: 0xffe6b8, c2: 0xe8503a }] },
  },
  "gobkit-pet-dino-pachycephalosaurus": {
    plan: "dino", coat: { main: 0x8a68c8, belly: 0xf0dcff }, body: [10, 9, 11], legs: { h: 3, w: 3.6 }, arms: { kind: "tiny", c: 0x8a68c8 }, tail: { kind: "thick", c: 0x8a68c8, c2: 0xf0dcff },
    head: { size: [13, 10, 11], eyes: { at: [2, 4] }, muzzle: { size: [7, 4, 2], y: 0, c: 0xb090e8, nostrils: 0x4a2f80, mouth: 0x4a2f80 }, crowns: [{ kind: "studs", c: BONE }, { kind: "dome", c: 0xf0a850, c2: 0xffcf86 }] },
  },
  "gobkit-pet-dino-ankylosaurus": {
    plan: "fourLegs", coat: { main: 0xe0aa50, belly: 0xffe2a8 }, body: [14, 8, 14], legs: { h: 2, w: 4, foot: 0x9a6a30 }, tail: { kind: "club", c: 0xe0aa50, c2: 0x8f5530 }, back: { kind: "shell", c: 0xa8683a, c2: 0x8f5530 },
    head: { size: [13, 10, 10], coat: { main: 0xe0aa50, marks: [{ at: [0, 1, 0], r: [1.2, 0.5, 1.6], c: 0xa8683a }] }, eyes: { at: [2, 4] }, muzzle: { size: [7, 4, 2], y: 0, c: 0xffd078, nostrils: 0x9a6a30, mouth: 0x9a6a30 }, horns: { kind: "studs", c: BONE } },
  },
  "gobkit-pet-dino-stegosaurus": {
    plan: "fourLegs", coat: { main: 0x4fae6a, belly: 0xe8f0a0 }, body: [12, 9, 15], legs: { h: 3, w: 3.6, foot: 0x357a4a }, tail: { kind: "spiked", c: 0x4fae6a, c2: BONE }, back: { kind: "plates", c: 0xff8a3a, c2: 0xe0502a },
    head: { size: [12, 10, 10], up: -2, eyes: { at: [2, 5] }, muzzle: { size: [6, 4, 3], y: 0, c: 0x7cc88a, nostrils: 0x2a6a40, mouth: 0x2a6a40 } },
  },
  "gobkit-pet-dino-triceratops": {
    plan: "fourLegs", coat: { main: 0x5a86d8, belly: 0xd8e8ff }, body: [13, 9, 13], legs: { h: 3, w: 4, foot: 0x3a5fa8 }, tail: { kind: "stub", c: 0x5a86d8 },
    head: { size: [14, 11, 11], eyes: { at: [3, 5] }, muzzle: { size: [7, 5, 3], y: 0, c: 0xf6d080, nostrils: 0x9a7a3a }, horns: { kind: "brow", c: BONE }, crowns: [{ kind: "frill", c: 0x3f68b8, c2: 0xff8a4a }] },
  },
  "gobkit-pet-dino-plesiosaurus": {
    plan: "fourLegs", coat: { main: 0x2fa0b8, belly: 0xdff8f0, marks: [[0.4, 0.9, 0.2], [0.7, 0.6, -0.4], [0, 1, -0.6]].map(([x, y, z]) => ({ at: [x!, y!, z!], r: [0.26, 0.44, 0.24], c: 0x175f80 })) }, body: [13, 7, 14], legs: { h: 1, w: 3, kind: "flipper", c: 0x1f7a98 }, tail: { kind: "thick", c: 0x2fa0b8, c2: 0xdff8f0 },
    head: { size: [12, 9, 11], up: 9, ahead: 0, eyes: { at: [2, 4] }, muzzle: { size: [7, 3, 2], y: 0, c: 0x62c4d4, nostrils: 0x145a70 } },
  },
  "gobkit-pet-dino-pterodactylus": {
    plan: "flyer", hover: 6, coat: { main: 0xe0803a, belly: 0xffdc9a }, body: [8, 8, 10], legs: { h: 2, c: 0xb85a24 }, arms: { kind: "bat", c: 0xf0a860, tip: 0xb85a24, size: 12 }, tail: { kind: "sting", c: 0xe0803a, c2: 0xb85a24 },
    head: { size: [12, 10, 10], eyes: { at: [2, 5] }, muzzle: { size: [4, 4, 7], y: 1, c: 0xffd070 }, crowns: [{ kind: "crest", c: 0xd83a34, c2: 0xff8a4a }] },
  },
};
