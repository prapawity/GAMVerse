import type { Person } from "./frameState";

/** A partner is already here, even if either person has since changed status. */
export function askToCome(myState: Person["state"], theirState: Person["state"], together: boolean) {
  if (together) return "together";
  if (theirState === "off" || theirState === "busy" || theirState === "meeting") return "hidden";
  return myState === "free" ? "ready" : "needsFree";
}

export type PeopleTab = "here" | "team" | "all";
/** Words of politeness before a name; nobody is stored with them. The longer one stands before the one it begins with. */
const CALLED = /^(คุณครู|คุณหมอ|คุณ|นางสาว|นาง|นาย|พี่|ป้า|ลุง|น้อง|น้า|อา|ครู|หมอ|(?:khun|mrs|miss|mr|ms|dr)(?:\.|\s))\s*/i;
const plain = (text: string) => text.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
/** An office that keeps no teams gets no list of a team; one that knows no jobs is not asked for them. */
export const tabsOf = (people: readonly Person[]): readonly PeopleTab[] => people.some((person) => person.myTeam) ? ["here", "team", "all"] : ["here", "all"];
export const knowsMore = (people: readonly Person[]): boolean => people.some((person) => person.job || person.team);
const about = (person: Person) => plain(`${person.name} ${person.job ?? ""} ${person.team ?? ""}`);

/** words: what was really looked for, so that it can be marked in the names. */
export interface FoundPeople { readonly people: readonly Person[]; readonly words: string }

/**
 * Everybody whose name, job or team has every word that was typed, in any order. Names that begin with the first word come first.
 * Only when nobody is found, the polite word in front is left out; the rest must then begin a word, else "อารี" finds everybody with "รี".
 */
export function findPeople(people: readonly Person[], typed: string): FoundPeople {
  const words = plain(typed), found = having(people, words, (text, word) => text.includes(word)), bare = words.replace(CALLED, "");
  if (found.length > 0 || bare === words || bare.length < 2) return { people: found, words };
  return { people: having(people, bare, (text, word) => ` ${text}`.includes(` ${word}`)), words: bare };
}

function having(people: readonly Person[], words: string, has: (text: string, word: string) => boolean): readonly Person[] {
  const parts = words.split(" "), later = (person: Person) => plain(person.name).startsWith(parts[0]) ? 0 : 1;
  return people.filter((person) => { const text = about(person); return parts.every((word) => has(text, word)); }).map((person, at) => ({ person, at })).sort((a, b) => later(a.person) - later(b.person) || a.at - b.at).map(({ person }) => person);
}

const order = (person: Person) => person.near ? 0 : person.often ? 1 : 2;
/** Who is beside me and whom I talk with often stand on top, then the order that was given. */
export function peopleOf(people: readonly Person[], tab: PeopleTab): readonly Person[] {
  const list = tab === "here" ? people.filter((person) => person.state !== "off") : tab === "team" ? people.filter((person) => person.myTeam) : people;
  return list.map((person, at) => ({ person, at })).sort((a, b) => order(a.person) - order(b.person) || a.at - b.at).map(({ person }) => person);
}

/** Where the list must stand so that somebody who was chosen elsewhere (on the map, in "What I missed") is in it. */
export function listWith(all: readonly Person[], chosen: string, typed: string, tab: PeopleTab): { readonly typed: string; readonly tab: PeopleTab } {
  const has = (people: readonly Person[]) => people.some((person) => person.id === chosen);
  if (!has(all) || has(typed.trim() ? findPeople(all, typed).people : peopleOf(all, tab))) return { typed, tab };
  return { typed: "", tab: has(peopleOf(all, tab)) ? tab : "all" };
}
