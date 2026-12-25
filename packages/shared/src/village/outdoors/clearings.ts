import type { LocalText } from "../../artLibrary/index.js";
import type { Area } from "../mapPen.js";
import { RoomPen } from "../roomPen.js";
import type { SeededPick } from "../seededPick.js";
import type { VillagePlan } from "../villagePlan.js";
import { FreeGround, SEEN, TAKEN } from "./freeGround.js";

/** A small scene, 7.6 m wide and 6.4 m deep, that tells what people do there. */
type Scene = (pen: RoomPen) => void;
const SCENE_M = { width: 7.6, depth: 6.4 } as const;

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
  pen.put("gv-tree-stump", 1.4, 4.6); pen.put("gv-rocks-mossy", 6.4, 5.4); pen.put("gv-mushrooms", 4.6, 5.6); pen.put("gv-squirrel", 2.5, 5.2); pen.put("gv-bush-berries-red", 1.2, 3);
};
const reading: Scene = (pen) => {
  pen.put("gv-tree-round-green", 1.1, 1.5); pen.put("gv-tree-round-deep", 6.5, 1.5); pen.put("gv-street-library-teal", 3.8, 1.4); pen.put("gv-hammock-coral", 5.6, 3.6); pen.put("gv-bench-park-honey", 2, 3.3);
  pen.put("gv-cat-sleeping-ginger", 3.7, 3.6); pen.put("gv-path-light-coral", 3.8, 5.6); pen.put("gv-bush-hydrangea-blue", 1.3, 5.4); pen.put("gv-flowers-roses-pink", 6, 5.5);
};
const gnomes: Scene = (pen) => {
  pen.rug(["soil", "#5a7a38"], 3.8, 3.3, 5, 4, { shape: "round" }); pen.put("gv-tree-oak-green", 3.8, 1.5);
  pen.put("gv-garden-gnome-coral", 2.2, 3.2); pen.put("gv-garden-gnome-teal", 5.4, 3.2); pen.put("gv-garden-gnome-mustard", 3.8, 3.6); pen.put("gv-mushrooms", 1.2, 4.6); pen.put("gv-mushrooms", 6.4, 4.6); pen.put("gv-tree-stump", 2.8, 5.2); pen.put("gv-tree-stump", 5, 5.2);
  pen.put("gv-path-light-coral", 1.2, 2.6); pen.put("gv-path-light-mustard", 6.4, 2.6); pen.put("gv-hedgehog", 3.9, 5.8);
};
const topiary: Scene = (pen) => {
  pen.put("gv-topiary-spiral-green", 1, 1.4); pen.put("gv-topiary-bunny-green", 3, 1.5); pen.put("gv-topiary-cat-deep", 4.7, 1.5); pen.put("gv-topiary-spiral-deep", 6.6, 1.4);
  for (const x of [1.3, 6.3]) pen.put("gv-hedge-low-straight-pink-flowers", x, 2.8); pen.put("gv-bird-bath", 3.8, 3.4); pen.put("gv-bench-stone", 1.8, 4.6); pen.put("gv-bench-stone", 5.8, 4.6); pen.put("gv-flowers-roses-red", 3.8, 5.6);
};
const wishes: Scene = (pen) => {
  pen.put("gv-tree-willow-green", 1.4, 1.6); pen.put("gv-tree-birch-spring", 6.6, 1.2); pen.put("gv-wishing-well-coral", 3.9, 2.6); pen.put("gv-stepping-stones", 3.9, 4.6); pen.put("gv-stepping-stones", 4.1, 5.7); pen.put("gv-lantern-post", 2, 4);
  pen.put("gv-bush-flowers-pink", 6, 3.6); pen.put("gv-flowers-tulips-mixed", 1.6, 5.4); pen.put("gv-flowers-daisies-white", 6.3, 5.3); pen.put("gv-bench-park-teal", 6, 2.3); pen.put("gv-frog-prince", 2.9, 4.8);
};
const SCENES: readonly Scene[] = [picnic, bees, reading, gnomes, woodcutter, wishes, topiary];

/** A place to look over the land from the top of the hill, at the end of the avenue. 10 m wide, 5 m deep. */
const view: Scene = (pen) => {
  const x = pen.width / 2;
  pen.rug(["cobbles", "#a99c8c"], x, 2.9, 6.4, 4, { shape: "round" });
  for (const dx of [-3, -1, 1, 3]) pen.put("gv-fence-rail-straight-honey", x + dx, 0.7);
  pen.put("gv-telescope-navy", x + 1.3, 2); pen.put("gv-bench-park-honey", x - 1.1, 1.8); pen.put("gv-stone-lantern", x - 3.2, 2); pen.put("gv-signpost", x + 3.1, 2.1); pen.put("gv-rocks-mossy", x - 4.2, 3.4); pen.put("gv-bush-flowers-yellow", x + 4.2, 3.4); pen.put("gv-flowers-meadow", x - 3.4, 4.5); pen.put("gv-flowers-lavender", x + 3.4, 4.5);
};
/** Logs around a fire at the river. */
const fire: Scene = (pen) => {
  const x = pen.width / 2, z = 3;
  pen.rug(["sand", "#c39c68"], x, z, 6, 4.4, { shape: "round" });
  pen.put("gv-campfire", x, z); pen.put("gv-fallen-log", x, z - 1.7); pen.put("gv-fallen-log", x - 2.2, z, 1); pen.put("gv-fallen-log", x + 2.2, z, 3); pen.put("gv-tree-stump", x - 1.2, z + 1.9); pen.put("gv-tree-stump", x + 1.2, z + 1.9);
  pen.put("gv-log-basket-honey", x + 3.9, z - 1.4); pen.put("gv-lantern-string-coral", x - 3.9, z - 1.9); pen.put("gv-tent-teal", x + 4.1, z + 1.2); pen.put("gv-kite-coral", x - 4.2, z + 0.6); pen.put("gv-dog-sitting-shiba", x - 3, z + 2.2);
};

/** Places with a name of their own on the map. */
const NAMES = { view: { name: { en: "Viewpoint", th: "จุดชมวิว" }, colour: "#6d9c5a" }, fire: { name: { en: "Campfire", th: "ลานกองไฟ" }, colour: "#d97b2b" } } as const satisfies Record<string, { name: LocalText; colour: string }>;

/** Fills the free ground beside the village with small scenes; no two are alike until all have been used. */
export function drawClearings(ground: FreeGround, plan: VillagePlan, pick: SeededPick, language: keyof LocalText): void {
  const order = pick.shuffled(SCENES), { map } = ground;
  let next = 0;
  const draw = (scene: Scene, id: string, area: Area) => {
    const from = map.props.length;
    scene(new RoomPen(map, id, area, pick));
    ground.mark({ ...area, width: area.width - 0.6, depth: area.depth - 0.4 }, TAKEN | SEEN); ground.markPropsFrom(from);
  };
  plan.clearings.forEach(({ kind, area }, i) => {
    const id = `clearing-${i + 1}`;
    if (kind !== "glade") { draw(kind === "view" ? view : fire, id, area); map.zone(kind, NAMES[kind].name[language], "place", { ...area, width: area.width - 2 }, NAMES[kind].colour); return; }
    const count = Math.max(1, Math.floor(area.depth / SCENE_M.depth));
    for (let n = 0; n < count; n += 1) { const deep = area.depth / count; draw(order[next % order.length]!, `${id}-${n + 1}`, { x: area.x, z: area.z + (n - (count - 1) / 2) * deep, ...SCENE_M }); next += 1; }
  });
}
