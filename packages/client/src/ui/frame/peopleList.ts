import type { Person } from "./frameState";

export type PeopleTab = "here" | "team" | "all";
/** Words of politeness before a name; nobody is stored with them. */
const CALLED = /^(คุณ|พี่|ป้า|ลุง|น้อง|น้า|อา|khun|mr\.?|mrs\.?|ms\.?)\s*/i;
const plain = (text: string) => text.trim().toLocaleLowerCase();

/** What was typed without "Khun" in front; a name that only begins with these letters stays whole. */
export function searchWords(typed: string): string {
  const without = typed.trim().replace(CALLED, "");
  return plain(without.length > 1 ? without : typed);
}

/** Everybody whose name, job or team has the words. Names that begin with them come first. */
export function findPeople(people: readonly Person[], typed: string): readonly Person[] {
  const tries = [...new Set([plain(typed), searchWords(typed)])];
  const has = (person: Person, words: string) => plain(`${person.name} ${person.job ?? ""} ${person.team ?? ""}`).includes(words), begins = (person: Person) => tries.some((words) => plain(person.name).startsWith(words)) ? 0 : 1;
  return people.filter((person) => tries.some((words) => has(person, words))).map((person, at) => ({ person, at })).sort((a, b) => begins(a.person) - begins(b.person) || a.at - b.at).map(({ person }) => person);
}

const order = (person: Person) => person.near ? 0 : person.often ? 1 : 2;
/** Who is beside me and whom I talk with often stand on top, then the order that was given. */
export function peopleOf(people: readonly Person[], tab: PeopleTab): readonly Person[] {
  const list = tab === "here" ? people.filter((person) => person.state !== "off") : tab === "team" ? people.filter((person) => person.myTeam) : people;
  return list.map((person, at) => ({ person, at })).sort((a, b) => order(a.person) - order(b.person) || a.at - b.at).map(({ person }) => person);
}
