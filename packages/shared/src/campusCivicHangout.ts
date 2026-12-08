import { compactCivicLots } from "./campusCompactPlan.js";
import { propPlacementIssue } from "./propPlacementRules.js";
import { ROOM_PROP_CATALOG, type RoomLayout, type RoomLayoutProp } from "./roomLayout.js";

/** Furnish the open civic gaps without obstructing buildings, paths or other props. */
export function appendCampusCivicHangouts(layout: RoomLayout): void {
  if (!compactCivicLots(layout)) return;
  const west = layout.zones.find(zone => zone.id === "shared-restroom-west");
  const hall = layout.zones.find(zone => zone.id === "shared-townhall");
  const east = layout.zones.find(zone => zone.id === "shared-restroom-east");
  if (!west || !hall || !east) return;
  const centers = [(west.x + west.width / 2 + hall.x - hall.width / 2) / 2, (hall.x + hall.width / 2 + east.x - east.width / 2) / 2];
  const choices = ["vx-food-cart-market-red", "vx-picnic-table-classic-oak", "vx-food-cart-market-teal", "vx-bench-slat-oak"];
  for (const [index, asset] of choices.entries()) {
    const definition = ROOM_PROP_CATALOG.find(item => item.asset === asset);
    if (!definition) continue;
    const spot = { x: centers[Math.floor(index / 2)]!, z: index % 2 ? 4 : -4 };
    const prop: RoomLayoutProp = { id: `campus-civic-hangout-${index + 1}`, asset, ...spot, rotation: 0, width: definition.width, depth: definition.depth, collision: definition.collision };
    if (!propPlacementIssue(prop, layout)) layout.props.push(prop);
  }
}
