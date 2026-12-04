import { PROP_PLACEMENT_ISSUE_LABEL, propPlacementIssue, type RoomLayout, type RoomLayoutProp } from "@gammyverse/shared";
import { samePropContent } from "./propOps.js";

type MapGeometry = Pick<RoomLayout, "walls" | "doors" | "zones">;

/**
 * The server re-checks the editor's placement rules (shared/src/propPlacementRules.ts) for props a save adds or moves.
 * Props that did not change are left alone, so offices saved before the rules existed stay editable.
 */
export function changedPropPlacementError(previous: readonly RoomLayoutProp[], next: readonly RoomLayoutProp[], geometry: MapGeometry): string | null {
  const before = new Map(previous.map((prop) => [prop.id, prop]));
  const layout = { props: [...next], walls: geometry.walls, doors: geometry.doors, zones: geometry.zones };
  for (const prop of next) {
    const old = before.get(prop.id);
    if (old && samePropContent(old, prop)) continue;
    const issue = propPlacementIssue(prop, layout);
    if (issue) return `Can't place ${prop.id}: ${PROP_PLACEMENT_ISSUE_LABEL[issue]}.`;
  }
  return null;
}
