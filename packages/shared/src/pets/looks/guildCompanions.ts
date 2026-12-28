import type { PetLook } from "../petLook.js";

const CREAM = 0xffedc6, INK = 0x261b38, SUN = 0xffbe50, ICE = 0xadf3fc;
const nose = { c: INK, w: 2, h: 1 };

/** One companion per original guild. Shared silhouettes feed the skinned models, sprites and thumbnails. */
export const GUILD_COMPANIONS = {
  "pet-ember-marten": {
    plan: "fourLegs", coat: { main: 0xad4436, belly: SUN }, body: [8, 7, 14], legs: { h: 3, foot: INK },
    tail: { kind: "bushy", c: 0xe95526, c2: SUN },
    head: { size: [14, 11, 11], eyes: { at: [2, 4] }, muzzle: { size: [6, 4, 3], y: 1, c: CREAM, nose },
      ears: { kind: "round", c: INK, inner: SUN }, crowns: [{ kind: "flame", c: 0xf45323, c2: SUN }] },
  },
  "pet-cloud-moth": {
    plan: "flyer", coat: { main: 0x6cd3c3, stripes: { c: CREAM, count: 3, share: 0.5 } }, body: [9, 8, 11],
    legs: { h: 2, c: INK }, arms: { kind: "clear", c: ICE, tip: 0x747dd6, size: 12 },
    head: { size: [13, 10, 10], eyes: { at: [2, 4], style: "big" }, crowns: [{ kind: "feelers", c: INK, c2: SUN }] },
  },
  "pet-dusk-raven": {
    plan: "bird", coat: { main: 0x393353, belly: 0x7765ae }, body: [11, 9, 12], legs: { h: 3, c: INK },
    arms: { kind: "wing", c: 0x605199, tip: 0xa886e8, size: 10 }, tail: { kind: "plume", c: 0x483c80, c2: 0xc691fa },
    head: { size: [13, 11, 11], eyes: { at: [2, 4], colour: SUN }, beak: { kind: "hook", y: 2, c: 0x9383bd, tip: INK },
      crowns: [{ kind: "sweep", c: 0x5f4e94, c2: 0xdcadff }] },
  },
  "pet-lantern-lynx": {
    plan: "fourLegs", coat: { main: 0x315164, belly: ICE, stripes: { c: INK, count: 4, share: 0.35 } },
    body: [10, 8, 12], legs: { h: 3, foot: 0x68e8b0 }, tail: { kind: "puff", c: 0x8ffad3 },
    head: { size: [15, 12, 11], eyes: { at: [2, 4], colour: 0x8ffad3 }, muzzle: { size: [6, 3, 1], y: 1, c: ICE, nose },
      ears: { kind: "tuft", c: INK, inner: 0x8ffad3, size: 6 }, crowns: [{ kind: "lamp", c: INK, c2: SUN }] },
  },
  "pet-prism-finch": {
    plan: "bird", coat: { main: 0xaf59aa, belly: 0xfaccf3 }, body: [11, 8, 10], legs: { h: 2, c: SUN },
    arms: { kind: "wing", c: 0x577ad8, tip: ICE, size: 7 }, tail: { kind: "feathers", c: 0x9f63c0, c2: 0x4df0ce },
    head: { size: [13, 11, 10], eyes: { at: [2, 4] }, beak: { kind: "cone", y: 2, c: SUN },
      crowns: [{ kind: "crystals", c: 0x4aecca, c2: 0xb29bff }] },
  },
  "pet-river-otter": {
    plan: "fourLegs", coat: { main: 0x885842, belly: CREAM }, body: [10, 7, 14], legs: { h: 2, foot: INK },
    tail: { kind: "thick", c: 0x643a29, c2: 0xeab277 },
    head: { size: [15, 11, 10], eyes: { at: [2, 5] }, muzzle: { size: [8, 4, 2], y: 1, c: CREAM, nose },
      ears: { kind: "round", c: 0x593831, inner: 0xeab277, size: 3 }, crowns: [{ kind: "leaf", c: 0x58cc9a, c2: 0xa4f6b0 }] },
  },
  "pet-copper-beetle": {
    plan: "flyer", coat: { main: 0xbd6232, stripes: { c: SUN, count: 2, share: 0.28 } },
    body: [12, 10, 13], legs: { h: 2, c: INK }, arms: { kind: "clear", c: 0xfbc976, tip: 0xb05a30, size: 9 },
    head: { size: [14, 11, 10], coat: { main: 0x843722 }, eyes: { at: [2, 4], colour: ICE }, horns: { kind: "one", c: SUN, tip: CREAM } },
  },
  "pet-comet-hare": {
    plan: "fourLegs", coat: { main: 0xf68fbc, belly: CREAM }, body: [9, 7, 11], legs: { h: 3, foot: CREAM },
    tail: { kind: "puff", c: SUN }, head: { size: [13, 11, 10], eyes: { at: [2, 4] },
      muzzle: { size: [5, 3, 1], y: 1, c: CREAM, nose }, ears: { kind: "long", c: 0xdc599e, inner: CREAM, tip: SUN, size: 9 } },
  },
  "pet-sky-grifflet": {
    plan: "fourLegs", coat: { main: 0x4474ab, belly: CREAM }, body: [11, 8, 13], legs: { h: 3, foot: SUN },
    tail: { kind: "tuft", c: 0x3768a5, c2: SUN }, back: { kind: "batwings", c: 0x497fe0, c2: ICE },
    head: { size: [14, 11, 11], coat: { main: CREAM }, eyes: { at: [2, 4] }, beak: { kind: "hook", y: 2, c: SUN, tip: INK },
      ears: { kind: "point", c: 0x4474ab, inner: ICE }, crowns: [{ kind: "crest", c: SUN, c2: CREAM }] },
  },
} as const satisfies Record<string, PetLook>;
