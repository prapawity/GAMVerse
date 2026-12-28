import { generateResidentialVillage, type ResidentialVillageInputs } from "../village/generateResidentialVillage.js";
import { propPlacementIssue } from "../propPlacementRules.js";
import { MAP_LIMITS } from "../mapLimits.js";
import { roomPropDefinition, type RoomLayout } from "../roomLayout.js";
import { isTerrainTooDetailed } from "../surfaces/terrainBlockers.js";
import { isFloorOutsideMap } from "../mapBounds.js";

const CITY_EDGE_GARDEN_M = 8;
const CITY_CAR_SPACING_M = 10;
const CITY_STREET_MIN_LENGTH_M = 15;
const CITY_STREET_MAX_WIDTH_M = 5;
const CITY_MARKING_LENGTH_M = 3;
const CITY_MARKING_PITCH_M = 8;
const CITY_MARKING_WIDTH_M = 0.3;
const CITY_TERRACE_MIN_WIDTH_M = 20;
const CITY_TERRACE_MIN_DEPTH_M = 10;
const CITY_FACADES = ["#759aa5", "#a4b2b9", "#bca788", "#849d97"] as const;

/** Town follows the original Village's streets, gardens and detailed places, with city materials and an urban edge. */
export function generateGardenTown(inputs: ResidentialVillageInputs) {
  const made = generateResidentialVillage(inputs), { layout } = made;
  const { width, depth } = layout.dimensions!;
  layout.ground = { look: "slabs", color: "#b9c1bf" };
  layout.zones = layout.zones.map(zone => ({ ...zone,
    id: zone.id === "village-square" || zone.id === "square-1" ? "town-square" : zone.id,
    name: zone.name.replace("Village square", "Town square").replace("ลานหมู่บ้าน", "ลานกลางเมือง").replace("Village hall", "Town Hall"),
  }));
  if (!layout.zones.some(zone => zone.id === "town-square")) {
    const square = layout.zones.find(zone => /square/.test(zone.id));
    if (square) square.id = "town-square";
  }
  layout.floors = layout.floors?.map(floor => {
    if (floor.look === "grass" && floor.id.startsWith("ground-") && floor.width >= CITY_TERRACE_MIN_WIDTH_M && floor.depth >= CITY_TERRACE_MIN_DEPTH_M) return { ...floor, look: "slabs" as const, color: "#b9c1bf" };
    if (floor.look === "sand") return { ...floor, look: "paving" as const, color: "#bdb5a5" };
    if (floor.look === "paving" && floor.id.startsWith("ground-") && floor.width > CITY_STREET_MIN_LENGTH_M && floor.depth <= CITY_STREET_MAX_WIDTH_M) return { ...floor, look: "concrete" as const, color: "#48555c" };
    return floor;
  });
  layout.walls = layout.walls.map((wall, index) => wall.finish === "siding" || wall.finish === "wood" ? { ...wall, finish: "concrete" as const, color: CITY_FACADES[index % CITY_FACADES.length] } : wall);
  // A planted buffer belongs to the town. Dense forest gives way to the city perimeter.
  layout.props = layout.props.filter(prop => !/gv-tree-/.test(prop.asset) || (Math.abs(prop.x) < width / 2 - CITY_EDGE_GARDEN_M && Math.abs(prop.z) < depth / 2 - CITY_EDGE_GARDEN_M));
  markCityStreets(layout);
  addCityArrivalDetails(layout);
  return made;
}

function markCityStreets(layout: RoomLayout): void {
  const floors = layout.floors ?? [], markings = [] as NonNullable<RoomLayout["floors"]>;
  const { width, depth } = layout.dimensions!;
  for (const street of floors.filter(floor => floor.look === "concrete" && floor.color === "#48555c")) {
    // Village avenues continue into the surrounding scenery. Their small road markings stay inside the saved map.
    const firstX = Math.max(street.x - street.width / 2 + 6, -width / 2 + CITY_MARKING_LENGTH_M / 2);
    const lastX = Math.min(street.x + street.width / 2 - 6, width / 2 - CITY_MARKING_LENGTH_M / 2);
    for (let x = firstX; x < lastX; x += CITY_MARKING_PITCH_M) {
      if (Math.abs(street.z) + CITY_MARKING_WIDTH_M / 2 > depth / 2) continue;
      if (Math.abs(x - street.x) < 6 || floors.length + markings.length >= MAP_LIMITS.floors - 5) continue;
      markings.push({ ...street, id: `town-street-mark-${markings.length}`, x, width: CITY_MARKING_LENGTH_M, depth: CITY_MARKING_WIDTH_M, color: "#e3d8b4" });
    }
    for (let stripe = 0; stripe < 6 && floors.length + markings.length < MAP_LIMITS.floors - 5; stripe += 1) {
      const x = street.x - 2.5 + stripe, crossingDepth = street.depth - 0.7;
      if (Math.abs(x) + 0.25 > width / 2 || Math.abs(street.z) + crossingDepth / 2 > depth / 2) continue;
      markings.push({ ...street, id: `town-crossing-${markings.length}`, x, width: 0.5, depth: crossingDepth, color: "#eee9d9" });
    }
  }
  const marked = [...floors, ...markings.filter(floor => !isFloorOutsideMap(floor, layout.dimensions!))];
  // Optional paint must leave enough processing capacity for the original hills, river and gardens.
  layout.floors = isTerrainTooDetailed({ ...layout, floors: marked }) ? floors : marked;
}

function addCityArrivalDetails(layout: RoomLayout): void {
  const square = layout.zones.find(zone => zone.id === "town-square");
  if (!square) return;
  // Park beside the public street only where the existing garden leaves enough space.
  for (const side of [-1, 1]) for (let bay = 0; bay < 3; bay += 1) {
    if (layout.props.length >= MAP_LIMITS.props - 20) return;
    const x = square.x + side * (square.width / 2 + 6 + bay * CITY_CAR_SPACING_M), z = square.z - square.depth / 2 - 5;
    // Cars are transporters, so use the catalog footprint that the props endpoint persists.
    const asset = bay % 2 ? "car-taxi" : "car-sedan";
    const definition = roomPropDefinition(asset);
    if (!definition) continue;
    const { collision, width, depth } = definition;
    const prop = { id: `town-arrival-car-${side}-${bay}`, asset, x, z, rotation: Math.PI / 2, collision, width, depth };
    if (layout.zones.some(zone => Math.abs(zone.x - x) < zone.width / 2 + 3 && Math.abs(zone.z - z) < zone.depth / 2 + 3)) continue;
    if ((layout.floors ?? []).some(floor => floor.look === "water" && Math.abs(floor.x - x) < floor.width / 2 + 3 && Math.abs(floor.z - z) < floor.depth / 2 + 3)) continue;
    if (!propPlacementIssue(prop, layout)) layout.props.push(prop);
  }
}
