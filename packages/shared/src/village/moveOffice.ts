import { teamNameFromDeskName } from "./teamNames.js";
import type { LocalText } from "../artLibrary/index.js";
import type { RoomLayout, RoomLayoutProp, RoomLayoutZone } from "../roomLayout.js";
import { generateVillage, type VillageLanguage } from "./generateVillage.js";
import { MAP_LIMITS } from "../mapLimits.js";
import { MAX_TEAM_PEOPLE, SUGGESTED_TEAM_PEOPLE_COUNT, officeDesksPerTeam } from "./villageMeasures.js";
import { villageTeamZonesFit } from "./villageLimits.js";
import { teamRoomsForSize, villageTeamNumber } from "./tenTeams/definition.js";
import { pairedVillageTeamIds, tenTeamDeskZones, tenTeamMeetingZone } from "./tenTeams/rooms.js";

const GENERATED_DESK = /^team-(\d+)-office-(\d+)$/;
const DEFAULT_ROOM_NAME = /^(?:Meeting|Town Hall|Cafeteria|Lounge|Restroom)(?: \d+)?$/;
/** Furniture that people placed themselves; the map generators use other ids. */
const PLACED_BY_PEOPLE = /^prop-/;
const WORDS = { team: { en: "Team", th: "ทีม" }, others: { en: "More desks", th: "โต๊ะอื่น ๆ" } } as const satisfies Record<string, LocalText>;

export type MoveOptions = {
  /** The company needs at least this many desks, claimed or not. */
  people?: number;
  /** Rooms with meetings ahead: these find a new room first. */
  bookedRoomIds?: ReadonlySet<string>;
  language?: VillageLanguage;
  seed?: number;
};
export type MovedOffice = {
  /** Desks and most meeting rooms keep their ids, so owners and bookings stay valid, also when the old map comes back. */
  layout: RoomLayout;
  /** Old meeting rooms without a room of their own in the village, each with the room that takes their meetings. */
  roomFor: ReadonlyMap<string, string>;
  /** What people had placed themselves. It does not fit into other rooms by itself, so it waits for its owners. */
  stored: readonly RoomLayoutProp[];
  issues: readonly string[];
};
/** `table`: the meeting table in the house of this team, when the old map is a village too. */
type Team = { name: string; desks: readonly RoomLayoutZone[]; table?: RoomLayoutZone };

/** Makes a village for the people of an office that has another map. */
export function moveOfficeToVillage(old: RoomLayout, { people = 1, bookedRoomIds = new Set(), language = "en", seed }: MoveOptions = {}): MovedOffice {
  if (!Number.isSafeInteger(people) || people < 1 || people > MAP_LIMITS.zones) throw new RangeError("Too many desks for a village.");
  const teams = teamsOf(old, language);
  // A large team needs its own extra desks. They do not raise the packing limit for other houses.
  const places = teams.reduce((sum, team) => sum + Math.max(SUGGESTED_TEAM_PEOPLE_COUNT, team.desks.length), 0);
  const housesNeeded = teams.length + Math.ceil(Math.max(0, people - places) / SUGGESTED_TEAM_PEOPLE_COUNT);
  const peoplePerTeam = Math.max(officeDesksPerTeam(people, housesNeeded), ...teams.map((team) => team.desks.length));
  while (teams.length < housesNeeded) teams.push({ name: `${WORDS.team[language]} ${teams.length + 1}`, desks: [] });
  if (!villageTeamZonesFit(teams.length, peoplePerTeam)) throw new RangeError("Too many desks and tables for a village.");
  const { layout, issues } = generateVillage({
    teamCount: teams.length, peoplePerTeam, variant: teamRoomsForSize(teams.length, peoplePerTeam),
    teamNames: teams.map((team) => team.name), language, seed,
  });

  const former = new Map<string, RoomLayoutZone>();
  teams.forEach((team, t) => team.desks.forEach((desk, d) => former.set(`team-${t + 1}-office-${d + 1}`, desk)));
  // A team's own table goes along with the team; the meeting rooms look for rooms.
  teams.forEach(({ table }, t) => { if (table) former.set(`team-${t + 1}-table`, table); });
  const tables = new Set(teams.map(({ table }) => table));
  const { partners, roomFor } = pairRooms(old.zones.filter((zone) => zone.kind === "meeting" && !tables.has(zone)), layout.zones.filter((zone) => zone.kind === "meeting" && !zone.id.startsWith("team-")), bookedRoomIds);
  for (const [room, before] of partners) former.set(room, before);
  const carried = carryZones(layout.zones, former);
  return {
    layout: { ...layout, zones: carried.zones }, issues, stored: old.props.filter((prop) => PLACED_BY_PEOPLE.test(prop.id)),
    roomFor: new Map([...roomFor].map(([before, room]) => [before, carried.idOf.get(room)!])),
  };
}

/** The desks by team, in the order of their numbers. Desks that somebody drew by hand stay together by where they were. */
function teamsOf(layout: RoomLayout, language: VillageLanguage): Team[] {
  const { zones } = layout;
  // A previous move may have retained desk or booking IDs from a different floor plan.
  const paired = new Set(pairedVillageTeamIds(layout));
  const homeOf = new Map<string, number>();
  for (const teamId of paired) {
    for (const desk of tenTeamDeskZones(layout, teamId)) homeOf.set(desk.id, Number(teamId.slice(5)));
  }
  const numbered = new Map<number, { desk: RoomLayoutZone; number: number }[]>(), others: RoomLayoutZone[] = [];
  for (const desk of zones) {
    if (desk.kind !== "private") continue;
    const found = GENERATED_DESK.exec(desk.id);
    const team = homeOf.get(desk.id) ?? (found && Number(found[1]));
    if (team === null) { others.push(desk); continue; }
    const list = numbered.get(team) ?? [];
    list.push({ desk, number: Number(found?.[2] ?? 0) });
    numbered.set(team, list);
  }
  const teams = [...numbered].sort(([a], [b]) => a - b).flatMap(([number, list]) => {
    const desks = list.sort((a, b) => a.number - b.number).map(({ desk }) => desk);
    const teamId = `team-${number}`, prefix = villageTeamNumber(number) + " ";
    const label = desks.map((desk) => teamNameFromDeskName(desk.name)).find((found) => found !== null);
    const name = paired.has(teamId) && label?.startsWith(prefix) ? label.slice(prefix.length) : label;
    const table = tenTeamMeetingZone(layout, teamId);
    const [first, ...more] = houses(name ?? `${WORDS.team[language]} ${number}`, desks, MAX_TEAM_PEOPLE);
    return [{ ...first!, ...(table ? { table } : {}) }, ...more];
  });
  return [...teams, ...houses(WORDS.others[language], others.sort((a, b) => a.z - b.z || a.x - b.x), SUGGESTED_TEAM_PEOPLE_COUNT)];
}
function houses(name: string, desks: readonly RoomLayoutZone[], desksPerHouse: number): Team[] {
  return Array.from({ length: Math.ceil(desks.length / desksPerHouse) }, (_, i) => ({
    name: i ? `${name} ${i + 1}` : name, desks: desks.slice(i * desksPerHouse, (i + 1) * desksPerHouse),
  }));
}

const area = (zone: RoomLayoutZone) => zone.width * zone.depth;
const hasOwnName = (zone: RoomLayoutZone) => !DEFAULT_ROOM_NAME.test(zone.name);

/** Large rooms take the place of large rooms. When there are fewer rooms than before, booked ones and those with a name of their own go first. */
function pairRooms(before: readonly RoomLayoutZone[], now: readonly RoomLayoutZone[], booked: ReadonlySet<string>) {
  const weight = (zone: RoomLayoutZone) => (booked.has(zone.id) ? 2 : 0) + (hasOwnName(zone) ? 1 : 0), bySize = (a: RoomLayoutZone, b: RoomLayoutZone) => area(b) - area(a);
  const kept = [...before].sort((a, b) => weight(b) - weight(a) || bySize(a, b)).slice(0, now.length).sort(bySize), rooms = [...now].sort(bySize);
  const partners = new Map(kept.map((zone, i) => [rooms[i]!.id, zone])), roomFor = new Map<string, string>();
  before.filter((zone) => !kept.includes(zone)).sort(bySize).forEach((zone, i) => { if (rooms.length) roomFor.set(zone.id, rooms[i % rooms.length]!.id); });
  return { partners, roomFor };
}

/** Zones take the id of the zone they stand for, and its name when somebody had chosen it. Every id stays unique. */
function carryZones(zones: readonly RoomLayoutZone[], former: ReadonlyMap<string, RoomLayoutZone>) {
  const used = new Set([...former.values()].map((zone) => zone.id)), idOf = new Map<string, string>();
  const freeId = (id: string) => { let free = id; for (let n = 2; used.has(free); n += 1) free = `${id}-${n}`; used.add(free); return free; };
  const moved = zones.map((zone) => {
    const before = former.get(zone.id), id = before?.id ?? freeId(zone.id);
    idOf.set(zone.id, id);
    if (!before) return { ...zone, id };
    const chosen = zone.kind === "private" ? teamNameFromDeskName(before.name) === null : hasOwnName(before);
    return { ...zone, id, ...(chosen ? { name: before.name } : {}), ...(before.ownerUsername ? { ownerUsername: before.ownerUsername } : {}) };
  });
  return { zones: moved, idOf };
}
