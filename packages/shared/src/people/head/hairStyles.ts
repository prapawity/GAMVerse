import { CAST_HAIR_SHAPES } from "../parts/castHair.js";
import type { HairStyle } from "../personLook.js";
import type { HairShape, HairTools, Lock } from "./hair.js";

// The eyes end at 12 and lie between 0.3 and 0.65 on the face, on the cheek between 1.3 and 1.7: no tip hangs lower there.
/** Around the ears and down to the neck: a sideburn, free ears, a tapering neck. */
const CROPPED: readonly Lock[] = [[1.72, 15, 0.9], [2.02, 9, 0.6], [2.45, 13], [3, 8, 0.7], [3.5, 6], [4, 5.5]];
const SHAGGY: readonly Lock[] = [[1.72, 14, 0.9], [2.1, 7], [2.6, 5], [3.1, 3], [3.55, 2], [4, 2]];
/** Combed back over the ears. */
const SMOOTH_BACK: readonly Lock[] = [[1.72, 16, 0.9], [2.1, 11], [2.7, 11], [3.3, 8], [4, 7]];
const JAW: readonly Lock[] = [[1.68, 14, 0.8], [2.15, 1, 0.3], [2.7, 0], [3.2, 1.5], [3.6, -0.5], [4, 1]];
/** Its lower edge is uneven, lowest beside the middle of the back. */
const LONG: readonly Lock[] = [[1.68, 14, 0.8], [2.1, 1, 0.3], [2.6, -4, 0.6], [3.1, -7, 0.7], [3.5, -5, 0.4], [4, -9, 0.4]];

const both = (paint: (side: 1 | -1) => void) => { paint(-1); paint(1); };
/** Curls of one size spread evenly over the head; the face stays free. */
const curls = ({ ball }: HairTools, count: number, radius: number, out: number, low: number, high: number) => {
  for (let i = 0; i < count; i += 1) {
    const h = i / (count - 1), a = i * 2.39996, y = low + (high - low) * h, ring = Math.sqrt(1 - Math.max(0, (y - 12) / (high + 1 - 12)) ** 2) * out, z = Math.cos(a) * ring;
    if (z < 0.55 || y > 17) ball([Math.sin(a) * ring, y, z], radius);
  }
};

export const HAIR_SHAPES: Record<HairStyle, HairShape | null> = {
  short: { crown: 24, puff: 1.4, whorl: [-0.3, -0.4], fringe: [[-0.62, 16, 0.2], [-0.15, 16, 0.8], [0.4, 16, 0.8], [1, 14, 0.9]], around: CROPPED },
  side: { crown: 24, puff: 1.6, whorl: [-0.55, -0.3], fringe: [[-0.5, 15, 0], [0.1, 17.5, 1], [0.6, 16, 1], [1, 13, 1]], around: CROPPED },
  messy: { crown: 25, puff: 1.6, swell: 1.4, notch: 4, whorl: [0.2, -0.3], fringe: [[-0.65, 14, 0.3], [-0.2, 15.5, 0.7], [0.25, 14, 0.3], [0.7, 15.5, 0.6], [1, 12, 0.7]], around: SHAGGY },
  buzz: { crown: 23, puff: 0.6, notch: 0, fringe: [[1, 19]], around: [[1.7, 17], [2.05, 11], [2.4, 14], [3, 9], [4, 7]] },
  bald: null,
  bob: { crown: 24.5, puff: 1.9, hang: 0.4, notch: 2, fringe: [[-0.75, 12, 0.1], [-0.3, 15.5], [0.15, 15], [0.75, 15.5], [1, 12, 0.9]], around: JAW },
  long: { crown: 24.5, puff: 1.7, notch: 4, whorl: [0, 0.2], fringe: [[-0.72, 11, 0.1], [-0.15, 16, 0.1], [0.72, 15.5, 0.9], [1, 10, 0.9]], around: LONG },
  pony: {
    crown: 24, puff: 1.2, notch: 2, fringe: [[-0.4, 14, 0], [0.2, 17, 0.9], [1, 13, 1]], around: SMOOTH_BACK,
    more: ({ strand, tie }) => { tie([0, 23.5, -0.45], 5); strand([[0, 24, -0.55], [0, 26, -0.9], [0, 23, -1.45], [0, 15, -1.8], [0, 5, -1.8], [0, -3, -1.4]], 4.2, 1.6); },
  },
  twin: {
    crown: 24, puff: 1.4, whorl: [0, -0.6], fringe: [[-0.7, 12, 0.1], [0, 16, 0.6], [0.7, 16, 0.4], [1, 12, 0.9]], around: SMOOTH_BACK,
    more: ({ strand, tie }) => both((s) => {
      strand([[s * 1.1, 19, -0.2], [s * 1.4, 17, -0.2]], 2.4, 3.2); strand([[s * 1.42, 16, -0.2], [s * 1.48, 4, -0.1], [s * 1.35, -4, 0]], 3.4, 1);
      tie([s * 1.15, 18.5, -0.1], 3.2);
    }),
  },
  bun: {
    crown: 24, puff: 1.2, notch: 2, whorl: [0, -0.8], fringe: [[-0.3, 14, 0], [0.3, 18, 0.5], [1, 14, 1]], around: SMOOTH_BACK,
    more: ({ ball, tie }) => { tie([0, 24, -0.35], 5.4); ball([0, 28.5, -0.45], 5, 4.6); },
  },
  buns: {
    crown: 24, puff: 1.4, whorl: [0, -0.7], fringe: [[-0.7, 12, 0.1], [0, 16, 0.5], [0.7, 16, 0.5], [1, 12, 0.9]], around: SMOOTH_BACK,
    more: ({ ball }) => both((s) => ball([s * 0.8, 24.5, -0.2], 4.6, 4.4)),
  },
  curly: { crown: 23, puff: 0.6, fringe: [[-0.5, 17], [0, 17], [0.5, 17], [1, 16]], around: CROPPED, more: (hair) => curls(hair, 22, 4.4, 0.98, 9, 23) },
  afro: { crown: 25, puff: 2, fringe: [[-0.5, 17], [0, 17], [0.5, 17], [1, 16]], around: SHAGGY, more: (hair) => curls(hair, 30, 5.6, 1.2, 8, 25) },
  braids: {
    crown: 24, puff: 1.3, whorl: [0, -0.8], notch: 2, fringe: [[-0.02, 15, 0], [0, 19], [1, 15, 1]], around: SMOOTH_BACK,
    more: ({ ball, tie }) => both((s) => { for (let i = 0; i < 5; i += 1) ball([s * 1.12, 9 - i * 3, 0.05], 2.6 - i * 0.15, 2); tie([s * 1.12, -5.6, 0.05], 2.2); }),
  },
  spiky: {
    crown: 23, puff: 1.4, notch: 5, fringe: [[-0.65, 14, 0.3], [-0.2, 15, 0.4], [0.25, 15, 0.6], [1, 12, 0.7]], around: CROPPED,
    more: ({ strand }) => {
      const spikes = [[-0.75, -0.1, 26, -1.25], [-0.4, 0.1, 29, -0.6], [0, 0, 31, 0.05], [0.4, 0.1, 29, 0.65], [0.75, -0.1, 26, 1.25], [-0.4, -0.6, 27, -0.6], [0.4, -0.6, 27, 0.6]] as const;
      for (const [x, z, up, wide] of spikes) strand([[x * 0.8, 19, z], [wide, up, z - 0.15]], 4, 0.6);
    },
  },
  mohawk: {
    crown: 22.6, puff: 0.5, notch: 0, fringe: [[1, 19.5]], around: [[1.7, 17], [2.05, 13], [2.4, 15], [3, 10], [4, 8]],
    more: ({ strand }) => { for (const [z, up] of [[0.75, 28], [0.35, 30], [-0.1, 30.5], [-0.55, 29], [-0.95, 25]] as const) strand([[0, 20, z], [0, up, z - 0.15]], 3, 1.6); },
  },
  parted: { crown: 24.5, puff: 1.6, whorl: [0, -0.7], fringe: [[-0.72, 11, 0.1], [-0.02, 15.5, 0.1], [0, 19], [0.72, 15.5, 0.9], [1, 11, 0.9]], around: SHAGGY },
  pixie: {
    crown: 24.5, puff: 1.7, notch: 4, whorl: [0.55, -0.4], fringe: [[-0.72, 11, 0.2], [-0.3, 14.5, 0.1], [0.15, 16, 0.1], [0.6, 17, 0.2], [1, 14, 0.7]],
    around: [[1.72, 14, 0.9], [2.05, 6, 0.4], [2.5, 9], [3, 6], [3.5, 4], [4, 4]],
  },
  slick: { crown: 23.5, puff: 1.1, notch: 1.5, whorl: [0.1, 0.9], fringe: [[-0.35, 18.5], [0.1, 17, 0.5], [0.6, 18.5], [1, 17]], around: CROPPED },
  wreath: { crown: 24, puff: 2, swell: 0.8, bare: 16, fringe: [[1, 22]], around: [[1.75, 17], [2.05, 8, 0.6], [2.5, 9], [3, 6], [3.5, 5], [4, 5]] },
  locs: {
    crown: 24.5, puff: 1.8, swell: 1.1, notch: 1.5, whorl: [0, -0.4], fringe: [[-0.72, 13], [-0.4, 16], [-0.05, 17], [0.3, 17], [0.72, 16], [1, 13]],
    around: [[1.35, 13], [1.7, 14], [1.95, 1], [2.2, -1], [2.5, -2], [2.8, -1], [3.1, -3], [3.4, -2], [3.7, -3], [4, -3]],
  },
  ...CAST_HAIR_SHAPES,
};
