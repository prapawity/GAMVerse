import { SHALLOW_TEAM_MEETING_DEPTH_M } from "./campusTeamMeetingTemplate.js";
import { RESTROOM_WIDTH_M } from "./campusRestroomFixtures.js";
import { STUDIO_SIZE_M } from "./campusPrivateRoomTemplate.js";
import type { RoomLayout } from "./roomLayout.js";

/** Private rooms are the 6 × 6 m studio; rows are separated by 4 m alleys. */
export const COMPACT_ROOM_WIDTH_M = STUDIO_SIZE_M;
export const COMPACT_ROOM_DEPTH_M = STUDIO_SIZE_M;
const ALLEY_M = 4;
/** Gap between neighbouring team blocks: one alley the two teams share. */
export const COMPACT_TEAM_GAP_M = ALLEY_M;
/** Avenues of a compact campus (team, edge and side streets). */
export const COMPACT_AVENUE_WIDTH_M = 6;
const HALF_AVENUE_M = COMPACT_AVENUE_WIDTH_M / 2;
/** Cross street between the team bands and the civic row, centre line. */
export const COMPACT_TEAM_ROAD_Z_M = 14;
/** Side street plus its 2 m verge at the hull. */
export const COMPACT_SIDE_VERGE_M = 2;
const RING_AND_VERGE_M = COMPACT_AVENUE_WIDTH_M + COMPACT_SIDE_VERGE_M;
/** From the edge avenue's centre: half its width, the 12 m meeting room and a 2 m verge at the hull (no outer street). */
export const COMPACT_HULL_VERGE_M = 2;
const MEETING_RING_STACK_M = HALF_AVENUE_M + SHALLOW_TEAM_MEETING_DEPTH_M + COMPACT_HULL_VERGE_M;
const MIN_WIDTH_M = 170;
const MIN_SLOTS = 3;
const MAX_SLOTS = 5;
export const COMPACT_MAX_PEOPLE_PER_TEAM = 15;
/** At least four 6 m studios per team, so a team slot (and its meeting room) is 32 m wide. */
const COLUMN_CHOICES = [4, 5, 6] as const;
const EMPTY_SLOT_PENALTY = 0.3;

export interface CompactCampusPlan {
  /** Team slots in the widest band (teams per half). */
  slots: number;
  columns: number;
  rows: number;
  /** Width of one team slot including its own alleys, which is also the width of its meeting room. */
  slotWidthM: number;
  blockDepthM: number;
  edgeRoadZ: number;
  width: number;
  depth: number;
}

/** Width of a band of `count` team blocks, edge to edge. */
export function compactBandWidth(count: number, columns: number) {
  return count * COMPACT_ROOM_WIDTH_M * columns + Math.max(0, count - 1) * COMPACT_TEAM_GAP_M;
}

/**
 * Sizes a compact campus (3–5 teams per half, up to 15 people per team). Every column count that keeps the civic row
 * wide enough is scored by how far the map is from square, and the most proportionate one wins.
 */
export function planCompactCampus(teamCount: number, peoplePerTeam: number): CompactCampusPlan | null {
  const slots = Math.ceil(teamCount / 2);
  if (slots < MIN_SLOTS || slots > MAX_SLOTS || peoplePerTeam > COMPACT_MAX_PEOPLE_PER_TEAM || peoplePerTeam < 1) return null;
  let best: { plan: CompactCampusPlan; score: number } | null = null;
  // A team never gets more columns than people, so its rooms stay centred under its meeting room.
  const columnChoices = COLUMN_CHOICES.filter((columns) => columns <= Math.max(peoplePerTeam, COLUMN_CHOICES[0]));
  for (const columns of columnChoices) {
    const rows = Math.ceil(peoplePerTeam / columns);
    // Facing rows share an alley and back-to-back rows share a wall (see teamRowOffsetM).
    const blockDepthM = rows * COMPACT_ROOM_DEPTH_M + Math.floor(rows / 2) * ALLEY_M;
    const edgeRoadZ = COMPACT_TEAM_ROAD_Z_M + HALF_AVENUE_M + blockDepthM + HALF_AVENUE_M;
    // Small rooms can make the team bands narrower than the civic row; the map then keeps the civic row's width.
    const width = Math.max(MIN_WIDTH_M, compactBandWidth(slots, columns) + 2 * RING_AND_VERGE_M);
    const depth = 2 * (edgeRoadZ + MEETING_RING_STACK_M);
    // Prefer full rows: every empty studio slot leaves a visible hole in the team block.
    const emptySlots = rows * columns - peoplePerTeam;
    const score = Math.abs(Math.log(width / depth)) + EMPTY_SLOT_PENALTY * emptySlots;
    if (!best || score < best.score - 1e-9) {
      best = { score, plan: { slots, columns, rows, slotWidthM: COMPACT_ROOM_WIDTH_M * columns + COMPACT_TEAM_GAP_M, blockDepthM, edgeRoadZ, width, depth } };
    }
  }
  return best?.plan ?? null;
}

export const LOBBY_W_M = 12;
export const LOBBY_D_M = 14;
const RESTROOM_W_M = RESTROOM_WIDTH_M;
export const TOWNHALL_W_M = 20;
export const TOWNHALL_D_M = 18;
/** Depth of the park and football-field lots between the two team cross streets. */
export const CIVIC_LOT_DEPTH_M = 2 * (COMPACT_TEAM_ROAD_Z_M - 5);
const ROW_GAP_M = 4;
const ROW_END_GAP_M = 2;
const PARK_SHARE = 0.44;

export interface CompactCivicRow {
  lobbyX: number;
  restroomWestX: number;
  townHallX: number;
  restroomEastX: number;
  park: { x: number; width: number };
  field: { x: number; width: number };
}

/** West to east between the side streets: Lobby, park lot, Restroom, Town Hall, Restroom, football field lot. */
export function compactCivicRow(mapWidth: number): CompactCivicRow {
  const interior = mapWidth - 2 * RING_AND_VERGE_M;
  const lots = interior - (LOBBY_W_M + 2 * RESTROOM_W_M + TOWNHALL_W_M) - 5 * ROW_GAP_M - 2 * ROW_END_GAP_M - 1;
  const parkWidth = Math.round(lots * PARK_SHARE);
  const fieldWidth = lots - parkWidth;
  let cursor = -interior / 2 + ROW_END_GAP_M;
  const take = (width: number) => { const centre = cursor + width / 2; cursor += width + ROW_GAP_M; return centre; };
  const lobbyX = take(LOBBY_W_M);
  const parkX = take(parkWidth);
  const restroomWestX = take(RESTROOM_W_M);
  const townHallX = take(TOWNHALL_W_M);
  const restroomEastX = take(RESTROOM_W_M);
  const fieldX = take(fieldWidth);
  return { lobbyX, restroomWestX, townHallX, restroomEastX, park: { x: parkX, width: parkWidth }, field: { x: fieldX, width: fieldWidth } };
}

/** Park and football-field lots of a saved compact campus, read back from its rooms (null for other layouts). */
export function compactCivicLots(layout: Pick<RoomLayout, "zones">): { park: { x: number; width: number }; field: { x: number; width: number } } | null {
  const zone = (id: string) => layout.zones.find((item) => item.id === id);
  const lobby = zone("shared-lobby");
  const west = zone("shared-restroom-west");
  const east = zone("shared-restroom-east");
  if (!lobby || !west || !east || !zone("shared-townhall") || zone("shared-cafeteria")) return null;
  const parkLeft = lobby.x + lobby.width / 2 + ROW_GAP_M;
  const parkRight = west.x - west.width / 2 - ROW_GAP_M;
  const fieldLeft = east.x + east.width / 2 + ROW_GAP_M;
  // The row is centred: the field ends 1 m short of the east side street, mirroring the Lobby's 2 m on the west.
  const fieldRight = -(lobby.x - lobby.width / 2) + ROW_END_GAP_M - 1;
  if (parkRight - parkLeft < 20 || fieldRight - fieldLeft < 20) return null;
  return {
    park: { x: (parkLeft + parkRight) / 2, width: parkRight - parkLeft },
    field: { x: (fieldLeft + fieldRight) / 2, width: fieldRight - fieldLeft },
  };
}
