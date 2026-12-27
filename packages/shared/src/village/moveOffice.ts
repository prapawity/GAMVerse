import { teamNameFromDeskName } from "./teamNames.js";
import type { LocalText } from "../artLibrary/index.js";
import type { RoomLayout, RoomLayoutProp, RoomLayoutZone } from "../roomLayout.js";
import { generateVillage, type VillageLanguage } from "./generateVillage.js";
import { MAP_LIMITS } from "../mapLimits.js";
import { MAX_TEAM_PEOPLE } from "./villageMeasures.js";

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
  const teams = teamsOf(old.zones, language);
  // When a floor has no desks or many more members than desks, fill a house before adding another one.
  const housesNeeded = Math.max(teams.length, Math.ceil(people / MAX_TEAM_PEOPLE));
  const peoplePerTeam = Math.max(Math.ceil(people / housesNeeded), ...teams.map((team) => team.desks.length));
  while (teams.length * peoplePerTeam < people) teams.push({ name: `${WORDS.team[language]} ${teams.length + 1}`, desks: [] });
  if (teams.length * (peoplePerTeam + 1) > MAP_LIMITS.zones) throw new RangeError("Too many desks and tables for a village.");
  const village = generateVillage({ teamCount: teams.length, peoplePerTeam, teamNames: teams.map((team) => team.name), language, ...(seed === undefined ? {} : { seed }) }), { layout } = village;

  const former = new Map<string, RoomLayoutZone>();
  teams.forEach((team, t) => team.desks.forEach((desk, d) => former.set(`team-${t + 1}-office-${d + 1}`, desk)));
  // A team's own table goes along with the team; the meeting rooms look for rooms.
  teams.forEach(({ table }, t) => { if (table) former.set(`team-${t + 1}-table`, table); });
  const tables = new Set(teams.map(({ table }) => table));
  const { partners, roomFor } = pairRooms(old.zones.filter((zone) => zone.kind === "meeting" && !tables.has(zone)), layout.zones.filter((zone) => zone.kind === "meeting" && !zone.id.startsWith("team-")), bookedRoomIds);
  for (const [room, before] of partners) former.set(room, before);
  const carried = carryZones(layout.zones, former);
  return {
    layout: { ...layout, zones: carried.zones }, issues: village.issues, stored: old.props.filter((prop) => PLACED_BY_PEOPLE.test(prop.id)),
    roomFor: new Map([...roomFor].map(([before, room]) => [before, carried.idOf.get(room)!])),
  };
}

/** The desks by team, in the order of their numbers. Desks that somebody drew by hand stay together by where they were. */
function teamsOf(zones: readonly RoomLayoutZone[], language: VillageLanguage): Team[] {
  const numbered = new Map<number, { desk: RoomLayoutZone; number: number }[]>(), others: RoomLayoutZone[] = [];
  for (const desk of zones) {
    if (desk.kind !== "private") continue;
    const found = GENERATED_DESK.exec(desk.id);
    if (!found) { others.push(desk); continue; }
    const team = Number(found[1]), list = numbered.get(team) ?? [];
    list.push({ desk, number: Number(found[2]) });
    numbered.set(team, list);
  }
  const teams = [...numbered].sort(([a], [b]) => a - b).flatMap(([number, list]) => {
    const desks = list.sort((a, b) => a.number - b.number).map(({ desk }) => desk);
    const name = desks.map((desk) => teamNameFromDeskName(desk.name)).find((found) => found !== null);
    const table = zones.find((zone) => zone.kind === "meeting" && zone.id === `team-${number}-table`), [first, ...more] = houses(name ?? `${WORDS.team[language]} ${number}`, desks);
    return [{ ...first!, ...(table ? { table } : {}) }, ...more];
  });
  return [...teams, ...houses(WORDS.others[language], others.sort((a, b) => a.z - b.z || a.x - b.x))];
}
function houses(name: string, desks: readonly RoomLayoutZone[]): Team[] {
  return Array.from({ length: Math.ceil(desks.length / MAX_TEAM_PEOPLE) }, (_, i) => ({ name: i ? `${name} ${i + 1}` : name, desks: desks.slice(i * MAX_TEAM_PEOPLE, (i + 1) * MAX_TEAM_PEOPLE) }));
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
