import { GUILD_HAIR, GUILD_HAIR_SHAPES } from "./guildHair.js";
import type { HairShape, Lock } from "../head/hair.js";

/** Hair shapes of the cast, in the terms of head/hair.ts. */
export const CAST_HAIR = ["wavy", "flowing", "crown-braid", "side-braid", "wild", "quiff", "ringlets", "topknot", ...GUILD_HAIR] as const;
export type CastHair = (typeof CAST_HAIR)[number];

const NEAT: readonly Lock[] = [[1.4, 13], [1.9, 9], [2.5, 8], [3.2, 5], [4, 4]];
const SHORT_SIDES: readonly Lock[] = [[1.35, 14], [1.75, 11], [2.4, 14], [3, 7], [4, 4]];
const PARTED: readonly Lock[] = [[-0.6, 12, 0.1], [0, 16, 0.3], [0.6, 15, 0.8], [1, 12, 0.9]];
const both = (paint: (side: 1 | -1) => void) => { paint(-1); paint(1); };

export const CAST_HAIR_SHAPES: Record<CastHair, HairShape> = {
  ...GUILD_HAIR_SHAPES,
  wavy: { crown: 25, puff: 2, hang: 1, waves: 0.9, whorl: [-0.3, -0.3], fringe: PARTED, around: [[1.6, 14, 0.1], [2, -6], [2.6, -9], [3.2, -10], [4, -10]] },
  /** Broad strands that swing in long curves. */
  flowing: { crown: 25, puff: 1.8, hang: 0.8, waves: 1.3, notch: 4, whorl: [0.1, -0.1], fringe: PARTED, around: [[1.6, 14, 0.1], [2.1, 0], [2.7, -4], [3.3, -2, 0.7], [4, -6, 0.3]] },
  "crown-braid": {
    crown: 24, puff: 1.2, notch: 2, fringe: PARTED, around: NEAT,
    more: ({ ball }) => { for (let i = 0; i < 18; i += 1) { const a = (i / 18) * Math.PI * 2; ball([Math.sin(a) * 0.96, 22 + (i % 2), Math.cos(a) * 0.9], i % 2 ? 2.7 : 2.3); } },
  },
  "side-braid": {
    crown: 25, puff: 1.6, whorl: [-0.4, -0.3], fringe: [[-0.5, 13, 0], [0.3, 16, 0.9], [1, 12, 1]], around: NEAT,
    more: ({ ball, tie }) => { for (let i = 0; i < 6; i += 1) ball([1.12 + (i % 2) * 0.06, 9 - i * 2.8, 0.1 + i * 0.05], 2.9 - i * 0.18, 2.1); tie([1.15, -7.4, 0.35], 2.1); },
  },
  wild: {
    crown: 25, puff: 2, swell: 1.6, notch: 5, fringe: [[-0.4, 15], [0.1, 17], [0.6, 15], [1, 14]], around: [[1.6, 15, 0.2], [2.2, 5], [3, 3], [4, 2]],
    more: ({ strand }) => {
      for (let i = 0; i < 16; i += 1) {
        const a = i * 2.39996, x = Math.sin(a), z = Math.cos(a), y = 10 + (i % 6) * 3;
        if (z < 0.05 || y > 21) strand([[x * 0.8, y, z * 0.7], [x * 1.4, y + 5, z * 1.05]], 3, 0.8);
      }
    },
  },
  quiff: {
    crown: 24, puff: 1.2, notch: 2, whorl: [0.4, -0.6], fringe: [[-0.4, 18], [1, 17, 0.8]], around: SHORT_SIDES,
    more: ({ strand }) => { for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) strand([[x, 19, 0.7], [x + 0.1, 25, 0.95], [x + 0.35, 28 - Math.abs(x) * 3, 0.3]], 3, 1.6); },
  },
  ringlets: {
    crown: 25, puff: 1.8, fringe: PARTED, around: NEAT,
    more: ({ ball }) => {
      both((s) => { for (const [z, n] of [[-0.75, 7], [-0.05, 6]] as const) for (let i = 0; i < n; i += 1) ball([s * (1.1 + (i % 2) * 0.08), 11 - i * 2.7, z], 2.7, 1.9); });
      for (const x of [-0.6, -0.2, 0.2, 0.6]) for (let i = 0; i < 7; i += 1) ball([x + (i % 2) * 0.06, 11 - i * 2.7, -1.15], 2.7, 1.9);
    },
  },
  topknot: {
    crown: 24, puff: 0.9, notch: 2, whorl: [0, -0.4], fringe: [[-0.2, 17, 0], [0.4, 18], [1, 16, 1]], around: SHORT_SIDES,
    more: ({ ball, tie, strand }) => { ball([0, 28.5, -0.3], 3.8, 3.4); strand([[0.1, 29, -0.3], [0.5, 31, -0.4]], 2, 1); tie([0, 25, -0.3], 3); },
  },
};
