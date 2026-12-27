import {
  countMeetingRoomSeats,
  generateVillage,
  teamHouses,
  teamNameFromDeskName,
  TEN_TEAM_COUNT,
  TEN_TEAM_PEOPLE,
  TEN_TEAM_VILLAGE_VARIANT,
  type RoomLayout,
  type RoomLayoutZone,
  type VillageLanguage,
  type VillagePreviewIssue,
} from "@gammyverse/shared";
import type { VillageSnapshot } from "../village/types.js";
import { VillageProblem } from "../village/types.js";

const DESK_ID = /^team-(\d+)-office-(\d+)$/;
const TEAM_TABLE = /^team-(\d+)-table$/;
const DESK_LIMIT = TEN_TEAM_COUNT * TEN_TEAM_PEOPLE;
type Team = { id: string; name: string; desks: RoomLayoutZone[] };
type Assignments = Map<string, RoomLayoutZone>;
type TeamSlots = (Team | undefined)[];

/** A gap on an edited map must not move team 8's desks away from its own meeting room. */
function teamSlots(teams: Map<string, Team>, groups: Team[]): TeamSlots {
  const slots = Array.from({ length: TEN_TEAM_COUNT }, (_, index) => teams.get(`team-${index + 1}`));
  const assigned = new Set(slots);
  for (const team of groups) {
    if (assigned.has(team)) continue;
    const vacancy = slots.indexOf(undefined);
    if (vacancy === -1) slots.push(team);
    else slots[vacancy] = team;
  }
  return slots;
}

/** A previously moved village can contain Campus or hand-drawn desk IDs. Its actual floors take precedence. */
function sources(layout: RoomLayout, language: VillageLanguage) {
  const desks = layout.zones.filter((zone) => zone.kind === "private");
  const homes = teamHouses(layout);
  const byDesk = new Map(homes.flatMap((home) => home.desks.map((desk) => [desk.zoneId, home.id] as const)));
  const teams = new Map<string, Team>(homes.map((home) => [home.id, { id: home.id, name: home.name, desks: [] }]));
  const other: RoomLayoutZone[] = [];
  for (const desk of desks) {
    const match = DESK_ID.exec(desk.id);
    const id = byDesk.get(desk.id) ?? (match && `team-${Number(match[1])}`);
    if (!id) {
      other.push(desk);
      continue;
    }
    const team = teams.get(id) ?? { id, name: "", desks: [] };
    team.desks.push(desk);
    teams.set(id, team);
  }
  const groups = [...teams.values()].sort((a, b) => Number(a.id.slice(5)) - Number(b.id.slice(5)));
  const byPosition = (a: RoomLayoutZone, b: RoomLayoutZone) => a.z - b.z || a.x - b.x;
  for (const team of groups) {
    team.desks.sort((a, b) => Number(DESK_ID.exec(a.id)?.[2] ?? 0) - Number(DESK_ID.exec(b.id)?.[2] ?? 0) || byPosition(a, b));
    const label = team.desks.map((desk) => teamNameFromDeskName(desk.name)).find(Boolean);
    team.name = label || team.name || `${language === "th" ? "ทีม" : "Team"} ${team.id.slice(5)}`;
  }
  return { teams: teamSlots(teams, groups), other: other.sort(byPosition), desks };
}

function assignDesks(layout: RoomLayout, teams: TeamSlots, other: RoomLayoutZone[], former: Assignments) {
  const unassigned = [...other];
  const overflow = new Set<string>();
  for (const [index, team] of teams.entries()) {
    if (!team) continue;
    for (const [at, desk] of team.desks.entries()) {
      if (index < TEN_TEAM_COUNT && at < TEN_TEAM_PEOPLE) former.set(`team-${index + 1}-office-${at + 1}`, desk);
      else {
        unassigned.push(desk);
        overflow.add(desk.id);
      }
    }
  }
  const free = layout.zones.filter((zone) => zone.kind === "private" && !former.has(zone.id));
  for (const [index, slot] of free.entries()) {
    const desk = unassigned[index];
    if (!desk) continue;
    // An extra generated desk must not relabel its new house. Keep custom names and every desk ID.
    const reassign = overflow.has(desk.id) && teamNameFromDeskName(desk.name) !== null;
    former.set(slot.id, reassign ? { ...desk, name: slot.name } : desk);
  }
}

/** Keep existing reservations on their own IDs. Allocate largest bookings first before reserving unbooked shared rooms. */
function assignMeetings(source: VillageSnapshot, layout: RoomLayout, former: Assignments) {
  const rooms = layout.zones.filter((zone) => zone.kind === "meeting");
  const capacity = countMeetingRoomSeats(rooms, layout.props);
  const old = source.layout.zones.filter((zone) => zone.kind === "meeting");
  const needed = (id: string) => (Object.hasOwn(source.requiredSeats, id) ? source.requiredSeats[id]! : 0);
  const occupied = new Set(source.bookedRoomIds);
  const byPriority = (a: RoomLayoutZone, b: RoomLayoutZone) =>
    Number(occupied.has(b.id)) - Number(occupied.has(a.id)) || needed(b.id) - needed(a.id) || b.width * b.depth - a.width * a.depth;
  // The team's room stays with the team. A booking too big for it is shown in the review, never silently resized.
  const direct = new Set(rooms.filter((room) => TEAM_TABLE.test(room.id)).map((room) => room.id));
  for (const room of old) if (direct.has(room.id)) former.set(room.id, room);
  for (const before of old.filter((room) => !direct.has(room.id)).sort(byPriority)) {
    const candidates = rooms.filter(
      (room) => !former.has(room.id) && capacity[room.id]! >= needed(before.id) && (occupied.has(before.id) || !direct.has(room.id)),
    );
    const rank = (room: RoomLayoutZone) => (room.id === before.id ? 0 : direct.has(room.id) ? 2 : 1);
    candidates.sort(
      (a, b) => rank(a) - rank(b) || (occupied.has(before.id) ? capacity[a.id]! - capacity[b.id]! : capacity[b.id]! - capacity[a.id]!),
    );
    if (candidates[0]) former.set(candidates[0].id, before);
  }
}

/** Only the newly generated IDs may be renamed. Never reuse an unmatched former room ID for another booking. */
function carryIds(layout: RoomLayout, former: Assignments, old: RoomLayout, booked: readonly string[]) {
  const used = new Set([...old.zones.map((zone) => zone.id), ...booked]);
  const zones = layout.zones.map((zone) => {
    const prior = former.get(zone.id);
    if (prior) return { ...zone, id: prior.id, name: prior.name };
    let id = zone.id;
    const existing = old.zones.find((item) => item.id === id && item.kind === zone.kind);
    if (existing && zone.kind !== "private" && zone.kind !== "meeting") return { ...zone, name: existing.name };
    for (let suffix = 2; used.has(id); suffix += 1) id = `${zone.id}-${suffix}`;
    used.add(id);
    return { ...zone, id };
  });
  return { ...layout, zones };
}

export function tenTeamLayout(source: VillageSnapshot, language: VillageLanguage) {
  const { teams, other, desks } = sources(source.layout, language);
  const issues: VillagePreviewIssue[] = [];
  if (source.versions.people > DESK_LIMIT)
    issues.push({ kind: "people", id: source.officeId, name: "", required: source.versions.people, available: DESK_LIMIT });
  if (desks.length > DESK_LIMIT) issues.push({ kind: "desk", id: "desks", name: "", required: desks.length, available: DESK_LIMIT });
  for (const [index, team] of teams.entries()) {
    if (!team) continue;
    if (index >= TEN_TEAM_COUNT || team.desks.length > TEN_TEAM_PEOPLE)
      issues.push({
        kind: "team",
        id: team.id,
        name: team.name,
        required: team.desks.length,
        available: index < TEN_TEAM_COUNT ? TEN_TEAM_PEOPLE : 0,
      });
  }
  const village = generateVillage({
    teamCount: TEN_TEAM_COUNT,
    peoplePerTeam: TEN_TEAM_PEOPLE,
    variant: TEN_TEAM_VILLAGE_VARIANT,
    language,
    teamNames: teams.slice(0, TEN_TEAM_COUNT).map((team) => team?.name ?? ""),
  });
  if (village.issues.length) throw new VillageProblem("invalid", "The ten-team village could not be built.");
  const former: Assignments = new Map();
  assignDesks(village.layout, teams, other, former);
  assignMeetings(source, village.layout, former);
  const limit = source.versions.people > DESK_LIMIT || desks.length > DESK_LIMIT || teams.length > TEN_TEAM_COUNT;
  return { layout: carryIds(village.layout, former, source.layout, source.bookedRoomIds), issues, limit };
}
