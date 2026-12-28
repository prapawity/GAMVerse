import { generateTown, type TownInputs } from "../town/generateTown.js";
import { MapPen } from "./mapPen.js";
import { propPlacementIssue } from "../propPlacementRules.js";
import { MAP_LIMITS } from "../mapLimits.js";

const GARDEN_PITCH_M = 9, GARDEN_PROP_COUNT = 150;
const rename = (id: string) => id.replace(/^town-team-(\d+)-meeting$/, "team-$1-table").replace(/^town-team-/, "team-").replace(/^town-/, "village-");
/** Large companies use shared partitions to stay within the persisted wall and floor budgets. */
export function compactResidentialVillage(inputs: TownInputs) {
  const made = generateTown(inputs), layout = made.layout;
  layout.ground = { look: "grass", color: "#82ad65" };
  layout.roadways = [];
  layout.floors = (layout.floors ?? []).filter(floor => !/(lane-stripe|crossing|parking-line|crosswalk)/.test(floor.id)).map(floor => ({
    ...floor, id: /^town-team-\d+-floor$/.test(floor.id) ? floor.id.replace(/^town-team-(\d+)-floor$/, "team-$1-desks-floor") : floor.id.replace(/^town-team-(\d+)-meeting-floor$/, "team-$1-table-floor").replace(/^town-team-/, "team-").replace(/^town-/, "village-"),
    ...(floor.id.startsWith("ground-") ? { look: "paving" as const, color: "#ceb48a" } : {}),
  }));
  layout.zones = layout.zones.map(zone => ({ ...zone, id: rename(zone.id), name: zone.id === "town-square" ? inputs.language === "th" ? "ลานหมู่บ้าน" : "Village square" : zone.name.replace("Town Hall", "Village hall").replace("City park", "Village park") }));
  layout.walls = layout.walls.map(wall => ({ ...wall, id: rename(wall.id), ...(wall.finish === "concrete" || wall.finish === "brick" ? { finish: "wood" as const, color: "#bd936a" } : {}) }));
  layout.doors = layout.doors.map(door => ({ ...door, id: rename(door.id), wallId: rename(door.wallId) }));
  layout.props = layout.props.filter(prop => !prop.id.startsWith("town-car-"));
  const pen = new MapPen(), { width, depth } = layout.dimensions!;
  let count = 0;
  for (let z = -depth / 2 + 5; z < depth / 2 - 4; z += GARDEN_PITCH_M) for (let x = -width / 2 + 5; x < width / 2 - 4; x += GARDEN_PITCH_M) {
    if (count >= GARDEN_PROP_COUNT || layout.props.length >= MAP_LIMITS.props - 50) break;
    if (layout.zones.some(zone => Math.abs(zone.x - x) < zone.width / 2 + 3 && Math.abs(zone.z - z) < zone.depth / 2 + 3)) continue;
    const prop = pen.prop(count % 3 ? "gv-tree-cherry-pink" : "gv-flowers-lavender", x, z).prop;
    prop.id = `village-garden-${count}`;
    if (!propPlacementIssue(prop, layout)) { layout.props.push(prop); count++; }
  }
  return made;
}
