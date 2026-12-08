import { CIVIC_LOT_DEPTH_M, compactCivicLots } from "./campusCompactPlan.js";
import type { RoomLayout } from "./roomLayout.js";

export const AIRFIELD_PAD_RADIUS_M = 3.5;
export const CIVIC_TRACK_WIDTH_M = 1.4;

/** Shared coordinates for the garden, aircraft stands and football pitch. */
export function campusCivicDesign(layout: Pick<RoomLayout, "zones">) {
  const lots = compactCivicLots(layout);
  if (!lots) return null;
  const halfWidth = lots.field.width / 2;
  const gardenHalf = lots.park.width / 2;
  const parking = { x: lots.park.x + gardenHalf / 2, z: 0, width: gardenHalf, depth: CIVIC_LOT_DEPTH_M };
  const lobby = layout.zones.find(zone => zone.id === "shared-lobby")!;
  const left = lobby.x - lobby.width / 2 - CIVIC_TRACK_WIDTH_M;
  const right = lots.field.x + lots.field.width / 2 + CIVIC_TRACK_WIDTH_M;
  const airfield = { x: lots.field.x - halfWidth / 2, z: 0, width: halfWidth, depth: CIVIC_LOT_DEPTH_M };
  return {
    garden: { x: lots.park.x - gardenHalf / 2, z: 0, width: gardenHalf, depth: CIVIC_LOT_DEPTH_M },
    parking,
    parkingSpots: [-1, 1].flatMap(row => [-1, 0, 1].map(column => ({ x: parking.x + column * Math.min(5, (parking.width - 5) / 2), z: row * 4 }))),
    track: { x: (left + right) / 2, z: 0, width: right - left, depth: CIVIC_LOT_DEPTH_M + 3.8 },
    airfield,
    football: { x: lots.field.x + halfWidth / 2, z: 0, width: halfWidth, depth: CIVIC_LOT_DEPTH_M },
    pads: [-1, 1].flatMap(row => [-1, 1].map(column => ({ x: airfield.x + column * Math.min(4.5, (airfield.width - 9) / 2), z: row * 4.3 }))),
  };
}
