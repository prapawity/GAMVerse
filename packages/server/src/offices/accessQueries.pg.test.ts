import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { tokenHash } from "../infra/tokenHash.js";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { getSession, loginAccount, registerAccount } = await import("../auth/service.js");
const { acceptOfficeInvite, createOffice, createOfficeInvite, getOfficeRole } = await import("./repository.js");
const { readRolesInside, readSignInsWithAccess } = await import("./accessQueries.js");
const PASSWORD = "correct-horse-1", NAMES = ["manee", "admin", "user", "stranger", "keeper"];
let office: { id: string }, people: { sessionId: string; username: string; token: string; role: string }[];
before(async () => {
  if (skip) return;
  await initializeDatabase();
  for (const name of NAMES) await registerAccount(name, PASSWORD);
  office = await createOffice("manee", "Garden House");
  for (const role of ["admin", "user"] as const) await acceptOfficeInvite(role, (await createOfficeInvite("manee", false, office.id, undefined, role)).token);
  await database!.query("UPDATE app_users SET is_maintainer = true WHERE username = 'keeper'");
  people = await Promise.all(NAMES.map(async username => ({ sessionId: `s-${username}`, username, token: ((await loginAccount(username, PASSWORD)) as { sessionToken: string }).sessionToken, role: "" })));
});
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

test("the query for all gives the same answer as the single checks", { skip }, async () => {
  const one = async () => new Map((await Promise.all(people.map(async ({ sessionId, username, token }) => {
    const account = await getSession(token);
    return [sessionId, account?.username === username ? await getOfficeRole(username, office.id, account.role === "maintainer") : null] as const;
  }))).filter(([, role]) => role));
  /** The names in a voice room carry only the start of the hash. */
  const inVoice = async () => { const asked = people.map(person => ({ sessionId: person.sessionId, officeId: office.id, username: person.username, signInMark: tokenHash(person.token).slice(0, 16) })), { offices, mayStay } = await readSignInsWithAccess(asked); assert.deepEqual([...offices], [office.id]); return asked.filter(mayStay).map(entry => entry.sessionId).sort(); };
  const same = async () => { const all = await readRolesInside(office.id, people); assert.deepEqual(await inVoice(), [...all.keys()].sort()); assert.deepEqual([...all].sort(), [...await one()].sort()); return all; };
  assert.deepEqual(Object.fromEntries(await same()), { "s-manee": "owner", "s-admin": "admin", "s-user": "user", "s-keeper": "maintainer" });
  await database!.query("UPDATE app_users SET suspended_at = now() WHERE username = 'admin'");
  await database!.query("DELETE FROM app_office_memberships WHERE username = 'user'");
  await database!.query("UPDATE app_sessions SET revoked_at = now() WHERE username = 'keeper'");
  assert.deepEqual(Object.fromEntries(await same()), { "s-manee": "owner" });
  assert.deepEqual([...await readRolesInside(office.id, [{ ...people[0]!, username: "admin" }])], [], "a sign-in never speaks for somebody else");
  const mark = tokenHash(people[0]!.token).slice(0, 16), unknown = "00000000-0000-4000-8000-000000000001", asked = [{ officeId: office.id, username: "admin", signInMark: mark }, { officeId: unknown, username: "manee", signInMark: mark }];
  const voice = await readSignInsWithAccess(asked); assert.deepEqual([asked.filter(voice.mayStay), voice.offices.has(unknown)], [[], false], "nor in voice, and an office of another database is not known");
  await database!.query("UPDATE app_offices SET archived_at = now() WHERE id = $1", [office.id]);
  assert.equal((await same()).size, 0);
});
