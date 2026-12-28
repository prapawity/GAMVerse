import type { UserStatus } from "@gammyverse/shared";
import type { Person } from "../frame";
import type { PersonState } from "../kit/icons";
import type { Said } from "../frame/said";
import type { Say } from "../words/words";
import { customStatusLabel, type CustomStatusFields } from "../workspace/AvailabilityPresentation";

/** One person who is in the office now, as the office tells it. */
export interface OfficePerson extends CustomStatusFields {
  readonly username: string; readonly displayName: string; readonly characterId: string;
  readonly status: UserStatus; /** away: their line is lost and the office waits for them. */ readonly presence: "online" | "away";
  readonly nearby: boolean; readonly handRaised: boolean; readonly microphoneEnabled: boolean; readonly cameraEnabled: boolean; readonly screenShareEnabled: boolean;
  readonly ridingHorse?: boolean; readonly vehicleId?: string; readonly sittingPropId: string; readonly x: number; readonly z: number;
}
export type Here = readonly (readonly [sessionId: string, person: OfficePerson])[];
export interface Zone { readonly id: string; readonly name: string; readonly kind: string; readonly ownerUsername?: string | null }

const STATE_OF: Readonly<Record<UserStatus, PersonState>> = { available: "free", "do-not-disturb": "busy", "in-meeting": "meeting", away: "away", toilet: "restroom", "back-soon": "soon", lunch: "lunch", "coffee-break": "coffee" };
const STATUS_OF: Readonly<Record<Exclude<PersonState, "off">, UserStatus>> = { free: "available", busy: "do-not-disturb", meeting: "in-meeting", away: "away", soon: "back-soon", restroom: "toilet", lunch: "lunch", coffee: "coffee-break" };
export const stateOf = (status: UserStatus): PersonState => STATE_OF[status] ?? "free";
export const statusOf = (state: PersonState): UserStatus => state === "off" ? "away" : STATUS_OF[state];
export const stateConfirmation = (state: PersonState, say: Say): Said => ["done.state", { state: say(`person.${state}` as const) }];

/** A second press, a rejected change or a lost connection must not announce success. */
export function saveWithConfirmation(save: (status: UserStatus) => Promise<boolean>, tell: (text: Said) => void, say: Say) {
  return async (status: UserStatus) => {
    if (await save(status)) tell(stateConfirmation(stateOf(status), say));
  };
}
export const nameOf = (person: Pick<OfficePerson, "username" | "displayName">): string => person.displayName.trim() || person.username;

/** A desk is called after its owner, never by the number that the map gave it. */
export function placeName(zone: Zone | null, me: string, nameOfUser: (username: string) => string): Said {
  if (!zone) return ["place.open"];
  if (zone.kind !== "private") return zone.name;
  if (!zone.ownerUsername) return ["place.freeDesk"];
  return zone.ownerUsername === me ? ["place.myDesk"] : ["place.deskOf", { name: nameOfUser(zone.ownerUsername) }];
}

export interface PeopleSource {
  readonly here: Here; readonly me: string;
  /** Sign-in names of all members; null while nobody knows them. */ readonly members: readonly string[] | null;
  readonly deskOwners: ReadonlySet<string>; readonly following: string | null; readonly speaking: ReadonlySet<string>;
  pictureOf(characterId: string): string | null;
  /** Where somebody is now, in words of the person who looks. */ placeOf(person: OfficePerson): string;
}

/** Everybody but me: who is here first, each group by name. Members who are not here have no more than their sign-in name. */
export function peopleList({ here, me, members, deskOwners, following, speaking, pictureOf, placeOf }: PeopleSource, nowMs: number): readonly Person[] {
  const found = new Map<string, Person>();
  for (const [sessionId, person] of here) {
    if (person.username === me) continue;
    const lost = person.presence === "away", more = customStatusLabel(person, nowMs);
    found.set(person.username, {
      id: person.username, name: nameOf(person), picture: pictureOf(person.characterId), state: lost ? "away" : stateOf(person.status), place: placeOf(person), near: person.nearby && !lost,
      followed: following === sessionId, hasDesk: deskOwners.has(person.username), speaksToAll: speaking.has(person.username), ...(more ? { more } : {}),
    });
  }
  const gone = (members ?? []).filter((username) => username !== me && !found.has(username)).map((username): Person => ({ id: username, name: username, picture: null, state: "off", hasDesk: deskOwners.has(username) }));
  const byName = (a: Person, b: Person) => a.name.localeCompare(b.name, "th");
  return [...[...found.values()].sort(byName), ...gone.sort(byName)];
}

/** The line to a person who is here and whose own line works. */
export const sessionOf = (here: Here, username: string): string | null => here.find(([, person]) => person.username === username && person.presence === "online")?.[0] ?? null;
