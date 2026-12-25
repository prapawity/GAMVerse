import { availabilityPolicy, zoneAtWithExitMargin, type MeetOfferKind, type MeetParty, type MeetProblem, type Position, type RoomLayoutZone } from "@gammyverse/shared";

export type MeetParticipant = MeetParty & Position & { status: string; presence: string; active: boolean };
export type MeetPlace = {
  zones: RoomLayoutZone[];
  lockedZoneIds: ReadonlySet<string>;
  /** The rule of the office room for locked rooms. */
  mayEnter(sessionId: string, zoneId: string): boolean;
};

export function meetParticipantAvailable(participant: MeetParticipant) {
  return participant.active && participant.presence === "online" && !availabilityPolicy(participant.status).suppressInterruptions;
}

/** Why these two cannot meet in this way now, or null. Where the called person is does not matter: they decide to come. */
export function meetProblem(kind: MeetOfferKind, from: MeetParticipant, to: MeetParticipant, place: MeetPlace, people: readonly MeetParticipant[]): MeetProblem | null {
  if (from.username === to.username || !meetParticipantAvailable(from) || !meetParticipantAvailable(to)) return "not-available";
  if (kind === "meet") return freeMeetingRooms(from, to, place, people).length ? null : "no-free-room";
  if (place.zones.some(zone => zone.kind === "restroom" && isInside(from, zone))) return "not-here";
  const zone = zoneAtWithExitMargin(from, place.zones);
  return zone && !place.mayEnter(to.sessionId, zone.id) ? "caller-locked" : null;
}

/** Nobody is called out of a locked room, except out of their own desk room, which they may have locked just to be alone. */
export function isBehindLock(person: MeetParticipant, place: MeetPlace) {
  const zone = zoneAtWithExitMargin(person, place.zones);
  return Boolean(zone && place.lockedZoneIds.has(zone.id) && !(zone.kind === "private" && zone.ownerUsername === person.username));
}

/** Meeting rooms without anybody in them and without a lock, the nearest for both together first. */
export function freeMeetingRooms(from: Position, to: Position, place: MeetPlace, people: readonly MeetParticipant[]): RoomLayoutZone[] {
  const way = (zone: RoomLayoutZone) => Math.hypot(zone.x - from.x, zone.z - from.z) + Math.hypot(zone.x - to.x, zone.z - to.z);
  return place.zones.filter(zone => !place.lockedZoneIds.has(zone.id) && meetingRoomIsEmpty(zone, people)).sort((a, b) => way(a) - way(b));
}

export function meetingRoomIsEmpty(zone: RoomLayoutZone, people: readonly MeetParticipant[]) {
  return zone.kind === "meeting" && !people.some(person => person.active && person.presence === "online"
    && isInside(person, zone));
}

const isInside = (at: Position, zone: RoomLayoutZone) => Math.abs(at.x - zone.x) <= zone.width / 2 && Math.abs(at.z - zone.z) <= zone.depth / 2;
