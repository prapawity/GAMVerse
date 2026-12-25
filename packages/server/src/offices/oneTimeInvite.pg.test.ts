import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createTestDatabase, SKIP_WITHOUT_DATABASE } from "../infra/testDatabase.js";

const skip = SKIP_WITHOUT_DATABASE;
const testDatabase = skip ? null : await createTestDatabase();
const { closeDatabase, database, initializeDatabase } = await import("../infra/db.js");
const { acceptOfficeInvite, createOffice, createOfficeInvite, getOfficeRole } = await import("./repository.js");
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
