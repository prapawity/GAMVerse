import { personSettings } from "../settings/browserSettings";
import { tenTeamSignPlaces } from "./tenTeamSigns";
import type { Sprite } from "three";
import { teamHouses, type RoomLayout, type RoomLayoutZone, type TeamHouse } from "@gammyverse/shared";
import { groupTeamZones } from "../teamZones";
import { makeSign } from "./signTexture";
import type { GroundUnder } from "./surfaces/highestGround";
import { zoneRoofHeightM } from "./zoneVisibility";

const LABEL_HEIGHT_M = 1.8;
const LABEL_ROOF_CLEARANCE_M = 20;
/** Houses of a village are low and stand close together. Their board stands on the far wall, so that it is seen over its own house. */
const HOUSE_LABEL_HEIGHT_M = 2.2, HOUSE_LABEL_GAP_M = 0.1;
/** A sign in a room, and the number of a desk in a village. */
const ZONE_SIGN_HEIGHT_M = 0.62, DESK_NUMBER_HEIGHT_M = 0.4;

export type ZoneSign = { text: string; heightM: number; /** Not shown: somebody's name or a board says it already, or nobody needs it. */ silent: boolean };
/** The sign in the middle of an area. In a village a free desk has a short number, and the team tables and restrooms have none. */
export function zoneSign(zone: RoomLayoutZone, houses: readonly TeamHouse[], nameOf: (name: string) => string = (name) => name): ZoneSign {
  const owner = zone.ownerUsername?.trim();
  if (zone.kind === "private") {
    const number = houses.flatMap(({ desks }) => desks).find(({ zoneId }) => zoneId === zone.id)?.number;
    return { text: owner ? `${zone.ownerUsername}'s desk` : number ? String(number) : "Available desk", heightM: !owner && number ? DESK_NUMBER_HEIGHT_M : ZONE_SIGN_HEIGHT_M, silent: Boolean(owner) };
  }
  return { text: nameOf(zone.name), heightM: ZONE_SIGN_HEIGHT_M, silent: houses.length > 0 && (zone.kind === "restroom" || houses.some(({ tableId }) => tableId === zone.id)) };
}

/** From the far edge of a garden, square or shared room to its sign, so that the sign stands inside it. */
const SIGN_FROM_EDGE_M = 0.6;
/** Where the sign of an area stands: in its middle. In a village the middle of a square is its fountain, so a shared place has its sign at the far edge, as in 2D. */
export function zoneSignPlace({ kind, x, z, depth }: Pick<RoomLayoutZone, "kind" | "x" | "z" | "depth">, houses: readonly TeamHouse[]): { x: number; z: number } {
  return houses.length > 0 && kind === "place" ? { x, z: z - Math.max(0, depth / 2 - SIGN_FROM_EDGE_M) } : { x, z };
}

/** The lines around areas help while editing. In a village the walls and gardens show the areas already. */
export const showsZoneOutlines = (editing: boolean, houses: readonly TeamHouse[]): boolean => editing || !houses.length;

/** Where the board of a team house stands: over the middle of its far wall. */
export function houseLabelPlace({ area }: Pick<TeamHouse, "area">, walls: RoomLayout["walls"], groundM: number): { x: number; y: number; z: number } {
  const own = walls.filter((wall) => Math.abs(wall.x - area.x) <= area.width / 2 + 0.5 && Math.abs(wall.z - area.z) <= area.depth / 2 + 0.5);
  return { x: area.x, y: groundM + Math.max(0, ...own.map(({ height }) => height)) + HOUSE_LABEL_GAP_M + HOUSE_LABEL_HEIGHT_M / 2, z: area.z - area.depth / 2 };
}

export function createTeamZoneLabels(layout: RoomLayout | null | undefined, offsetX: number, offsetZ: number, groundUnder: GroundUnder = () => 0): Sprite[] {
  if (!layout) return [];
  const paired = tenTeamSignPlaces(layout, personSettings.shown().language);
  if (paired.length) return paired.map(place => {
    let language = personSettings.shown().language;
    const label = makeSign(place.text, HOUSE_LABEL_HEIGHT_M, place.colour), at = houseLabelPlace({ area: place.area }, layout.walls, groundUnder(place.area));
    label.name = place.text;
    label.userData.placeId = place.id;
    label.position.set(at.x + offsetX, at.y, at.z + offsetZ);
    label.visible = false;
    label.onBeforeRender = () => {
      const next = personSettings.shown().language;
      if (next === language) return;
      language = next;
      const text = tenTeamSignPlaces(layout, next).find(item => item.id === place.id)!.text;
      const replacement = makeSign(text, HOUSE_LABEL_HEIGHT_M, place.colour);
      label.material.map?.dispose();
      label.material.map = replacement.material.map;
      label.material.needsUpdate = true;
      label.scale.copy(replacement.scale);
      label.name = text;
      replacement.material.dispose();
    };
    return label;
  });
  const houses = teamHouses(layout);
  if (houses.length) return houses.map((house) => {
    const label = makeSign(house.name, HOUSE_LABEL_HEIGHT_M, house.colour), { x, y, z } = houseLabelPlace(house, layout.walls, groundUnder(house.area));
    label.name = `Team house: ${house.name}`;
    label.visible = false;
    label.position.set(x + offsetX, y, z + offsetZ);
    return label;
  });
  const labels: Sprite[] = [];
  for (const team of groupTeamZones(layout.zones, layout.floors).teams) {
    const label = makeSign(team.label, LABEL_HEIGHT_M);
    label.name = `Team zone: ${team.label}`;
    label.visible = false;
    const roofHeightM = Math.max(...team.members.map(zone => zoneRoofHeightM(zone, layout.walls)));
    label.position.set(team.x + offsetX, roofHeightM + LABEL_ROOF_CLEARANCE_M, team.z + offsetZ);
    labels.push(label);
  }
  return labels;
}
