import type { Pool } from "pg";
import type { PropOp, PropOpConflict } from "./propOps.js";

/** The names of this many changed things are remembered in memory; older ones are forgotten and then nobody is named. */
const REMEMBERED_THINGS = 5_000;

/** Who changed a piece of furniture last, so that a colleague who loses the race reads a name. Kept in memory: after a restart nobody is named, never the wrong person. */
export class PropAuthors {
  private readonly people = new Map<string, string>();
  constructor(private readonly limit = REMEMBERED_THINGS) {}

  note(officeId: string, username: string, ops: readonly PropOp[], conflicts: readonly PropOpConflict[]) {
    const refused = new Set(conflicts.map((conflict) => conflict.id));
    for (const op of ops) {
      const id = op.op === "remove" ? op.id : String(op.prop.id), key = `${officeId} ${id}`;
      if (refused.has(id)) continue;
      this.people.delete(key);
      this.people.set(key, username);
    }
    for (const key of this.people.keys()) { if (this.people.size <= this.limit) break; this.people.delete(key); }
  }

  /** The whole room was replaced at once, so who changed a single thing before is no longer true. */
  forget(officeId: string) {
    for (const key of this.people.keys()) if (key.startsWith(`${officeId} `)) this.people.delete(key);
  }

  /** The conflicts with the shown name of whoever changed each thing, or null when it is not known. */
  async named(store: Pick<Pool, "query">, officeId: string, conflicts: readonly PropOpConflict[]): Promise<(PropOpConflict & { changedBy: string | null })[]> {
    const usernames = [...new Set(conflicts.flatMap((conflict) => this.people.get(`${officeId} ${conflict.id}`) ?? []))];
    const shown = new Map<string, string>();
    if (usernames.length) {
      const found = await store.query<{ username: string; name: string }>("SELECT username, COALESCE(NULLIF(btrim(nickname), ''), username) AS name FROM app_users WHERE username = ANY($1)", [usernames]);
      for (const person of found.rows) shown.set(person.username, person.name);
    }
    return conflicts.map((conflict) => ({ ...conflict, changedBy: shown.get(this.people.get(`${officeId} ${conflict.id}`) ?? "") ?? null }));
  }
}

/** One memory for the process that saves. */
export const propAuthors = new PropAuthors();
