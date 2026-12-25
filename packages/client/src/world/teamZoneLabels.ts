import type { Sprite } from "three";
import type { RoomLayout } from "@gammyverse/shared";
import { groupTeamZones } from "../teamZones";
import { makeSign } from "./signTexture";
import { zoneRoofHeightM } from "./zoneVisibility";

const LABEL_HEIGHT_M = 1.8;
const LABEL_ROOF_CLEARANCE_M = 20;

export function createTeamZoneLabels(layout: RoomLayout | null | undefined, offsetX: number, offsetZ: number): Sprite[] {
  if (!layout) return [];
  const labels: Sprite[] = [];
  for (const team of groupTeamZones(layout.zones).teams) {
    const label = makeSign(team.label, LABEL_HEIGHT_M);
    label.name = `Team zone: ${team.label}`;
    label.visible = false;
    const roofHeightM = Math.max(...team.members.map(zone => zoneRoofHeightM(zone, layout.walls)));
    label.position.set(team.x + offsetX, roofHeightM + LABEL_ROOF_CLEARANCE_M, team.z + offsetZ);
    labels.push(label);
  }
  return labels;
}
