import type { StarterPlacement } from "./campusFurnishingTemplates.js";
import type { RoomLayoutZone } from "./roomLayout.js";

/** An 8 × 6 m restroom: two stalls on each side wall, a three-basin vanity on the far wall, a plant and bin by the door. */
export const RESTROOM_WIDTH_M = 8;
export const RESTROOM_DEPTH_M = 6;
const STALL_COUNT_PER_SIDE = 2;
const STALL_SPACING_M = 2;
const TOILET_WALL_INSET_M = 0.8;
const PARTITION_REAR_OFFSET_M = 0.15;
const VANITY_WALL_INSET_M = 0.6;
const SINK_SPACING_M = 1.2;
const SINK_COUNT = 3;
const MIRROR_ELEVATION_M = 1.15;
const DOOR_DECOR_INSET_M = 0.7;

/** Author one south-entry plan, then rotate the entire plan with the actual door. */
export function campusRestroomFixtures(
  zone: RoomLayoutZone,
  eastWestEntrance = false,
  entranceSide: "north" | "east" | "south" | "west" = "south",
): StarterPlacement[] {
  const widthM = eastWestEntrance ? zone.depth : zone.width;
  const depthM = eastWestEntrance ? zone.width : zone.depth;
  const rotationRad = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 }[entranceSide];
  const placements: StarterPlacement[] = [];
  for (const [side, sign] of [["west", -1], ["east", 1]] as const) {
    const xM = sign * (widthM / 2 - TOILET_WALL_INSET_M);
    for (let index = 0; index < STALL_COUNT_PER_SIDE; index += 1) {
      const zM = -depthM / 2 + 1.2 + index * STALL_SPACING_M;
      placements.push(
        { key: `toilet-${side}-${index + 1}`, asset: "vx-bathroom-toilet-white", xM, zM, rotationRad: sign * Math.PI / 2 },
        { key: `partition-${side}-${index + 1}`, asset: "office-restroom-partition", xM: xM + sign * PARTITION_REAR_OFFSET_M, zM, rotationRad: -sign * Math.PI / 2 },
      );
    }
    const decorZ = depthM / 2 - DOOR_DECOR_INSET_M;
    placements.push(
      { key: `plant-${side}`, asset: "vx-potted-fern-terracotta", xM: sign * (widthM / 2 - DOOR_DECOR_INSET_M), zM: decorZ },
      { key: `trashcan-${side}`, asset: "vx-street-bin-graphite", xM: sign * (widthM / 2 - 1.5), zM: decorZ },
    );
  }
  for (let index = 0; index < SINK_COUNT; index += 1) {
    const xM = (index - (SINK_COUNT - 1) / 2) * SINK_SPACING_M;
    const zM = -depthM / 2 + VANITY_WALL_INSET_M;
    placements.push(
      { key: `sink-${index + 1}`, asset: "vx-bathroom-basin-white", xM, zM, rotationRad: Math.PI },
      { key: `mirror-${index + 1}`, asset: "vx-bathroom-mirror-white", xM, zM: zM - 0.2, rotationRad: Math.PI, elevationM: MIRROR_ELEVATION_M, collision: false },
    );
  }
  return placements.map((placement) => ({
    ...placement,
    xM: placement.xM * Math.cos(rotationRad) + placement.zM * Math.sin(rotationRad),
    zM: -placement.xM * Math.sin(rotationRad) + placement.zM * Math.cos(rotationRad),
    rotationRad: (placement.rotationRad ?? 0) + rotationRad,
  }));
}
