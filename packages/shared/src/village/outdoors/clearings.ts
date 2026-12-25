import type { LocalText } from "../../artLibrary/index.js";
import type { Area } from "../mapPen.js";
import { RoomPen } from "../roomPen.js";
import type { SeededPick } from "../seededPick.js";
import { northLevel } from "../villageFrame.js";
import { onGrid, type VillagePlan } from "../villagePlan.js";
import { FreeGround, SEEN, TAKEN } from "./freeGround.js";
import { GLADES, SCENE_M, type Scene } from "./glades.js";
import { GREENS } from "./greens.js";

const LOOKOUT_M = { width: 8, depth: 4.5, stair: 2.5, rise: 0.5 } as const;
/** The look-out at the top of the avenue, 10 m wide and 6.5 m deep: from a low platform people look down the avenue over the village. */
const view = (level: number): Scene => (pen) => {
  // The steps lie on the grid on which heights are checked.
  const x = pen.width / 2 + onGrid(pen.worldX(pen.width / 2)) - pen.worldX(pen.width / 2), z = onGrid(pen.worldZ(2.75)) - pen.worldZ(0), top = level + LOOKOUT_M.rise, edge = z + LOOKOUT_M.depth / 2;
  pen.rug(["slabs", "#c9bca6"], x, z, LOOKOUT_M.width, LOOKOUT_M.depth, { shape: "round", rise: top }); pen.rug(["cobbles", "#b56a4a"], x, z - 0.1, LOOKOUT_M.width - 2.4, LOOKOUT_M.depth - 1.6, { shape: "round" });
  pen.rug(["slabs", "#c9bca6"], x, edge, LOOKOUT_M.stair, 1.5, { rise: top, ...(level ? { from: level } : {}), steps: "north" });
  for (const side of [-1, 1]) { pen.put("gv-fence-rail-straight-honey", x + side * 2.35, edge - 0.62); pen.put("gv-lantern-post", x + side * 1.8, edge + 0.9); pen.put("gv-flowers-roses-red", x + side * 3.4, edge + 0.7); pen.put("gv-bush-flowers-yellow", x + side * 4.4, edge - 0.9); }
  // The small pavilion on the hill is seen from the whole avenue.
  pen.put("gv-gazebo-coral", x, z - 2.3); pen.put("gv-bench-park-honey", x - 2.1, z + 0.6); pen.put("gv-telescope-navy", x + 1.9, z + 0.7); pen.put("gv-stone-lantern", x - 3.1, z - 0.6); pen.put("gv-planter-square-grass-clay", x + 3.1, z - 0.6);
};
/** Logs around a fire at the river. The avenue comes from the north. */
const fire: Scene = (pen) => {
  const x = pen.width / 2, z = 3.4;
  pen.rug(["sand", "#c39c68"], x, z, 6.6, 5, { shape: "round" });
  pen.put("gv-campfire", x, z); pen.put("gv-fallen-log", x - 2.2, z + 0.1, 1); pen.put("gv-fallen-log", x + 2.2, z + 0.1, 3); pen.put("gv-tree-stump", x - 1.3, z + 1.9); pen.put("gv-tree-stump", x + 1.3, z + 1.9);
  pen.put("gv-log-basket-honey", x + 3.9, z - 1.4); pen.put("gv-lantern-string-coral", x - 3.9, z - 1.9); pen.put("gv-tent-teal", x + 4.1, z + 1.2); pen.put("gv-kite-coral", x - 4.2, z + 0.6); pen.put("gv-dog-sitting-shiba", x - 3, z + 2.2); pen.put("gv-guitar-acoustic-honey", x + 2.3, z - 1.9);
};

/** Places with a name of their own on the map. */
const NAMES = { view: { name: { en: "Viewpoint", th: "จุดชมวิว" }, colour: "#6d9c5a" }, fire: { name: { en: "Campfire", th: "ลานกองไฟ" }, colour: "#d97b2b" } } as const satisfies Record<string, { name: LocalText; colour: string }>;

/** Fills the free ground beside the village and between its houses with small scenes; no two are alike until all have been used. */
export function drawClearings(ground: FreeGround, plan: VillagePlan, pick: SeededPick, language: keyof LocalText): void {
  const glades = pick.shuffled(GLADES), greens = pick.shuffled(GREENS), { map } = ground;
  let gladeNumber = 0, greenNumber = 0;
  const draw = (scene: Scene, id: string, area: Area) => {
    const from = map.props.length;
    scene(new RoomPen(map, id, area, pick));
    ground.mark({ ...area, width: area.width - 0.6, depth: area.depth - 0.4 }, TAKEN | SEEN); ground.markPropsFrom(from);
  };
  plan.clearings.forEach(({ kind, area }, i) => {
    const id = `clearing-${i + 1}`;
    if (kind === "green") { draw(greens[greenNumber % greens.length]!, id, area); greenNumber += 1; }
    else if (kind === "glade") { draw(glades[gladeNumber % glades.length]!, id, { x: area.x, z: area.z, ...SCENE_M }); gladeNumber += 1; }
    else { const { name, colour } = NAMES[kind]; draw(kind === "view" ? view(northLevel(plan.detail)) : fire, id, area); map.zone(kind, name[language], "place", { ...area, width: area.width - 2 }, colour); }
  });
}
