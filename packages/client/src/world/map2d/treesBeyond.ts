import { DEFAULT_MAP_SIZE_M, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { withSurroundings } from "./groundBeyond";
import { isTownLayout } from "../city/cityBackdrop";

// A forest that reaches the border of a painted map does not end there in a straight line: its trees are repeated beyond
// the border as in a mirror, fewer and fewer. They are only painted, and nobody can walk there.

const TREE = /^gv-tree-/;
/** Trees up to this far from the border are repeated, and beyond it the last ones stand this far away. */
const FOREST_REACH_M = 14;
/** They stay this far away from a street or a river. */
const CLEAR_OF_WAYS_M = 1;
const LEAST_FROM_BORDER_M = 0.5;

/** The same number between 0 and 1 for the same tree every time. */
function chanceOf(id: string): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < id.length; i += 1) hash = Math.imul(hash ^ id.charCodeAt(i), 16_777_619);
  return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32;
}

function beyondBorder(layout: RoomLayout): RoomLayoutProp[] {
  const { width, depth } = layout.dimensions ?? DEFAULT_MAP_SIZE_M, ways = (withSurroundings(layout).floors ?? []).filter(({ look }) => look !== "grass" && look !== "soil");
  const free = (x: number, z: number) => !ways.some((way) => Math.abs(x - way.x) < way.width / 2 + CLEAR_OF_WAYS_M && Math.abs(z - way.z) < way.depth / 2 + CLEAR_OF_WAYS_M);
  return layout.props.filter(({ asset }) => TREE.test(asset)).flatMap((tree) => {
    const eastM = width / 2 - Math.abs(tree.x), southM = depth / 2 - Math.abs(tree.z), mirrored = { x: tree.x + Math.sign(tree.x) * eastM * 2, z: tree.z + Math.sign(tree.z) * southM * 2 };
    const places = [{ x: mirrored.x, z: tree.z, away: eastM }, { x: tree.x, z: mirrored.z, away: southM }, { ...mirrored, away: Math.hypot(eastM, southM) }];
    return places.flatMap(({ x, z, away }, i): RoomLayoutProp[] => {
      const id = `beyond-${i}:${tree.id}`;
      return away >= LEAST_FROM_BORDER_M && away < FOREST_REACH_M && chanceOf(id) > away / FOREST_REACH_M && free(x, z) ? [{ ...tree, id, x, z, collision: false }] : [];
    });
  });
}

const treesByLayout = new WeakMap<RoomLayout, readonly RoomLayoutProp[]>();
/** The trees beyond the border of this map. Maps without painted ground have none. */
export function treesBeyond(layout: RoomLayout): readonly RoomLayoutProp[] {
  if (isTownLayout(layout)) return [];
  let trees = treesByLayout.get(layout);
  if (!trees) treesByLayout.set(layout, (trees = layout.ground ? beyondBorder(layout) : []));
  return trees;
}
