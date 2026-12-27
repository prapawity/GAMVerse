import { type RoomLayout, type RoomLayoutZone } from "@gammyverse/shared";
import { personSettings } from "../../settings/browserSettings";
import { tenTeamLabels } from "../../tenTeamLabels";
import { groupTeamZones } from "../../teamZones";
import { worldToScreen, type Map2dProjection } from "./map2dProjection";
export function drawMap2dSimplified(ctx: CanvasRenderingContext2D, p: Map2dProjection, layout: RoomLayout): void {
  const { teams, otherZones } = groupTeamZones(layout.zones, layout.floors), labels = tenTeamLabels(layout, personSettings.shown().language);
  const rect = (item: { x: number; z: number; width: number; depth: number }, color: string) => {
    const point = worldToScreen(p, item);
    ctx.fillStyle = color;
    ctx.fillRect(point.x - item.width * p.pxPerM / 2, point.y - item.depth * p.pxPerM / 2, item.width * p.pxPerM, item.depth * p.pxPerM);
  };
  const color = (zone: RoomLayoutZone) => zone.kind === "restroom" ? "#70c1b3" : zone.kind === "private" ? "#dfe6e2"
    : /town\s*hall/i.test(zone.name) || zone.id.includes("townhall") ? "#b8a1d9"
    : labels.has(zone.id) || /meeting/i.test(zone.name) || zone.id.startsWith("meeting-") ? "#8ecae6" : "#f6bd60";
  const label = (item: { x: number; z: number; width: number; depth: number }, text: string) => {
    const point = worldToScreen(p, item);
    ctx.fillStyle = "#183b4b";
    ctx.font = `600 ${Math.max(8, Math.min(22, p.pxPerM * 1.1))}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(text, point.x, point.y - item.depth * p.pxPerM / 2 + 3, Math.max(1, item.width * p.pxPerM - 4));
  };
  for (const zone of otherZones) { rect(zone, color(zone)); if (zone.kind !== "private") label(zone, labels.get(zone.id) ?? zone.name); }
  for (const team of teams) {
    rect(team, "#cfe3f4");
    for (const seat of team.members) rect({ ...seat, width: Math.max(0, seat.width - 1.2), depth: Math.max(0, seat.depth - 1.2) }, "#ffffff");
    label(team, labels.get(team.id) ?? team.label);
  }
}
