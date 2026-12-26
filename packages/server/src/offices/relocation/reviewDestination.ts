import { countMeetingRoomSeats, type RoomLayout, type VillagePreview, type VillagePreviewIssue } from "@gammyverse/shared";
import type { VillageSnapshot } from "../village/types.js";

/** Restore geometry from a snapshot, never the old owners. Only unclaimed desks and unbooked rooms may be set aside. */
export function reviewDestination(source: VillageSnapshot, destination: RoomLayout, extra: VillagePreviewIssue[] = [], limit = false) {
  const issues = [...extra];
  let blocked: VillagePreview["blocked"] = limit ? "limit" : undefined;
  const current = source.layout.zones;
  const desks = new Map(current.filter((room) => room.kind === "private").map((room) => [room.id, room]));
  const zones: RoomLayout["zones"] = destination.zones.map((zone) => {
    if (zone.kind !== "private") return zone;
    const { ownerUsername: _archivedOwner, ...desk } = zone;
    const ownerUsername = desks.get(desk.id)?.ownerUsername;
    desks.delete(desk.id);
    return ownerUsername ? { ...desk, ownerUsername } : desk;
  });
  for (const { id, name, ownerUsername } of desks.values()) {
    issues.push({ kind: "desk", id, name, ...(ownerUsername ? { ownerUsername } : {}) });
    if (ownerUsername) blocked ??= "desks";
  }
  const meetings = new Map(current.filter((room) => room.kind === "meeting").map((room) => [room.id, room.name]));
  const seats = new Map(Object.entries(countMeetingRoomSeats(zones, destination.props)));
  for (const id of source.bookedRoomIds) {
    const required = source.requiredSeats[id] ?? 1;
    const available = seats.get(id);
    // Same rule as bookings: zero authored seats means the old room has no configured limit.
    if (available === undefined || (available > 0 && available < required)) {
      issues.push({ kind: "booking", id, name: meetings.get(id) ?? id, required, available: available ?? 0 });
      blocked ??= "bookings";
    }
    meetings.delete(id);
  }
  for (const [id, name] of meetings) if (!seats.has(id)) issues.push({ kind: "room", id, name });
  return { layout: { ...destination, zones }, issues, blocked };
}
