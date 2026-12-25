/** Trees that grow together. Most of a wood is a calm green; a few groves in one strong colour help people to know where they are. `old` is a tree that a grove has only once. */
export type Grove = { tall: readonly [string, ...string[]]; low: readonly string[]; old?: string };
export const GROVES = {
  pine: { tall: ["gv-tree-pine-deep", "gv-tree-pine-deep", "gv-tree-pine-green", "gv-tree-round-deep"], low: ["gv-rocks-small", "gv-bush-round-deep", "gv-tall-grass-green", "gv-mushrooms-brown"] },
  oak: { tall: ["gv-tree-round-green", "gv-tree-mango", "gv-tree-round-deep", "gv-tree-leaning-green", "gv-tree-willow-green", "gv-tree-mango"], low: ["gv-bush-wide-green", "gv-bush-berries-red", "gv-rocks-small"], old: "gv-tree-oak-green" },
  birch: { tall: ["gv-tree-birch-spring", "gv-tree-birch-green", "gv-tree-round-spring", "gv-tree-leaning-green", "gv-tree-round-green"], low: ["gv-bush-round-spring", "gv-flowers-daisies-white", "gv-bush-berries-blue", "gv-flowers-meadow"] },
  maple: { tall: ["gv-tree-maple-red", "gv-tree-maple-orange", "gv-tree-round-green", "gv-tree-round-gold"], low: ["gv-bush-round-gold", "gv-bush-berries-red"], old: "gv-tree-oak-orange" },
  blossom: { tall: ["gv-tree-cherry-pink", "gv-tree-cherry-white", "gv-tree-round-spring", "gv-tree-cherry-pink"], low: ["gv-bush-flowers-pink", "gv-flowers-daisies-pink", "gv-bush-round-spring"] },
  south: { tall: ["gv-tree-bamboo", "gv-tree-palm-green", "gv-tree-banana", "gv-tree-round-deep", "gv-tree-mango"], low: ["gv-bush-hibiscus-red", "gv-bush-wide-deep", "gv-rocks-small"] },
} as const satisfies Record<string, Grove>;
