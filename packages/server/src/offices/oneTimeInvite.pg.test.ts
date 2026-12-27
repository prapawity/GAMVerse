import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { acceptOfficeInvite, createOffice, createOfficeInvite, getOfficeRole } = await import("./repository.js");
const { OfficeShareLinks } = await import("./shareLinks.js");
after(async () => { await closeDatabase(); await testDatabase?.remove(); });

async function officeWithLink(role = "user") {
  const office = (await createOffice("owner", "Links")).id;
  await database!.query("INSERT INTO app_office_memberships(office_id, username, role) VALUES ($1, 'admin', 'admin'), ($1, 'member', 'user')", [office]);
  return { office, token: (await createOfficeInvite("owner", false, office, undefined, role)).token };
}

test("setup", { skip }, async () => {
  await initializeDatabase();
  await database!.query("INSERT INTO app_users(username, password_salt, password_hash) SELECT unnest($1::text[]), 'x', 'x'", [["owner", "admin", "member", "newcomer", "late"]]);
});

test("people who are in the office already can open the link without using it up", { skip }, async () => {
  const { office, token } = await officeWithLink();
  for (const person of ["owner", "admin", "member"]) assert.equal(await acceptOfficeInvite(person, token), office);
  assert.equal(await acceptOfficeInvite("newcomer", token), office, "the link still waits for the person it was made for");
  assert.equal(await getOfficeRole("newcomer", office), "user");
  assert.equal(await getOfficeRole("admin", office), "admin", "nobody loses a role by opening a link");
});

test("the link lets exactly one new person in, also when two open it at the same moment", { skip }, async () => {
  const { office, token } = await officeWithLink();
  const outcomes = await Promise.allSettled([acceptOfficeInvite("newcomer", token), acceptOfficeInvite("late", token)]);
  assert.equal(outcomes.filter((outcome) => outcome.status === "fulfilled").length, 1);
  const roles = [await getOfficeRole("newcomer", office), await getOfficeRole("late", office)];
  assert.equal(roles.filter((role) => role === "user").length, 1);
  const [first, second] = roles[0] ? ["newcomer", "late"] : ["late", "newcomer"];
  assert.equal(await acceptOfficeInvite(first!, token), office, "whoever came in with it can open it again");
  await assert.rejects(acceptOfficeInvite(second!, token), { name: "DeadLinkError" });
});

test("a removed person cannot come back with the used link", { skip }, async () => {
  const { office, token } = await officeWithLink();
  await acceptOfficeInvite("newcomer", token);
  await database!.query("DELETE FROM app_office_memberships WHERE office_id = $1 AND username = 'newcomer'", [office]);
  await assert.rejects(acceptOfficeInvite("newcomer", token), { name: "DeadLinkError" });
});

test("closing a one-person link stops acceptance and preserves the other kind", { skip }, async () => {
  const { office, token } = await officeWithLink();
  const store = new OfficeShareLinks();
  const many = await store.create("owner", office);
  const once = (await store.list("owner", office)).find(link => link.kind === "once")!;
  const otherOffice = (await createOffice("owner", "Other links")).id;
  await store.revoke("owner", otherOffice, once.id, "once");
  assert.equal((await store.list("owner", office)).some(link => link.kind === "once" && link.id === once.id), true);
  await assert.rejects(store.revoke("member", office, once.id, "once"), /access denied/);
  await store.revoke("admin", office, once.id, "once");
  await assert.rejects(acceptOfficeInvite("newcomer", token), { name: "DeadLinkError" });
  assert.equal(await store.accept("late", { token: many.token }), office);
  assert.equal((await store.list("owner", office)).some(link => link.kind === "once" && link.id === once.id), false);
});

test("open links list both kinds, excludes used, expired, revoked and addressed invites, and refuses other office roles", { skip }, async () => {
  const { office, token } = await officeWithLink();
  const store = new OfficeShareLinks();
  const many = await store.create("owner", office);
  const once = await createOfficeInvite("owner", false, office, undefined, "user");
  const expired = await createOfficeInvite("owner", false, office, undefined, "user");
  const revoked = await createOfficeInvite("owner", false, office, undefined, "user");
  await createOfficeInvite("owner", false, office, "late", "user");
  await acceptOfficeInvite("newcomer", token);
  await database!.query("UPDATE app_office_invites SET expires_at = now() - interval '1 second' WHERE id = $1", [expired.id]);
  await database!.query("UPDATE app_office_invites SET revoked_at = now() WHERE id = $1", [revoked.id]);
  const listed = await store.list("owner", office);
  assert.deepEqual(listed.map(link => [link.kind, link.id]).sort(), [["many", many.id], ["once", once.id]].sort());
  for (const link of listed) assert.deepEqual(Object.keys(link).sort(), ["createdAt", "expiresAt", "id", "kind"]);
  await assert.rejects(store.list("member", office), /access denied/);
  const otherOffice = (await createOffice("admin", "Another office")).id;
  await assert.rejects(store.list("owner", otherOffice), /access denied/);
});
