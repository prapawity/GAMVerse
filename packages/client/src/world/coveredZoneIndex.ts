import type { RoomLayoutZone } from "@gammyverse/shared";
import { isInsideZone, type ZonePosition } from "./zoneVisibility";

const CELL_SIZE_M = 16;
const MAX_CELLS_PER_ZONE = 4096;

/** Index covered rooms once per room transition, instead of scanning every room for every prop. */
export function coveredZoneIndex(zones: readonly RoomLayoutZone[]): (position: ZonePosition) => boolean {
  const cells = new Map<string, RoomLayoutZone[]>();
  const large: RoomLayoutZone[] = [];
  for (const zone of zones) {
    const minX = Math.floor((zone.x - zone.width / 2) / CELL_SIZE_M);
    const maxX = Math.floor((zone.x + zone.width / 2) / CELL_SIZE_M);
    const minZ = Math.floor((zone.z - zone.depth / 2) / CELL_SIZE_M);
    const maxZ = Math.floor((zone.z + zone.depth / 2) / CELL_SIZE_M);
    if ((maxX - minX + 1) * (maxZ - minZ + 1) > MAX_CELLS_PER_ZONE) { large.push(zone); continue; }
    for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
      const key = `${x},${z}`;
      const cell = cells.get(key);
      if (cell) cell.push(zone); else cells.set(key, [zone]);
    }
  }
  return position => {
    const key = `${Math.floor(position.x / CELL_SIZE_M)},${Math.floor(position.z / CELL_SIZE_M)}`;
    return (cells.get(key)?.some(zone => isInsideZone(position, zone)) ?? false) || large.some(zone => isInsideZone(position, zone));
  };
}
