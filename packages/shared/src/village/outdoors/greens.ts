import type { Scene } from "./glades.js";

/** Small greens between the houses of a row, 7.5 m wide and 8 m deep. The lane passes on their south side; each has one thing that people remember. */
const oldTree: Scene = (pen) => {
  const x = pen.width / 2;
  pen.rug(["cobbles", "#b9a583"], x, 5, 6.2, 5.6, { shape: "round" }); pen.rug(["soil"], x, 4.5, 3, 2.6, { shape: "round" });
  pen.put("gv-tree-oak-green", x, 4.4); for (const side of [-1, 1] as const) { pen.put("gv-bench-park-honey", x + side * 2.5, 5.5, side < 0 ? 1 : 3); pen.put("gv-flowers-daisies-white", x + side * 0.95, 5.7); }
  pen.put("gv-bush-hydrangea-blue", 0.9, 1.8); pen.put("gv-bush-flowers-pink", pen.width - 0.9, 1.8); pen.put("gv-cat-sleeping-ginger", x + 0.2, 6.7);
};
const flowerWell: Scene = (pen) => {
  const x = pen.width / 2;
  pen.rug(["cobbles", "#b9a583"], x, 4.9, 5.8, 5, { shape: "round" });
  pen.put("gv-well", x, 4.9); for (const side of [-1, 1]) { pen.put("gv-bench-park-coral", x + side * 1.6, 1.7); pen.put("gv-flowers-roses-red", x + side * 2.3, 5.9); pen.put("gv-flowers-tulips-yellow", x + side * 2.5, 4.3); }
  pen.put("gv-lantern-post", x, 1.6); pen.put("gv-watering-can-teal", x - 1.5, 6.6);
};
const frogPond: Scene = (pen) => {
  const x = pen.width / 2;
  pen.rug(["water"], x + 0.4, 4.7, 4.8, 3.4, { shape: "round" });
  pen.put("gv-tree-willow-spring", 1.5, 2.4); pen.put("gv-bench-park-teal", x + 1.5, 1.9); pen.put("gv-reeds", x + 2.6, 3.4); pen.put("gv-lotus-pink", x - 0.6, 5.2); pen.put("gv-lily-pads", x + 1.4, 4.4); pen.put("gv-duck-yellow", x + 0.4, 4.6, 1); pen.put("gv-duck-white", x + 1, 5.4);
  pen.put("gv-frog-prince", 0.9, 5.2); pen.put("gv-flowers-meadow", 1.4, 6.8); pen.put("gv-flowers-lavender", pen.width - 1.3, 6.8); pen.put("gv-rocks-small", x + 2.7, 6);
};
export const GREENS: readonly Scene[] = [oldTree, flowerWell, frogPond];
