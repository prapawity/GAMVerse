import type { HairShape } from "../head/hair.js";

/** Profile and front silhouettes share the same parting, bangs and tied strands. */
export const GUILD_HAIR = ["flare", "windsweep", "crescent", "split-tail"] as const;
export const GUILD_HAIR_SHAPES: Record<typeof GUILD_HAIR[number], HairShape> = {
  flare: {
    crown: 25, puff: 1.8, notch: 5, swell: 1.3, whorl: [-0.5, -0.3],
    fringe: [[-0.62, 15], [-0.12, 18], [0.4, 11, 0.85], [1, 15]],
    around: [[1.35, 10], [1.8, 14], [2.5, 6], [3.2, 9], [4, 4]],
    more: ({ strand }) => {
      for (let i = -3; i <= 3; i++) {
        const x = i * 0.26;
        strand([[x, 20, 0.25], [x * 1.25, 25, 0.06], [x * 1.6 + 0.26, 31 - Math.abs(i) * 1.9, -0.36]], 3.3, 0.55);
      }
    },
  },
  windsweep: {
    crown: 24, puff: 2.1, notch: 3, whorl: [0.65, 0],
    fringe: [[-0.54, 10, 0], [0.1, 13, 0.05], [0.6, 18], [1, 14]],
    around: [[1.5, 12], [2.2, 11], [3.1, 3], [4, 4]],
    more: ({ strand }) => {
      for (let i = 0; i < 4; i++) {
        const y = 11 + 3 * i;
        strand([[0.84, y, 0], [1.16, y + 1, -0.38], [1.45, y + 4, -0.9]], 2.7, 0.4);
      }
      strand([[0.5, 22, 0.38], [-0.35, 27, 0.42], [-1.34, 26, 0.38]], 3, 0.6);
    },
  },
  crescent: {
    crown: 25, puff: 1.35, waves: 0.6, notch: 2, whorl: [-0.48, -0.32],
    fringe: [[-0.56, 14], [0.18, 14], [0.67, 13], [1, 10]],
    around: [[1.24, 12], [1.6, 12], [2.2, 0], [3.1, -6], [4, -8]],
    more: ({ strand }) => {
      strand([[-0.25, 24, -0.1], [-0.66, 28, 0.05], [-0.28, 31, 0.14], [0.35, 28, 0.17]], 1.8, 0.45);
      for (const side of [-1, 1]) strand([[side, 13, 0.14], [side * 1.13, 2, 0.1], [side * 0.9, -6, 0.21]], 2.3, 0.6);
    },
  },
  "split-tail": {
    crown: 25, puff: 1.5, notch: 4, fringe: [[-0.45, 12, 0.15], [0, 17], [0.45, 14], [1, 11]],
    around: [[1.5, 10], [2.1, 5], [3, 3], [4, 6]],
    more: ({ strand, tie }) => {
      for (const side of [-1, 1]) {
        strand([[side * 0.77, 19, -0.34], [side * 1.1, 24, -0.45], [side * 1.37, 21, -0.55], [side * 1.42, 10, -0.83], [side * 1.1, 3, -1]], 3.5, 0.6);
        tie([side * 0.95, 22, -0.4], 3.2);
      }
    },
  },
};
