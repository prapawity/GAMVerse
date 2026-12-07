import { PROP_PLACEMENT_ISSUE_LABEL, createPropPlacementIndex, propPlacementIssue, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { samePropContent } from "./propOps.js";

type MapGeometry = Pick<RoomLayout, "walls" | "doors" | "zones">;

/**
 * The server re-checks the editor's placement rules (shared/src/propPlacementRules.ts) for props a save adds or moves.
 * Props that did not change are left alone, so offices saved before the rules existed stay editable.
 */
export function changedPropPlacementError(previous: readonly RoomLayoutProp[], next: readonly RoomLayoutProp[], geometry: MapGeometry): string | null {
  const before = new Map(previous.map((prop) => [prop.id, prop]));
  const layout = { props: [...next], walls: geometry.walls, doors: geometry.doors, zones: geometry.zones };
  // One index per save: a generated office saves ~3,000 props at once, and rebuilding the wall/door/prop rectangles
  // for each one blocked the API event loop for 20-30 s.
  const index = createPropPlacementIndex(layout);
  for (const prop of next) {
    const old = before.get(prop.id);
    if (old && samePropContent(old, prop)) continue;
    const issue = propPlacementIssue(prop, layout, index);
    if (issue) return `Can't place ${prop.id}: ${PROP_PLACEMENT_ISSUE_LABEL[issue]}.`;
  }
  return null;
}
