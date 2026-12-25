/** A member may remove this many items in the window below. Owners, admins and maintainers may remove any number. */
export const MEMBER_REMOVAL_LIMIT = 50;
export const MEMBER_REMOVAL_WINDOW_MS = 10 * 60 * 1000;
/** What a member placed within this time is theirs to take away again and does not count. */
export const OWN_ITEM_MS = 60 * 60 * 1000;
const MAX_TRACKED_PEOPLE = 5_000;

export class RemovalLimitError extends Error {
  constructor() { super(`Members can remove up to ${MEMBER_REMOVAL_LIMIT} items in ${MEMBER_REMOVAL_WINDOW_MS / 60_000} minutes. Ask an office owner or admin to remove more.`); this.name = "RemovalLimitError"; }
}

type Person = { startedAt: number; count: number; placed: Map<string, number> };
const idsOf = (items: readonly unknown[]) => new Set(items.map((item) => (item as { id?: unknown } | null)?.id).filter((id) => typeof id === "string"));

/** Counts over several saves, because an office can also be emptied in many small steps. */
export function createRemovalGuard(now: () => number = Date.now) {
  const people = new Map<string, Person>();
  const forgettable = (person: Person) => now() - person.startedAt >= OWN_ITEM_MS && [...person.placed.values()].every((at) => now() - at >= OWN_ITEM_MS);
  return {
    /**
     * Counts what this save removes, or throws when it is too much. Several saves at the same moment share one count.
     * Call the returned function when the save fails, because nothing was removed or placed then.
     */
    take(officeId: string, username: string, role: string, previous: readonly unknown[], next: readonly unknown[]): () => void {
      if (role !== "user") return () => {};
      const before = idsOf(previous), after = idsOf(next);
      const removed = [...before].filter((id) => !after.has(id)), added = [...after].filter((id) => !before.has(id));
      if (!removed.length && !added.length) return () => {};
      if (people.size > MAX_TRACKED_PEOPLE) for (const [key, person] of people) if (forgettable(person)) people.delete(key);
      const key = `${officeId} ${username}`, person = people.get(key) ?? { startedAt: now(), count: 0, placed: new Map<string, number>() };
      if (now() - person.startedAt >= MEMBER_REMOVAL_WINDOW_MS) { person.startedAt = now(); person.count = 0; }
      const own = removed.flatMap((id) => { const at = person.placed.get(id); return at !== undefined && now() - at < OWN_ITEM_MS ? [[id, at] as const] : []; });
      const counted = removed.length - own.length;
      if (person.count + counted > MEMBER_REMOVAL_LIMIT) throw new RemovalLimitError();
      person.count += counted;
      for (const id of removed) person.placed.delete(id);
      for (const id of added) person.placed.set(id, now());
      people.set(key, person);
      return () => {
        person.count = Math.max(0, person.count - counted);
        for (const id of added) person.placed.delete(id);
        for (const [id, at] of own) person.placed.set(id, at);
      };
    },
  };
}
export type RemovalGuard = ReturnType<typeof createRemovalGuard>;
