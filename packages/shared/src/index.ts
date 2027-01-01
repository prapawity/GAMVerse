export * from "./activityFeatures.js";
import { SUPPLIED_IDS } from "./people/looks/suppliedRoster.js";
export { findHouses, houseAt, buildingAt, indoorVoiceRoomAt, rectOf as houseRect, near as nearHouseEdge, WALL_REACH_M as HOUSE_WALL_REACH_M, type Rect as HouseRect, type House } from "./indoorRooms.js";
export { VehicleCollisionIndex, vehiclePoseOverrides, type VehiclePose, type VehiclePoseSource } from "./vehicleCollisionIndex.js";
export { ghostCollisionWorld } from "./ghostCollision.js";
export { AIRFIELD_PAD_RADIUS_M, CIVIC_TRACK_WIDTH_M, campusCivicDesign } from "./campusCivicDesign.js";
import { WEAPON_PRESETS } from "./weaponPresets.js";
export * from "./weaponPresets.js";
export * from "./officeShareLinks.js";
export * from "./propContent.js";
export * from "./templatePropAssets.js";
export * from "./officeConnection.js";
export * from "./travelSpeed.js";
export * from "./rollingChair.js";
export * from "./interactionReach.js";
export * from "./personSignals.js";
export * from "./signalTime.js";
export * from "./characterModelUpload.js";
export * from "./diagnostics.js";
export * from "./voiceCheck.js";
export * from "./voiceAccessEnded.js";
export * from "./journeys.js";
export * from "./privateConversations.js";
export * from "./mediaModeration.js";
export * from "./meetingRecording.js";
export * from "./meetOffers.js";
export * from "./conversationListening.js";
export * from "./conversation.js";
export * from "./chat.js";
export * from "./reactions.js";
export * from "./spotlight.js";
export * from "./propInteraction.js";
import { zoneAtWithExitMargin } from "./zoneMembership.js";
import { PLAYER_RADIUS_M } from "./playerScale.js";
import { movementDelta, NO_MOVEMENT_DELTA } from "./movementDelta.js";
export { movementDelta } from "./movementDelta.js";
export { REALTIME_TICK_RATE_HZ, REALTIME_TICK_INTERVAL_MS } from "./realtimeTick.js";
import { arrivalPlaces } from "./arrivalPlaces.js";
export * from "./village/transfer.js";
export { moveOfficeToVillage, type MovedOffice, type MoveOptions } from "./village/moveOffice.js";
export { MIN_OFFICE_TEAM_PEOPLE, MAX_TEAM_PEOPLE, SUGGESTED_TEAM_PEOPLE_COUNT, officeDesksPerTeam } from "./village/villageMeasures.js";
export { newVillageZonesFit, villageTeamZonesFit, villagePartsFit } from "./village/villageLimits.js";
export { isTenTeamVillage, pairedVillageTeamIds, tenTeamDeskZones, tenTeamMeetingZone } from "./village/tenTeams/rooms.js";
export { tenTeamVillageEntries, type TenTeamVillageEntry } from "./village/tenTeams/entries.js";
export { TEN_TEAM_VILLAGE_VARIANT, TEN_TEAM_COUNT, TEN_TEAM_PEOPLE, villageVariantForOffice, villageTeamNumber, type VillageVariant } from "./village/tenTeams/definition.js";
export { generateVillage, type GeneratedVillage, type VillageInputs, type VillageLanguage } from "./village/generateVillage.js";
export { generateTown, TOWN_MAX_PEOPLE, TOWN_ROOM_SIZE_M, townTeamLimit, type TownInputs } from "./town/generateTown.js";
export { teamNameFromDeskName } from "./village/teamNames.js";
export { isVillagePathFloor } from "./village/pathFloor.js";
export { teamHouses, readVillageTeamFloor, type HouseDesk, type TeamHouse } from "./village/teamHouses.js";
export { hasVoiceRoom, ZONE_EXIT_MARGIN_M, zoneAtWithExitMargin } from "./zoneMembership.js";
export * from "./walkGrid.js";
import { roomBoundaryWalls, roomWallSolidSegments } from "./roomWallSegments.js";
import { terrainBlockers } from "./surfaces/terrainBlockers.js";
import { type MovementInput } from "./inputDelivery.js";
import { schema, t } from "@colyseus/schema";
import { CAMPUS_LAYOUT, campusPropPlacements } from "./campusLayout.js";
import { readRoomLayout, roomPropCollisionClearanceRadius, roomPropCollisionFootprint } from "./roomLayout.js";
import { isRoomWallProp } from "./roomWallProps.js";
export { VEHICLE_MODEL_LENGTH_M } from "./vehicleFootprints.js";
import { TRANSPORTERS } from "./transporters.js";
export { TRANSPORTERS, LEGACY_TRANSPORTERS, isCreatureMount, transporterKind, isAircraftTransporter, isWheeledTransporter, isFlyingTransporter, type Transporter, type TransporterKind } from "./transporters.js";

export { roomBoundaryWalls, roomWallSolidSegments } from "./roomWallSegments.js";
export { isRoomWallProp } from "./roomWallProps.js";
export { CAMPUS_COUNTS, CAMPUS_LAYOUT, campusPropPlacements, legacyPortalToCampus } from "./campusLayout.js";
export type { CampusPropPlacement, CampusRoom, CampusRoomKind } from "./campusLayout.js";
export { ROOM_DOOR_FRAME_ASSETS, ROOM_PROP_BLOCK_SIZE_M, ROOM_PROP_CATALOG, ROOM_WALL_MODEL_ASSETS, isRoomPropBed, parseRoomPropSeatReference, readRoomLayout, roomPropBlockFootprint, snapPropCenterToGrid, roomPropCollisionClearanceRadius, roomPropCollisionFootprint, createRoomPropSupportIndex, roomPropDefinition, roomPropPlacementSupport, roomPropSeatAnchors, roomPropSeatReference, type RoomLayoutRoadway, type RoomPropEditorRole, type RoomPropSeatAnchor } from "./roomLayout.js";
export { PLAYER_HEIGHT_M, PLAYER_MIN_HEIGHT_M, PLAYER_RADIUS_M } from "./playerScale.js";
export { defaultWallFinish, isRoomWallFinish, wallFinishFor, ROOM_WALL_FINISHES, type RoomWallFinish } from "./wallFinish.js";
export { campusRoomStyle, type CampusRoomStyle } from "./campusRoomStyles.js";
export { CAMPUS_MAX_TEAM_PEOPLE, campusTeamZonesFit, generateCampusMap, type CampusMapGeneratorInputs, type GeneratedCampusMap } from "./campusMapGenerator.js";
export { createCampusOfficeDraft, type CampusInteriorPreset } from "./campusFurnishing.js";
export { GROUND_LIMITS, MAP_LIMITS, MAX_OFFICE_PROPS } from "./mapLimits.js";
export { canWalkAway, newlyBlockedEntrances, roomZoneEntranceIssues, spawnProblem } from "./mapAccess.js";
export { keepStoredGround, withExplicitGround } from "./mapGroundSave.js";
export type { RoomPropDefinition } from "./roomLayout.js";
export type { OfficePropsSnapshot, RoomLayout, RoomLayoutDoor, RoomLayoutFloor, RoomLayoutProp, RoomLayoutWall, RoomLayoutZone, RoomLayoutZoneKind } from "./roomLayout.js";

export { isMovementSequence, INPUT_MIN_INTERVAL_MS, INPUT_HEARTBEAT_INTERVAL_MS, InputSendGate, CONNECTION_GRACE_MS, RECONNECTION_SEAT_TIMEOUT_SECONDS } from "./inputDelivery.js";
export type { MovementInput } from "./inputDelivery.js";
export { FULL_TURN_RAD, shortestAngleDelta, lerpAngle } from "./angles.js";
export { resolvePlayerFacing } from "./playerFacing.js";
export { JUMP_DURATION_MS, JUMP_HEIGHT_M, isValidJumpInput, isValidJumpEvent, jumpHeightAt } from "./jump.js";

export const KENNEY_CHARACTER_IDS = [
  "character-female-a", "character-female-b", "character-female-c", "character-female-d", "character-female-e", "character-female-f",
  "character-male-a", "character-male-b", "character-male-c", "character-male-d", "character-male-e", "character-male-f",
  "character-blocky-a", "character-blocky-b", "character-blocky-c", "character-blocky-d", "character-blocky-e", "character-blocky-f",
  "character-blocky-g", "character-blocky-h", "character-blocky-i", "character-blocky-j", "character-blocky-k", "character-blocky-l",
  "character-blocky-m", "character-blocky-n", "character-blocky-o", "character-blocky-p", "character-blocky-q", "character-blocky-r",
  "character-zombie-matt",
  "character-pm-jimmy", "character-pm-old-moustache", "character-pm-cappy", "character-pm-observer", "character-pm-hugo",
  "character-pm-chill", "character-pm-retroman", "character-pm-kate", "character-pm-mafiossini", "character-pm-david",
  "character-pm-samuela", "character-pm-jennifer", "character-pm-erika", "character-pm-lydia", "character-pm-olivia",
  "character-pm-rose", "character-pm-shiro", "character-pm-kyle", "character-pm-robert", "character-pm-lilbro",
  "character-pm-mikel", "character-pm-baldman",
  "character-kaykit-barbarian", "character-kaykit-knight", "character-kaykit-mage", "character-kaykit-ranger",
  "character-kaykit-rogue", "character-kaykit-rogue-hooded",
  "character-hero-kaze", "character-hero-ren", "character-hero-sora", "character-hero-rocco", "character-hero-yami", "character-hero-gou",
  "character-anime-zoro", "character-anime-sasuke", "character-anime-sukuna", "character-anime-rukia",
  "character-anime-tanjiro", "character-anime-nezuko", "character-anime-saitama", "character-anime-genos",
  "character-anime-goku", "character-anime-vegeta",
  "character-aot-eren", "character-aot-mikasa", "character-aot-armin", "character-aot-levi", "character-aot-erwin", "character-aot-hange",
  "character-aot-attack-titan", "character-aot-colossal-titan", "character-aot-armored-titan", "character-aot-female-titan",
  "character-anime-nami", "character-anime-sanji", "character-anime-robin", "character-anime-usopp",
  "character-anime-chopper", "character-anime-franky", "character-anime-brook", "character-anime-jinbe",
  "character-anime-sakura", "character-anime-kakashi", "character-anime-hinata", "character-anime-itachi",
  "character-anime-gaara", "character-anime-minato", "character-anime-jiraiya", "character-anime-rock-lee",
  "character-anime-yuji", "character-anime-megumi", "character-anime-nobara", "character-anime-yuta",
  "character-anime-maki", "character-anime-nanami", "character-anime-toji", "character-anime-mahito",
  "character-anime-byakuya", "character-anime-renji", "character-anime-toshiro", "character-anime-kenpachi",
  "character-anime-uryu", "character-anime-orihime", "character-anime-aizen", "character-anime-yoruichi",
  "character-anime-zenitsu", "character-anime-inosuke", "character-anime-rengoku", "character-anime-giyu",
  "character-anime-shinobu", "character-anime-mitsuri", "character-anime-tengen", "character-anime-muichiro",
  "character-anime-tatsumaki", "character-anime-fubuki", "character-anime-king", "character-anime-garou",
  "character-anime-mumen-rider", "character-anime-speed-o-sound-sonic", "character-anime-bang", "character-anime-atomic-samurai",
  "character-anime-gohan", "character-anime-piccolo", "character-anime-krillin", "character-anime-trunks",
  "character-anime-bulma", "character-anime-frieza", "character-anime-android-18", "character-anime-cell",
  "character-original-cinder-01", "character-original-cinder-02", "character-original-cinder-03",
  "character-original-cinder-04", "character-original-cinder-05", "character-original-cinder-06",
  "character-original-cinder-07", "character-original-cinder-08", "character-original-cinder-09",
  "character-original-cinder-10", "character-original-zephyr-01", "character-original-zephyr-02",
  "character-original-zephyr-03", "character-original-zephyr-04", "character-original-zephyr-05",
  "character-original-zephyr-06", "character-original-zephyr-07", "character-original-zephyr-08",
  "character-original-zephyr-09", "character-original-zephyr-10", "character-original-vesper-01",
  "character-original-vesper-02", "character-original-vesper-03", "character-original-vesper-04",
  "character-original-vesper-05", "character-original-vesper-06", "character-original-vesper-07",
  "character-original-vesper-08", "character-original-vesper-09", "character-original-vesper-10",
  "character-original-umbra-01", "character-original-umbra-02", "character-original-umbra-03",
  "character-original-umbra-04", "character-original-umbra-05", "character-original-umbra-06",
  "character-original-umbra-07", "character-original-umbra-08", "character-original-umbra-09",
  "character-original-umbra-10", "character-original-prism-01", "character-original-prism-02",
  "character-original-prism-03", "character-original-prism-04", "character-original-prism-05",
  "character-original-prism-06", "character-original-prism-07", "character-original-prism-08",
  "character-original-prism-09", "character-original-prism-10", "character-original-rill-01",
  "character-original-rill-02", "character-original-rill-03", "character-original-rill-04",
  "character-original-rill-05", "character-original-rill-06", "character-original-rill-07",
  "character-original-rill-08", "character-original-rill-09", "character-original-rill-10",
  "character-original-forge-01", "character-original-forge-02", "character-original-forge-03",
  "character-original-forge-04", "character-original-forge-05", "character-original-forge-06",
  "character-original-forge-07", "character-original-forge-08", "character-original-forge-09",
  "character-original-forge-10", "character-original-pulse-01", "character-original-pulse-02",
  "character-original-pulse-03", "character-original-pulse-04", "character-original-pulse-05",
  "character-original-pulse-06", "character-original-pulse-07", "character-original-pulse-08",
  "character-original-pulse-09", "character-original-pulse-10", "character-original-aerie-01",
  "character-original-aerie-02", "character-original-aerie-03", "character-original-aerie-04",
  "character-original-aerie-05", "character-original-aerie-06", "character-original-aerie-07",
  "character-original-aerie-08", "character-original-aerie-09", "character-original-aerie-10",
  ...SUPPLIED_IDS,
] as const;
export type KenneyCharacterId = typeof KENNEY_CHARACTER_IDS[number];
export const DEFAULT_CHARACTER_ID: KenneyCharacterId = "character-female-a";

export const KENNEY_PET_IDS = [
  "pet-ember-marten", "pet-cloud-moth", "pet-dusk-raven",
  "pet-lantern-lynx", "pet-prism-finch", "pet-river-otter",
  "pet-copper-beetle", "pet-comet-hare", "pet-sky-grifflet",
  "animal-beaver", "animal-bee", "animal-bunny", "animal-cat", "animal-caterpillar", "animal-chick",
  "animal-cow", "animal-crab", "animal-deer", "animal-dog", "animal-elephant", "animal-fish",
  "animal-fox", "animal-giraffe", "animal-hog", "animal-koala", "animal-lion", "animal-monkey",
  "animal-panda", "animal-parrot", "animal-penguin", "animal-pig", "animal-polar", "animal-tiger",
  "quaternius-monster-alien", "quaternius-monster-alien-tall", "quaternius-monster-bat", "quaternius-monster-bee",
  "quaternius-monster-cactus", "quaternius-monster-chicken", "quaternius-monster-crab", "quaternius-monster-cthulhu",
  "quaternius-monster-cyclops", "quaternius-monster-deer", "quaternius-monster-demon", "quaternius-monster-ghost",
  "quaternius-monster-green-demon", "quaternius-monster-mushroom", "quaternius-monster-panda", "quaternius-monster-penguin",
  "quaternius-monster-pig", "quaternius-monster-skull", "quaternius-monster-tree", "quaternius-monster-yellow-dragon",
  "quaternius-monster-yeti",
  "gobkit-pet-minion-a01", "gobkit-pet-minion-a02", "gobkit-pet-minion-b01", "gobkit-pet-minion-b02",
  "gobkit-pet-minion-c01", "gobkit-pet-minion-c02", "gobkit-pet-minion-d01", "gobkit-pet-minion-d02",
  "gobkit-pet-animal-anglerfish", "gobkit-pet-animal-bat", "gobkit-pet-animal-corgi", "gobkit-pet-animal-duck",
  "gobkit-pet-animal-hippo", "gobkit-pet-animal-jellyfish", "gobkit-pet-animal-platypus", "gobkit-pet-animal-red",
  "gobkit-pet-animal-rhino", "gobkit-pet-animal-shark", "gobkit-pet-animalb-bee", "gobkit-pet-animalb-blue",
  "gobkit-pet-animalb-boar", "gobkit-pet-animalb-fugu", "gobkit-pet-animalb-goat", "gobkit-pet-animalb-marmot",
  "gobkit-pet-animalb-owl", "gobkit-pet-animalb-rat", "gobkit-pet-animalb-seal", "gobkit-pet-animalb-whale",
  "gobkit-pet-dino-ankylosaurus", "gobkit-pet-dino-carnotaurus", "gobkit-pet-dino-oviraptor", "gobkit-pet-dino-pachycephalosaurus",
  "gobkit-pet-dino-plesiosaurus", "gobkit-pet-dino-pterodactylus", "gobkit-pet-dino-spinosaurus", "gobkit-pet-dino-stegosaurus",
  "gobkit-pet-dino-trex", "gobkit-pet-dino-triceratops", "gobkit-pet-bird-eagle", "gobkit-pet-bird-flamingo",
  "gobkit-pet-bird-hummingbird", "gobkit-pet-bird-kiwi", "gobkit-pet-bird-macaw", "gobkit-pet-bird-peacock",
  "gobkit-pet-bird-pelican", "gobkit-pet-bird-penguin", "gobkit-pet-bird-rooster", "gobkit-pet-bird-toucan",
  "gobkit-pet-farm-blacksheep", "gobkit-pet-farm-bull", "gobkit-pet-farm-calf", "gobkit-pet-farm-highlandcow",
  "gobkit-pet-farm-holsteincow", "gobkit-pet-farm-lamb", "gobkit-pet-farm-pig", "gobkit-pet-farm-piglet",
  "gobkit-pet-farm-sheep", "gobkit-pet-farm-spottedpig", "gobkit-pet-animal006-bluetang", "gobkit-pet-animal006-doe",
  "gobkit-pet-animal006-elephant", "gobkit-pet-animal006-fox", "gobkit-pet-animal006-goose", "gobkit-pet-animal006-hare",
  "gobkit-pet-animal006-hedgehog", "gobkit-pet-animal006-lion", "gobkit-pet-animal006-squirrel", "gobkit-pet-animal006-zebra",
] as const;

export const KENNEY_BLASTER_IDS = [
  "blaster-a", "blaster-b", "blaster-c", "blaster-d", "blaster-e", "blaster-f",
  "blaster-g", "blaster-h", "blaster-i", "blaster-j", "blaster-k", "blaster-l",
  "blaster-m", "blaster-n", "blaster-o", "blaster-p", "blaster-q", "blaster-r",
  ...WEAPON_PRESETS.map((weapon) => weapon.id),
] as const;
export type KenneyBlasterId = (typeof KENNEY_BLASTER_IDS)[number];
export type KenneyPetId = typeof KENNEY_PET_IDS[number];

export const KENNEY_VEHICLE_IDS = TRANSPORTERS.map(item => item.id);
export type KenneyVehicleId = typeof KENNEY_VEHICLE_IDS[number];


export const WORLD = {
  width: 24,
  depth: 18,
  playerRadius: PLAYER_RADIUS_M,
  movementSpeed: 4.2,
  proximityRadius: 20,
  voiceFullVolumeRadius: 10,
  meetingZone: { id: "main", x: 0, z: 0, radius: 2.15, exitRadius: 2.45 },
  spawnPoints: [
    { x: -3.2, z: 0 },
    { x: 3.2, z: 0 },
    { x: 0, z: 3.2 },
    { x: 0, z: -3.2 },
  ],
  walls: [
    { x: -4.5, z: 1.2, width: 0.3, depth: 8.4 },
    { x: 4.5, z: -1.2, width: 0.3, depth: 8.4 },
    { x: 0, z: -4.2, width: 9.3, depth: 0.3 },
    { x: -2.725, z: 4.2, width: 3.85, depth: 0.3 },
    { x: 2.725, z: 4.2, width: 3.85, depth: 0.3 },
    { x: -8.2, z: -1.5, width: 2.2, depth: 0.25 },
    { x: 8.2, z: 1.5, width: 2.2, depth: 0.25 },
  ],
  obstacles: [
    { x: -8, z: -5, width: 1.7, depth: 0.9 },
    { x: -5.6, z: -5, width: 1.7, depth: 0.9 },
    { x: 5.6, z: 5, width: 1.7, depth: 0.9 },
    { x: 8, z: 5, width: 1.7, depth: 0.9 },
    { x: -8, z: 5, width: 1.7, depth: 0.9 },
    { x: 8, z: -5, width: 1.7, depth: 0.9 },
  ],
} as const;

export { finishOfficeMap, FINISHED_OFFICE_MAP_VERSION, type FinishedOfficeMap, type FinishedMapVersions } from "./finishedOfficeMap.js";

export type WorldConfig = {
  width: number;
  depth: number;
  playerRadius: number;
  movementSpeed: number;
  proximityRadius: number;
  voiceFullVolumeRadius: number;
  meetingZone: { id: string; x: number; z: number; radius: number; exitRadius: number };
  spawnPoints: readonly Position[];
  walls: readonly Blocker[];
  obstacles: readonly Blocker[];
  collisionGrid?: BlockerGrid;
  /** Optional collision grid for movers (currently vehicles), refreshed independently of static geometry. */
  dynamicCollisionGrid?: BlockerGrid;
  /** Small per-request blockers layered over cached static and dynamic collision grids. */
  accessOverlay?: readonly Blocker[];
  /** A mounted vehicle must not collide with its own movable prop. */
  excludedVehiclePropId?: string;
};

const CAMPUS_FLOOR = CAMPUS_LAYOUT.floors[0]!;
const centered = (x: number, z: number) => ({ x: x - CAMPUS_FLOOR.width / 2, z: z - CAMPUS_FLOOR.depth / 2 });
const roomWalls: Blocker[] = CAMPUS_LAYOUT.rooms.flatMap((room) => {
  const halfWidth = room.width / 2;
  const halfDepth = room.depth / 2;
  const thickness = 0.18;
  const doorWidth = Math.min(1.6, room.width * 0.3);
  const frontSegment = Math.max(0, (room.width - doorWidth) / 2);
  const at = (x: number, z: number, width: number, depth: number): Blocker => ({ ...centered(x, z), width, depth });
  return [
    at(room.x, room.z - halfDepth, room.width, thickness),
    at(room.x - halfWidth, room.z, thickness, room.depth),
    at(room.x + halfWidth, room.z, thickness, room.depth),
    ...(frontSegment > 0.15 ? [
      at(room.x - (doorWidth + frontSegment) / 2, room.z + halfDepth, frontSegment, thickness),
      at(room.x + (doorWidth + frontSegment) / 2, room.z + halfDepth, frontSegment, thickness),
    ] : []),
  ];
});
const outerWalls: Blocker[] = roomBoundaryWalls(CAMPUS_FLOOR.width, CAMPUS_FLOOR.depth);
const campusFurnitureBlockers: Blocker[] = [];
for (const room of CAMPUS_LAYOUT.rooms) {
  if (room.kind === "townhall") {
    campusFurnitureBlockers.push({ ...centered(room.x, room.z - room.depth * 0.32), width: room.width * 0.58, depth: 2.4 });
    for (let row = 0; row < 10; row += 1) {
      for (let column = 0; column < 15; column += 1) {
        campusFurnitureBlockers.push({ ...centered(room.x - 7.7 + column * 1.1, room.z - 3 + row * 1.12), width: 0.4, depth: 0.4 });
      }
    }
  } else if (["private-office", "daily-meeting", "cafeteria", "restroom"].includes(room.kind)) {
    for (const prop of campusPropPlacements(room)) {
      if (!prop.collision) continue;
      campusFurnitureBlockers.push({
        ...centered(room.x + prop.x, room.z + prop.z),
        width: prop.collisionWidth,
        depth: prop.collisionDepth,
      });
    }
  } else if (room.kind === "gym") {
    for (let index = 0; index < 3; index += 1) {
      campusFurnitureBlockers.push({ ...centered(room.x - 4.2 + index * 4.2, room.z + 2.3), width: 2.1, depth: 1.2 });
      campusFurnitureBlockers.push({ ...centered(room.x - 3.8 + index * 3.8, room.z - 2.2), width: 1.35, depth: 0.7 });
    }
  }
}
const campusSpawn = { x: 0, z: 0 };
// Keep the meeting audio area away from the central spawn so a newly joined
// player starts in the public shared space.
const campusMeeting = { x: -82, z: -104 };

/** Server-authoritative movement rules for the one-level Campus map (coordinates centered at 0,0). */
export const CAMPUS_WORLD = {
  width: CAMPUS_FLOOR.width,
  depth: CAMPUS_FLOOR.depth,
  playerRadius: PLAYER_RADIUS_M,
  movementSpeed: 4.2,
  proximityRadius: 10,
  voiceFullVolumeRadius: 5,
  meetingZone: { id: "townhall", ...campusMeeting, radius: 8, exitRadius: 8.6 },
  spawnPoints: [
    campusSpawn,
    { x: -3, z: 0 },
    { x: 3, z: 0 },
    { x: 0, z: -3 },
    { x: 0, z: 3 },
  ],
  walls: [...outerWalls, ...roomWalls],
  obstacles: campusFurnitureBlockers,
  collisionGrid: makeBlockerGrid([...outerWalls, ...roomWalls, ...campusFurnitureBlockers]),
} satisfies WorldConfig;

/** Builds per-room blockers from the same saved prop layout rendered by the client. */
export function roomWorldFromConfig(config: unknown): WorldConfig {
  if (typeof config !== "object" || config === null || !("layout" in config)) return WORLD;
  const layout = readRoomLayout(config);
  const placedProps: Blocker[] = layout.props.filter((prop) => prop.collision && !prop.elevation).map((prop) => {
    const footprint = roomPropCollisionFootprint(prop);
    const playerClearanceRadius = roomPropCollisionClearanceRadius(prop);
    return {
      x: prop.x,
      z: prop.z,
      width: footprint.width,
      depth: footprint.depth,
      ...(playerClearanceRadius !== WORLD.playerRadius ? { playerClearanceRadius } : {}),
    };
  });
  const obstacles = placedProps;
  return { ...WORLD, obstacles, collisionGrid: makeBlockerGrid([...WORLD.walls, ...obstacles]) };
}

/** The office map's saved props use the same Campus coordinates as players and rendering. */
export function campusWorldFromConfig(
  config: unknown,
  excludedPropIds: ReadonlySet<string> = new Set(),
  propPositionOverrides: ReadonlyMap<string, { x: number; z: number; rotation?: number }> = new Map(),
): WorldConfig {
  const layout = readRoomLayout(config);
  const props = propPositionOverrides.size
    ? layout.props.map((prop) => {
      const position = propPositionOverrides.get(prop.id);
      return position ? { ...prop, ...position } : prop;
    })
    : layout.props;
  const width = layout.dimensions?.width ?? CAMPUS_WORLD.width;
  const depth = layout.dimensions?.depth ?? CAMPUS_WORLD.depth;
  const spawnPoints = layout.spawnPoint
    ? [...arrivalPlaces(layout.spawnPoint), ...CAMPUS_WORLD.spawnPoints]
    : CAMPUS_WORLD.spawnPoints;
  // Wall-like assets stay solid in Ghost mode even when saved with a raised
  // placement height. Elevation must not silently turn structural geometry
  // into a pass-through prop.
  const wallProps = props.filter((prop) => !excludedPropIds.has(prop.id) && isRoomWallProp(prop));
  const wallPropIds = new Set(wallProps.map((prop) => prop.id));
  const placedProps: Blocker[] = props.filter((prop) => !excludedPropIds.has(prop.id) && !wallPropIds.has(prop.id) && prop.collision && !prop.elevation).map((prop) => {
    const footprint = roomPropCollisionFootprint(prop);
    const playerClearanceRadius = roomPropCollisionClearanceRadius(prop);
    return {
      x: prop.x,
      z: prop.z,
      width: footprint.width,
      depth: footprint.depth,
      ...(playerClearanceRadius !== CAMPUS_WORLD.playerRadius ? { playerClearanceRadius } : {}),
    };
  });
  const mapWalls: Blocker[] = layout.walls.flatMap((wall) => {
    const segments = roomWallSolidSegments(wall, layout.doors);
    return segments.map(({ start, end }) => wall.axis === "horizontal"
      ? { x: wall.x + (start + end) / 2, z: wall.z, width: end - start, depth: wall.thickness }
      : { x: wall.x, z: wall.z + (start + end) / 2, width: wall.thickness, depth: end - start });
  });
  const placedWallProps: Blocker[] = wallProps.map((prop) => {
    const footprint = roomPropCollisionFootprint(prop);
    return { x: prop.x, z: prop.z, width: footprint.width, depth: footprint.depth, playerClearanceRadius: CAMPUS_WORLD.playerRadius };
  });
  const boundaryWalls: Blocker[] = roomBoundaryWalls(width, depth);
  // An office's saved map is the source of truth for its furniture collision.
  // CAMPUS_WORLD.obstacles belong to the legacy built-in campus scene; carrying
  // those blockers into a custom office map creates invisible furniture around
  // (0, 0), which can block auto routes and chair approaches even though the
  // old scene objects are not rendered there.
  const obstacles = placedProps;
  const walls = [...boundaryWalls, ...mapWalls, ...placedWallProps, ...terrainBlockers(layout)];
  return { ...CAMPUS_WORLD, width, depth, spawnPoints, walls, obstacles, collisionGrid: makeBlockerGrid([...walls, ...obstacles]) };
}

export function roomLayoutZoneAt(position: Position, config: unknown, previousZoneId?: string | null) {
  return zoneAtWithExitMargin(position, readRoomLayout(config).zones, previousZoneId);
}

export const CAMERA = {
  offsetX: 8.5,
  offsetY: 10.5,
  offsetZ: 12.5,
  dragSensitivity: 0.006,
  zoomStep: 10,
  minZoom: 15,
  maxZoom: 35,
} as const;

export const DEFAULT_CAMERA_YAW = Math.atan2(CAMERA.offsetX, CAMERA.offsetZ);

export * from "./availability.js";

export type MediaActivity = { microphone: boolean; camera: boolean; screenShare: boolean };

export const PLAYER_SPATIAL_VIEW_TAG = 1;

export function isValidMediaActivity(value: unknown): value is MediaActivity {
  if (typeof value !== "object" || value === null) return false;
  const activity = value as Record<string, unknown>;
  return typeof activity.microphone === "boolean" && typeof activity.camera === "boolean" && typeof activity.screenShare === "boolean";
}

export const PlayerState = schema(
  {
    x: t.float32().view(PLAYER_SPATIAL_VIEW_TAG),
    z: t.float32().view(PLAYER_SPATIAL_VIEW_TAG),
    rotation: t.float32().view(PLAYER_SPATIAL_VIEW_TAG),
    worldVersion: t.uint8(),
    displayName: t.string(),
    username: t.string(),
    characterId: t.string(),
    petId: t.string(),
    vehicleId: t.string(),
    vehicleMode: t.string(),
    vehiclePropId: t.string(),
    vehiclePropX: t.float32().view(PLAYER_SPATIAL_VIEW_TAG),
    vehiclePropZ: t.float32().view(PLAYER_SPATIAL_VIEW_TAG),
    vehiclePropRotation: t.float32().view(PLAYER_SPATIAL_VIEW_TAG),
    sittingPropId: t.string(),
    dancing: t.boolean(),
    handRaised: t.boolean(),
    weaponId: t.string(),
    status: t.string(),
    presence: t.string(),
    microphoneEnabled: t.boolean(),
    cameraEnabled: t.boolean(),
    screenShareEnabled: t.boolean(),
    // Append schema fields so existing field indexes remain stable.
    isMaintainer: t.boolean().default(false),
    customStatusText: t.string(),
    customStatusEmoji: t.string(),
    customStatusExpiresAtMs: t.float64(),
    hasDetailedPosition: t.boolean().view(PLAYER_SPATIAL_VIEW_TAG),
    markerX: t.float32(),
    markerZ: t.float32(),
    markerRotation: t.float32(),
    rollingChair: t.boolean().default(false),
    gestureId: t.string().default(""),
    gestureStartedAtMs: t.float64().default(0),
    handThingId: t.string().default(""),
    lastMoveSeq: t.uint32().default(0).view(PLAYER_SPATIAL_VIEW_TAG),
    ridingHorse: t.boolean().default(false),
  },
  "PlayerState",
);

export const OfficeState = schema(
  {
    players: t.map(PlayerState),
    spotlightUsernames: t.map("boolean"),
    spotlightEpoch: t.string(),
  },
  "OfficeState",
);

export type PlayerState = InstanceType<typeof PlayerState>;
export type OfficeState = InstanceType<typeof OfficeState>;

/** Converts screen-relative input (right and forward) into world-relative movement. */
export function screenMovementToWorld(input: MovementInput, cameraYaw: number): MovementInput {
  if (!Number.isFinite(input.x) || !Number.isFinite(input.z) || !Number.isFinite(cameraYaw)) {
    return { x: 0, z: 0 };
  }

  const length = Math.hypot(input.x, input.z);
  if (length === 0) return { x: 0, z: 0 };
  const scale = Math.min(length, 1) / length;
  const right = input.x * scale;
  const forward = input.z * scale;
  const cosYaw = Math.cos(cameraYaw);
  const sinYaw = Math.sin(cameraYaw);
  return {
    x: right * cosYaw - forward * sinYaw,
    z: -right * sinYaw - forward * cosYaw,
  };
}

export interface Position {
  x: number;
  z: number;
}

export interface Blocker {
  x: number;
  z: number;
  width: number;
  depth: number;
  playerClearanceRadius?: number;
  /** For water and cliffs: how close a person may come. Wider movers keep the rest of their width as well. */
  edgeClearanceM?: number;
  vehiclePropId?: string;
}

interface BlockerGrid {
  cellSize: number;
  cells: ReadonlyMap<string, readonly Blocker[]>;
}

export function makeBlockerGrid(blockers: readonly Blocker[], cellSize = 8): BlockerGrid {
  const cells = new Map<string, Blocker[]>();
  for (const blocker of blockers) {
    const minX = Math.floor((blocker.x - blocker.width / 2) / cellSize);
    const maxX = Math.floor((blocker.x + blocker.width / 2) / cellSize);
    const minZ = Math.floor((blocker.z - blocker.depth / 2) / cellSize);
    const maxZ = Math.floor((blocker.z + blocker.depth / 2) / cellSize);
    for (let cellX = minX; cellX <= maxX; cellX += 1) {
      for (let cellZ = minZ; cellZ <= maxZ; cellZ += 1) {
        const key = `${cellX},${cellZ}`;
        const bucket = cells.get(key) ?? [];
        bucket.push(blocker);
        cells.set(key, bucket);
      }
    }
  }
  return { cellSize, cells };
}

function overlapsAnyBlocker(position: Position, blockers: readonly Blocker[], world: WorldConfig): boolean {
  for (const blocker of blockers) {
    if (world.excludedVehiclePropId && blocker.vehiclePropId === world.excludedVehiclePropId) continue;
    if (overlapsBlocker(position.x, position.z, blocker, world.playerRadius)) return true;
  }
  return false;
}

function hasNearbyBlocker(position: Position, world: WorldConfig): boolean {
  const radius = world.playerRadius;
  if (!world.collisionGrid) {
    if (overlapsAnyBlocker(position, world.walls, world) || overlapsAnyBlocker(position, world.obstacles, world)) return true;
  }
  for (const grid of [world.collisionGrid, world.dynamicCollisionGrid]) {
    if (!grid) continue;
    const gridMinX = Math.floor((position.x - radius) / grid.cellSize);
    const gridMaxX = Math.floor((position.x + radius) / grid.cellSize);
    const gridMinZ = Math.floor((position.z - radius) / grid.cellSize);
    const gridMaxZ = Math.floor((position.z + radius) / grid.cellSize);
    for (let cellX = gridMinX; cellX <= gridMaxX; cellX += 1) {
      for (let cellZ = gridMinZ; cellZ <= gridMaxZ; cellZ += 1) {
        const blockers = grid.cells.get(`${cellX},${cellZ}`);
        if (blockers && overlapsAnyBlocker(position, blockers, world)) return true;
      }
    }
  }
  return world.accessOverlay ? overlapsAnyBlocker(position, world.accessOverlay, world) : false;
}

/** How close somebody of this radius may come to a blocker. */
export function blockerClearanceM(blocker: Pick<Blocker, "edgeClearanceM" | "playerClearanceRadius">, radius: number): number {
  return blocker.edgeClearanceM !== undefined ? blocker.edgeClearanceM + Math.max(0, radius - PLAYER_RADIUS_M) : blocker.playerClearanceRadius ?? radius;
}

/** Whether somebody of this radius at x, z touches the blocker. The margin asks for that much more room than is needed. */
export function overlapsBlocker(x: number, z: number, wall: Blocker, radius: number, marginM = 0): boolean {
  radius = blockerClearanceM(wall, radius) + marginM;
  const halfWidth = wall.width / 2;
  const halfDepth = wall.depth / 2;
  const closestX = Math.max(wall.x - halfWidth, Math.min(x, wall.x + halfWidth));
  const closestZ = Math.max(wall.z - halfDepth, Math.min(z, wall.z + halfDepth));
  const dx = x - closestX;
  const dz = z - closestZ;
  return dx * dx + dz * dz < radius * radius;
}

export function isPositionWalkable(position: Position, world: WorldConfig = WORLD): boolean {
  const limitX = world.width / 2 - world.playerRadius;
  const limitZ = world.depth / 2 - world.playerRadius;
  return (
    Math.abs(position.x) <= limitX &&
    Math.abs(position.z) <= limitZ &&
    !hasNearbyBlocker(position, world)
  );
}

export function isInsideMeetingZone(position: Position, wasInside = false, world: WorldConfig = WORLD): boolean {
  const radius = wasInside ? world.meetingZone.exitRadius : world.meetingZone.radius;
  return Math.hypot(position.x - world.meetingZone.x, position.z - world.meetingZone.z) <= radius;
}

export function arePlayersNearby(first: Position, second: Position): boolean {
  return Math.hypot(first.x - second.x, first.z - second.z) <= WORLD.proximityRadius;
}

export function movePlayer(
  position: Position,
  input: MovementInput,
  deltaSeconds: number,
  world: WorldConfig = WORLD,
): Position {
  const delta = movementDelta(input, deltaSeconds, world.movementSpeed);
  if (delta === NO_MOVEMENT_DELTA) return { ...position };
  const { x: dx, z: dz } = delta;
  const limitX = world.width / 2 - world.playerRadius;
  const limitZ = world.depth / 2 - world.playerRadius;

  // Subdivide large time steps so collision checks cannot skip over a thin wall.
  const distance = Math.hypot(dx, dz);
  const maxStep = world.playerRadius / 2;
  const steps = Math.max(1, Math.ceil(distance / maxStep));
  const stepX = dx / steps;
  const stepZ = dz / steps;
  let x = position.x;
  let z = position.z;

  for (let step = 0; step < steps; step += 1) {
    const nextX = Math.max(-limitX, Math.min(limitX, x + stepX));
    if (isPositionWalkable({ x: nextX, z }, world)) x = nextX;

    const nextZ = Math.max(-limitZ, Math.min(limitZ, z + stepZ));
    if (isPositionWalkable({ x, z: nextZ }, world)) z = nextZ;
  }

  return { x, z };
}

export { isValidMovementInput } from "./movementInput.js";

export * from "./accountUsername.js";
export * from "./entryRefusal.js";
export * from "./entryLink.js";
export { BOOKING_NOTICES_EVENT, type BookingNotice, isCreateMeetingReservation, isMeetingReservationTitle, isMeetingReservationTime, MEETING_RESERVATION_MAX_AHEAD_MS, MEETING_RESERVATION_MIN_DURATION_MS, MEETING_RESERVATION_MAX_DURATION_MS, MEETING_RESERVATION_MAX_TITLE_CHARS, MEETING_RESERVATION_MAX_ATTENDEES, type CreateMeetingReservation } from "./meetingReservations.js";
export { countMeetingRoomSeats, countMeetingRoomSeatsFromConfig } from "./meetingRoomCapacity.js";

export * from "./desks.js";
export { DAILY_REVISION_DAYS, DELETED_OFFICE_UNDO_DAYS } from "./officeHistory.js";


export * from "./deskAssignmentFences.js";
export { CIVIC_PARK_ASSETS, campusCivicParkSurfaces, COMPACT_PARK_SCALE_Z, ORIGINAL_PARK_WIDTH_M, type CivicParkSurface } from "./campusCivicPark.js";
export { CIVIC_LOT_DEPTH_M, compactCivicLots, planCompactCampus, type CompactCampusPlan } from "./campusCompactPlan.js";
export { applyMapPropsPatch, buildMapPropsPatch, MAP_PROPS_PATCH_MAX_CHANGES, type MapPropsPatch, type ServerMapState } from "./mapPropsPatch.js";
export { DOOR_CLEARANCE_M, overlappingProp, duplicatePosition, rowPositions, seatFacingRotation, seatUnreachable, PROP_PLACEMENT_ISSUE_LABEL, propPlacementIssue, createPropPlacementIndex, type PropPlacementIssue, type PropPlacementIndex } from "./propPlacementRules.js";
export { PROP_SETS, rotatedPropSetItems, type PropSet, type PropSetItem } from "./propSets.js";
export { refurnishCampusStudios } from "./campusFurnishingPlacement.js";
export { STUDIO_FLOOR_ACCENTS, STUDIO_SHELF_DECOR, STUDIO_VARIANT_COUNT, studioOrdinals, studioVariant, STUDIO_SHOWCASE_FLOOR_POOL, STUDIO_SHOWCASE_SHELF_POOL, studioShowcase, showcaseOffset } from "./campusStudioVariety.js";
export * from "./voxelArt/index.js";
export * from "./figures/index.js";
export * from "./people/index.js";
export * from "./pets/index.js";
export * from "./artLibrary/index.js";
export * from "./surfaces/index.js";
export { VOXEL_ANIM, VOXEL_PROPS, VOXEL_PROP_CATALOG, VOXELS_PER_M, VoxelGrid, buildVoxelProp, voxelBoxes, voxelNoise, voxelPropBoxes, voxelPropDef, type VoxelAnim, type VoxelBox, type VoxelPropDef } from "./voxelProps/index.js";
export { generateResidentialVillage, RESIDENTIAL_VILLAGE_MAX_PEOPLE, residentialVillageTeamLimit, type ResidentialVillageInputs } from "./village/generateResidentialVillage.js";
export { generateGardenTown } from "./town/generateGardenTown.js";
export { isFloorOutsideMap } from "./mapBounds.js";
export * from "./activities.js";
export * from "./basketball.js";
export * from "./badminton.js";

export * from "./pingpong.js";

export * from "./golf.js";

export * from "./football.js";

export * from "./tennis.js";

export * from "./kart.js";
export * from "./templateSports.js";
