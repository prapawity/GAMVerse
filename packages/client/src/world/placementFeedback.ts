import { propPlacementIssue, roomPropDefinition, type PropPlacementIssue, type RoomLayout } from "@gammyverse/shared";

// What the editor's placement ghost shows while you aim (phase 5 of "2D layering and prop placement"): whether the spot
// breaks a placement rule (the ghost turns red) and alignment guides to props whose centre lines up with it.
const ALIGN_TOLERANCE_M = 0.02;
const GUIDE_RANGE_M = 8;

export type AlignmentGuide = { axis: "x" | "z"; at: number; from: number; to: number };
export type PlacementFeedback = { issue: PropPlacementIssue | null; guides: AlignmentGuide[] };

export function placementFeedback(asset: string, x: number, z: number, layout: Pick<RoomLayout, "props" | "walls" | "doors" | "zones">, rotation = 0): PlacementFeedback {
  const definition = roomPropDefinition(asset);
  if (!definition) return { issue: null, guides: [] };
  const ghost = { id: "~ghost", asset, x, z, rotation, width: definition.width, depth: definition.depth, collision: definition.collision };
  const issue = definition.placementClass === "small" ? null : propPlacementIssue(ghost, layout);
  const guides: AlignmentGuide[] = [];
  for (const prop of layout.props) {
    if ((prop.elevation ?? 0) > 0 || Math.hypot(prop.x - x, prop.z - z) > GUIDE_RANGE_M) continue;
    if (Math.abs(prop.x - x) < ALIGN_TOLERANCE_M && !guides.some((guide) => guide.axis === "x")) guides.push({ axis: "x", at: x, from: Math.min(prop.z, z), to: Math.max(prop.z, z) });
    if (Math.abs(prop.z - z) < ALIGN_TOLERANCE_M && !guides.some((guide) => guide.axis === "z")) guides.push({ axis: "z", at: z, from: Math.min(prop.x, x), to: Math.max(prop.x, x) });
  }
  return { issue, guides };
}
