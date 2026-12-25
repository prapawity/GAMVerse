import type { RoomPen } from "../roomPen.js";

/** A small scene that tells what people do there. */
export type Scene = (pen: RoomPen) => void;
/** Size of a scene in a glade. The lane passes on its south side. */
export const SCENE_M = { width: 7.6, depth: 6.4 } as const;

const picnic: Scene = (pen) => {
  pen.put("gv-tree-cherry-pink", 1.5, 1.6); pen.put("gv-tree-round-spring", 6.1, 1.4); pen.put("gv-string-lights-warm", 3.8, 1.5);
  pen.put("gv-picnic-blanket-coral", 3.6, 3.8); pen.put("gv-dog-sleeping-golden", 5.7, 4.2); pen.put("gv-kite-teal", 1.2, 4.4);
  pen.put("gv-flowers-daisies-white", 1.5, 5.8); pen.put("gv-flowers-daisies-pink", 6.3, 5.7); pen.put("gv-rabbit-brown", 5, 5.7);
};
const bees: Scene = (pen) => {
  for (const x of [1.4, 3.6, 5.8]) pen.put("gv-beehive", x, 1.5);
  for (const x of [1.1, 2.9, 4.7, 6.5]) { pen.put("gv-flowers-lavender", x, 3.2); pen.put(x < 4 ? "gv-flowers-sunflowers" : "gv-flowers-meadow", x, 4.4); }
  pen.put("gv-wheelbarrow-mustard", 5.8, 5.7); pen.put("gv-watering-can-teal", 4, 5.8); pen.put("gv-bird-house-mustard", 1, 5.8);
};
const woodcutter: Scene = (pen) => {
  pen.put("gv-tree-pine-deep", 1.2, 1.3); pen.put("gv-tree-pine-green", 6.6, 1.2); pen.put("gv-log-basket-honey", 2.8, 2); pen.put("gv-log-basket-walnut", 4.2, 2); pen.put("gv-fallen-log", 5.8, 3.4); pen.put("gv-tree-stump", 3.4, 4);
  pen.put("gv-tree-stump", 1.4, 4.6); pen.put("gv-rocks-small", 6.4, 5.4); pen.put("gv-mushrooms-brown", 4.6, 5.6); pen.put("gv-squirrel", 2.5, 5.2); pen.put("gv-bush-berries-red", 1.2, 3);
};
const reading: Scene = (pen) => {
  pen.put("gv-tree-round-green", 1.1, 1.5); pen.put("gv-tree-round-deep", 6.5, 1.5); pen.put("gv-street-library-teal", 3.8, 1.4); pen.put("gv-hammock-coral", 5.6, 3.6); pen.put("gv-bench-park-honey", 2, 3.3);
  pen.put("gv-cat-sleeping-ginger", 3.7, 3.6); pen.put("gv-path-lantern-coral", 3.8, 5.6); pen.put("gv-bush-hydrangea-blue", 1.3, 5.4); pen.put("gv-flowers-roses-pink", 6, 5.5);
};
const gnomes: Scene = (pen) => {
  pen.rug(["soil", "#5a7a38"], 3.8, 3.3, 5, 4, { shape: "round" }); pen.put("gv-tree-oak-green", 3.8, 1.5);
  pen.put("gv-garden-gnome-coral", 2.2, 3.2); pen.put("gv-garden-gnome-teal", 5.4, 3.2); pen.put("gv-garden-gnome-mustard", 3.8, 3.6); pen.put("gv-mushrooms-brown", 1.2, 4.6); pen.put("gv-mushrooms-brown", 6.4, 4.6); pen.put("gv-tree-stump", 2.8, 5.2); pen.put("gv-tree-stump", 5, 5.2);
  pen.put("gv-path-lantern-coral", 1.2, 2.6); pen.put("gv-path-lantern-mustard", 6.4, 2.6); pen.put("gv-hedgehog", 3.9, 5.8);
};
const topiary: Scene = (pen) => {
  pen.put("gv-topiary-spiral-green", 1, 1.4); pen.put("gv-topiary-bunny-green", 3, 1.5); pen.put("gv-topiary-cat-deep", 4.7, 1.5); pen.put("gv-topiary-spiral-deep", 6.6, 1.4);
  for (const x of [1.3, 6.3]) pen.put("gv-hedge-low-straight-pink-flowers", x, 2.8); pen.put("gv-bird-bath", 3.8, 3.4); pen.put("gv-bench-stone", 1.8, 4.6); pen.put("gv-bench-stone", 5.8, 4.6); pen.put("gv-flowers-roses-red", 3.8, 5.6);
};
const wishes: Scene = (pen) => {
  pen.put("gv-tree-willow-green", 1.4, 1.6); pen.put("gv-tree-birch-spring", 6.6, 1.2); pen.put("gv-wishing-well-coral", 3.9, 2.6); pen.put("gv-stepping-stones", 3.9, 4.6); pen.put("gv-stepping-stones", 4.1, 5.7); pen.put("gv-lantern-post", 2, 4);
  pen.put("gv-bush-flowers-pink", 6, 3.6); pen.put("gv-flowers-tulips-mixed", 1.6, 5.4); pen.put("gv-flowers-daisies-white", 6.3, 5.3); pen.put("gv-bench-park-teal", 6, 2.3); pen.put("gv-frog-prince", 2.9, 4.8);
};
export const GLADES: readonly Scene[] = [picnic, bees, reading, gnomes, woodcutter, wishes, topiary];

