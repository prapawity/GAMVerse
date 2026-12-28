import { roomPropDefinition } from "../roomLayout.js";
import { propPlacementIssue } from "../propPlacementRules.js";
import type { MapPen, Turn } from "../village/mapPen.js";

const RICH_TOWN_PEOPLE = 200, FLOWER_STEP_M = 2.1;
/** Adds clustered urban uses in the civic gaps, leaving all existing room and road geometry intact. */
export function furnishTown(map: MapPen, people: number): void {
  const rich = people <= RICH_TOWN_PEOPLE;
  const put = (asset: string, x: number, z: number, turn: Turn = 0) => {
    const placed = map.prop(asset, x, z, turn);
    if (placed.prop.id && propPlacementIssue(placed.prop, map)) map.props.pop();
  };
  const floor = (id: string, x: number, z: number, width: number, depth: number, look: "grass" | "slabs" | "deck" | "soil", color: string, round = false) => {
    if (map.floors.length >= 1970) return;
    map.floor(`town-decor-${id}`, { x, z, width, depth }, [look, color], round ? { shape: "round" } : {});
  };
  // The fountain leaves a clear east–west route across the arrival point.
  floor("fountain-court", -5, 3, 8, 8, "slabs", "#b9a994", true);
  put("gv-fountain-large", -5, 3);
  for (const x of [-10, 10]) {
    put("gv-planter-long-mixed-white", x, -3);
    put("gv-bench-park-honey", x, 3, x < 0 ? 1 : 3);
  }
  const hall = map.zones.find(zone => zone.id === "town-hall")!;
  const north = hall.z - hall.depth / 2;
  floor("hall-stage", hall.x, north + 1.5, 12, 2.5, "deck", "#926a49");
  put("gv-stage-front-walnut", hall.x, north + 1.5);
  put("gv-lectern-walnut", hall.x + 3, north + 1.4);
  put("gv-speaker-tower-black", hall.x - 5.4, north + 1.3);
  put("gv-speaker-tower-black", hall.x + 5.4, north + 1.3);
  put("gv-peace-lily-navy", hall.x + 7, north + 1.3);
  // Sports spectators have paired rows beside the marked court.
  for (const x of [31, 49]) for (const z of [8, 14, 20]) put("gv-bench-park-honey", x, z, x < 40 ? 1 : 3);
  if (!rich) return;
  // Three shaded pocket gardens frame the pedestrian approaches to the square.
  for (const [x, z] of [[-17, -21], [17, -21], [18, 21]] as const) {
    floor(`pocket-${x}-${z}`, x, z, 12, 16, "grass", "#749552");
    floor(`pocket-path-${x}-${z}`, x, z, 3, 16, "slabs", "#dec9ac");
    for (const side of [-1, 1]) {
      const rowX = x + side * 4;
      for (const end of [-1, 1]) {
        put(end === side ? "gv-tree-maple-red" : "gv-tree-cherry-pink", rowX, z + end * 5);
        put("gv-flowers-lavender", rowX, z + end * 2.5);
        put("gv-flowers-tulips-pink", rowX + side, z + end * 2.5);
      }
      put("gv-bench-park-honey", rowX, z, side < 0 ? 1 : 3);
    }
  }
  // Long tree beds follow the ring road without narrowing the central crossing.
  for (const side of [-1, 1]) {
    const x = side * 55;
    for (const z of [-19, 19]) {
      if (side < 0 && hall.depth / 2 > 8) continue;
      floor(`avenue-${side}-${z}`, x, z, 4, 20, "grass", "#738853");
      for (const dz of [-8, -4, 0, 4, 8]) {
        put("gv-tree-cherry-pink", x, z + dz);
        put("gv-flowers-lavender", x, z + dz + 1.6);
      }
    }
  }
  // A sheltered café courtyard fills the block between the hall and the large meeting room.
  floor("cafe-deck", -18, 19, 12, 17, "deck", "#b89977");
  put("gv-kiosk-teal", -20.8, 13.5);
  for (const z of [19, 25]) {
    put("gv-cafe-table-cloth-teal", -18, z);
    put("gv-cafe-chair-cane-teal", -19.2, z, 1);
    put("gv-cafe-chair-cane-teal", -16.8, z, 3);
    put("gv-planter-square-topiary-navy", -22.5, z);
  }
  put("gv-cafe-menu-easel-walnut", -14, 13);
  // Curving pale garden paths, mixed flower borders and shade trees give the park a planted interior.
  for (const side of [-1, 1]) {
    floor(`park-bed-${side}`, 40 + side * 7, -18, 7, 12, "soil", "#7f6550", true);
    for (let row = 0; row < 4; row += 1) for (let column = 0; column < 2; column += 1) put(row % 2 ? "gv-flowers-lavender" : "gv-flowers-tulips-pink", 40 + side * 7 + (column - 0.5) * FLOWER_STEP_M, -21 + row * FLOWER_STEP_M);
  }
  for (let step = 0; step < 7; step += 1) floor(`park-curve-${step}`, 40 + Math.sin(step * Math.PI / 3) * 4, -30 + step * 4, 3.5, 5, "slabs", "#d8d1b8", true);
  // Occupied civic corners replace expanses of bare paving without closing the public approach.
  for (const side of [-1, 1]) {
    const z = side * 23;
    floor(`hall-garden-${side}`, -41, z, 28, 16, "grass", "#83a079");
    floor(`hall-garden-path-${side}`, -41, z, 28, 3, "slabs", "#d6d1bf");
    for (const x of [-51, -41, -31]) {
      put("gv-tree-cherry-pink", x, z + side * 5);
      put("gv-flowers-lavender", x - 1.5, z + side * 5);
      put("gv-flowers-tulips-pink", x + 1.5, z + side * 5);
    }
    put("gv-bench-park-honey", -46, z - side * 4);
    put("gv-street-lamp-black", -35, z - side * 4);
  }
  // Parking bays already have lines and a clear driving aisle. Cars occupy alternating bays.
  for (const parking of map.floors.filter(item => /^town-parking-\d+-/.test(item.id) && !item.id.includes("line"))) {
    for (const dx of [-4.5, 1.5]) {
      const asset = dx < 0 ? "car-sedan" : "car-taxi", def = roomPropDefinition(asset)!;
      const prop = { id: `town-car-${map.props.length}`, asset, x: parking.x + dx, z: parking.z - 4, rotation: 0, collision: true, width: def.width, depth: def.depth };
      if (!propPlacementIssue(prop, map)) map.props.push(prop);
    }
  }
  for (const team of map.floors.filter(item => /^town-team-\d+-court$/.test(item.id))) {
    for (let x = team.x - team.width / 2 + 3; x < team.x + team.width / 2 - 2; x += 5) put("gv-planter-long-mixed-white", x, team.z);
  }
  for (const team of map.floors.filter(item => /^town-team-\d+-floor$/.test(item.id))) {
    const z = team.z - Math.sign(team.z) * 21;
    const clear = !map.floors.some(road => road.color === "#414b55" && Math.abs(road.x - team.x) < road.width / 2 + 15 && Math.abs(road.z - z) < road.depth / 2 + 4.5);
    if (!clear) continue;
    for (const side of [-1, 1]) {
      const x = team.x + side * 8;
      floor(`team-garden-${team.id}-${side}`, x, z, 10, 8, "grass", "#83a079");
      for (const dx of [-2.5, 2.5]) {
        put("gv-tree-cherry-pink", x + dx, z);
        put("gv-flowers-lavender", x + dx, z + 2.5);
        put("gv-flowers-tulips-pink", x + dx, z - 2.5);
      }
      put("gv-bench-park-honey", x, z + Math.sign(team.z) * 3.1);
    }
  }
  // Street trees follow the inner edge of each parking court, while the asphalt aisle remains open.
  for (const parking of map.floors.filter(item => /^town-parking-\d+-/.test(item.id) && !item.id.includes("line"))) {
    const side = Math.sign(parking.x), x = parking.x - side * 13;
    floor(`parking-garden-${parking.id}`, x, parking.z, 6, 16, "grass", "#789971");
    for (const dz of [-5, 0, 5]) {
      put("gv-tree-maple-red", x, parking.z + dz);
      put("gv-flowers-lavender", x + side * 1.7, parking.z + dz);
    }
  }
}
